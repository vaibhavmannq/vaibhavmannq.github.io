import { REST_STOPS } from './scenes';
import { STOP_IDS } from './types';
import { LAST_HOUR } from './when';

/**
 * The hour in the visitor's hand at a rest (s64, Stage 3 spec §4.2-4.5 and §4.9, task T6), as pure data: no DOM, no
 * clock. Input only stores the wanted hour (`drag`, `release`, `keyStep`, `goHome`); the frame moves the shown hour
 * once per animation frame (`stepDial`). `hourDial` knows nothing of the flight: the flight code does not change.
 *
 * Hours are STOP_IDS indices, 0 Golden … 8 Sunrise; named hours are the integers, `h` runs between them.
 */

/** Each rest's own hour: the light it shows on arrival (R4 is First light's place in Sunrise's light). */
export const OWN_HOUR: readonly number[] = REST_STOPS.map((stops) =>
  STOP_IDS.indexOf(stops[stops.length - 1] ?? 'golden'),
);

export interface HourRange {
  lo: number;
  hi: number;
}

/**
 * The hours each rest offers: one unbroken stretch holding its own hour (owner, Q2). PROVISIONAL (s64): the s62 lane's
 * "now" ranges from hour sheet v2 (`.superpowers/s62hour/hour-marks-v2.md`), cells it marked fine; the owner has not yet
 * looked at the sheet at full size and sets the real ranges; s63 changed the arch, the inlet and move 3 after the sheet.
 */
export const HOUR_RANGES: readonly HourRange[] = [
  { lo: 0, hi: 3 }, // the beach: night and later wait for the aurora's placement and the shore line (faults 1-2)
  { lo: 0, hi: 3 }, // the cove: night's day-green foliage (fault 3), midnight's moon cut (4)
  { lo: 0, hi: 4 }, // the arch: midnight's mirror (4)
  { lo: 4, hi: 8 }, // the falls: blue hour's plankton on fresh water (5), the project lanterns by day (6)
  { lo: 7, hi: 8 }, // the inlet: night's aurora edge-on and the sparkle line (1-2); two hours: no dial yet
];

/** The whole day, for the owner's review and the sheet tools (`?hr=all`). */
export const ALL_HOURS: HourRange = { lo: 0, hi: LAST_HOUR };

/** Fewer than three hours is no dial (owner, Q2). */
export function hasDial(rest: number, all = false): boolean {
  const r = all ? ALL_HOURS : HOUR_RANGES[rest];
  return !!r && r.hi - r.lo >= 2;
}

export type Release = 'stay' | 'nearest' | 'flick';

export interface Dial {
  own: number;
  lo: number;
  hi: number;
  /** The hours ready to show (skies decoded, parts joined): the drag stops at this edge (§4.5). Always holds `own`. */
  readyLo: number;
  readyHi: number;
  /** The hour shown, and its speed in hours a second. */
  h: number;
  v: number;
  /** Where the hour is going: the finger's hour while dragging, else where it settles. */
  target: number;
  /** rest: still; drag: under the finger; settle: springing to `target`; home: the ease back to `own` (Go on, Back). */
  mode: 'rest' | 'drag' | 'settle' | 'home';
  /** The ease home: where it started, its time so far and its length, seconds. */
  from: number;
  t: number;
  dur: number;
  /** The drag's first frame is still to come (its jump, a tap on the bar, is not speed). */
  fresh: boolean;
}

/** A new dial at a rest: at the own hour, only the own hour ready. */
export function dialFor(rest: number, all = false): Dial {
  const own = OWN_HOUR[rest] ?? 0;
  const r = all ? ALL_HOURS : (HOUR_RANGES[rest] ?? { lo: own, hi: own });
  return {
    own,
    lo: r.lo,
    hi: r.hi,
    readyLo: own,
    readyHi: own,
    h: own,
    v: 0,
    target: own,
    mode: 'rest',
    from: own,
    t: 0,
    dur: 0,
    fresh: false,
  };
}

const clampTo = (d: Dial, x: number) => Math.min(d.readyHi, Math.max(d.readyLo, x));

/** More hours ready: the ready span grows to [lo, hi] within the range (it never shrinks, and always holds `own`). */
export function setReady(d: Dial, lo: number, hi: number): Dial {
  const readyLo = Math.max(d.lo, Math.min(d.readyLo, lo, d.own));
  const readyHi = Math.min(d.hi, Math.max(d.readyHi, hi, d.own));
  return { ...d, readyLo, readyHi };
}

/** The finger wants hour `x` (applied at the next frame). */
export function drag(d: Dial, x: number): Dial {
  return { ...d, target: clampTo(d, x), mode: 'drag', fresh: d.mode !== 'drag', v: d.mode === 'drag' ? d.v : 0 };
}

/** How far a flick carries: the speed at release times this, seconds. */
const FLICK_S = 0.35;

/** The finger lets go: stay where let go, ease to the nearest named hour (the bar's, owner D104), or carry a flick on. */
export function release(d: Dial, how: Release): Dial {
  if (d.mode !== 'drag') return d;
  if (how === 'stay') return { ...d, mode: 'rest', v: 0, target: d.h };
  const aim = how === 'flick' ? d.h + d.v * FLICK_S : d.h;
  return { ...d, mode: 'settle', target: clampTo(d, Math.round(clampTo(d, aim))) };
}

/** Shift + ← / →: one named hour on from where the hour is going (a second press before arriving goes one further). */
export function keyStep(d: Dial, dir: 1 | -1): Dial {
  const base = d.mode === 'home' ? d.h : d.target;
  const next = dir > 0 ? Math.floor(base + 1e-6) + 1 : Math.ceil(base - 1e-6) - 1;
  return { ...d, mode: 'settle', target: clampTo(d, next) };
}

/** Go on or Back while the hour is away: ease home over at most 1 s; reduced motion jumps (under the cross-fade). */
export function goHome(d: Dial, reduced: boolean): Dial {
  if (reduced) return { ...d, h: d.own, v: 0, target: d.own, mode: 'rest' };
  const dist = Math.abs(d.h - d.own);
  if (dist < 1e-6) return { ...d, h: d.own, v: 0, target: d.own, mode: 'rest' };
  return { ...d, mode: 'home', target: d.own, from: d.h, t: 0, dur: Math.min(1, 0.3 + 0.25 * dist) };
}

/** The settle spring's rate: critically damped, ~0.6 s to within 1 % (§4.3, release b). */
const OMEGA = 10;
/** The finger's speed is smoothed over about this long, seconds. */
const V_TAU = 0.05;

/** One frame: the hour shown moves toward where it is going. Exact for any frame time (a stall cannot overshoot). */
export function stepDial(d: Dial, dt: number): Dial {
  if (!(dt > 0)) return d;
  if (d.mode === 'drag') {
    if (d.fresh) return { ...d, h: d.target, v: 0, fresh: false };
    const k = dt / (V_TAU + dt);
    return { ...d, h: d.target, v: d.v + ((d.target - d.h) / dt - d.v) * k };
  }
  if (d.mode === 'home') {
    const t = d.t + dt;
    if (t >= d.dur) return { ...d, h: d.own, v: 0, mode: 'rest', t: 0 };
    const u = t / d.dur;
    const s = u * u * u * (u * (u * 6 - 15) + 10); // smootherstep: no jerk at either end
    const ds = 30 * u * u * (u - 1) * (u - 1);
    return { ...d, h: d.from + (d.own - d.from) * s, v: ((d.own - d.from) * ds) / d.dur, t };
  }
  if (d.mode === 'settle') {
    // x(t) = (x0 + (v0 + ω x0) t) e^(-ωt), the critically damped spring's exact step
    const x0 = d.h - d.target;
    const c = d.v + OMEGA * x0;
    const e = Math.exp(-OMEGA * dt);
    const x = (x0 + c * dt) * e;
    const v = (d.v - OMEGA * c * dt) * e;
    if (Math.abs(x) < 5e-3 && Math.abs(v) < 0.05) return { ...d, h: d.target, v: 0, mode: 'rest' };
    return { ...d, h: clampTo(d, d.target + x), v };
  }
  return d;
}

/** The hour is back at the own hour and still: the frame hands back to the journey's own hour (`whenOf`). */
export function isHome(d: Dial): boolean {
  return d.mode === 'rest' && Math.abs(d.h - d.own) < 1e-6;
}
