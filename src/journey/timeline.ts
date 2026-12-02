import { clamp01, smoothstep } from '../shared/math';
import { STOP_IDS, type Stop, type StopId } from './types';

/**
 * The stops the camera holds at (s44, owner: "build the 4 stop version"; the world is no longer the portfolio, the moonlit
 * site stays that). `?stops=4`: Golden, Sunset, Night and Sunrise held; the other five hours still turn in the light and
 * the camera flies through their places without resting. Absent: all nine, as before.
 */
export const HELD: ReadonlySet<StopId> | null =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('stops')) === '4'
    ? new Set<StopId>(['golden', 'sunset', 'night', 'sunrise'])
    : null;
export const isHeld = (id: StopId): boolean => !HELD || HELD.has(id);
/** A flight into or out of a passed-through place gets this share of its scroll (the piece about half as long). */
export const PASS_SCREENS = 0.6;

/**
 * Rides whose light turns within part of the flight (s43b), as shares [from, to]; every other ride turns across all of
 * it. Blue hour → Night: the night (its moon, the moon's road, the aurora) is whole by 0.38 of the way, so the low run over
 * the sea flies along the moon's road toward the crater (a hand-over from one light to another shows no road while the
 * key swings). `?fp=old` the rides before s43b.
 */
export const LIGHT_SPAN: Partial<Record<string, readonly [number, number]>> =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('fp')) === 'old'
    ? {}
    : { 'bluehour>night': [0.03, 0.38] };

/** Scroll length of a stop, in screen heights (Amendment 1 §7: was 1.0). */
export const STOP_SCREENS = 1.5;

/**
 * Scroll length of a flight: longer flights get more scroll, within 2 to 6 screens. Amendment 1 §7 (D26: "never over
 * in a blink of an eye"): the night is about 41 screens, up from 21 (spec §8.1 had 0.8 + d / 900 within 1 to 2.2).
 */
export const flightScreens = (distanceM: number): number => Math.min(6, Math.max(2, 1.5 + distanceM / 400));

export type Segment =
  | { kind: 'stop'; stop: number; start: number; end: number }
  | {
      kind: 'flight';
      from: number;
      to: number;
      start: number;
      end: number /** metres, camera to camera */;
      distance: number;
    };

export interface Track {
  segments: readonly Segment[];
  /** Total scroll length in screen heights. */
  total: number;
}

/** What the scroll position means this frame. Everything visible is a function of this (spec §7 rule 1). */
export interface FrameState {
  kind: 'stop' | 'flight';
  /** Stop index the frame comes from, and goes to (equal at a stop). */
  a: number;
  b: number;
  /** 0..1 through the flight; 0.5 at a stop. */
  t: number;
  /** The camera rests at a stop: heavy settings may change, the text shows. */
  resting: boolean;
  /** How far the light has turned from a's hour to b's. */
  hourWeight: number;
  /** How far b's sky photo has faded in (spec §8.3: the middle 40 % of the flight). */
  skyWeight: number;
  /** How much of the stop's render still shows (M0: the places are stills). */
  stillWeight: number;
  /** Veil over the scene; only reduced motion uses it, to cross-fade instead of flying (spec §8.5). */
  fade: number;
  /** 0..1 through a stop's own scroll (plan M7 Task 2: a stop's walk follows it); absent in flights. */
  stopT?: number;
}

/** A flight's scroll length between two stops, screens. */
export function flightScreensBetween(stop: Stop, next: Stop): number {
  const distance = Math.hypot(next.cam[0] - stop.cam[0], next.cam[1] - stop.cam[1]);
  return flightScreens(distance) * (isHeld(stop.id) && isHeld(next.id) ? 1 : PASS_SCREENS);
}

export function buildTrack(stops: readonly Stop[]): Track {
  const segments: Segment[] = [];
  let u = 0;
  stops.forEach((stop, i) => {
    // a passed-through place has no length: the frame is never 'stop' there, the flights meet at its camera
    const hold = isHeld(stop.id) ? STOP_SCREENS : 0;
    segments.push({ kind: 'stop', stop: i, start: u, end: u + hold });
    u += hold;
    const next = stops[i + 1];
    if (!next) return;
    const distance = Math.hypot(next.cam[0] - stop.cam[0], next.cam[1] - stop.cam[1]);
    const length = flightScreensBetween(stop, next);
    segments.push({ kind: 'flight', from: i, to: i + 1, start: u, end: u + length, distance });
    u += length;
  });
  return { segments, total: u };
}

export function segmentAt(track: Track, u: number): Segment {
  const found = track.segments.find((s) => u < s.end) ?? track.segments[track.segments.length - 1];
  if (!found) throw new Error('empty track');
  return found;
}

export function frameAt(track: Track, u: number, reducedMotion: boolean): FrameState {
  const x = Math.min(track.total, Math.max(0, u));
  const s = segmentAt(track, x);
  if (s.kind === 'stop')
    return {
      kind: 'stop',
      a: s.stop,
      b: s.stop,
      t: 0.5,
      resting: true,
      hourWeight: 0,
      skyWeight: 0,
      stillWeight: 1,
      fade: 0,
      stopT: clamp01((x - s.start) / (s.end - s.start)),
    };
  const t = clamp01((x - s.start) / (s.end - s.start));
  const stillWeight = Math.max(smoothstep(0.15, 0, t), smoothstep(0.85, 1, t));
  if (reducedMotion) {
    const after = t < 0.5 ? 0 : 1;
    return {
      kind: 'flight',
      a: s.from,
      b: s.to,
      t,
      resting: false,
      hourWeight: after,
      skyWeight: after,
      stillWeight,
      fade: clamp01(1 - Math.abs(t - 0.5) / 0.15),
    };
  }
  return {
    kind: 'flight',
    a: s.from,
    b: s.to,
    t,
    resting: false,
    // The light turns through the whole flight, gently at both ends (M8.5 #3b, owner: "it should feel like time
    // shifting"). It used to hold, turn in the middle third and hold again (owner-references §17, from the game's
    // weather study); in the world that read as a jump. The sky photos dissolve with it, a little later in and earlier
    // out so the double exposure is shortest.
    ...lightWeights(t, LIGHT_SPAN[`${STOP_IDS[s.from]}>${STOP_IDS[s.to]}`] ?? [0, 1]),
    stillWeight,
    fade: 0,
  };
}

/** Pure: the light's and the sky's turn at flight share `t` for a ride whose light turns within `span`. */
export function lightWeights(t: number, span: readonly [number, number]): { hourWeight: number; skyWeight: number } {
  const [lo, hi] = span;
  const e = 0.05 * (hi - lo);
  return { hourWeight: smoothstep(lo, hi, t), skyWeight: smoothstep(lo + e, hi - e, t) };
}

/** The scroll position (screens) of a stop's middle: where links, the rail and touch snap land. */
export function stopCentre(track: Track, index: number): number {
  const s = track.segments.find((seg) => seg.kind === 'stop' && seg.stop === index);
  if (!s) throw new Error(`no stop ${index}`);
  return (s.start + s.end) / 2;
}

export function nearestStop(track: Track, u: number): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const s of track.segments) {
    if (s.kind !== 'stop' || s.end <= s.start) continue;
    const d = Math.abs((s.start + s.end) / 2 - u);
    if (d < bestDistance) {
      bestDistance = d;
      best = s.stop;
    }
  }
  return best;
}
