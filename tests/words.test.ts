import { describe, expect, it } from 'vitest';
import { NO_REPEAT, pickWord, WORDS } from '../src/game/words';

describe('automatic words', () => {
  it('never repeats a recent word', () => {
    const recent: string[] = [];
    for (let i = 0; i < 500; i++) {
      const word = pickWord(recent);
      expect(recent).not.toContain(word.en);
      recent.push(word.en);
      if (recent.length > NO_REPEAT) recent.shift();
    }
  });
  it('picks both kinds', () => {
    expect(pickWord([], () => 0).flies).toBe(true);
    expect(pickWord([], () => 0.9).flies).toBe(false);
  });
  it('lists each word once', () => {
    expect(new Set(WORDS.map((w) => w.en)).size).toBe(WORDS.length);
  });
});
