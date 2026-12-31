import { get, onDisconnect, onValue, ref, runTransaction, set, update } from 'firebase/database';
import { db } from '../firebase';
import { pickNewAdmin } from '../game/rules';

export interface Meta {
  adminId: string;
  status: 'lobby' | 'playing' | 'ended';
  slots: Record<string, true>;
  startedAt?: number;
  endedAt?: number;
  winner?: string | null;
}

export interface Player {
  name: string;
  seat: string;
  online?: boolean;
  holding?: boolean;
  outAt?: number | null;
}

export interface Round {
  id: string;
  alive: string[];
  /** When the word appears, in server time. */
  revealAt: number;
  flies: boolean;
  label: string;
  /** The latest words, so they are not repeated. */
  recent: string[];
  /** Filled in once judged. */
  doneAt?: number;
}

export interface Room {
  meta: Meta;
  players?: Record<string, Player>;
  round?: Round;
  lifts?: Record<string, Record<string, number>>;
}

/** No 0/O or 1/I, which are easy to confuse when read out. */
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const roomRef = (code: string, path = '') => ref(db, `rooms/${code}${path && '/' + path}`);

export async function createRoom(uid: string, name: string, size: number): Promise<string> {
  const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('');
  const slots = Object.fromEntries(Array.from({ length: size }, (_, i) => [`s${i}`, true]));
  await set(roomRef(code, 'meta'), { adminId: uid, status: 'lobby', slots });
  await joinRoom(code, uid, name);
  return code;
}

export async function joinRoom(code: string, uid: string, name: string): Promise<void> {
  const room: Room | null = (await get(roomRef(code))).val();
  if (!room?.meta) throw new Error('No room has that code.');
  if (room.players?.[uid]) return; // coming back after a refresh
  if (room.meta.status !== 'lobby') throw new Error('That game has already started.');

  const taken = Object.values(room.players ?? {}).map((p) => p.name.toLowerCase());
  if (taken.includes(name.toLowerCase())) throw new Error('Someone in that room already uses this name.');

  // The database refuses a seat that is taken, so try them one by one.
  for (const seat of Object.keys(room.meta.slots)) {
    try {
      await set(roomRef(code, `seats/${seat}`), uid);
    } catch {
      continue;
    }
    await set(roomRef(code, `players/${uid}`), { name, seat, online: true });
    return;
  }
  throw new Error('That room is full.');
}

/** Marks this player online now, and offline whenever the connection drops. */
export function keepPresence(code: string, uid: string): () => void {
  const online = roomRef(code, `players/${uid}/online`);
  const holding = roomRef(code, `players/${uid}/holding`);
  return onValue(ref(db, '.info/connected'), async (snap) => {
    if (!snap.val()) return;
    await onDisconnect(online).set(false);
    await onDisconnect(holding).set(false);
    await set(online, true);
  });
}

export const setHolding = (code: string, uid: string, holding: boolean) =>
  set(roomRef(code, `players/${uid}/holding`), holding);

export const reportLift = (code: string, roundId: string, uid: string, at: number) =>
  set(roomRef(code, `lifts/${roundId}/${uid}`), at).catch(() => {}); // only the first one counts

export const makeAdmin = (code: string, uid: string) => update(roomRef(code, 'meta'), { adminId: uid });

/** Called by everyone when the admin has vanished; only the first call wins. */
export async function replaceAdmin(code: string, room: Room): Promise<void> {
  const gone = room.meta.adminId;
  const online = Object.entries(room.players ?? {}).filter(([, p]) => p.online).map(([id]) => id);
  const next = pickNewAdmin(online, gone);
  if (!next) return;
  await runTransaction(roomRef(code, 'meta/adminId'), (current) => (current === gone ? next : undefined)).catch(() => {});
}
