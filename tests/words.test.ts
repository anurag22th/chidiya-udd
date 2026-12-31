import { describe, expect, it } from 'vitest';
import { drawCards, lookup, WORDS } from '../src/game/words';

describe('lookup', () => {
  it.each([
    ['तोता उड़', 'parrot'],
    ['Tota udd!', 'parrot'],
    ['aeroplane', 'aeroplane'],
    ['पानी का जहाज़', 'ship'],
    ['हवाई जहाज़ उड़', 'aeroplane'],
    ['rail gaadi', 'train'],
    ['गाय उड़ तोता उड़', 'parrot'],
  ])('%s is %s', (heard, expected) => {
    expect(lookup(heard)?.en).toBe(expected);
  });
  it('does not match part of a word', () => {
    expect(lookup('carpet')).toBeUndefined();
  });
  it('returns nothing for unknown words', () => {
    expect(lookup('blah blah')).toBeUndefined();
  });
  it('never lists one spelling under two words', () => {
    const spellings = WORDS.flatMap((w) => [w.en, w.hi, ...w.aliases]);
    expect(spellings.filter((s, i) => spellings.indexOf(s) !== i)).toEqual([]);
  });
});

describe('cards', () => {
  it('are three different words with both kinds present', () => {
    for (let i = 0; i < 200; i++) {
      const cards = drawCards();
      expect(new Set(cards).size).toBe(3);
      expect(cards.some((c) => c.flies)).toBe(true);
      expect(cards.some((c) => !c.flies)).toBe(true);
    }
  });
});
