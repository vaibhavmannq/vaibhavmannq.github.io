import { lerp, smootherstep, smoothstep } from '../shared/math';
import type { FlightPath } from './flights';
import { flightLength, lookUpAt, SIDEWAYS, sampleFlight } from './flights';
import { STOPS } from './stops';
import { type FrameState, flightScreensBetween, isHeld } from './timeline';
import { type Stop, toThree, type Vec3 } from './types';

export interface Pose {
  /** three.js coordinates. */
  position: Vec3;
  /** Coast convention, degrees: yaw 0 = out to sea, positive east; pitch positive up. */
  yaw: number;
  pitch: number;
  /** Vertical field of view, degrees. */
  fov: number;
}

const deg = (r: number) => (r * 180) / Math.PI;

/** The slice's lens-to-field-of-view rule: a lens on 36 mm film; portrait keeps a useful width, capped at 80°. */
export function fovFor(lens: number, aspect: number): number {
  const hfov = 2 * Math.atan(18 / lens);
  if (aspect >= 1) return deg(2 * Math.atan(Math.tan(hfov / 2) / aspect));
  return Math.min(80, deg(2 * Math.atan(Math.tan(hfov / 2) / Math.max(aspect, 0.5))) * 0.62);
}

/** A stop's yaw on a screen of this aspect: its landscape yaw, turned toward its subject as the screen goes portrait. */
export function yawFor(stop: Pick<Stop, 'landscape' | 'portraitYaw'>, aspect: number): number {
  return stop.landscape.yaw + stop.portraitYaw * smoothstep(1, 0.6, aspect);
}

/** Blend two yaws the short way round. */
export function shortestYaw(from: number, to: number, w: number): number {
  const d = ((((to - from) % 360) + 540) % 360) - 180;
  return from + d * w;
}

function stopAt(i: number): Stop {
  const stop = STOPS[i];
  if (!stop) throw new Error(`no stop ${i}`);
  return stop;
}

/** The gaze's window along a flight (s42), a share of the flight: `?gzw=` (0: the instantaneous tangent). */
export const GAZE_WINDOW = (() => {
  const v = Number.parseFloat(
    typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('gzw') ?? ''),
  );
  return Number.isFinite(v) ? Math.max(0, v) : 0.12;
})();

/** The gaze hand-overs (s42): the first one's length (a share of the flight), the travel pitch's floor and ceiling,
 * the last one's length. `?gzh=first,down,up,last`. */
export const GAZE_HAND = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('gzh') ?? '');
  const v = q.split(',').map((x) => (x === '' ? Number.NaN : Number(x)));
  const d = [0.42, 20, 10, 0.42];
  return d.map((x, i) => (Number.isFinite(v[i]) ? (v[i] as number) : x));
})();

/**
 * Rides whose travel pitch stays above this (degrees; s43b): Night → Midnight glides down from 412 m to the ridge,
 * and following its path the gaze looked down at dark slopes for ~6 s; near the horizon it keeps the moon, the stars
 * and the land's edge in view. Blue hour → Night keeps the moon in frame as it drops to skim the sea (the owner: looks
 * over the dead-stretch number, which counts the dark sky at the frame's centre as dead). `?fp=old` the rides before s43b.
 */
export const PITCH_FLOOR: Partial<Record<string, number>> =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('fp')) === 'old'
    ? {}
    : { 'night>midnight': -3, 'bluehour>night': -5 };

/**
 * Flights whose last hand-over ends this share of the flight before arriving (s43b): Midnight → Before dawn backs
 * into the cave, its path reversing at the mouth; the stop's view (north, the sea) is reached first, so the reversal
 * never turns the gaze (journey report: 505 °/s at t 0.80 with the hand-over half done).
 */
export const HAND_EARLY: Partial<Record<string, number>> =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('fp')) === 'old'
    ? {}
    : { 'midnight>beforedawn': 0.15 };

/**
 * Rides that slow through a bend (s43b; Amendment 1 §7 "slow at the reveals"): around flight share `at` (± `width`/2)
 * the camera's speed dips by up to `depth`, the time it takes given back over the rest of the ride (same length, same
 * duration). Blue hour → Night's turn after the arch (110° in under a second at ~240 m/s, 180 °/s) and Night →
 * Midnight's turn east above the falls (~200 °/s).
 */
export const SLOW_AT: Partial<Record<string, { at: number; width: number; depth: number }>> =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('fp')) === 'old'
    ? {}
    : {
        'bluehour>night': { at: 0.3, width: 0.16, depth: 0.5 },
        'night>midnight': { at: 0.27, width: 0.2, depth: 0.55 },
      };

/** Metres per screen of scroll along the flight leaving stop `i` (its curve's length over its scroll). */
function metresPerScreen(paths: readonly FlightPath[], i: number): number {
  const path = paths[i];
  const a = STOPS[i];
  const b = STOPS[i + 1];
  if (!path || !a || !b) return 0;
  return flightLength(path.points) / flightScreensBetween(a, b);
}

/**
 * `?stops=4` (s44): where a flight meets another at a place the camera passes through, it keeps going instead of easing
 * to a halt: its slope there (path share per flight share) is the two flights' mean speed (metres per screen), so the
 * camera crosses the place at one speed. [start, end] slopes; 0 at a held place (the ease as before).
 */
export function passSlopes(paths: readonly FlightPath[], from: number): [number, number] {
  const mps = metresPerScreen(paths, from);
  if (mps <= 0) return [0, 0];
  const at = (k: number, other: number) => {
    const stop = STOPS[k];
    if (!stop || isHeld(stop.id)) return 0;
    const v = (mps + metresPerScreen(paths, other)) / 2;
    return Math.min(2.5, v / mps);
  };
  return [at(from, from - 1), at(from + 1, from + 1)];
}

const progressTables = new Map<string, Float64Array>();
/**
 * Pure: how far along its path (0..1) a ride is at flight share `t`: smootherstep, or slowed through SLOW_AT's bend; with
 * end slopes (`?stops=4`, passSlopes) a cubic that leaves or arrives at that speed.
 */
export function flightProgress(key: string, t: number, s0 = 0, s1 = 0): number {
  const slow = SLOW_AT[key];
  const passing = s0 > 0 || s1 > 0;
  if (!slow && !passing) return smootherstep(t);
  if (!slow) {
    const x = Math.min(1, Math.max(0, t));
    return (x ** 3 - 2 * x * x + x) * s0 + (-2 * x ** 3 + 3 * x * x) + (x ** 3 - x * x) * s1;
  }
  const tableKey = `${key}|${s0.toFixed(3)}|${s1.toFixed(3)}`;
  let table = progressTables.get(tableKey);
  if (!table) {
    const n = 1024;
    table = new Float64Array(n + 1);
    const speed = (x: number) => {
      const b = (x - slow.at) / (slow.width / 2);
      const dip = Math.abs(b) < 1 ? (1 - b * b) ** 3 : 0;
      const base = passing
        ? (3 * x * x - 4 * x + 1) * s0 + 6 * x * (1 - x) + (3 * x * x - 2 * x) * s1
        : 30 * x * x * (1 - x) * (1 - x);
      return Math.max(0, base) * (1 - slow.depth * dip);
    };
    for (let i = 1; i <= n; i++) {
      const x0 = (i - 1) / n;
      const x1 = i / n;
      table[i] = (table[i - 1] as number) + ((speed(x0) + speed(x1)) / 2) * (x1 - x0);
    }
    const total = table[n] as number;
    for (let i = 0; i <= n; i++) table[i] = (table[i] as number) / total;
    progressTables.set(tableKey, table);
  }
  const f = Math.min(1, Math.max(0, t)) * (table.length - 1);
  const i = Math.min(table.length - 2, Math.floor(f));
  return (table[i] as number) + ((table[i + 1] as number) - (table[i] as number)) * (f - i);
}

/** Pure: a flight's direction at `s` averaged over GAZE_WINDOW (weights 1-2-3-2-1 across it), unnormalised. */
export function gazeTangent(points: readonly Vec3[], s: number, at: Vec3, window = GAZE_WINDOW): Vec3 {
  if (window <= 0) return at;
  const out: Vec3 = [0, 0, 0];
  for (const [k, w] of [
    [-2, 1],
    [-1, 2],
    [0, 3],
    [1, 2],
    [2, 1],
  ] as const) {
    const { tangent } = sampleFlight(points, s + (k * window) / 4);
    out[0] += tangent[0] * w;
    out[1] += tangent[1] * w;
    out[2] += tangent[2] * w;
  }
  return out;
}

/**
 * `?stops=4` (s44): the gaze where two flights meet at a place the camera passes through without resting: the mean of
 * the two flights' directions there, so the gaze turns from one flight's travel to the next's and never swings to the
 * place's own view and back at speed (Blue hour and Midnight measured 240-260° per screen). Null where the place is
 * held, or a sideways ride touches it (those already blend the views and measured gentle: 29-66° per screen).
 */
export function passGaze(paths: readonly FlightPath[], k: number): { yaw: number; pitch: number } | null {
  const stop = STOPS[k];
  const into = paths[k - 1];
  const out = paths[k];
  if (!stop || isHeld(stop.id) || !into || !out) return null;
  if (SIDEWAYS.has(`${into.from}>${into.to}`) || SIDEWAYS.has(`${out.from}>${out.to}`)) return null;
  const a = gazeTangent(into.points, 1, sampleFlight(into.points, 1).tangent);
  const b = gazeTangent(out.points, 0, sampleFlight(out.points, 0).tangent);
  const la = Math.hypot(...a) || 1;
  const lb = Math.hypot(...b) || 1;
  const t: Vec3 = [a[0] / la + b[0] / lb, a[1] / la + b[1] / lb, a[2] / la + b[2] / lb];
  const pitch = deg(Math.atan2(t[2], Math.hypot(t[0], t[1])));
  return { yaw: deg(Math.atan2(t[0], t[1])), pitch: Math.min(GAZE_HAND[2], Math.max(-GAZE_HAND[1], pitch)) };
}

/** A drift of a few centimetres so a resting camera never looks frozen. */
export function drift(timeS: number): Vec3 {
  return [0.03 * Math.sin(0.21 * timeS), 0.03 * Math.sin(0.17 * timeS + 1), 0.02 * Math.sin(0.13 * timeS + 2)];
}

/** Under reduced motion the camera never flies: it stands at stop a, then at stop b, behind the cross-fade (spec §8.5). */
export function poseAt(
  frame: FrameState,
  paths: readonly FlightPath[],
  aspect: number,
  timeS: number,
  reducedMotion = false,
  /** how far along its walk a walking stop is, 0 (its start) .. 1 (its camera); walk.ts */
  walkS = 1,
): Pose {
  const a = stopAt(frame.a);
  const path = paths[frame.a];
  if (frame.kind === 'stop' || !path || reducedMotion) {
    const at = frame.kind === 'stop' || frame.t < 0.5 ? a : stopAt(frame.b);
    const d = drift(timeS);
    const from = frame.kind === 'stop' && !reducedMotion ? at.walkFrom : undefined;
    const base: Vec3 = from
      ? [lerp(from[0], at.cam[0], walkS), lerp(from[1], at.cam[1], walkS), lerp(from[2], at.cam[2], walkS)]
      : at.cam;
    const cam: Vec3 = [base[0] + d[0], base[1] + d[1], base[2] + d[2]];
    return {
      position: toThree(cam),
      yaw: yawFor(at, aspect),
      pitch: at.landscape.pitch,
      fov: fovFor(at.landscape.lens, aspect),
    };
  }
  const b = stopAt(frame.b);
  const key = `${path.from}>${path.to}`;
  const [s0, s1] = passSlopes(paths, frame.a);
  const along = flightProgress(key, frame.t, s0, s1);
  const { pos, tangent } = sampleFlight(path.points, along);
  if (SIDEWAYS.has(`${path.from}>${path.to}`)) {
    const w = smootherstep(frame.t);
    return {
      position: toThree(pos),
      yaw: shortestYaw(yawFor(a, aspect), yawFor(b, aspect), w),
      pitch: lerp(a.landscape.pitch, b.landscape.pitch, w),
      fov: fovFor(lerp(a.landscape.lens, b.landscape.lens, w), aspect),
    };
  }
  // s42 (finish plan §3 rides: "no gaze snap"; journey report: 232–707 °/s on III→IV … VI→VII where a path bends): the
  // gaze follows the path's direction averaged over a window ahead and behind (a chase camera's lag), not its
  // instantaneous tangent. `?gzw=0` the tangent as before.
  const smoothT = gazeTangent(path.points, along, tangent);
  const travelYaw = deg(Math.atan2(smoothT[0], smoothT[1]));
  const travelPitch = Math.min(
    GAZE_HAND[2],
    Math.max(
      PITCH_FLOOR[`${path.from}>${path.to}`] ?? -GAZE_HAND[1],
      deg(Math.atan2(smoothT[2], Math.hypot(smoothT[0], smoothT[1]))),
    ),
  );
  // s42: the hand-overs between a stop's own view and the travel direction were where every gaze whip sat (probe: t
  // 0.21–0.25 and 0.77, the ride already fast); longer and softer (0.3 before), the travel pitch kept nearer level
  // (−20 … 10° before). `?gzh=hand,down,up`.
  const w1 = smootherstep(Math.min(1, frame.t / GAZE_HAND[0]));
  const early = HAND_EARLY[`${path.from}>${path.to}`] ?? 0;
  const w2 = smootherstep(Math.min(1, Math.max(0, (frame.t - 1 + early + GAZE_HAND[3]) / GAZE_HAND[3])));
  const ga = passGaze(paths, frame.a);
  const gb = passGaze(paths, frame.b);
  const yaw = shortestYaw(shortestYaw(ga?.yaw ?? yawFor(a, aspect), travelYaw, w1), gb?.yaw ?? yawFor(b, aspect), w2);
  const pitch =
    lerp(lerp(ga?.pitch ?? a.landscape.pitch, travelPitch, w1), gb?.pitch ?? b.landscape.pitch, w2) +
    lookUpAt(`${path.from}>${path.to}`, pos[0], pos[1]);
  const lens = lerp(a.landscape.lens, b.landscape.lens, smootherstep(frame.t));
  return { position: toThree(pos), yaw, pitch, fov: fovFor(lens, aspect) };
}
