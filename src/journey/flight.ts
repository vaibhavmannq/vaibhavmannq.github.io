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
import { cloudAt } from './cloudPass';
import { toThree, type Vec3 } from './types';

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
export function buildTable(keys: readonly Key[], heightAt: HeightAt, uOf: (at: string) => number, step = 0.5): Table {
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
    const e = smootherstep(f);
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
    u.push(lerp(uOf(k0.at), uOf(k1.at), f));
  }
  // smooth the height over ~8 m each way, never below the floor (a glide, not a copy of every bump)
  const r = Math.round(8 / step);
  const z = want.map((_, i) => {
    let sum = 0;
    let wsum = 0;
    for (let k = -r; k <= r; k++) {
      const q = want[Math.max(0, Math.min(n - 1, i + k))] as number;
      const wk = 1 - Math.abs(k) / (r + 1);
      sum += q * wk;
      wsum += wk;
    }
    return Math.max(floor[i] as number, sum / wsum);
  });
  const keyS: number[] = [];
  raw.forEach((p, j) => {
    if (p.f === 0) keyS[p.k] = cum[j] as number;
  });
  keyS[keys.length - 1] = length;
  return { step, pos: xs.map((x, i) => [x, ys[i] as number, z[i] as number] as Vec3), v, u, length, keyS };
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

export type Phase = 'ready' | 'flying' | 'paused' | 'done';

export interface FlightFrame {
  u: number;
  pose: Pose;
  /** 0..1, the cloud closing in at the end */
  veil: number;
  phase: Phase;
  /** metres along the path */
  s: number;
  /** 0..1, how thick the cloud of a pass is here (cloudPass.ts) */
  cloud: number;
}

/** Spec §3: the bank's cap, degrees. */
export const ROLL_CAP = 15;

/** The flight's clock and state. `step` runs once per frame; `veil`: where the end's cloud starts and is whole,
 * metres before the path's end. */
export function createFlight(table: Table, veil = { from: 62, full: 10 }, profile?: Float32Array) {
  let phase: Phase = 'ready';
  let s = 0;
  let pace = 1;
  let yawS = Number.NaN;
  let pitchS = 0;
  let roll = 0;
  let steerX = 0;
  let steerY = 0;
  let lastYaw = Number.NaN;
  let launched = 0;
  return {
    get phase() {
      return phase;
    },
    start() {
      phase = 'flying';
      launched = 0;
    },
    restart() {
      s = 0;
      phase = 'flying';
      launched = 0;
      yawS = Number.NaN;
      lastYaw = Number.NaN;
      roll = 0;
    },
    /** jumps to `to` metres along the path (clamped), flying at full speed from there (prototype shots, F2) */
    seek(to: number) {
      s = Math.max(0, Math.min(table.length, to));
      phase = 'flying';
      launched = 1;
      yawS = Number.NaN;
      lastYaw = Number.NaN;
    },
    /** stops the camera where it is; the gaze and the bank settle */
    pause() {
      if (phase === 'flying') phase = 'paused';
    },
    /** flies on, easing back up to speed */
    resume() {
      if (phase !== 'paused') return;
      phase = 'flying';
      launched = 0;
    },
    /** `steer`: −1..1 each (pointer or tilt); `holding`: slow to a quarter. */
    step(dtS: number, steer: [number, number], holding: boolean, aspect: number, timeS: number): FlightFrame {
      // a hidden tab or a slow device: never more than a tenth of a second per step (Review Focus 1, 4)
      const dt = Math.min(0.1, Math.max(0, dtS));
      const here = sampleTable(table, s);
      // speed: eased in at launch, a quarter while held, slowing to a stop as the cloud closes
      const toEnd = table.length - s;
      if (phase === 'flying') launched = Math.min(1, launched + dt / 2.2);
      pace += ((holding ? 0.25 : 1) - pace) * (1 - Math.exp(-3 * dt));
      const v = phase === 'flying' ? here.v * smootherstep(launched) * pace * Math.min(1, 0.35 + toEnd / 40) : 0;
      s = Math.min(table.length, s + v * dt);
      if (phase === 'flying' && toEnd < 0.5) phase = 'done';
      const now = sampleTable(table, s);
      // gaze: toward the path a little ahead (farther the faster), smoothed: a chase camera's lag
      const ahead = sampleTable(table, s + 9 + v * 0.55);
      const dx = ahead.pos[0] - now.pos[0];
      const dy = ahead.pos[1] - now.pos[1];
      const dz = ahead.pos[2] - now.pos[2];
      const yawT = Math.hypot(dx, dy) > 1e-6 ? deg(Math.atan2(dx, dy)) : Number.isNaN(yawS) ? 0 : yawS;
      const pitchT = Math.max(-28, Math.min(32, deg(Math.atan2(dz, Math.hypot(dx, dy))))) * 0.8 - 3.5;
      if (Number.isNaN(yawS)) {
        yawS = yawT;
        pitchS = pitchT;
        lastYaw = yawT;
      }
      const k = 1 - Math.exp(-4 * dt);
      yawS += wrap(yawT - yawS) * k;
      pitchS += (pitchT - pitchS) * k;
      // bank into the turn: a coordinated turn's angle, atan(v·ω / g), softened; a right turn lowers the right wing
      const yawRate = dt > 0 ? wrap(yawS - lastYaw) / dt : 0;
      lastYaw = yawS;
      const bankT = deg(Math.atan((v * (yawRate * Math.PI)) / 180 / 9.8)) * 0.5;
      // steering: a few metres to the side and up/down, never into the ground
      steerX += (steer[0] - steerX) * (1 - Math.exp(-2.2 * dt));
      steerY += (steer[1] - steerY) * (1 - Math.exp(-2.2 * dt));
      const rollT = Math.max(-ROLL_CAP, Math.min(ROLL_CAP, -bankT - steerX * 5));
      roll += (rollT - roll) * (1 - Math.exp(-3 * dt));
      const yr = (yawS * Math.PI) / 180;
      const side = steerX * 3;
      const lift = steerY * 1.2;
      const pos: Vec3 = [now.pos[0] + Math.cos(yr) * side, now.pos[1] - Math.sin(yr) * side, now.pos[2] + lift];
      // a resting camera never looks frozen
      if (phase === 'ready') pos[2] += 0.06 * Math.sin(timeS * 0.7);
      pos[2] = Math.max(pos[2], now.pos[2] - 0.4);
      const lens = 18 - 2.5 * Math.min(1, v / 24);
      const veilNow = smootherstep(Math.max(0, Math.min(1, (veil.from - toEnd) / (veil.from - veil.full))));
      return {
        u: now.u,
        pose: { position: toThree(pos), yaw: yawS, pitch: pitchS + steerY * 3, fov: fovFor(lens, aspect), roll },
        veil: veilNow,
        phase,
        s,
        cloud: profile ? cloudAt(table, profile, s) : 0,
      };
    },
  };
}
