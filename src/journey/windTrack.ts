/**
 * The wind's footprints (spec 2026-12-10 §2.5, "one source"): what the wind leaves on the ground and water, as pure
 * numbers. Each frame it stamps a footprint along the way it came and a bow on the ground ahead it is looking at; the
 * GPU field (world/windField.ts) draws exactly these stamps, and parts that run on the CPU (petals, motes, birds: Stage
 * 2a T9-T11) ask `strengthAt` instead of reading the GPU back. Three.js axes in the plane: x east, z south.
 *
 * Known pattern: a camera-centred interaction grid stamped by "motors" and decayed each frame, sampled by vegetation
 * and water (God of War's wind, GDC 2019; three.js's GPGPU water heightfield; Crest's interaction inputs).
 */

import { WIND_DEFAULTS, type WindOpts } from './wind';

/** seconds: a footprint fades to 1/e in this long */
export const DECAY_S = 2;
/** metres: the footprint's radius, slow (it grows to 1.5x at 30 m/s) */
export const RADIUS = 7;
/** metres: over the ground the footprint fades out across this height */
export const HFADE = 16;
/** metres: the bow's lead at most (inside the field's window, which sits WINDOW_AHEAD of the eye: T5) */
export const LEAD_MAX = 75;
/** the field's window (m) and how far ahead of the eye along the gaze its middle sits, as a share of it (T5: the
 * answer lands where the frame shows ground) */
export const WINDOW = 120;
export const WINDOW_AHEAD = 0.3;
/** how many stamps a frame may send the GPU (the path since the last frame, the bow, spare for gusts) */
export const MAX_STAMPS = 16;
/** how many of them the bow takes */
export const BOW_STAMPS = 6;

/** One stamp: a capsule from (ax, az) to (bx, bz), radius r (m), strength s (0..1): s·(1 − d²)² inside, d = distance / r. */
export interface Stamp {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
  s: number;
}

/**
 * Pure: the footprint's strength and radius at `agl` metres over the ground and `v` m/s: strongest low and fast.
 * Spec §2.5 (T5, strength at speed): the height is measured against the wind's own cruise height at that speed
 * (wind.ts: the glide rises `hFast` m per m/s over `vMin`), not a fixed 2 m, so a fast crossing ~20-27 m up still
 * stamps (it stamped nothing above 18 m); and higher than the slow cruise's the footprint grows wider and lighter.
 */
export function footprint(agl: number, v: number, o: WindOpts = WIND_DEFAULTS): { s: number; r: number } {
  const lift = Math.max(0, v - o.vMin) * o.hFast;
  const near = Math.max(0, Math.min(1, 1 - (agl - 2 - lift) / HFADE));
  const fast = Math.max(0, Math.min(1, v / 20));
  const wide = 1 + Math.max(0, agl - 8) / 12;
  return { s: (near * fast) / wide, r: RADIUS * (1 + 0.5 * Math.min(1, v / 30)) * wide };
}

/**
 * Pure: a frame's stamps. The path from `from` to `to` (three.js x, z) as one capsule; then the bow: the wind arrives
 * ahead of the camera, on the ground it is looking at (the ground under it is out of view at 4-10 m with the gaze
 * ahead), so the answer is seen as it happens. `yaw` from north, clockwise (radians); three.js north is −z.
 */
export function stampsFor(
  from: readonly [number, number] | null,
  to: readonly [number, number],
  agl: number,
  v: number,
  yaw: number,
): Stamp[] {
  const { s, r } = footprint(agl, v);
  if (s <= 0.01) return [];
  const [x, z] = to;
  const [lx, lz] = from ?? to;
  const out: Stamp[] = [{ ax: lx, az: lz, bx: x, bz: z, r, s }];
  // the bow's lead grows with the height (the frame's lower edge sees the ground ~2 heights ahead), within the window
  const lead = Math.max(8, Math.min(LEAD_MAX, agl * 2.1 + Math.min(v, 30) * 0.35));
  const fx = Math.sin(yaw);
  const fz = -Math.cos(yaw);
  for (let q = 1; q <= BOW_STAMPS; q++) {
    const t = (lead * q) / BOW_STAMPS;
    const px = x + fx * t;
    const pz = z + fz * t;
    out.push({
      ax: px,
      az: pz,
      bx: px,
      bz: pz,
      r: r * (0.8 + 0.2 * (q / BOW_STAMPS)),
      s: s * (0.55 + 0.45 * (q / BOW_STAMPS)),
    });
  }
  return out;
}

/** Pure: one stamp's value at (x, z). */
export function stampAt(st: Stamp, x: number, z: number): number {
  const dx = st.bx - st.ax;
  const dz = st.bz - st.az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - st.ax) * dx + (z - st.az) * dz) / l2)) : 0;
  const d = Math.hypot(x - (st.ax + dx * t), z - (st.az + dz * t)) / st.r;
  return d >= 1 ? 0 : st.s * (1 - d * d) ** 2;
}

/** A ring of the last ~6 s of stamps at 10 Hz, for the CPU's parts. */
export interface Track {
  push(stamps: readonly Stamp[], timeS: number): void;
  /** the field's strength at (x, z) at `timeS`, as the GPU field holds it (the decayed maximum of every stamp) */
  strengthAt(x: number, z: number, timeS: number): number;
}

export function createTrack(seconds = 6, hz = 10): Track {
  const n = Math.ceil(seconds * hz);
  const ring: { t: number; stamps: Stamp[] }[] = [];
  let lastT = Number.NEGATIVE_INFINITY;
  return {
    push(stamps, timeS) {
      if (stamps.length === 0 || timeS - lastT < 1 / hz - 1e-6) return;
      lastT = timeS;
      ring.push({ t: timeS, stamps: stamps.slice() });
      if (ring.length > n) ring.shift();
    },
    strengthAt(x, z, timeS) {
      let m = 0;
      for (const e of ring) {
        const k = Math.exp(-Math.max(0, timeS - e.t) / DECAY_S);
        if (k <= m) continue;
        for (const st of e.stamps) m = Math.max(m, stampAt(st, x, z) * k);
      }
      return m;
    },
  };
}
