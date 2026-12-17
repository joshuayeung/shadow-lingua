import { Deck, LanguageId, LanguageMeta } from '../types/shadow';
import { GENESIS_DECK } from './genesisDeck';
import { MARK_DECK } from './markDeck';

export const LANGUAGES: Record<LanguageId, LanguageMeta> = {
  yue: {
    id: 'yue',
    label: 'Cantonese',
    nativeLabel: '廣東話',
    bcp47: 'zh-HK',
    fallbackBcp47: ['zh-HK', 'yue-HK', 'zh-TW'],
    dir: 'ltr',
    phoneticLabel: 'Jyutping',
  },
  en: {
    id: 'en',
    label: 'English',
    nativeLabel: 'English',
    bcp47: 'en-US',
    fallbackBcp47: ['en-US', 'en-GB', 'en-AU', 'en'],
    dir: 'ltr',
    phoneticLabel: 'Phonetics',
  },
  'he-mod': {
    id: 'he-mod',
    label: 'Modern Hebrew',
    nativeLabel: 'עברית מודרנית',
    bcp47: 'he-IL',
    fallbackBcp47: ['he-IL', 'he', 'iw-IL'],
    dir: 'rtl',
    phoneticLabel: 'Transliteration',
    supportsNiqqudToggle: true,
  },
  'he-bib': {
    id: 'he-bib',
    label: 'Biblical Hebrew',
    nativeLabel: 'עברית מקראית',
    bcp47: 'he-IL',
    fallbackBcp47: ['he-IL', 'he', 'iw-IL'],
    dir: 'rtl',
    phoneticLabel: 'Transliteration',
    alwaysNiqqud: true,
  },
};

export const LANGUAGE_LIST: LanguageMeta[] = [
  LANGUAGES.yue,
  LANGUAGES.en,
  LANGUAGES['he-mod'],
  LANGUAGES['he-bib'],
];

export const STARTER_DECKS: Deck[] = [
  GENESIS_DECK,
  MARK_DECK,
  {
    id: 'daily-essentials',
    title: 'Daily Essentials · 日常基礎對話',
    subtitle: 'Cantonese ↔ English & Modern Hebrew',
    description:
      'Core everyday greetings, polite expressions, and essential phrases for daily speaking practice.',
    supportedLanguages: ['yue', 'en', 'he-mod'],
    defaultTargetLanguage: 'en',
    phrases: [
      {
        id: 'de-1',
        tags: ['greetings'],
        translations: {
          yue: {
            text: '你好，今日點呀？',
            phonetic: 'nei5 hou2, gam1 jat6 dim2 aa3?',
          },
          en: {
            text: 'Hello, how are you doing today?',
            note: 'Warm, natural everyday greeting.',
          },
          'he-mod': {
            text: 'שלום, מה שלומך היום?',
            textWithNiqqud: 'שָׁלוֹם, מַה שְׁלוֹמְךָ הַיּוֹם?',
            phonetic: 'Shalom, ma shlomkha hayom?',
            note: 'Masculine "shlomkha"; feminine is "shlomekh" (שלומךְ).',
          },
        },
      },
      {
        id: 'de-2',
        tags: ['polite'],
        translations: {
          yue: {
            text: '唔該晒，真係多謝你。',
            phonetic: 'm4 goi1 saai3, zan1 hai6 do1 ze6 nei5.',
          },
          en: {
            text: 'Thank you so much, I really appreciate it.',
          },
          'he-mod': {
            text: 'תודה רבה, אני ממש מעריך את זה.',
            textWithNiqqud: 'תּוֹדָה רַבָּה, אֲנִי מַמָּשׁ מַעֲרִיךְ אֶת זֶה.',
            phonetic: 'Toda raba, ani mamash ma’arikh et ze.',
            note: 'Feminine speaker says "ma’arikha" (מעריכה).',
          },
        },
      },
      {
        id: 'de-3',
        tags: ['communication'],
        translations: {
          yue: {
            text: '唔好意思，可唔可以講慢少少？',
            phonetic: 'm4 hou2 ji3 si3, ho2 m4 ho2 ji5 gong2 maan6 siu2 siu2?',
          },
          en: {
            text: 'Excuse me, could you speak a little slower?',
          },
          'he-mod': {
            text: 'סליחה, אפשר לדבר קצת יותר לאט?',
            textWithNiqqud: 'סְלִיחָה, אֶפְשָׁר לְדַבֵּר קְצָת יוֹתֵר לְאַט?',
            phonetic: 'Slikha, efshar ledaber ktzat yoter le’at?',
          },
        },
      },
      {
        id: 'de-4',
        tags: ['communication'],
        translations: {
          yue: {
            text: '唔好意思，我唔係好明。',
            phonetic: 'm4 hou2 ji3 si3, ngo5 m4 hai6 hou2 ming4.',
          },
          en: {
            text: "I'm sorry, I didn't quite catch that.",
          },
          'he-mod': {
            text: 'סליחה, לא ממש הבנתי.',
            textWithNiqqud: 'סְלִיחָה, לֹא מַמָּשׁ הֵבַנְתִּי.',
            phonetic: 'Slikha, lo mamash hevanti.',
          },
        },
      },
      {
        id: 'de-5',
        tags: ['cafe'],
        translations: {
          yue: {
            text: '唔該，我要一杯凍美式咖啡。',
            phonetic: 'm4 goi1, ngo5 jiu3 jat1 bui1 dung3 mei5 sik1 gaa3 fe1.',
          },
          en: {
            text: "Excuse me, I'd like an iced Americano, please.",
          },
          'he-mod': {
            text: 'אפשר בבקשה אמריקנו קר?',
            textWithNiqqud: 'אֶפְשָׁר בְּבַקָּשָׁה אָמֶרִיקָנוֹ קַר?',
            phonetic: 'Efshar bevakasha amerikano kar?',
          },
        },
      },
      {
        id: 'de-6',
        tags: ['shopping'],
        translations: {
          yue: {
            text: '請問呢個幾多錢呀？',
            phonetic: 'cing2 man6 ni1 go3 gei2 do1 cin2 aa3?',
          },
          en: {
            text: 'Excuse me, how much does this cost?',
          },
          'he-mod': {
            text: 'סליחה, כמה זה עולה?',
            textWithNiqqud: 'סְלִיחָה, כַּמָּה זֶה עוֹלֶה?',
            phonetic: 'Slikha, kama ze ole?',
          },
        },
      },
      {
        id: 'de-7',
        tags: ['greetings'],
        translations: {
          yue: {
            text: '好高興認識你！',
            phonetic: 'hou2 gou1 hing3 jing6 sik1 nei5!',
          },
          en: {
            text: "It's so nice to meet you!",
          },
          'he-mod': {
            text: 'נעים מאוד להכיר אותך!',
            textWithNiqqud: 'נָעִים מְאוֹד לְהַכִּיר אוֹתְךָ!',
            phonetic: 'Na’im me’od lehakir otkha!',
          },
        },
      },
      {
        id: 'de-8',
        tags: ['farewell'],
        translations: {
          yue: {
            text: '聽日見，早啲休息啦。',
            phonetic: 'ting1 jat6 gin3, zou2 di1 jau1 sik1 laa1.',
          },
          en: {
            text: 'See you tomorrow, get some rest.',
          },
          'he-mod': {
            text: 'נתראה מחר, תנוח טוב.',
            textWithNiqqud: 'נִתְרָאֶה מָחָר, תָּנוּחַ טוֹב.',
            phonetic: 'Nitra’e makhar, tanuakh tov.',
          },
        },
      },
    ],
  },
  {
    id: 'modern-hebrew-conversation',
    title: 'Conversation & Travel · 交流與旅遊',
    subtitle: 'Cantonese ↔ Modern Hebrew & English',
    description:
      'Natural conversational connectors, questions, and travel expressions with optional Hebrew vowel marks.',
    supportedLanguages: ['yue', 'he-mod', 'en'],
    defaultTargetLanguage: 'he-mod',
    phrases: [
      {
        id: 'mh-1',
        tags: ['learning'],
        translations: {
          yue: {
            text: '我學緊希伯來文，每日練習講。',
            phonetic: 'ngo5 hok6 gan2 hei1 baak3 loi4 man4, mui5 jat6 lin6 zaap6 gong2.',
          },
          'he-mod': {
            text: 'אני לומד עברית ומתאמן כל יום.',
            textWithNiqqud: 'אֲנִי לוֹמֵד עִבְרִית וּמִתְאַמֵּן כָּל יוֹם.',
            phonetic: 'Ani lomed Ivrit u’mit’amen kol yom.',
            note: 'Feminine speaker: "lomedet" (לומדת) and "mit’amenet" (מתאמנת).',
          },
          en: {
            text: "I'm learning Hebrew and practicing every day.",
          },
        },
      },
      {
        id: 'mh-2',
        tags: ['help'],
        translations: {
          yue: {
            text: '唔該，你可以幫我一陣嗎？',
            phonetic: 'm4 goi1, nei5 ho2 ji5 bong1 ngo5 jat1 zan6 maa3?',
          },
          'he-mod': {
            text: 'סליחה, אתה יכול לעזור לי לרגע?',
            textWithNiqqud: 'סְלִיחָה, אַתָּה יָכוֹל לַעֲזוֹר לִי לְרֶגַע?',
            phonetic: 'Slikha, ata yakhol la’azor li lerega?',
          },
          en: {
            text: 'Excuse me, could you help me for a moment?',
          },
        },
      },
      {
        id: 'mh-3',
        tags: ['vocabulary'],
        translations: {
          yue: {
            text: '呢個字係咩意思呀？',
            phonetic: 'ni1 go3 zi6 hai6 me1 ji3 si1 aa3?',
          },
          'he-mod': {
            text: 'מה הפירוש של המילה הזאת?',
            textWithNiqqud: 'מַה הַפֵּירוּשׁ שֶׁל הַמִּלָּה הַזֹּאת?',
            phonetic: 'Ma hapeirush shel hamila hazot?',
          },
          en: {
            text: 'What does this word mean?',
          },
        },
      },
      {
        id: 'mh-4',
        tags: ['directions'],
        translations: {
          yue: {
            text: '最近嘅火車站在邊度呀？',
            phonetic: 'zeoi3 gan6 ge3 fo2 ce1 zaam6 zoi6 bin1 dou6 aa3?',
          },
          'he-mod': {
            text: 'איפה תחנת הרכבת הקרובה?',
            textWithNiqqud: 'אֵיפֹה תַּחֲנַת הָרַכֶּבֶת הַקְּרוֹבָה?',
            phonetic: 'Eifo takhanat harakevet hakerova?',
          },
          en: {
            text: 'Where is the nearest train station?',
          },
        },
      },
      {
        id: 'mh-5',
        tags: ['dining'],
        translations: {
          yue: {
            text: '唔該埋單。',
            phonetic: 'm4 goi1 maai4 daan1.',
          },
          'he-mod': {
            text: 'אפשר חשבון בבקשה?',
            textWithNiqqud: 'אֶפְשָׁר חֶשְׁבּוֹן בְּבַקָּשָׁה?',
            phonetic: 'Efshar kheshbon bevakasha?',
          },
          en: {
            text: 'Could we have the check, please?',
          },
        },
      },
      {
        id: 'mh-6',
        tags: ['reaction'],
        translations: {
          yue: {
            text: '聽落好正喎，就咁決定啦。',
            phonetic: 'teng1 lok6 hou2 zeng3 wo3, zau6 gam2 kyut3 ding6 laa1.',
          },
          'he-mod': {
            text: 'נשמע מעולה, בוא נלך על זה.',
            textWithNiqqud: 'נִשְׁמַע מְעוּלֶּה, בּוֹא נֵלֵךְ עַל זֶה.',
            phonetic: 'Nishma me’ule, bo nelekh al ze.',
          },
          en: {
            text: "That sounds great, let's go with that.",
          },
        },
      },
      {
        id: 'mh-7',
        tags: ['daily'],
        translations: {
          yue: {
            text: '我哋休息五分鐘先啦。',
            phonetic: 'ngo5 dei6 jau1 sik1 ng5 fan1 zung1 sin1 laa1.',
          },
          'he-mod': {
            text: 'בוא ניקח הפסקה של חמש דקות.',
            textWithNiqqud: 'בּוֹא נִקַּח הַפְסָקָה שֶׁל חָמֵשׁ דַּקּוֹת.',
            phonetic: 'Bo nikakh hafsaka shel khamesh dakot.',
          },
          en: {
            text: "Let's take a five-minute break.",
          },
        },
      },
    ],
  },
  {
    id: 'biblical-hebrew-classics',
    title: 'Biblical Hebrew: Classics · 聖經希伯來文經典',
    subtitle: 'Cantonese ↔ Biblical Hebrew & English',
    description:
      'Foundational Biblical Hebrew verses, blessings, and short phrases with full Niqqud vowel points and transliteration.',
    supportedLanguages: ['yue', 'he-bib', 'en'],
    defaultTargetLanguage: 'he-bib',
    phrases: [
      {
        id: 'bh-1',
        tags: ['genesis'],
        translations: {
          yue: {
            text: '起初，神創造天地。',
            phonetic: 'hei2 co1, san4 cong3 zou6 tin1 dei6.',
          },
          'he-bib': {
            text: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ',
            textWithNiqqud: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ',
            phonetic: 'Bereshit bara Elohim et hashamayim ve’et ha’aretz',
            note: 'Genesis 1:1 — First verse of the Torah.',
          },
          en: {
            text: 'In the beginning, God created the heavens and the earth.',
          },
        },
      },
      {
        id: 'bh-2',
        tags: ['torah'],
        translations: {
          yue: {
            text: '神話：「要有光」，就有了光。',
            phonetic: 'san4 waa6: "jiu3 jau5 gwong1", zau6 jau5 liu5 gwong1.',
          },
          'he-bib': {
            text: 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי אוֹר',
            textWithNiqqud: 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי אוֹר',
            phonetic: 'Vayomer Elohim yehi or vayehi or',
            note: 'Genesis 1:3 — Classic waw-consecutive narrative verb "vayomer".',
          },
          en: {
            text: 'And God said, "Let there be light," and there was light.',
          },
        },
      },
      {
        id: 'bh-3',
        tags: ['shema'],
        translations: {
          yue: {
            text: '以色列啊，你要聽！耶和華我哋嘅神係獨一嘅主。',
            phonetic: 'ji5 sik1 lit6 aa3, nei5 jiu3 ting1! je4 wo4 waa4 ngo5 dei6 ge3 san4 hai6 duk6 jat1 ge3 zyu2.',
          },
          'he-bib': {
            text: 'שְׁמַע יִשְׂרָאֵל יְהוָה אֱלֹהֵינוּ יְהוָה אֶחָד',
            textWithNiqqud: 'שְׁמַע יִשְׂרָאֵל אֲדֹנָי אֱלֹהֵינוּ אֲדֹנָי אֶחָד',
            phonetic: 'Shema Yisrael Adonai Eloheinu Adonai Echad',
            note: 'Deuteronomy 6:4 — Spoken traditionally with "Adonai" for the Divine Name.',
          },
          en: {
            text: 'Hear, O Israel: the Lord our God, the Lord is one.',
          },
        },
      },
      {
        id: 'bh-4',
        tags: ['psalms'],
        translations: {
          yue: {
            text: '耶和華係我嘅牧者，我必不致缺乏。',
            phonetic: 'je4 wo4 waa4 hai6 ngo5 ge3 muk6 ze2, ngo5 bit1 bat1 zi3 kyut3 fat6.',
          },
          'he-bib': {
            text: 'יְהוָה רֹעִי לֹא אֶחְסָר',
            textWithNiqqud: 'אֲדֹנָי רֹעִי לֹא אֶחְסָר',
            phonetic: 'Adonai ro’i lo echsar',
            note: 'Psalm 23:1 — "ro’i" (my shepherd), "lo echsar" (I shall not lack).',
          },
          en: {
            text: 'The Lord is my shepherd; I shall not want.',
          },
        },
      },
      {
        id: 'bh-5',
        tags: ['psalms'],
        translations: {
          yue: {
            text: '睇吓，弟兄和睦同居係何等嘅善，何等嘅美！',
            phonetic: 'tai2 haa5, dai6 hing1 wo4 muk6 tung4 geoi1 hai6 ho4 dang2 ge3 sin6, ho4 dang2 ge3 mei5!',
          },
          'he-bib': {
            text: 'הִנֵּה מַה טּוֹב וּמַה נָּעִים שֶׁבֶת אַחִים גַּם יָחַד',
            textWithNiqqud: 'הִנֵּה מַה־טּוֹב וּמַה־נָּעִים שֶׁבֶת אַחִים גַּם־יָחַד',
            phonetic: 'Hinei mah tov u’mah na’im shevet achim gam yachad',
            note: 'Psalm 133:1 — Note dagesh forte after "mah".',
          },
          en: {
            text: 'Behold, how good and how pleasant it is for brothers to dwell together in unity!',
          },
        },
      },
      {
        id: 'bh-6',
        tags: ['blessing'],
        translations: {
          yue: {
            text: '願耶和華賜福畀你，保護你。',
            phonetic: 'jyun6 je4 wo4 waa4 ci3 fuk1 bei2 nei5, bou2 wu6 nei5.',
          },
          'he-bib': {
            text: 'יְבָרֶכְךָ יְהוָה וְיִשְׁמְרֶךָ',
            textWithNiqqud: 'יְבָרֶכְךָ אֲדֹנָי וְיִשְׁמְרֶךָ',
            phonetic: 'Yevarekhekha Adonai veyishmerekha',
            note: 'Numbers 6:24 — First line of the Priestly Blessing.',
          },
          en: {
            text: 'The Lord bless you and keep you.',
          },
        },
      },
      {
        id: 'bh-7',
        tags: ['joshua'],
        translations: {
          yue: {
            text: '你當剛強壯膽！',
            phonetic: 'nei5 dong1 gong1 koeng4 zong3 daam2!',
          },
          'he-bib': {
            text: 'חֲזַק וֶאֱמָץ',
            textWithNiqqud: 'חֲזַק וֶאֱמָץ',
            phonetic: 'Chazak ve’ematz',
            note: 'Joshua 1:9 — Paired imperative verbs: "be strong and courageous".',
          },
          en: {
            text: 'Be strong and courageous!',
          },
        },
      },
      {
        id: 'bh-8',
        tags: ['psalms'],
        translations: {
          yue: {
            text: '因為佢嘅慈愛永遠長存。',
            phonetic: 'jan1 wai6 keoi5 ge3 ci4 oi3 wing5 jyun5 coeng4 cyun4.',
          },
          'he-bib': {
            text: 'כִּי לְעוֹלָם חַסְדּוֹ',
            textWithNiqqud: 'כִּי לְעוֹלָם חַסְדּוֹ',
            phonetic: 'Ki le’olam chasdo',
            note: 'Psalm 136 refrain — "chesed" (steadfast love / lovingkindness).',
          },
          en: {
            text: 'For His steadfast love endures forever.',
          },
        },
      },
    ],
  },
  {
    id: 'biblical-hebrew-roots',
    title: 'Biblical Hebrew: Short Roots · 聖經希伯來文詞根短句',
    subtitle: 'Cantonese ↔ Biblical Hebrew & English',
    description:
      'Bite-sized Biblical clauses designed to internalize high-frequency 3-letter Hebrew roots (שׁרשׁים).',
    supportedLanguages: ['yue', 'he-bib', 'en'],
    defaultTargetLanguage: 'he-bib',
    phrases: [
      {
        id: 'bhr-1',
        tags: ['root:דבר'],
        translations: {
          yue: {
            text: '耶和華咁樣講：',
            phonetic: 'je4 wo4 waa4 gam2 joeng6 gong2:',
          },
          'he-bib': {
            text: 'כֹּה אָמַר אֲדֹנָי',
            textWithNiqqud: 'כֹּה אָמַר אֲדֹנָי',
            phonetic: 'Koh amar Adonai',
            note: 'Prophetic messenger formula ("Thus says the Lord").',
          },
          en: {
            text: 'Thus says the Lord.',
          },
        },
      },
      {
        id: 'bhr-2',
        tags: ['root:הלך'],
        translations: {
          yue: {
            text: '喺我面前行，作完全人。',
            phonetic: 'hai2 ngo5 min6 cin4 haang4, zok3 jyun4 cyun4 jan4.',
          },
          'he-bib': {
            text: 'הִתְהַלֵּךְ לְפָנַי וֶהְיֵה תָמִים',
            textWithNiqqud: 'הִתְהַלֵּךְ לְפָנַי וֶהְיֵה תָמִים',
            phonetic: 'Hithallekh lefanai vehyeh tamim',
            note: 'Genesis 17:1 — Hitpael imperative of ה-ל-ך (walk before me).',
          },
          en: {
            text: 'Walk before me, and be blameless.',
          },
        },
      },
      {
        id: 'bhr-3',
        tags: ['root:שׁמר'],
        translations: {
          yue: {
            text: '神係好嘅，美善嘅。',
            phonetic: 'san4 hai6 hou2 ge3, mei5 sin6 ge3.',
          },
          'he-bib': {
            text: 'הוֹדוּ לַאדֹנָי כִּי טוֹב',
            textWithNiqqud: 'הוֹדוּ לַאדֹנָי כִּי־טוֹב',
            phonetic: 'Hodu l’Adonai ki tov',
            note: 'Psalm 118:1 — "Give thanks to the Lord, for He is good."',
          },
          en: {
            text: 'Give thanks to the Lord, for He is good.',
          },
        },
      },
      {
        id: 'bhr-4',
        tags: ['root:אהב'],
        translations: {
          yue: {
            text: '你要愛鄰舍如同自己。',
            phonetic: 'nei5 jiu3 oi3 leon4 se3 jyu4 tung4 zi6 gei2.',
          },
          'he-bib': {
            text: 'וְאָהַבְתָּ לְרֵעֲךָ כָּמוֹךָ',
            textWithNiqqud: 'וְאָהַבְתָּ לְרֵעֲךָ כָּמוֹךָ',
            phonetic: 'Ve’ahavta lere’akha kamokha',
            note: 'Leviticus 19:18 — Root א-ה-ב (love).',
          },
          en: {
            text: 'You shall love your neighbor as yourself.',
          },
        },
      },
      {
        id: 'bhr-5',
        tags: ['root:ידע'],
        translations: {
          yue: {
            text: '你哋要休息，要知道我係神。',
            phonetic: 'nei5 dei6 jiu3 jau1 sik1, jiu3 zi1 dou3 ngo5 hai6 san4.',
          },
          'he-bib': {
            text: 'הַרְפּוּ וּדְעוּ כִּי אָנֹכִי אֱלֹהִים',
            textWithNiqqud: 'הַרְפּוּ וּדְעוּ כִּי־אָנֹכִי אֱלֹהִים',
            phonetic: 'Harpu u’de’u ki anokhi Elohim',
            note: 'Psalm 46:11 — "anokhi" is the longer Biblical form of "I".',
          },
          en: {
            text: 'Be still, and know that I am God.',
          },
        },
      },
      {
        id: 'bhr-6',
        tags: ['root:שׁלם'],
        translations: {
          yue: {
            text: '願平安臨到你哋！',
            phonetic: 'jyun6 ping4 on1 lam4 dou3 nei5 dei6!',
          },
          'he-bib': {
            text: 'שָׁלוֹם עֲלֵיכֶם',
            textWithNiqqud: 'שָׁלוֹם עֲלֵיכֶם',
            phonetic: 'Shalom aleikhem',
            note: 'Traditional greeting of peace ("Peace be upon you").',
          },
          en: {
            text: 'Peace be upon you!',
          },
        },
      },
    ],
  },
];
