// What the admin's device does: start the game, call words, judge them.
import { update } from 'firebase/database';
import { serverNow } from '../net/clock';
import { roomRef, type Room, type Round } from '../net/room';
import { judge, outcome, pickNewAdmin, WINDOW_MS } from './rules';
import { NO_REPEAT, pickWord } from './words';

/** Longest wait for a report from a slow connection, after the window closes. */
const REPORT_GRACE_MS = 2000;
/** A word appears after a random wait in this range, so it cannot be anticipated. */
const LEAD_MIN_MS = 500;
const LEAD_MAX_MS = 900;
/** How long players get to press again before the next word comes regardless. */
export const PRESS_AGAIN_MS = 3000;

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

/** The app picks a word and shows it to everyone a moment from now. */
export function callWord(code: string, room: Room) {
  const recent = room.round?.recent ?? [];
  const word = pickWord(recent);
  const round: Round = {
    id: crypto.randomUUID(),
    alive: aliveIds(room),
    revealAt: serverNow() + LEAD_MIN_MS + Math.round(Math.random() * (LEAD_MAX_MS - LEAD_MIN_MS)),
    flies: word.flies,
    label: `${word.hi} · ${word.en}`,
    recent: [...recent, word.en].slice(-NO_REPEAT),
  };
  return update(roomRef(code), { round });
}

/** How long until the current round can be judged. 0 means now. */
export function msUntilJudgeable(room: Room): number {
  const round = room.round!;
  const lifts = room.lifts?.[round.id] ?? {};
  const allReported = round.alive.every((id) => lifts[id] !== undefined || !room.players?.[id]?.online);
  const until = round.revealAt + (allReported ? 0 : WINDOW_MS + REPORT_GRACE_MS);
  return Math.max(0, until - serverNow());
}

export function judgeRound(code: string, room: Room) {
  const round = room.round!;
  const removed = judge(
    round,
    room.lifts?.[round.id] ?? {},
    (id) => !!room.players?.[id]?.online,
  );

  const changes: Record<string, unknown> = { 'round/doneAt': serverNow() };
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

/** The admin ends the game with two or more players left: the bird flies away. */
export const endGame = (code: string) =>
  update(roomRef(code), { 'meta/status': 'ended', 'meta/endedAt': serverNow(), 'meta/winner': null, round: null });
