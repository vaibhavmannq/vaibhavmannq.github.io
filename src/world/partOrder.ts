import { STOP_IDS, type StopId } from '../journey/types';
import { COVE_SEEN_FROM } from './cove';
import { ARCH_SEEN_FROM } from './headland';

/**
 * Where each stage-B part shows (plan M2.5 Task 8): the parts the opening stop shows compile first, then the rest by
 * how many stops away they first show. s09, opening at Night: the falls joined 5.2–6.6 s after the scene showed,
 * the cave 7.4–8.4 s, because every part compiled in a fixed sequence.
 */
// (s66: only parts that still exist: the first view waits for the opening place's, and four removed ones, the cave's and
// First light's crags, would have held it to the loading screen's cap)
const EVERYWHERE = new Set<StopId>(STOP_IDS);
export const PART_STOPS: Record<string, ReadonlySet<StopId>> = {
  terrain: EVERYWHERE,
  sea: EVERYWHERE,
  dressing: EVERYWHERE,
  meadow: new Set(['golden', 'sunset', 'dusk', 'firstlight', 'sunrise', 'midnight']),
  ridge: new Set(['midnight']),
  lonetree: new Set(['midnight']),
  scrub: new Set(['sunset']),
  rimtrees: new Set(['night']),
  peaks: new Set(['midnight']),
  life: new Set(['golden', 'sunset', 'dusk', 'firstlight', 'sunrise']),
  aurora: new Set(['night', 'midnight']),
  falls: new Set(['night']),
  bowl: new Set(['night']),
  nightlife: new Set(['night']),
  cloud: new Set(['midnight']),
  arch: ARCH_SEEN_FROM,
  stacks: ARCH_SEEN_FROM, // the stacks are seen with the arch (STACKS_SEEN_FROM aliases it)
  cliffs: COVE_SEEN_FROM,
  'crags-golden': new Set(['golden']),
  'edge-dusk': new Set(['dusk']),
  'edge-sunrise': new Set(['sunrise']),
  grove: COVE_SEEN_FROM,
  lanterns: new Set(['dusk']),
  projectLanterns: new Set(['night']),
  pebbles: new Set(['golden', 'firstlight']),
  shallows: new Set(['firstlight', 'sunrise']),
  plankton: new Set(['bluehour']),
  caps: new Set(['bluehour']),
  // s63 T6: move 3's plateau, shown only on the flight into Night
  stream: new Set(['night']),
  boulders: new Set(['night']),
  'plateau-woods': new Set(['night']),
  // s63 T7: the inlet's own rocks
  'inlet-rocks': new Set(['golden', 'firstlight', 'sunrise']),
  // s67: the land on move 4's way into the inlet
  'approach-rocks': new Set(['midnight', 'beforedawn', 'firstlight', 'sunrise']),
  'approach-woods': new Set(['midnight', 'beforedawn', 'firstlight', 'sunrise']),
};

/** Pure: the order to compile and add `names`, opening at `stop`. Ties keep the given order; unknown names go last. */
export function partOrder(names: readonly string[], stop: StopId): string[] {
  const from = STOP_IDS.indexOf(stop);
  const distance = (name: string) => {
    const shows = PART_STOPS[name];
    if (!shows) return Number.POSITIVE_INFINITY;
    let d = Number.POSITIVE_INFINITY;
    for (const s of shows) d = Math.min(d, Math.abs(STOP_IDS.indexOf(s) - from));
    return d;
  };
  return names
    .map((name, i) => ({ name, i, d: distance(name) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((p) => p.name);
}

/** Pure: the stage-B parts the visitor sees at `stop` (plan M8 Task 5); the first view waits for these, capped. */
export function openingParts(...stops: StopId[]): string[] {
  return Object.entries(PART_STOPS)
    .filter(([, shows]) => stops.some((s) => shows.has(s)))
    .map(([name]) => name);
}

/** Pure: the share of `wanted` that has joined; 1 when nothing is wanted. */
export function joinedShare(joined: ReadonlySet<string>, wanted: readonly string[]): number {
  if (wanted.length === 0) return 1;
  return wanted.filter((n) => joined.has(n)).length / wanted.length;
}

/** s64 (Stage 3 §4.5): the parts not yet joined that show at `stop` (an hour the hour bar would offer). */
export function missingAt(
  names: Iterable<string>,
  joined: ReadonlySet<string> | ReadonlyMap<string, unknown>,
  stop: StopId,
): string[] {
  const out: string[] = [];
  for (const n of names) if (!joined.has(n) && PART_STOPS[n]?.has(stop)) out.push(n);
  return out;
}

/**
 * Pure (B2, s54): the parts of `names` a flight to a rest at `restStops` shows on the way (every stop up to the rest's
 * last) that have not joined yet. Go on waits for these, capped, instead of flying into a half-built place. `from`: the
 * stops of the rest the flight leaves; a part all of whose stops lie behind them is never seen again on the way.
 */
export function missingOnTheWay(
  names: Iterable<string>,
  joined: ReadonlySet<string> | ReadonlyMap<string, unknown>,
  restStops: readonly StopId[],
  from: readonly StopId[] = [],
): string[] {
  const upTo = Math.max(...restStops.map((s) => STOP_IDS.indexOf(s)));
  const since = from.length ? Math.min(...from.map((s) => STOP_IDS.indexOf(s))) : 0;
  const out: string[] = [];
  for (const n of names) {
    if (joined.has(n)) continue;
    const shows = PART_STOPS[n];
    if (!shows) continue;
    const at = [...shows].map((s) => STOP_IDS.indexOf(s));
    if (at.some((i) => i <= upTo) && at.some((i) => i >= since)) out.push(n);
  }
  return out;
}

/** The stops a visit opens at (its rest's, its link's hour), and those of the rests before and after (empty: none). */
export interface OpensAt {
  here: readonly StopId[];
  before: readonly StopId[];
  after: readonly StopId[];
}

/**
 * Pure: which of `names` are made behind the loading screen: what the opening place shows, what the first Go on would
 * wait for, and what the rest before shows (Back goes there). The others are made once the screen has gone.
 */
export function neededSoon(names: readonly string[], { here, before, after }: OpensAt): Set<string> {
  const shown = openingParts(...here, ...before);
  const ahead = after.length ? missingOnTheWay(names, new Set(), after, here) : [];
  return new Set(names.filter((n) => shown.includes(n) || ahead.includes(n)));
}
