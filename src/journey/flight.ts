/**
 * The flight (spec 2026-12-06-coast-one-flight-design.md, D78): Coast is one carried shot in the grammar of the owner's
 * FPV reels. Time, not scroll, moves the camera along a spline of authored keys (flightPath.ts) whose height follows
 * the ground; it looks a little ahead like a chase camera, banks into turns, and can be steered a few metres, slowed
 * to a quarter (hold) or paused. The world (light, sets, sound) follows the journey position `u` laid along the path.
 * Coast axes: x east, y north, z up (metres). Grown from the test flights (D77, testFlight.ts).
 */

import { smootherstep } from '../shared/math';
import type { Pose } from './camera';
import { fovFor } from './camera';
import { toThree, type Vec3 } from './types';
import { cruiseAt, taperWidths, WIND_DEFAULTS, type WindOpts, type WindState, windState, windStep } from './wind';

export type HeightAt = (x: number, y: number) => number;

/** A point the flight passes: where, how high (above the ground, or at least this high), how fast, and where on the
 * journey the world is (`at`: a stop id, or `from>to@t` for a ride). */
export interface Key {
  x: number;
  y: number;
  /** metres over the ground (over the sea: over the water) */
  agl: number;
  /** a floor, metres above sea level */
  minZ?: number;
  /** m/s */
  v: number;
  at: string;
  /** the wind's corridor here: metres either side of the path (spec 2026-12-10 §2.2), interpolated between keys like
   * `agl`; unset = `WIND_DEFAULTS.width` */
  w?: number;
  /** a rest (vision D79/D80): the flight stops here until the viewer goes on, looking along this view */
  rest?: RestView;
}

/** Where a rest looks: the stop's yaw, pitch (degrees) and lens (mm); `blend`: metres over which the gaze turns to it
 * on the way in (and back to the path on the way out), default 30. */
export interface RestView {
  yaw: number;
  pitch: number;
  lens: number;
  blend?: number;
  /** metres over which the gaze turns back to the path on the way out, if not `blend` (s49) */
  blendOut?: number;
}

export interface Table {
  /** metres between samples */
  step: number;
  pos: Vec3[];
  v: number[];
  u: number[];
  length: number;
  /** where each key lies along the table, metres */
  keyS: number[];
  /** where the rests lie, metres, in order (no rest keys: both ends) */
  rests: number[];
  /** each rest's view (undefined: the path's own direction) */
  views: (RestView | undefined)[];
  /** the wind's corridor at each sample, metres either side of the path, tapered (`taperWidths`) */
  width: number[];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Centripetal Catmull-Rom through the keys' (x, y); returns points with the key index and share each lies at. */
function spline(keys: readonly Key[], perSeg = 64): { x: number; y: number; k: number; f: number }[] {
  const out: { x: number; y: number; k: number; f: number }[] = [];
  const P = (i: number) => keys[Math.max(0, Math.min(keys.length - 1, i))] as Key;
  for (let i = 0; i < keys.length - 1; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    const d = (a: Key, b: Key) => Math.max(1e-3, Math.hypot(b.x - a.x, b.y - a.y) ** 0.5);
    const t0 = 0;
    const t1 = t0 + d(p0, p1);
    const t2 = t1 + d(p1, p2);
    const t3 = t2 + d(p2, p3);
    for (let s = 0; s < perSeg; s++) {
      const t = t1 + ((t2 - t1) * s) / perSeg;
      const c = (a: number, b: number, c_: number, dd: number) => {
        const a1 = ((t1 - t) / (t1 - t0)) * a + ((t - t0) / (t1 - t0)) * b;
        const a2 = ((t2 - t) / (t2 - t1)) * b + ((t - t1) / (t2 - t1)) * c_;
        const a3 = ((t3 - t) / (t3 - t2)) * c_ + ((t - t2) / (t3 - t2)) * dd;
        const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
        const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
        return ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
      };
      out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y), k: i, f: s / perSeg });
    }
  }
  const last = P(keys.length - 1);
  out.push({ x: last.x, y: last.y, k: keys.length - 2, f: 1 });
  return out;
}

/**
 * Pure: the path as an even table (one sample per `step` metres): position with the height worked out from the ground
 * (the highest of three points across the path, so a bank never clips a slope), smoothed so the camera glides over
 * bumps instead of copying them; speed and journey position along it. `uOf` turns a key's `at` into a journey position.
 */
/**
 * How the light runs between two keys (s47, owner: the hours must change seamlessly): `g` maps a journey position to
 * the light travelled so far with the stops' plateaus taken out, `inv` back. Without it the light lerps in journey
 * position and holds on every stop it passes (the sky stood still, then jumped).
 */
export interface LightFlow {
  g(u: number): number;
  inv(x: number): number;
}

/** s47 (owner: "sudden fast then abrupt slow, no transition"): the speed never changes faster than this (m/s²) */
export const ACCEL = 40;
/** and is then eased over this many seconds of flight, so the change itself comes on and goes softly */
export const EASE_S = 1.2;
/** the height is smoothed over this many seconds of flight each way */
export const Z_EASE_S = 1.0;

export function buildTable(
  keys: readonly Key[],
  heightAt: HeightAt,
  uOf: (at: string) => number,
  step = 0.5,
  flow?: LightFlow,
  wind: WindOpts = WIND_DEFAULTS,
): Table {
  const raw = spline(keys);
  // resample evenly by length
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1] as { x: number; y: number };
    const b = raw[i] as { x: number; y: number };
    cum.push((cum[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[cum.length - 1] as number;
  const n = Math.max(2, Math.floor(length / step) + 1);
  const xs: number[] = [];
  const ys: number[] = [];
  const floor: number[] = [];
  const want: number[] = [];
  const v: number[] = [];
  const u: number[] = [];
  const width: number[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(length, i * step);
    while (j < raw.length - 2 && (cum[j + 1] as number) < s) j++;
    const a = raw[j] as { x: number; y: number; k: number; f: number };
    const b = raw[j + 1] as { x: number; y: number; k: number; f: number };
    const w = (s - (cum[j] as number)) / Math.max(1e-6, (cum[j + 1] as number) - (cum[j] as number)) || 0;
    const x = lerp(a.x, b.x, w);
    const y = lerp(a.y, b.y, w);
    const k = a.k;
    const f = b.k === a.k ? lerp(a.f, b.f, w) : lerp(a.f, 1, w);
    const k0 = keys[k] as Key;
    const k1 = keys[Math.min(keys.length - 1, k + 1)] as Key;
    // linear between keys, rounded by the smoothing below (s47: an eased step made each key a flat stair and the span
    // between it steep: the owner's "bumps")
    const e = f;
    // across the path: the ground under both shoulders
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [-dy / l, dx / l];
    const ground = Math.max(
      0,
      heightAt(x, y),
      heightAt(x + nx * 1.5, y + ny * 1.5),
      heightAt(x - nx * 1.5, y - ny * 1.5),
    );
    xs.push(x);
    ys.push(y);
    floor.push(ground + 0.45);
    want.push(Math.max(ground + lerp(k0.agl, k1.agl, e), lerp(k0.minZ ?? -1e9, k1.minZ ?? -1e9, e)));
    v.push(lerp(k0.v, k1.v, e));
    width.push(lerp(k0.w ?? wind.width, k1.w ?? wind.width, e));
    const u0 = uOf(k0.at);
    const u1 = uOf(k1.at);
    u.push(flow ? flow.inv(lerp(flow.g(u0), flow.g(u1), f)) : lerp(u0, u1, f));
  }
  // the speed: no faster change than ACCEL either way, braking into a rest as `decelAt` eases it (the engine's own
  // brake, so the two never hand over with a jolt), then eased over ~EASE_S of flight at the local speed
  const restAt: number[] = [];
  raw.forEach((p, j) => {
    if (p.f === 0 && keys[p.k]?.rest) restAt.push(cum[j] as number);
  });
  if (keys[keys.length - 1]?.rest) restAt.push(length);
  // the table stops at each rest and leaves it along `decelAt`, as the engine's own brake does, so the two never hand
  // over with a jolt (s47: the rest keys' speed held to the last metres, then the brake took over)
  const restIdx = restAt.map((r) => Math.min(n - 1, Math.round(r / step)));
  for (const i of restIdx) v[i] = 0;
  let prev = Number.NEGATIVE_INFINITY;
  for (let i = 1, k = 0; i < n; i++) {
    while (k < restIdx.length && (restIdx[k] as number) <= i - 1) prev = (restIdx[k++] as number) * step;
    const a = Math.min(ACCEL, decelAt(i * step - prev));
    v[i] = Math.min(v[i] as number, Math.sqrt((v[i - 1] as number) ** 2 + 2 * a * step));
  }
  let nextR = Number.POSITIVE_INFINITY;
  for (let i = n - 2, k = restIdx.length - 1; i >= 0; i--) {
    while (k >= 0 && (restIdx[k] as number) >= i + 1) nextR = (restIdx[k--] as number) * step;
    const a = Math.min(ACCEL, decelAt(nextR - i * step));
    v[i] = Math.min(v[i] as number, Math.sqrt((v[i + 1] as number) ** 2 + 2 * a * step));
  }
  const vPre = v.slice();
  const pre = [0];
  for (let i = 0; i < n; i++) pre.push((pre[i] as number) + (vPre[i] as number));
  // the window never reaches more than half way to a rest: across it, the stop's own ramp averaged in braked harder
  // than BRAKE in the last metres (s47: 10.8 m/s² at 6 m)
  for (let i = 0, k = 0; i < n; i++) {
    while (k < restIdx.length - 1 && (restIdx[k] as number) < i) k++;
    const near = Math.min(
      ...[restIdx[k - 1], restIdx[k]].filter((j) => j !== undefined).map((j) => Math.abs(i - (j as number))),
    );
    const r = Math.min(Math.round(((vPre[i] as number) * EASE_S) / 2 / step), Math.floor(near / 2));
    // the rest itself takes its neighbour's speed: at 0 the flight could never leave it (the engine's brake still stops
    // it there, and its launch cap still starts it gently)
    if (near === 0) {
      v[i] = vPre[i + 1 < n ? i + 1 : i - 1] as number;
      continue;
    }
    const lo = Math.max(0, i - r);
    const hi = Math.min(n - 1, i + r);
    v[i] = ((pre[hi + 1] as number) - (pre[lo] as number)) / (hi - lo + 1);
  }
  // smooth the height over ~Z_EASE_S of flight each way (at least 8 m): a glide, not a copy of every bump (s47: 8 m
  // alone was 0.04 s at 200 m/s, a jolt). The floor is smoothed the same way after spreading each high point over the
  // window (its running max), so it is still never broken and the camera rises before an edge, not at it.
  const radius = v.map((vi) => Math.max(Math.round(8 / step), Math.round((vi * Z_EASE_S) / step)));
  const tri = (src: number[], i: number, r: number) => {
    let sum = 0;
    let wsum = 0;
    for (let k = -r; k <= r; k++) {
      const wk = 1 - Math.abs(k) / (r + 1);
      sum += (src[Math.max(0, Math.min(n - 1, i + k))] as number) * wk;
      wsum += wk;
    }
    return sum / wsum;
  };
  const spread = floor.map((_, i) => {
    const r = radius[i] as number;
    let m = Number.NEGATIVE_INFINITY;
    for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) m = Math.max(m, floor[k] as number);
    return m;
  });
  const rough = want.map((_, i) => Math.max(tri(want, i, radius[i] as number), tri(spread, i, radius[i] as number)));
  // and once more over a third of the window, to round the corner where the two meet
  const z = rough.map((_, i) =>
    Math.max(floor[i] as number, tri(rough, i, Math.max(2, Math.round((radius[i] as number) / 3)))),
  );
  const keyS: number[] = [];
  raw.forEach((p, j) => {
    if (p.f === 0) keyS[p.k] = cum[j] as number;
  });
  keyS[keys.length - 1] = length;
  const restKeys = keys.map((k, i) => (k.rest ? i : -1)).filter((i) => i >= 0);
  // at a rest the light is the stop's own (a flow maps a stop's centre to its plateau's edge)
  if (flow)
    for (const i of restKeys) {
      const at = Math.round((keyS[i] as number) / step);
      if (at >= 0 && at < n) u[at] = uOf((keys[i] as Key).at);
    }
  const rests = restKeys.length ? restKeys.map((i) => keyS[i] as number) : [0, length];
  const views = restKeys.length ? restKeys.map((i) => keys[i]?.rest) : [undefined, undefined];
  return {
    step,
    pos: xs.map((x, i) => [x, ys[i] as number, z[i] as number] as Vec3),
    v,
    u,
    length,
    keyS,
    rests,
    views,
    width: taperWidths(width, v, step, wind),
  };
}

/** Pure: the narrowest the corridor gets from `s` over the next `look` metres (the wind aims inside it, so a narrowing
 * ahead leads the camera in before it arrives instead of clamping it there). */
export function widthAhead(t: Table, s: number, look: number): number {
  const i0 = Math.max(0, Math.min(t.width.length - 1, Math.floor(s / t.step)));
  const i1 = Math.min(t.width.length - 1, Math.ceil((s + Math.max(0, look)) / t.step));
  // every 2 m is enough (a taper never moves faster than latMax / v per metre)
  const stride = Math.max(1, Math.round(2 / t.step));
  let m = t.width[i0] as number;
  for (let i = i0; i <= i1; i += stride) m = Math.min(m, t.width[i] as number);
  return Math.min(m, t.width[i1] as number);
}

/** Pure: the table at distance `s` (clamped), linearly between samples. */
export function sampleTable(t: Table, s: number): { pos: Vec3; v: number; u: number } {
  const f = Math.max(0, Math.min(t.pos.length - 1, s / t.step));
  const i = Math.min(t.pos.length - 2, Math.floor(f));
  const w = f - i;
  const a = t.pos[i] as Vec3;
  const b = t.pos[i + 1] as Vec3;
  return {
    pos: [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)],
    v: lerp(t.v[i] as number, t.v[i + 1] as number, w),
    u: lerp(t.u[i] as number, t.u[i + 1] as number, w),
  };
}

const deg = (r: number) => (r * 180) / Math.PI;
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

export type Phase = 'resting' | 'moving' | 'paused' | 'fading' | 'done';

export interface FlightFrame {
  u: number;
  pose: Pose;
  /** 0..1, the cloud veil of a Back or Fly again fade */
  veil: number;
  phase: Phase;
  /** metres along the path */
  s: number;
  /** m/s */
  v: number;
  /** the rest the flight is at, or the one it left */
  rest: number;
  /** the wind this frame: offset across the path (m, + right), how much it holds the camera (0..1); null off it */
  wind: { d: number; w: number } | null;
}

/** Spec §3: the bank's cap, degrees. */
export const ROLL_CAP = 15;
/** m/s²: how hard a move brakes into its rest (a drone settling, not a car stopping) */
export const BRAKE = 8;
/** seconds: Back's veil closing, and opening again on the rest */
export const FADE_IN = 0.45;
export const FADE_OUT = 0.6;
/** seconds: reduced motion's cross-fade to the next rest (vision: "the moves become cross-fades"), calmer than Back */
export const CROSS_IN = 0.8;
export const CROSS_OUT = 1.1;
/** metres before a rest where the settle at BRAKE begins; beyond it the cap rises at ACCEL (s47: it rose by a metre
 * per metre, so a fast crossing met it at ~50 m/s² of braking, the owner's "abrupt slow") */
export const SETTLE = 90;
/** seconds a move takes to ease in from a standstill (then the departure cap, `brakeCap` mirrored, leads) */
export const LAUNCH = 0.8;

/** m/s²: the braking `d` metres before a rest: BRAKE over the last SETTLE / 3 m, rising smoothly to ACCEL by
 * SETTLE × 2 (s47: it jumped from ACCEL to BRAKE at SETTLE, a jolt the owner felt as "sudden stops") */
export function decelAt(d: number): number {
  return BRAKE + (ACCEL - BRAKE) * smootherstep((d - SETTLE / 3) / (SETTLE * 2 - SETTLE / 3));
}
const CAP_STEP = 0.25;
const CAP_N = Math.ceil((SETTLE * 2) / CAP_STEP) + 1;
/** v² at each CAP_STEP before a rest under `decelAt` */
const CAP_V2 = (() => {
  const out = new Float64Array(CAP_N);
  for (let i = 1; i < CAP_N; i++) out[i] = (out[i - 1] as number) + 2 * decelAt((i - 0.5) * CAP_STEP) * CAP_STEP;
  return out;
})();
/** Pure: the fastest the flight may go `d` metres before a rest and still stop on it, braking as `decelAt`. */
export function brakeCap(d: number): number {
  const x = Math.max(0, d) / CAP_STEP;
  if (x >= CAP_N - 1) return Math.sqrt((CAP_V2[CAP_N - 1] as number) + 2 * ACCEL * (d - (CAP_N - 1) * CAP_STEP));
  const i = Math.floor(x);
  const w = x - i;
  return Math.sqrt((CAP_V2[i] as number) * (1 - w) + (CAP_V2[i + 1] as number) * w);
}

/**
 * The flight's clock and state (vision D79/D80): it rests at a rest until `goOn`, then flies one move to the next rest
 * and brakes onto it; `back` fades through the veil to the rest before (or the one a move left), `pause` stops a move
 * within ~0.3 s. `step` runs once per frame.
 */
export interface FlightOpts {
  /** the wind (north star §4.1): steer across the path and over the ground in every move */
  wind?: {
    opts: WindOpts;
    ground: HeightAt;
    /** the floor over solid things at (s, d) (journey/clear.ts), metres above sea level; −Infinity where none */
    obstacle?: (s: number, d: number) => number;
  };
}

export function createFlight(table: Table, fopts: FlightOpts = {}) {
  const rests = table.rests;
  const last = rests.length - 1;
  let phase: Phase = 'resting';
  let at = 0;
  let s = rests[0] as number;
  let pace = 1;
  let run = 0;
  let launched = 0;
  let yawS = Number.NaN;
  let pitchS = 0;
  let lensS = Number.NaN;
  /** the gaze's first smoothing stage */
  let yawM = Number.NaN;
  let pitchM = 0;
  let lensM = Number.NaN;
  let roll = 0;
  /** the bank's first smoothing stage */
  let rollM = 0;
  let steerX = 0;
  let steerY = 0;
  let lastYaw = Number.NaN;
  const wind = fopts.wind;
  let ws: WindState | null = null;
  let windV = 0;
  let lastWd = 0;
  let lastWz = Number.NaN;
  let windLean = 0;
  let windPitch = 0;
  let windRoll = 0;
  /** tools only: the wind's offset held at a pose (`holdAt`) */
  let pin: { d: number; h: number } | null = null;
  let fade: { t: number; to: number; jumped: boolean; fin: number; fout: number } | null = null;
  /** counts the fades begun (the page asks for the place a new fade goes to, and may hold the veil until it is there) */
  let fadeId = 0;
  /** the veil stays closed on the new rest while held */
  let held = false;
  const land = (i: number) => {
    at = Math.max(0, Math.min(last, i));
    s = rests[at] as number;
    phase = 'resting';
    run = 0;
    yawS = Number.NaN;
    lensS = Number.NaN;
    yawM = Number.NaN;
    lastYaw = Number.NaN;
    roll = 0;
    rollM = 0;
  };
  const fadeTo = (i: number, fin = FADE_IN, fout = FADE_OUT) => {
    phase = 'fading';
    fade = { t: 0, to: i, jumped: false, fin, fout };
    fadeId++;
    held = false;
  };
  return {
    get phase() {
      return phase;
    },
    get rest() {
      return at;
    },
    get rests() {
      return rests.length;
    },
    /** at a rest: fly on to the next (or, at the last, end); false if it cannot now */
    goOn(): boolean {
      if (phase !== 'resting') return false;
      pin = null;
      if (at >= last) {
        phase = 'done';
        return true;
      }
      phase = 'moving';
      launched = 0;
      run = 1;
      return true;
    },
    /** reduced motion: at a rest, cross-fade through the veil to the next one; false at the last rest or not resting */
    crossOn(): boolean {
      if (phase !== 'resting' || at >= last) return false;
      fadeTo(at + 1, CROSS_IN, CROSS_OUT);
      return true;
    },
    /** a new fade's number (see `fadeTarget`) */
    get fadeId() {
      return fadeId;
    },
    /** the rest the fade under way goes to, or null */
    get fadeTarget(): number | null {
      return fade ? fade.to : null;
    },
    /** keep the veil closed on the new rest (its place still loading) until `release` */
    hold() {
      if (fade) held = true;
    },
    release() {
      held = false;
    },
    /** back to the rest before (at a rest), or to the rest a move left; false if there is none */
    back(): boolean {
      if (phase === 'moving' || phase === 'paused') fadeTo(at);
      else if (phase === 'done') fadeTo(at);
      else if (phase === 'resting' && at > 0) fadeTo(at - 1);
      else return false;
      return true;
    },
    pause() {
      if (phase === 'moving') phase = 'paused';
    },
    resume() {
      if (phase !== 'paused') return;
      pin = null;
      phase = 'moving';
      launched = 0;
      run = 1;
    },
    togglePause() {
      if (phase === 'moving') this.pause();
      else this.resume();
    },
    /** Fly again: fades back to the first rest */
    restart() {
      fadeTo(0);
    },
    /** tools only (shots): hold the flight paused at `to` metres, in the move that contains it; with `off`, the wind's
     * offset there (metres across, + right; metres over the ground) as a visitor steering would hold it */
    holdAt(to: number, off?: { d?: number; h?: number }) {
      fade = null;
      pin = off ? { d: off.d ?? 0, h: off.h ?? ((wind?.opts.hMin ?? 3) + (wind?.opts.hMax ?? 9)) / 2 } : null;
      s = Math.max(0, Math.min(table.length, to));
      at = Math.max(
        0,
        rests.findLastIndex((r) => r <= s + 1e-6),
      );
      if (at >= last) at = last - 1;
      phase = 'paused';
      run = 0;
      yawS = Number.NaN;
      lensS = Number.NaN;
      yawM = Number.NaN;
      lastYaw = Number.NaN;
    },
    /** straight to rest `i`, no fade (shots, `?rest=`) */
    jumpTo(i: number) {
      fade = null;
      pin = null;
      land(i);
    },
    /** `steer`: −1..1 each (pointer or tilt); `holding`: slow to a quarter. */
    step(dtS: number, steer: [number, number], holding: boolean, aspect: number, timeS: number): FlightFrame {
      // a hidden tab or a slow device: never more than a tenth of a second per step (Review Focus 1, 4)
      const dt = Math.min(0.1, Math.max(0, dtS));
      let veil = 0;
      if (fade) {
        fade.t += dt;
        if (!fade.jumped && fade.t >= fade.fin) {
          fade.jumped = true;
          land(fade.to);
          phase = 'fading';
        }
        // held: the veil waits, closed, on the new rest
        if (fade.jumped && held) fade.t = fade.fin;
        veil = fade.jumped
          ? 1 - smootherstep(Math.min(1, (fade.t - fade.fin) / fade.fout))
          : smootherstep(fade.t / fade.fin);
        if (fade.t >= fade.fin + fade.fout) {
          fade = null;
          phase = 'resting';
          veil = 0;
        }
      }
      const here = sampleTable(table, s);
      // the wind steers this move (holding gusts instead of slowing)
      const windOn = !!wind && at < last && phase !== 'resting' && phase !== 'done';
      if (windOn && !ws && wind) {
        ws = windState(wind.opts);
        lastWz = Number.NaN;
      }
      if (!windOn) ws = null;
      // speed: eased in at launch, a quarter while held, ~0.3 s to a stop when paused (or fading), braking onto the rest
      if (phase === 'moving') launched = Math.min(1, launched + dt / LAUNCH);
      pace += ((holding && !windOn ? 0.25 : 1) - pace) * (1 - Math.exp(-3 * dt));
      const going = phase === 'moving' || (phase === 'fading' && !fade?.jumped) || phase === 'paused';
      run = phase === 'moving' ? run + (1 - run) * (1 - Math.exp(-10 * dt)) : run * Math.exp(-10 * dt);
      if (run < 0.01 && phase !== 'moving') run = 0;
      const next = rests[Math.min(last, at + 1)] as number;
      let v = 0;
      if (going && at < last) {
        // leaving a rest mirrors arriving (s47: a time ramp ended with a jolt): as gentle off the rest as onto it
        const off = brakeCap(s - (rests[at] as number) + 0.5);
        v = Math.min(ws ? windV : here.v * pace, brakeCap(next - s), off) * smootherstep(launched) * run;
        s = Math.min(next, s + v * dt);
        if (phase === 'moving' && next - s < 0.005) {
          s = next;
          at += 1;
          phase = 'resting';
          run = 0;
          v = 0;
        }
      }
      const now = sampleTable(table, s);
      let windPos: Vec3 | null = null;
      let windW = 0;
      if (ws && wind) {
        const a = sampleTable(table, Math.max(0, s - 1));
        const b = sampleTable(table, s + 1);
        const hx = b.pos[0] - a.pos[0];
        const hy = b.pos[1] - a.pos[1];
        const hl = Math.hypot(hx, hy) || 1;
        if (pin) {
          // a held pose shows the wind as it flies there: the offset settled (windStep's `aim`), the cruise's speed
          // and height
          ws.v = cruiseAt(wind.opts, now.v);
          ws.z = Number.NaN;
        }
        const st = windStep(
          ws,
          wind.opts,
          dt,
          steer,
          holding,
          { pos: now.pos, dir: [hx / hl, hy / hl], v: now.v, s },
          s - (rests[at] as number),
          next - s,
          v,
          wind.ground,
          widthAhead(table, s, Math.max(v, ws.v) * wind.opts.settle),
          pin ?? undefined,
          wind.obstacle,
        );
        windV = st.v;
        windPos = st.pos;
        windW = st.w;
        // lean the gaze into a sideways drift, pitch with the climb, bank with the sideways push (all eased by w)
        const lat = ws.dv * st.w;
        const vz = Number.isNaN(lastWz) || dt <= 0 ? 0 : (st.pos[2] - lastWz) / dt;
        lastWz = st.pos[2];
        const acc = dt > 0 ? (ws.dv - lastWd) / dt : 0;
        lastWd = ws.dv;
        const kk = 1 - Math.exp(-6 * dt);
        windLean += (deg(Math.atan2(lat, Math.max(4, v))) * 0.7 - windLean) * kk;
        // a climb leans the gaze up only a little: over a rising hill the eye stays on the ground ahead, not the sky
        const climb = Math.max(-5, Math.min(4, deg(Math.atan2(vz, Math.max(4, v))) * 0.2));
        windPitch += (climb * st.w - windPitch) * kk;
        windRoll += (Math.max(-ROLL_CAP, Math.min(ROLL_CAP, -deg(Math.atan(acc / 9.8)) * 0.35)) * st.w - windRoll) * kk;
      } else {
        const kk = 1 - Math.exp(-6 * dt);
        windLean -= windLean * kk;
        windPitch -= windPitch * kk;
        windRoll -= windRoll * kk;
      }
      // gaze: toward the path a little ahead (farther the faster), smoothed: a chase camera's lag
      const ahead = sampleTable(table, s + 9 + v * 0.55);
      const dx = ahead.pos[0] - now.pos[0];
      const dy = ahead.pos[1] - now.pos[1];
      const dz = ahead.pos[2] - now.pos[2];
      let yawT = Math.hypot(dx, dy) > 1e-6 ? deg(Math.atan2(dx, dy)) : Number.isNaN(yawS) ? 0 : yawS;
      let pitchT = Math.max(-28, Math.min(32, deg(Math.atan2(dz, Math.hypot(dx, dy))))) * 0.8 - 3.5;
      let lensT = 18 - 2.5 * Math.min(1, v / 24);
      // near a rest the gaze turns to the rest's view: on the way in over its blend, on the way out over the left one's
      const atRest = phase === 'resting' || phase === 'done' || (phase === 'fading' && fade?.jumped === true);
      const here_ = table.views[at];
      const ahead_ = table.views[Math.min(last, at + 1)];
      // by distance to the power 0.7, between metres and the square root (even in time when braking steadily): the turn
      // is not all spent while fast (s47: Night's 160° turn ran at ~80°/s spread over metres; 0.5 made the slow end whip)
      const wOut = atRest
        ? 1
        : here_
          ? 1 - smootherstep((Math.max(0, s - (rests[at] as number)) / (here_.blendOut ?? here_.blend ?? 30)) ** 0.7)
          : 0;
      const wIn = !atRest && ahead_ ? smootherstep(1 - (Math.max(0, next - s) / (ahead_.blend ?? 30)) ** 0.7) : 0;
      const [w, rv] = wIn > wOut ? [wIn, ahead_] : [wOut, here_];
      if (rv && w > 0) {
        yawT += wrap(rv.yaw - yawT) * w;
        pitchT += (rv.pitch - pitchT) * w;
        lensT += (rv.lens - lensT) * w;
      }
      if (Number.isNaN(yawS)) {
        yawS = yawT;
        pitchS = pitchT;
        lastYaw = yawT;
      }
      if (Number.isNaN(lensS)) lensS = lensT;
      // two stages (s47: one quick stage started and stopped each turn sharply): the target, then the gaze, ~0.18 s each
      const k = 1 - Math.exp(-5.5 * dt);
      if (Number.isNaN(yawM)) {
        yawM = yawS;
        pitchM = pitchS;
        lensM = lensS;
      }
      yawM += wrap(yawT - yawM) * k;
      pitchM += (pitchT - pitchM) * k;
      lensM += (lensT - lensM) * k;
      yawS += wrap(yawM - yawS) * k;
      pitchS += (pitchM - pitchS) * k;
      lensS += (lensM - lensS) * k;
      // bank into the turn: a coordinated turn's angle, atan(v·ω / g), softened; a right turn lowers the right wing
      const yawRate = dt > 0 ? wrap(yawS - lastYaw) / dt : 0;
      lastYaw = yawS;
      const bankT = deg(Math.atan((v * (yawRate * Math.PI)) / 180 / 9.8)) * 0.5;
      // steering: a few metres to the side and up/down, never into the ground; at a rest only a quarter (parallax)
      // (the wind replaces it in its moves)
      const reach = (1 - 0.75 * (rv ? w : atRest ? 1 : 0)) * (1 - windW);
      steerX += (steer[0] * reach - steerX) * (1 - Math.exp(-2.2 * dt));
      steerY += (steer[1] * reach - steerY) * (1 - Math.exp(-2.2 * dt));
      const rollT = Math.max(-ROLL_CAP, Math.min(ROLL_CAP, -bankT - steerX * 5 + windRoll));
      // two stages, like the gaze (s47: one stage rolled 70°/s from a standing start when an S-bend flipped the bank)
      const kr = 1 - Math.exp(-4 * dt);
      rollM += (rollT - rollM) * kr;
      roll += (rollM - roll) * kr;
      const yr = (yawS * Math.PI) / 180;
      const side = steerX * 3;
      const lift = steerY * 1.2;
      const base = windPos ?? now.pos;
      const pos: Vec3 = [base[0] + Math.cos(yr) * side, base[1] - Math.sin(yr) * side, base[2] + lift];
      // a resting camera never looks frozen
      if (atRest) pos[2] += 0.06 * Math.sin(timeS * 0.7);
      if (!windPos) pos[2] = Math.max(pos[2], now.pos[2] - 0.4);
      return {
        u: now.u,
        pose: {
          position: toThree(pos),
          yaw: yawS + windLean,
          pitch: pitchS + steerY * 3 + windPitch,
          fov: fovFor(lensS, aspect),
          roll,
        },
        veil,
        phase,
        s,
        v,
        rest: at,
        wind: ws ? { d: ws.d, w: windW } : null,
      };
    },
  };
}
