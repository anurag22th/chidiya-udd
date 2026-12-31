// What the admin's device does: start the game, call words, judge them.
import { update } from 'firebase/database';
import { serverNow } from '../net/clock';
import { roomRef, type Room, type Round } from '../net/room';
import { FLYING_CUTOFF_MS, judge, NON_FLYING_WATCH_MS, outcome, pickNewAdmin } from './rules';
import type { Word } from './words';

/** Extra wait for lift reports still travelling over a slow connection. */
const REPORT_GRACE_MS = 1500;

export const aliveIds = (room: Room) =>
  Object.entries(room.players ?? {}).filter(([, p]) => !p.outAt).map(([id]) => id);

export function startGame(code: string, room: Room) {
  const changes: Record<string, unknown> = {
    'meta/status': 'playing',
    'meta/startedAt': serverNow(),
    'meta/endedAt': null,
    'meta/winner': null,
    round: null,
  };
  for (const id of Object.keys(room.players ?? {})) changes[`players/${id}/outAt`] = null;
  return update(roomRef(code), changes);
}

export const backToLobby = (code: string) => update(roomRef(code), { 'meta/status': 'lobby', round: null });

/** A word card: everyone sees the word after a random 1 to 3 seconds. */
export function callCard(code: string, room: Room, word: Word) {
  const revealAt = serverNow() + 1000 + Math.round(Math.random() * 2000);
  const round: Round = {
    id: crypto.randomUUID(),
    alive: aliveIds(room),
    revealAt,
    validFromAt: revealAt,
    flies: word.flies,
    label: `${word.hi} · ${word.en}`,
  };
  return update(roomRef(code), { round });
}

/** How long until the current round can be judged. 0 means now. */
export function msUntilJudgeable(room: Room): number {
  const round = room.round!;
  const lifts = room.lifts?.[round.id] ?? {};
  const wait = (round.flies ? FLYING_CUTOFF_MS : NON_FLYING_WATCH_MS) + REPORT_GRACE_MS;
  // Once everyone has lifted on a flying word there is nothing left to wait for.
  if (round.flies && serverNow() >= round.revealAt! && round.alive.every((id) => lifts[id] !== undefined)) return 0;
  return Math.max(0, round.revealAt! + wait - serverNow());
}

export function judgeRound(code: string, room: Room) {
  const round = room.round!;
  const removed = judge(
    { flies: round.flies!, alive: round.alive, revealAt: round.revealAt!, validFromAt: round.validFromAt! },
    room.lifts?.[round.id] ?? {},
    (id) => !!room.players?.[id]?.online,
  );

  const changes: Record<string, unknown> = { 'round/done': true, 'round/removed': removed };
  for (const id of removed) changes[`players/${id}/outAt`] = round.revealAt;

  const result = outcome(round.alive.filter((id) => !removed.includes(id)));
  if (result.status !== 'ongoing') {
    changes['meta/status'] = 'ended';
    changes['meta/endedAt'] = serverNow();
    changes['meta/winner'] = result.status === 'won' ? result.winner : null;
  }

  if (removed.includes(room.meta.adminId)) {
    const online = Object.entries(room.players ?? {}).filter(([, p]) => p.online).map(([id]) => id);
    const next = pickNewAdmin(online, room.meta.adminId);
    if (next) changes['meta/adminId'] = next;
  }
  // One write, so the admin handover and the eliminations land together.
  return update(roomRef(code), changes);
}

export function undoRound(code: string, room: Room) {
  const changes: Record<string, unknown> = {
    'meta/status': 'playing',
    'meta/endedAt': null,
    'meta/winner': null,
    round: null,
  };
  for (const id of room.round?.removed ?? []) changes[`players/${id}/outAt`] = null;
  return update(roomRef(code), changes);
}

/** The admin ends the game with two or more players left: the bird flies away. */
export const endGame = (code: string) =>
  update(roomRef(code), { 'meta/status': 'ended', 'meta/endedAt': serverNow(), 'meta/winner': null, round: null });
