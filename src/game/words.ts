// Debatable birds (hen, chicken) are left out on purpose.

export interface Word {
  flies: boolean;
  en: string;
  hi: string;
}

const row = (flies: boolean) => (en: string, hi: string): Word => ({ flies, en, hi });
const up = row(true);
const down = row(false);

export const WORDS: Word[] = [
  // Flies
  up('bird', 'चिड़िया'),
  up('parrot', 'तोता'),
  up('crow', 'कौआ'),
  up('pigeon', 'कबूतर'),
  up('sparrow', 'गौरैया'),
  up('eagle', 'बाज़'),
  up('kite bird', 'चील'),
  up('peacock', 'मोर'),
  up('owl', 'उल्लू'),
  up('duck', 'बत्तख'),
  up('swan', 'हंस'),
  up('crane', 'सारस'),
  up('cuckoo', 'कोयल'),
  up('myna', 'मैना'),
  up('vulture', 'गिद्ध'),
  up('woodpecker', 'कठफोड़वा'),
  up('bat', 'चमगादड़'),
  up('butterfly', 'तितली'),
  up('bee', 'मधुमक्खी'),
  up('fly', 'मक्खी'),
  up('mosquito', 'मच्छर'),
  up('dragonfly', 'ड्रैगनफ्लाई'),
  up('aeroplane', 'हवाई जहाज़'),
  up('helicopter', 'हेलीकॉप्टर'),
  up('rocket', 'रॉकेट'),
  up('drone', 'ड्रोन'),
  up('kite', 'पतंग'),
  up('balloon', 'गुब्बारा'),
  up('glider', 'ग्लाइडर'),
  up('parachute', 'पैराशूट'),

  // Does not fly
  down('car', 'कार'),
  down('bus', 'बस'),
  down('train', 'रेलगाड़ी'),
  down('truck', 'ट्रक'),
  down('bicycle', 'साइकिल'),
  down('motorbike', 'मोटरसाइकिल'),
  down('boat', 'नाव'),
  down('ship', 'पानी का जहाज़'),
  down('cow', 'गाय'),
  down('buffalo', 'भैंस'),
  down('goat', 'बकरी'),
  down('dog', 'कुत्ता'),
  down('cat', 'बिल्ली'),
  down('horse', 'घोड़ा'),
  down('elephant', 'हाथी'),
  down('camel', 'ऊंट'),
  down('lion', 'शेर'),
  down('monkey', 'बंदर'),
  down('donkey', 'गधा'),
  down('rabbit', 'खरगोश'),
  down('mouse', 'चूहा'),
  down('snake', 'सांप'),
  down('frog', 'मेंढक'),
  down('fish', 'मछली'),
  down('tortoise', 'कछुआ'),
  down('penguin', 'पेंगुइन'),
  down('ostrich', 'शुतुरमुर्ग'),
  down('table', 'मेज़'),
  down('chair', 'कुर्सी'),
  down('bed', 'पलंग'),
  down('door', 'दरवाज़ा'),
  down('book', 'किताब'),
  down('pen', 'कलम'),
  down('phone', 'फ़ोन'),
  down('fan', 'पंखा'),
  down('clock', 'घड़ी'),
  down('shoe', 'जूता'),
  down('spoon', 'चम्मच'),
  down('plate', 'थाली'),
  down('pot', 'बर्तन'),
  down('tree', 'पेड़'),
  down('house', 'घर'),
  down('stone', 'पत्थर'),
  down('mango', 'आम'),
  down('banana', 'केला'),
  down('apple', 'सेब'),
];

/** How many of the latest words are not repeated. */
export const NO_REPEAT = 10;

/** A random word, flying or not with equal chance, skipping recent ones. */
export function pickWord(recent: string[] = [], random = Math.random): Word {
  const flies = random() < 0.5;
  const pool = WORDS.filter((w) => w.flies === flies && !recent.includes(w.en));
  return pool[Math.floor(random() * pool.length)];
}
