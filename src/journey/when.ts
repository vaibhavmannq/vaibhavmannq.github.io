import type { FrameState } from './timeline';
import { STOP_IDS, type StopId } from './types';

/**
 * When the frame is, apart from where (s62, Stage 3 spec §4.1). `FrameState` is the place: its stop indices say where
 * the camera is and which parts are in play. `When` is the hour: the two hour presets the light blends (STOP_IDS
 * indices), the light's share of `b` and the sky photos' share. Parts that say *when* (light, sky, clouds, aurora, the
 * sound's hour bed) read it; parts that say *where* keep reading the state. With no hour in the visitor's hand it is
 * `whenOf(state)`, today's values exactly, so a frame without a drag is the frame before the split.
 *
 * The field names match `FrameState`'s so the pure per-hour helpers (`auroraWeights`, `nightWeight`, …) take either.
 */
export interface When {
  a: number;
  b: number;
  /** How far the light has turned from a's hour to b's. */
  hourWeight: number;
  /** How far b's sky photo has faded in. */
  skyWeight: number;
  /** The controls' tint share of b (s47: through a ride it follows the ride's own share, not the light's). */
  tint: number;
  /** The hour is in the visitor's hand (`?hour=`, later the dial): clocks since arrival give way to the hour. */
  held: boolean;
}

/** The last hour index (Sunrise). Hours run 0 (Golden) … 8 (Sunrise), STOP_IDS order. */
export const LAST_HOUR = STOP_IDS.length - 1;

/** Pure: today's hour for a frame (the place's own hour, blended through rides as before the split). */
export function whenOf(s: FrameState): When {
  return {
    a: s.a,
    b: s.b,
    hourWeight: s.hourWeight,
    skyWeight: s.skyWeight,
    tint: s.kind === 'flight' ? s.t : 0,
    held: false,
  };
}

/**
 * Pure: a continuous hour `h` (0 = Golden … 8 = Sunrise) as a `When`: the named hours are the integers, between two
 * the light and the sky blend linearly (the bar shapes `h` first with `softHour`, owner D104). Out of range is clamped.
 */
export function whenAt(h: number): When {
  const x = Math.min(LAST_HOUR, Math.max(0, Number.isFinite(h) ? h : 0));
  const a = Math.min(LAST_HOUR, Math.floor(x));
  const w = x - a;
  const b = w > 0 ? a + 1 : a;
  return { a, b, hourWeight: w, skyWeight: w, tint: w, held: true };
}

/** How long the light lingers near each named hour on the soft curve (0 = linear; 1 = stops dead at each). */
export const HOUR_LINGER = 0.6;

/**
 * Pure (s64, Stage 3 §4.2; owner D104 over linear): the hour the light shows for a dragged hour `h`. The named hours stay
 * where they are; between two the light turns slowly near each and quicker in the middle, so a drag rests on the
 * named looks rather than the blends. Monotonic for `linger` < 1.
 */
export function softHour(h: number, linger = HOUR_LINGER): number {
  const a = Math.floor(h);
  const x = h - a;
  return a + x - (linger * Math.sin(2 * Math.PI * x)) / (2 * Math.PI);
}

/** Pure: the continuous hour a `When` shows (a + its share of the way to b; exact for neighbouring hours). */
export function hourPos(w: Pick<When, 'a' | 'b' | 'hourWeight'>): number {
  return w.a + (w.b - w.a) * w.hourWeight;
}

/** Pure: `?hour=` as an hour 0..8: a name (`bluehour`) or a number (`3`, `3.5`); null when absent or not an hour. */
export function parseHour(v: string | null): number | null {
  if (v === null || v === '') return null;
  const named = STOP_IDS.indexOf(v as StopId);
  if (named >= 0) return named;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= LAST_HOUR ? n : null;
}

/** Pure: a per-hour value (absent hours = `fallback`) blended like the light: a's value toward b's by the light's turn. */
export function byHour(
  table: Partial<Record<StopId, number>>,
  w: Pick<When, 'a' | 'b' | 'hourWeight'>,
  fallback = 0,
): number {
  const va = table[STOP_IDS[w.a] ?? 'golden'] ?? fallback;
  const vb = table[STOP_IDS[w.b] ?? 'golden'] ?? fallback;
  return va + (vb - va) * w.hourWeight;
}

/**
 * Pure: a per-hour quantity at the hour shown (`now`), relative to the place's own hour (`own`: the frame state, whose
 * a/b/hourWeight are today's hour). Exactly 1 when the two are the same (x / x), so a part that multiplies its today
 * value by this is unchanged until the hour leaves home. 1 when the own value is 0 (nothing to scale from).
 */
export function relativeHour(
  table: Partial<Record<StopId, number>>,
  own: Pick<When, 'a' | 'b' | 'hourWeight'>,
  now: Pick<When, 'a' | 'b' | 'hourWeight'>,
  fallback = 0,
): number {
  const d = byHour(table, own, fallback);
  return d > 1e-6 ? byHour(table, now, fallback) / d : 1;
}
