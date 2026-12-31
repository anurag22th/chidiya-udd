// The rules of the game as pure functions: no network, no screen, no clock.
// Every time is in milliseconds relative to the moment the word appeared.

/** How long a lift still counts against you on a word that cannot fly. */
export const NON_FLYING_WATCH_MS = 2000;
/** Anyone still pressing this long after a flying word is out. */
export const FLYING_CUTOFF_MS = 3000;

export interface Round {
  flies: boolean;
  /** Players still in the game when the word was called. */
  alive: string[];
  /** When each player lifted. A missing entry or null means they never did. */
  lifts: Record<string, number | null | undefined>;
  /**
   * Lifting before this is a false start. 0 for a word card. Negative for a
   * spoken word: the moment the admin started speaking.
   */
  validFrom: number;
}

/** Returns the ids of the players knocked out by this round. */
export function resolveRound({ flies, alive, lifts, validFrom }: Round): string[] {
  const liftOf = (id: string) => lifts[id] ?? Infinity;
  const falseStarts = alive.filter((id) => liftOf(id) < validFrom);
  const rest = alive.filter((id) => liftOf(id) >= validFrom);

  if (!flies) {
    const lifted = rest.filter((id) => liftOf(id) <= NON_FLYING_WATCH_MS);
    return [...falseStarts, ...lifted];
  }

  const stillPressed = rest.filter((id) => liftOf(id) > FLYING_CUTOFF_MS);
  if (stillPressed.length > 0) return [...falseStarts, ...stillPressed];

  // Everyone lifted in time, so the slowest goes. With one player left after
  // false starts there is nobody to be slower than.
  if (rest.length < 2) return falseStarts;
  const slowest = Math.max(...rest.map(liftOf));
  return [...falseStarts, ...rest.filter((id) => liftOf(id) === slowest)];
}

/** Stands for "was not pressing when the word was called". */
export const NEVER_PRESSED = 0;

/**
 * Turns what the devices reported (server timestamps) into the list of players
 * knocked out. A player who vanished without reporting a lift is out as well.
 */
export function judge(
  round: { flies: boolean; alive: string[]; revealAt: number; validFromAt: number },
  liftedAt: Record<string, number>,
  online: (id: string) => boolean,
): string[] {
  const gone = round.alive.filter((id) => liftedAt[id] === undefined && !online(id));
  const lifts = Object.fromEntries(
    Object.entries(liftedAt).map(([id, at]) => [id, at - round.revealAt]),
  );
  const present = round.alive.filter((id) => !gone.includes(id));
  return [
    ...gone,
    ...resolveRound({ flies: round.flies, alive: present, lifts, validFrom: round.validFromAt - round.revealAt }),
  ];
}

export type Outcome =
  | { status: 'ongoing' }
  | { status: 'won'; winner: string }
  /** The bird flies away. */
  | { status: 'nobody' };

export function outcome(alive: string[], endedByAdmin = false): Outcome {
  if (alive.length === 1) return { status: 'won', winner: alive[0] };
  if (alive.length === 0 || endedByAdmin) return { status: 'nobody' };
  return { status: 'ongoing' };
}

export interface Standing {
  id: string;
  name: string;
  survivedMs: number;
  winner: boolean;
}

export function leaderboard(
  players: { id: string; name: string; outAt?: number | null }[],
  startedAt: number,
  endedAt: number,
  winner?: string,
): Standing[] {
  return players
    .map((p) => ({
      id: p.id,
      name: p.name,
      survivedMs: (p.outAt ?? endedAt) - startedAt,
      winner: p.id === winner,
    }))
    .sort(
      (a, b) =>
        b.survivedMs - a.survivedMs || Number(b.winner) - Number(a.winner) || a.name.localeCompare(b.name),
    );
}

/** A random person in the room, other than the current admin. */
export function pickNewAdmin(people: string[], current: string, random = Math.random): string | undefined {
  const others = people.filter((id) => id !== current);
  return others[Math.floor(random() * others.length)];
}
