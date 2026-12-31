// Each row: flies?, English, Hindi, then other spellings the recogniser or a
// player might use. Debatable birds (hen, chicken) are left out on purpose.

export interface Word {
  flies: boolean;
  en: string;
  hi: string;
  aliases: string[];
}

const row = (flies: boolean) => (en: string, hi: string, ...aliases: string[]): Word => ({ flies, en, hi, aliases });
const up = row(true);
const down = row(false);

export const WORDS: Word[] = [
  // Flies
  up('bird', 'चिड़िया', 'chidiya', 'chiriya', 'birds', 'पक्षी'),
  up('parrot', 'तोता', 'tota'),
  up('crow', 'कौआ', 'kauwa', 'kaua', 'कौवा'),
  up('pigeon', 'कबूतर', 'kabutar'),
  up('sparrow', 'गौरैया', 'gauraiya', 'goraiya'),
  up('eagle', 'बाज़', 'baaz', 'बाज', 'गरुड़'),
  up('kite bird', 'चील', 'cheel'),
  up('peacock', 'मोर', 'mor'),
  up('owl', 'उल्लू', 'ullu'),
  up('duck', 'बत्तख', 'batakh', 'बतख'),
  up('swan', 'हंस', 'hans'),
  up('crane', 'सारस', 'saras'),
  up('cuckoo', 'कोयल', 'koyal'),
  up('myna', 'मैना', 'maina'),
  up('vulture', 'गिद्ध', 'giddh'),
  up('woodpecker', 'कठफोड़वा', 'kathphodwa'),
  up('bat', 'चमगादड़', 'chamgadar'),
  up('butterfly', 'तितली', 'titli'),
  up('bee', 'मधुमक्खी', 'madhumakkhi'),
  up('fly', 'मक्खी', 'makkhi'),
  up('mosquito', 'मच्छर', 'machhar', 'machar'),
  up('dragonfly', 'ड्रैगनफ्लाई'),
  up('aeroplane', 'हवाई जहाज़', 'airplane', 'plane', 'hawai jahaz', 'हवाई जहाज', 'जहाज़'),
  up('helicopter', 'हेलीकॉप्टर', 'हेलिकॉप्टर'),
  up('rocket', 'रॉकेट'),
  up('drone', 'ड्रोन'),
  up('kite', 'पतंग', 'patang'),
  up('balloon', 'गुब्बारा', 'gubbara'),
  up('glider', 'ग्लाइडर'),
  up('parachute', 'पैराशूट'),

  // Does not fly
  down('car', 'कार', 'gaadi', 'गाड़ी'),
  down('bus', 'बस'),
  down('train', 'रेलगाड़ी', 'rail gaadi', 'ट्रेन', 'रेल'),
  down('truck', 'ट्रक'),
  down('bicycle', 'साइकिल', 'cycle'),
  down('motorbike', 'मोटरसाइकिल', 'bike', 'बाइक'),
  down('boat', 'नाव', 'naav'),
  down('ship', 'पानी का जहाज़', 'पानी का जहाज'),
  down('cow', 'गाय', 'gaay', 'gai'),
  down('buffalo', 'भैंस', 'bhains'),
  down('goat', 'बकरी', 'bakri'),
  down('dog', 'कुत्ता', 'kutta'),
  down('cat', 'बिल्ली', 'billi'),
  down('horse', 'घोड़ा', 'ghoda'),
  down('elephant', 'हाथी', 'haathi', 'hathi'),
  down('camel', 'ऊंट', 'oont', 'ऊँट'),
  down('lion', 'शेर', 'sher'),
  down('monkey', 'बंदर', 'bandar'),
  down('donkey', 'गधा', 'gadha'),
  down('rabbit', 'खरगोश', 'khargosh'),
  down('mouse', 'चूहा', 'chuha'),
  down('snake', 'सांप', 'saanp', 'साँप'),
  down('frog', 'मेंढक', 'mendhak'),
  down('fish', 'मछली', 'machli', 'machhli'),
  down('tortoise', 'कछुआ', 'kachua', 'turtle'),
  down('penguin', 'पेंगुइन'),
  down('ostrich', 'शुतुरमुर्ग', 'shuturmurg'),
  down('table', 'मेज़', 'mez', 'मेज'),
  down('chair', 'कुर्सी', 'kursi'),
  down('bed', 'पलंग', 'palang'),
  down('door', 'दरवाज़ा', 'darwaza', 'दरवाजा'),
  down('book', 'किताब', 'kitab'),
  down('pen', 'कलम', 'kalam'),
  down('phone', 'फ़ोन', 'फोन', 'mobile', 'मोबाइल'),
  down('fan', 'पंखा', 'pankha'),
  down('clock', 'घड़ी', 'ghadi'),
  down('shoe', 'जूता', 'joota', 'juta'),
  down('spoon', 'चम्मच', 'chammach'),
  down('plate', 'थाली', 'thali'),
  down('pot', 'बर्तन', 'bartan'),
  down('tree', 'पेड़', 'ped'),
  down('house', 'घर', 'ghar'),
  down('stone', 'पत्थर', 'patthar'),
  down('mango', 'आम', 'aam'),
  down('banana', 'केला', 'kela'),
  down('apple', 'सेब', 'seb'),
];

/** Lower-case, drop punctuation, and pad with spaces so whole words can be matched. */
function normalise(text: string): string {
  const words = text.normalize('NFC').toLowerCase().split(/[\s.,!?।'"-]+/).filter(Boolean);
  return ` ${words.join(' ')} `;
}

const PHRASES = WORDS.flatMap((word) =>
  [word.en, word.hi, ...word.aliases].map((spelling) => ({ phrase: normalise(spelling), word })),
)
  // Longest first, so "पानी का जहाज़" wins over "जहाज़".
  .sort((a, b) => b.phrase.length - a.phrase.length);

/**
 * Finds the word in what was heard, such as "तोता उड़". If several words were
 * said, the last one counts. Returns undefined if none is known.
 */
export function lookup(transcript: string): Word | undefined {
  let remaining = normalise(transcript);
  let best: { at: number; word: Word } | undefined;
  for (const { phrase, word } of PHRASES) {
    const at = remaining.lastIndexOf(phrase);
    if (at === -1) continue;
    if (!best || at > best.at) best = { at, word };
    // Blank out the match, keeping positions, so a shorter word inside it is ignored.
    const blank = ' ' + '_'.repeat(phrase.length - 2) + ' ';
    remaining = remaining.split(phrase).join(blank);
  }
  return best?.word;
}

/** Three random cards, always with at least one that flies and one that does not. */
export function drawCards(random = Math.random): Word[] {
  const pick = (pool: Word[]) => pool[Math.floor(random() * pool.length)];
  const cards = [pick(WORDS.filter((w) => w.flies)), pick(WORDS.filter((w) => !w.flies))];
  cards.push(pick(WORDS.filter((w) => !cards.includes(w))));
  // Shuffle, so position says nothing about whether a card flies.
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
