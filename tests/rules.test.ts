import { describe, expect, it } from 'vitest';
import { judge, leaderboard, NEVER_PRESSED, outcome, pickNewAdmin, resolveRound, type Round } from '../src/game/rules';

const round = (flies: boolean, lifts: Round['lifts'], validFrom = 0) =>
  resolveRound({ flies, lifts, validFrom, alive: ['a', 'b', 'c'] }).sort();

describe('non-flying word', () => {
  it('keeps everyone who stays pressed', () => {
    expect(round(false, {})).toEqual([]);
  });
  it('removes whoever lifts within the watch time', () => {
    expect(round(false, { a: 500, b: 2000, c: 2001 })).toEqual(['a', 'b']);
  });
  it('can remove everyone at once', () => {
    expect(round(false, { a: 1, b: 2, c: 3 })).toEqual(['a', 'b', 'c']);
  });
});

describe('flying word', () => {
  it('removes only the slowest, even if quick', () => {
    expect(round(true, { a: 200, b: 260, c: 230 })).toEqual(['b']);
  });
  it('removes all who are still pressed at the cutoff, and nobody else', () => {
    expect(round(true, { a: 2900, b: null, c: 3001 })).toEqual(['b', 'c']);
  });
  it('can remove everyone', () => {
    expect(round(true, {})).toEqual(['a', 'b', 'c']);
  });
  it('removes players tied for slowest', () => {
    expect(round(true, { a: 100, b: 400, c: 400 })).toEqual(['b', 'c']);
  });
  it('ignores players who are already out', () => {
    expect(resolveRound({ flies: true, validFrom: 0, alive: ['a', 'b'], lifts: { a: 100, b: 200, c: 900 } })).toEqual(['b']);
  });
});

describe('false starts', () => {
  it('removes a lift during a card countdown, plus the slowest of the rest', () => {
    expect(round(true, { a: -100, b: 200, c: 300 })).toEqual(['a', 'c']);
  });
  it('spares the only player who did not false start', () => {
    expect(round(true, { a: -100, b: -50, c: 300 })).toEqual(['a', 'b']);
  });
  it('allows lifting early to a spoken word, after the admin starts speaking', () => {
    expect(round(true, { a: -300, b: 200, c: 100 }, -500)).toEqual(['b']);
  });
});

describe('ending', () => {
  it('declares a sole survivor the winner', () => {
    expect(outcome(['a'])).toEqual({ status: 'won', winner: 'a' });
    expect(outcome(['a'], true)).toEqual({ status: 'won', winner: 'a' });
  });
  it('lets the bird fly away when nobody is left', () => {
    expect(outcome([])).toEqual({ status: 'nobody' });
  });
  it('lets the bird fly away if the admin ends with two or more left', () => {
    expect(outcome(['a', 'b'])).toEqual({ status: 'ongoing' });
    expect(outcome(['a', 'b'], true)).toEqual({ status: 'nobody' });
  });
  it('ranks by time survived', () => {
    const board = leaderboard(
      [{ id: 'a', name: 'Asha', outAt: 3000 }, { id: 'b', name: 'Bala' }, { id: 'c', name: 'Chetan', outAt: 8000 }],
      1000, 9000, 'b',
    );
    expect(board.map((s) => [s.id, s.survivedMs, s.winner])).toEqual([
      ['b', 8000, true], ['c', 7000, false], ['a', 2000, false],
    ]);
  });
});

describe('new admin', () => {
  it('is never the current admin', () => {
    expect(pickNewAdmin(['a', 'b'], 'a', () => 0)).toBe('b');
    expect(pickNewAdmin(['a', 'b', 'c'], 'c', () => 0.99)).toBe('b');
  });
  it('is undefined when nobody else is there', () => {
    expect(pickNewAdmin(['a'], 'a')).toBeUndefined();
  });
});

describe('judging reports from devices', () => {
  const round = { flies: true, alive: ['a', 'b', 'c'], revealAt: 100_000, validFromAt: 100_000 };
  it('works from server timestamps', () => {
    expect(judge(round, { a: 100_200, b: 100_900, c: 100_300 }, () => true)).toEqual(['b']);
  });
  it('removes a player who was not pressing when the word was called', () => {
    expect(judge(round, { a: NEVER_PRESSED, b: 100_900, c: 100_300 }, () => true).sort()).toEqual(['a', 'b']);
  });
  it('removes a player who disconnected, without sparing the slowest', () => {
    expect(judge(round, { b: 100_900, c: 100_300 }, (id) => id !== 'a').sort()).toEqual(['a', 'b']);
  });
});
