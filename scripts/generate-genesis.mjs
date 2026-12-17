import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { webcrypto } from 'node:crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
}

const ROOT = process.cwd();
const AUDIO_DIR = path.join(ROOT, 'public', 'audio', 'genesis-1');
const OUT_TS = path.join(ROOT, 'src', 'data', 'genesisDeck.ts');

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
  return raw
    .replace(/\u3000/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function cleanHebrewDisplay(raw) {
  return raw
    .replace(/<span[^>]*mam-spi-[^>]*>[^<]*<\/span>/g, '')
    .replace(/<\/?(big|b|strong|i|em)[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&thinsp;|&nbsp;|&ensp;|&emsp;/g, ' ')
    .replace(/&[a-zA-Z0-9#]+;/g, ' ')
    .replace(/\{[פס]\}/g, '')
    .replace(/[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C4\u05C5]/g, '')
    .replace(/׃/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanHebrewForTts(raw) {
  return cleanHebrewDisplay(raw).replace(/־/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizeForTts(text) {
  return text.replace(/[<>&]/g, ' ').replace(/\s+/g, ' ').trim();
}

function cleanKjv(raw) {
  return raw.replace(/\s+/g, ' ').trim();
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

  console.log('Fetching Genesis 1 texts (和合本, KJV, WLC Hebrew)...');
  const [cuvJson, kjvJson, sefariaJson] = await Promise.all([
    getJson('https://api.getbible.net/v2/cut/1/1.json'),
    getJson('https://bible-api.com/genesis+1?translation=kjv'),
    getJson('https://www.sefaria.org/api/texts/Genesis.1?context=0'),
  ]);

  const cuvVerses = cuvJson.verses || [];
  const kjvVerses = kjvJson.verses || [];
  const heVerses = sefariaJson.he || [];

  const count = Math.min(cuvVerses.length, kjvVerses.length, heVerses.length);
  console.log(`Loaded ${count} verses of Genesis 1.`);

  const phrases = [];

  for (let i = 0; i < count; i++) {
    const v = i + 1;
    const cuvText = cleanCuvCantonese(cuvVerses[i].text);
    const kjvText = cleanKjv(kjvVerses[i].text);
    const heDisplay = cleanHebrewDisplay(heVerses[i]);
    const heTts = cleanHebrewForTts(heVerses[i]);

    const yueFile = `gen-1-${v}-yue.mp3`;
    const enFile = `gen-1-${v}-en.mp3`;
    const heFile = `gen-1-${v}-he.mp3`;

    console.log(`Synthesizing Genesis 1:${v}/${count}...`);
    await synthesizeMp3('zh-HK-HiuGaaiNeural', sanitizeForTts(cuvText), path.join(AUDIO_DIR, yueFile));
    await synthesizeMp3('en-US-AndrewNeural', sanitizeForTts(kjvText), path.join(AUDIO_DIR, enFile));
    await synthesizeMp3('he-IL-AvriNeural', sanitizeForTts(heTts), path.join(AUDIO_DIR, heFile));

    phrases.push({
      id: `gen-1-${v}`,
      tags: [`Gen 1:${v}`],
      translations: {
        yue: {
          text: cuvText,
          audioUrl: `/audio/genesis-1/${yueFile}`,
          note: `創世記 1:${v}（和合本）`,
        },
        en: {
          text: kjvText,
          audioUrl: `/audio/genesis-1/${enFile}`,
          note: `Genesis 1:${v} (KJV)`,
        },
        'he-bib': {
          text: heDisplay,
          textWithNiqqud: heDisplay,
          audioUrl: `/audio/genesis-1/${heFile}`,
          note: `Genesis 1:${v} (Westminster Leningrad Codex)`,
        },
      },
    });
  }

  console.log('\nWriting src/data/genesisDeck.ts...');
  const deckObj = {
    id: 'genesis-1',
    title: 'Genesis 1 · 創世記第一章 (和合本)',
    subtitle: 'Neural Voice · Cantonese (和合本) ↔ KJV & Biblical Hebrew',
    description:
      'All 31 verses of Genesis Chapter 1 with bundled neural voice MP3s in Hong Kong Cantonese (和合本), English (KJV), and Biblical Hebrew (WLC).',
    supportedLanguages: ['yue', 'he-bib', 'en'],
    defaultTargetLanguage: 'he-bib',
    phrases,
  };

  const tsContent = `import { Deck } from '../types/shadow';\n\nexport const GENESIS_DECK: Deck = ${JSON.stringify(deckObj, null, 2)};\n`;
  fs.writeFileSync(OUT_TS, tsContent, 'utf8');

  console.log('Done!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
