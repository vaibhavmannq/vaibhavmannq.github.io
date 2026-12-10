/**
 * The wind (north star §4.1; every visitor's, every move, since Stage 2a): in a move the visitor steers. The pointer (or arrow keys, a
 * finger, a tilt) sets a target across the path and a height over the ground; the camera follows on a slow critically
 * damped spring whose sideways speed is capped, so it drifts rather than darts. Holding (Space, a press, two fingers)
 * gusts. The cruise follows the route's own pace (fast over open water, slow near a place) within `vMin`..`vOpen`.
 * Every offset eases to zero over the last `ease` metres into a rest (and the first ones out of it; at most `easeShare`
 * of a short move), so each rest's approved frame is exact.
 * Pure: the ground comes in as a function; coast axes (x east, y north, z up).
 */
import { smootherstep } from '../shared/math';
import type { HeightAt } from './flight';
import type { Vec3 } from './types';

export interface WindOpts {
  /** metres either side of the path */
  width: number;
  /** metres over the ground, pointer at the bottom and at the top */
  hMin: number;
  hMax: number;
  /** m/s: the slowest cruise, and the least a gust reaches */
  vMin: number;
  vMax: number;
  /** m/s: the fastest cruise (open water), and the most a gust reaches */
  vOpen: number;
  vGust: number;
  /** the route's own speed here times this is the cruise (clamped to vMin..vOpen) */
  kRail: number;
  /** a gust is the cruise times this (at least vMax) */
  kGust: number;
  /** seconds for the spring to settle (to ~2 %) */
  settle: number;
  /** metres out of and into a rest over which the offsets ease in and out */
  ease: number;
  /** at most this share of a move's length eases at each end (a short move keeps some steering) */
  easeShare: number;
  /** the pointer's reach: at the screen's edge the target is this share of the corridor's half width */
  gain: number;
  /** m/s: the most the camera slides sideways */
  latMax: number;
  /** metres higher per m/s over vMin: a fast cruise glides a little higher, so the water under it does not blur */
  hFast: number;
  /** metres: never closer to the ground than this */
  clear: number;
  /** m/s²: how fast the speed may change */
  accel: number;
}

export const WIND_DEFAULTS: WindOpts = {
  width: 40,
  hMin: 3,
  hMax: 9,
  vMin: 15,
  vMax: 35,
  vOpen: 220,
  vGust: 300,
  kRail: 1,
  kGust: 1.7,
  settle: 1.8,
  ease: 180,
  easeShare: 0.4,
  gain: 0.7,
  latMax: 7,
  hFast: 0.1,
  clear: 2.5,
  accel: 30,
};

export interface WindState {
  /** across the path, metres (positive: to the right of the heading) */
  d: number;
  dv: number;
  /** over the ground, metres */
  h: number;
  hv: number;
  /** m/s */
  v: number;
  /** the camera's height after the climb filter, metres (NaN until the first step) */
  z: number;
}

export function windState(o: WindOpts = WIND_DEFAULTS): WindState {
  return { d: 0, dv: 0, h: (o.hMin + o.hMax) / 2, hv: 0, v: o.vMin, z: Number.NaN };
}

/** Pure: one critically damped spring step toward `to` (settling to ~2 % in `settle` s); exact for any dt. With
 * `vCap`, the speed never passes it (the position then moves at the capped speed). */
export function springStep(
  x: number,
  xv: number,
  to: number,
  settle: number,
  dt: number,
  vCap = Number.POSITIVE_INFINITY,
): [number, number] {
  const w = 5.8 / Math.max(0.05, settle);
  const e = Math.exp(-w * dt);
  const d0 = x - to;
  const c = xv + w * d0;
  const nx = to + (d0 + c * dt) * e;
  const nv = (xv - w * c * dt) * e;
  if (Math.abs(nv) <= vCap) return [nx, nv];
  const v = Math.sign(nv) * vCap;
  return [x + v * dt, v];
}

/** Pure: the cruise speed where the route's own speed is `rail` m/s. */
export function cruiseAt(o: WindOpts, rail: number): number {
  return Math.min(o.vOpen, Math.max(o.vMin, rail * o.kRail));
}

/** Pure: the fastest the wind flies where the route's own speed is `rail` m/s: a gust's speed (never slower than the
 * cruise it leaves, even where the cruise passes `vGust`). */
export function gustAt(o: WindOpts, rail: number): number {
  const cruise = cruiseAt(o, rail);
  return Math.max(cruise * 1.25, Math.min(o.vGust, Math.max(o.vMax, cruise * o.kGust)));
}

/**
 * Pure (spec 2026-12-10 §2.2, the taper rule): a corridor never narrows faster than the camera may slide sideways at
 * its cruise there: walking back from every narrow place, the half width may grow by at most `latMax / cruise` per
 * metre. So a narrowing begins early enough to lead the camera in, never to jump it (a gust, faster, is covered by the
 * flight aiming at the narrowest width a settle's flight ahead, `widthAhead`, and by `gain` < 1).
 * `width` and `rail` (the route's speed) per sample, `step` metres apart.
 */
export function taperWidths(width: readonly number[], rail: readonly number[], step: number, o: WindOpts): number[] {
  const out = width.slice();
  for (let i = out.length - 2; i >= 0; i--) {
    const rate = o.latMax / cruiseAt(o, rail[i] ?? 0);
    out[i] = Math.min(out[i] as number, (out[i + 1] as number) + rate * step);
  }
  return out;
}

/** Pure: how much of the wind's offset applies `fromRest` metres after the last rest and `toRest` metres before the next. */
export function windWeight(fromRest: number, toRest: number, ease: number, share = 1): number {
  ease = Math.max(1, Math.min(ease, share * (Math.max(0, fromRest) + Math.max(0, toRest))));
  return (
    smootherstep(Math.min(1, Math.max(0, fromRest) / ease)) * smootherstep(Math.min(1, Math.max(0, toRest) / ease))
  );
}

export interface WindStep {
  /** the camera's position, coast axes */
  pos: Vec3;
  /** the wind's own speed target for the flight this frame, m/s */
  v: number;
  /** how much the wind holds the camera now, 0..1 */
  w: number;
}

/**
 * Pure: one frame of the wind. `input` −1..1 each (x right, y up), `gust` while held, `path` the path's point,
 * heading (unit, coast x y) and the route's own speed here (`v`, m/s; 0 = the slowest cruise), `fromRest`/`toRest`
 * metres to the rests either side, `v` the flight's speed now.
 * Mutates `st`.
 */
export function windStep(
  st: WindState,
  o: WindOpts,
  dt: number,
  input: [number, number],
  gust: boolean,
  path: { pos: Vec3; dir: [number, number]; v?: number; s?: number },
  fromRest: number,
  toRest: number,
  v: number,
  ground: HeightAt,
  /** the corridor's half width the camera aims inside, metres (the flight passes the narrowest just ahead,
   * `widthAhead`): the spring's target is limited to it, so a narrowing leads the camera in (no clamp, no jump) */
  width = o.width,
  /** tools only (`__flightPose`): aim at this offset across (m) and height over the ground (m) instead of the input */
  aim?: { d: number; h: number },
  /** the floor over solid things (journey/clear.ts, T6): the grown top at `path.s` + metres along and `d` across,
   * metres above sea level (−Infinity where nothing stands); the camera goes over it as over a rise of the ground */
  obstacle?: (s: number, d: number) => number,
): WindStep {
  const ix = Math.max(-1, Math.min(1, input[0]));
  const iy = Math.max(-1, Math.min(1, input[1]));
  const w = windWeight(fromRest, toRest, o.ease, o.easeShare);
  // an aim is held to what a visitor can reach there (the pointer at the screen's edge)
  const reach = o.gain * width * w;
  const dTo = aim ? Math.max(-reach, Math.min(reach, aim.d)) : ix * reach;
  if (aim) {
    st.d = dTo;
    st.dv = 0;
    st.h = aim.h;
    st.hv = 0;
  }
  [st.d, st.dv] = springStep(st.d, st.dv, dTo, o.settle, dt, o.latMax);
  [st.h, st.hv] = springStep(st.h, st.hv, aim ? aim.h : o.hMin + ((iy + 1) / 2) * (o.hMax - o.hMin), o.settle, dt);
  const cruise = cruiseAt(o, path.v ?? 0);
  const want = gust ? gustAt(o, path.v ?? 0) : cruise;
  const dv = Math.max(-o.accel * dt, Math.min(o.accel * dt, want - st.v));
  st.v += dv;
  // right of the heading: (dir.y, −dir.x)
  const x = path.pos[0] + path.dir[1] * st.d;
  const y = path.pos[1] - path.dir[0] * st.d;
  // the ground here and a little ahead (the climb starts before a rise, not at it); never under the water's level
  const ahead = Math.max(4, v * 0.6);
  const g = Math.max(
    0,
    ground(x, y),
    ground(x + path.dir[0] * ahead * 0.5, y + path.dir[1] * ahead * 0.5),
    ground(x + path.dir[0] * ahead, y + path.dir[1] * ahead),
  );
  const s0 = path.s ?? 0;
  const top = (along: number, d: number) => (obstacle ? obstacle(s0 + along, d) : Number.NEGATIVE_INFINITY);
  const zLow = Math.max(
    g + Math.max(o.clear, st.h + Math.max(0, st.v - o.vMin) * o.hFast),
    top(0, st.d),
    top(ahead * 0.5, st.d),
    top(ahead, st.d),
  );
  // up fast, down slowly: a glide that clears a crest before it and sinks after it
  if (Number.isNaN(st.z)) st.z = zLow;
  const k = zLow > st.z ? 1 - Math.exp(-dt / 0.12) : 1 - Math.exp(-dt / 0.6);
  st.z += (zLow - st.z) * k;
  // never under the clearance at this very point, whatever the filter says
  const zHere = Math.max(st.z, Math.max(0, ground(x, y)) + o.clear, top(0, st.d));
  // the camera stands at the eased point between the path and the offset, so its own ground is checked there too
  // (s62: in the cove's ease a steep bank rose between the two, and the blend of their heights went under it); at a
  // rest (w = 0) only the rails' own floor (flight.ts, 0.45 m), so its approved frame is exact
  const bx = path.pos[0] + (x - path.pos[0]) * w;
  const by = path.pos[1] + (y - path.pos[1]) * w;
  let z = Math.max(path.pos[2] + (zHere - path.pos[2]) * w, Math.max(0, ground(bx, by)) + 0.45 + (o.clear - 0.45) * w);
  // and over a solid thing there as much as the wind holds the camera (the rails keep their own clearance at a rest)
  const zTop = top(0, st.d * w);
  if (zTop > z) z += (zTop - z) * w;
  return { pos: [bx, by, z], v: st.v, w };
}
