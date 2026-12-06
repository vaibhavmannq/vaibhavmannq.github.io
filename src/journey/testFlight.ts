/**
 * The test flight (review session after s45, 2026-12-06; `?flight=1`). One continuous shot in the grammar of the owner's
 * FPV reels: low through Sunset's meadow into the sun, across the headland's top, a dive off its west edge, a bank onto
 * Dusk's lantern ribbon a few metres over the water with the arch ahead, then a climb into cloud. The camera is carried
 * (time, not scroll, moves it); the pointer or a tilt steers it a few metres; holding slows it to a quarter.
 *
 * Throwaway until the owner rides it: it decides whether the one-flight idea ("Coast, rethought") is built.
 * Coast axes: x east, y north, z up (metres). The world (light, sets, lanterns) follows a journey position `u` laid
 * along the path, so the hour turns as it would on the rides it borrows.
 */
import { smootherstep } from '../shared/math';
import type { Pose } from './camera';
import { fovFor } from './camera';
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

/** The test path (coast.py heights via the cove's 4 m patch; s45 review map). */
export const TEST_KEYS: readonly Key[] = [
  // Sunset's own camera and heading (−48°, into the sun): the ready frame is the stop's composition. The hour holds
  // at sunset over the meadow and turns while crossing the headland.
  { x: 86, y: 96, agl: 0.6, v: 5, at: 'sunset>dusk@0.01' },
  { x: 77, y: 105, agl: 2.2, v: 10, at: 'sunset>dusk@0.015' },
  { x: 64, y: 118, agl: 3.2, v: 12, at: 'sunset>dusk@0.02' },
  { x: 45, y: 132, agl: 3.4, v: 14, at: 'sunset>dusk@0.03' },
  // along the headland's north edge at treetop height, its grove (x −47…−21, y 131…150) passing close on the left
  { x: 28, y: 149, agl: 3.2, minZ: 17.5, v: 16, at: 'sunset>dusk@0.12' },
  { x: 5, y: 154, agl: 3.2, minZ: 18, v: 18, at: 'sunset>dusk@0.35' },
  { x: -20, y: 155, agl: 3.2, minZ: 18.5, v: 19, at: 'sunset>dusk@0.6' },
  { x: -42, y: 155, agl: 3.6, minZ: 18.5, v: 20, at: 'sunset>dusk@0.8' },
  // off the north-west corner, down to the water, onto the lantern ribbon (y = 40 − x)
  { x: -60, y: 154, agl: 12, minZ: 12, v: 22, at: 'sunset>dusk@0.92' },
  { x: -82, y: 151, agl: 2.8, minZ: 2.8, v: 22, at: 'dusk>bluehour@0.03' },
  { x: -106, y: 150, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.1' },
  { x: -130, y: 170, agl: 2.3, minZ: 2.3, v: 20, at: 'dusk>bluehour@0.2' },
  { x: -158, y: 198, agl: 3, minZ: 3, v: 20, at: 'dusk>bluehour@0.3' },
  // the climb: steep, straight into the cloud (the veil stands in for cloud cards on the path until the spec)
  { x: -180, y: 222, agl: 9, minZ: 9, v: 19, at: 'dusk>bluehour@0.34' },
  { x: -198, y: 242, agl: 28, minZ: 28, v: 17, at: 'dusk>bluehour@0.38' },
  { x: -212, y: 258, agl: 56, minZ: 56, v: 15, at: 'dusk>bluehour@0.42' },
  { x: -222, y: 270, agl: 88, minZ: 88, v: 13, at: 'dusk>bluehour@0.45' },
];

/**
 * The open-water test (`?flight=sea`, 2026-12-06): Coast's long rides are >90 % of its travel and mostly open sea, so this
 * flies one of them as it stands today, nothing added: from Dusk's lantern ribbon ~1.4 km low over the sea to the arch,
 * through its opening (arch.bin: clear 0–39 m high, ≥10 m wide along 140°/320° through local (−6, 0), i.e. world
 * (−1177.4, 1218.9)), out the far side and up into cloud. The line from the cove to the arch runs at 315°, the opening's
 * own heading, so the arch grows dead ahead the whole way. Ground: open sea (−22 m), then Blue hour's flats (−0.2 m).
 */
export const SEA_KEYS: readonly Key[] = [
  { x: -96, y: 136, agl: 2.4, minZ: 2.4, v: 6, at: 'dusk>bluehour@0.1' },
  { x: -126, y: 166, agl: 2.4, minZ: 2.4, v: 16, at: 'dusk>bluehour@0.16' },
  { x: -170, y: 210, agl: 2.6, minZ: 2.6, v: 26, at: 'dusk>bluehour@0.24' },
  { x: -320, y: 358, agl: 3, minZ: 3, v: 36, at: 'dusk>bluehour@0.36' },
  { x: -520, y: 556, agl: 3.2, minZ: 3.2, v: 38, at: 'dusk>bluehour@0.5' },
  { x: -720, y: 752, agl: 3.2, minZ: 3.2, v: 38, at: 'dusk>bluehour@0.64' },
  { x: -900, y: 930, agl: 3, minZ: 3, v: 34, at: 'dusk>bluehour@0.77' },
  // onto the opening's own line (140°/320°) 200 m out, slowing for the pass
  { x: -1048, y: 1065.7, agl: 4, minZ: 4, v: 26, at: 'dusk>bluehour@0.87' },
  { x: -1112.7, y: 1142.3, agl: 5, minZ: 5, v: 22, at: 'dusk>bluehour@0.92' },
  { x: -1177.4, y: 1218.9, agl: 6, minZ: 6, v: 20, at: 'dusk>bluehour@0.95' },
  { x: -1241.7, y: 1295.5, agl: 8, minZ: 8, v: 20, at: 'dusk>bluehour@0.97' },
  // the climb into cloud
  { x: -1280, y: 1341, agl: 30, minZ: 30, v: 18, at: 'dusk>bluehour@0.98' },
  { x: -1305, y: 1371, agl: 65, minZ: 65, v: 15, at: 'dusk>bluehour@0.99' },
  { x: -1318, y: 1387, agl: 95, minZ: 95, v: 13, at: 'dusk>bluehour@0.995' },
];

/** The test flights by `?flight=` value; their opening place (loaded first). */
export const FLIGHTS: Readonly<Record<string, { keys: readonly Key[]; opens: string }>> = {
  '1': { keys: TEST_KEYS, opens: 'sunset' },
  sea: { keys: SEA_KEYS, opens: 'dusk' },
};

/** Where the cloud veil starts and is whole, metres before the path's end. */
export const VEIL_FROM = 62;
export const VEIL_FULL = 10;

export interface Table {
  /** metres between samples */
  step: number;
  pos: Vec3[];
  v: number[];
  u: number[];
  length: number;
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
  return { step, pos: xs.map((x, i) => [x, ys[i] as number, z[i] as number] as Vec3), v, u, length };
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

export type Phase = 'ready' | 'flying' | 'done';

export interface FlightFrame {
  u: number;
  pose: Pose;
  /** 0..1, the cloud closing in at the end */
  veil: number;
  phase: Phase;
}

/** The flight's clock and state. `step` runs once per frame. */
export function createTestFlight(table: Table) {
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
    /** `steer`: −1..1 each (pointer or tilt); `holding`: slow to a quarter. */
    step(dtS: number, steer: [number, number], holding: boolean, aspect: number, timeS: number): FlightFrame {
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
      const yawT = deg(Math.atan2(dx, dy));
      const pitchT = Math.max(-28, Math.min(32, deg(Math.atan2(dz, Math.hypot(dx, dy))))) * 0.8 - 3.5;
      if (Number.isNaN(yawS)) {
        yawS = yawT;
        pitchS = pitchT;
        lastYaw = yawT;
      }
      const k = 1 - Math.exp(-4 * dt);
      yawS += wrap(yawT - yawS) * k;
      pitchS += (pitchT - pitchS) * k;
      // bank into the turn: a coordinated turn's angle, atan(v·ω / g), softened and capped
      const yawRate = dt > 0 ? wrap(yawS - lastYaw) / dt : 0;
      lastYaw = yawS;
      const bankT = Math.max(-15, Math.min(15, deg(Math.atan((v * (yawRate * Math.PI)) / 180 / 9.8)) * 0.5));
      // steering: a few metres to the side and up/down, never into the ground
      steerX += (steer[0] - steerX) * (1 - Math.exp(-2.2 * dt));
      steerY += (steer[1] - steerY) * (1 - Math.exp(-2.2 * dt));
      roll += (-bankT - steerX * 5 - roll) * (1 - Math.exp(-3 * dt));
      const yr = (yawS * Math.PI) / 180;
      const side = steerX * 3;
      const lift = steerY * 1.2;
      const pos: Vec3 = [now.pos[0] + Math.cos(yr) * side, now.pos[1] - Math.sin(yr) * side, now.pos[2] + lift];
      // a resting camera never looks frozen
      if (phase === 'ready') pos[2] += 0.06 * Math.sin(timeS * 0.7);
      pos[2] = Math.max(pos[2], now.pos[2] - 0.4);
      const lens = 18 - 2.5 * Math.min(1, v / 24);
      const veil = smootherstep(Math.max(0, Math.min(1, (VEIL_FROM - toEnd) / (VEIL_FROM - VEIL_FULL))));
      return {
        u: now.u,
        pose: { position: toThree(pos), yaw: yawS, pitch: pitchS + steerY * 3, fov: fovFor(lens, aspect), roll },
        veil,
        phase,
      };
    },
  };
}
