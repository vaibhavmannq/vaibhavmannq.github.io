/**
 * The cloud along the flight (spec §4; plan F2 Task 1): how thick the cloud is at each metre, from the crossing
 * segments. Clear outside the crossings; inside one, a smootherstep ramp up over its first `rampS` seconds of flight
 * (timed with the table's own speeds), whole, then a ramp down over its last `rampS` seconds. Pure.
 */
import type { Table } from './flight';
import type { Segment, SegmentName } from './flightPath';

export interface PassRange {
  name: SegmentName;
  s0: number;
  s1: number;
}

const smootherstep = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** The crossings, as ranges along the table from their first key to their last. */
export function passRanges(path: readonly Segment[], table: Table): PassRange[] {
  const out: PassRange[] = [];
  let at = 0;
  for (const seg of path) {
    if (seg.crossing && seg.keys.length)
      out.push({ name: seg.name, s0: table.keyS[at] as number, s1: table.keyS[at + seg.keys.length - 1] as number });
    at += seg.keys.length;
  }
  return out;
}

/** One amount (0..1) per table sample. */
export function cloudProfile(table: Table, ranges: readonly PassRange[], rampS = 2.5): Float32Array {
  const n = table.pos.length;
  const out = new Float32Array(n);
  const dt = (i: number) => table.step / Math.max(1, table.v[i] as number);
  for (const r of ranges) {
    const i0 = Math.round(r.s0 / table.step);
    const i1 = Math.min(n - 1, Math.round(r.s1 / table.step));
    // whole in the middle; the ramps lie inside the crossing, so the places either side stay clear
    let t = 0;
    for (let i = i0; i <= i1; i++) {
      out[i] = Math.max(out[i] as number, smootherstep(t / rampS));
      t += dt(i);
    }
    t = 0;
    for (let i = i1; i >= i0; i--) {
      out[i] = Math.min(out[i] as number, smootherstep(t / rampS));
      t += dt(i);
    }
  }
  return out;
}

/** The amount at distance `s`, linearly between samples. */
export function cloudAt(table: Table, profile: Float32Array, s: number): number {
  const x = Math.max(0, Math.min(profile.length - 1, s / table.step));
  const i = Math.floor(x);
  const a = profile[i] as number;
  const b = profile[Math.min(profile.length - 1, i + 1)] as number;
  return a + (b - a) * (x - i);
}

/** Seconds at full speed the pass is thick (≥ 0.9), around its range. */
export function thickSeconds(table: Table, profile: Float32Array, r: PassRange): number {
  let t = 0;
  const mid = Math.round((r.s0 + r.s1) / 2 / table.step);
  for (let i = mid; i < profile.length && (profile[i] as number) >= 0.9; i++)
    t += table.step / Math.max(1, table.v[i] as number);
  for (let i = mid - 1; i >= 0 && (profile[i] as number) >= 0.9; i--)
    t += table.step / Math.max(1, table.v[i] as number);
  return t;
}
