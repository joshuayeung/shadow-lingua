import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { webcrypto } from 'node:crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
}

const ROOT = process.cwd();
const AUDIO_DIR = path.join(ROOT, 'public', 'audio', 'mark-1');
const OUT_TS = path.join(ROOT, 'src', 'data', 'markDeck.ts');

function getJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'EchoShadow/1.0' } }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(new Error(`Invalid JSON from ${url}: ${err.message}`));
          }
        });
      })
      .on('error', reject);
  });
}

function cleanCuvCantonese(raw) {
  return raw.replace(/\u3000/g, '').replace(/\s+/g, '').trim();
}

function extractHelloAoVerses(data) {
  const out = {};
  for (const item of data.chapter?.content || []) {
    if (item.type === 'verse') {
      const parts = [];
      for (const c of item.content || []) {
        if (typeof c === 'string') parts.push(c);
        else if (c && typeof c.text === 'string') parts.push(c.text);
      }
      out[item.number] = parts
        .join(' ')
        .replace(/\s+([,.;:!?'"”’])/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    }
  }
  return out;
}

function sanitizeForTts(text) {
  return text
    .replace(/[<>&]/g, ' ')
    .replace(/־/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function synthesizeMp3(voice, text, outPath) {
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
    return;
  }
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text);
      const chunks = [];
      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }
      const buf = Buffer.concat(chunks);
      if (buf.length < 500) {
        throw new Error(`Empty audio buffer (${buf.length} bytes)`);
      }
      fs.writeFileSync(outPath, buf);
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  }
  throw lastErr;
}

async function main() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });

  console.log('Fetching Mark 1 texts (和合本, BSB, Open Hebrew Living NT)...');
  const [cuvJson, bsbJson, lbmJson] = await Promise.all([
    getJson('https://api.getbible.net/v2/cut/41/1.json'),
    getJson('https://bible.helloao.org/api/BSB/MRK/1.json'),
    getJson('https://bible.helloao.org/api/heb_lbm/MRK/1.json'),
  ]);

  const cuvMap = {};
  for (const v of cuvJson.verses || []) {
    cuvMap[v.verse] = cleanCuvCantonese(v.text);
  }
  const bsbMap = extractHelloAoVerses(bsbJson);
  const lbmMap = extractHelloAoVerses(lbmJson);

  // Align passages with LBM's merged verse ranges (12-13, 32-33, 36-37)
  const units = [];
  for (let v = 1; v <= 45; v++) {
    if (v === 13 || v === 33 || v === 37) continue;
    if (v === 12 || v === 32 || v === 36) {
      units.push({
        ref: `${v}-${v + 1}`,
        cuv: `${cuvMap[v]}${cuvMap[v + 1]}`,
        bsb: `${bsbMap[v]} ${bsbMap[v + 1]}`,
        heb: lbmMap[v],
      });
    } else {
      units.push({
        ref: `${v}`,
        cuv: cuvMap[v],
        bsb: bsbMap[v],
        heb: lbmMap[v],
      });
    }
  }

  console.log(`Loaded ${units.length} aligned units for Mark 1.`);
  const phrases = [];

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const yueFile = `mrk-1-${u.ref}-yue.mp3`;
    const enFile = `mrk-1-${u.ref}-en.mp3`;
    const heFile = `mrk-1-${u.ref}-he.mp3`;

    console.log(`Synthesizing Mark 1:${u.ref} (${i + 1}/${units.length})...`);
    await synthesizeMp3('zh-HK-HiuGaaiNeural', sanitizeForTts(u.cuv), path.join(AUDIO_DIR, yueFile));
    await synthesizeMp3('en-US-AndrewNeural', sanitizeForTts(u.bsb), path.join(AUDIO_DIR, enFile));
    await synthesizeMp3('he-IL-AvriNeural', sanitizeForTts(u.heb), path.join(AUDIO_DIR, heFile));

    phrases.push({
      id: `mrk-1-${u.ref}`,
      tags: [`Mark 1:${u.ref}`],
      translations: {
        yue: {
          text: u.cuv,
          audioUrl: `/audio/mark-1/${yueFile}`,
          note: `馬可福音 1:${u.ref}（和合本）`,
        },
        en: {
          text: u.bsb,
          audioUrl: `/audio/mark-1/${enFile}`,
          note: `Mark 1:${u.ref} (Berean Standard Bible)`,
        },
        'he-mod': {
          text: u.heb,
          audioUrl: `/audio/mark-1/${heFile}`,
          note: `Mark 1:${u.ref} (Biblica Open Hebrew Living NT, CC BY-SA 4.0)`,
        },
      },
    });
  }

  console.log('Writing src/data/markDeck.ts...');
  const deckObj = {
    id: 'mark-1',
    title: 'Mark 1 · 馬可福音第一章 (和合本)',
    subtitle: 'Neural Voice · Cantonese (和合本) ↔ BSB & Modern Hebrew NT',
    description:
      'Gospel of Mark Chapter 1 aligned across Cantonese (和合本), Modern English (Berean Standard Bible, CC0), and Modern Hebrew (Biblica Open Hebrew Living NT, CC BY-SA 4.0) with bundled neural voice MP3s.',
    supportedLanguages: ['yue', 'he-mod', 'en'],
    defaultTargetLanguage: 'he-mod',
    phrases,
  };

  const tsContent = `import { Deck } from '../types/shadow';\n\nexport const MARK_DECK: Deck = ${JSON.stringify(deckObj, null, 2)};\n`;
  fs.writeFileSync(OUT_TS, tsContent, 'utf8');

  console.log('Done!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
