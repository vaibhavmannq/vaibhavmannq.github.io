/**
 * The flight's clearance (spec §8, plan F1 Task 2): every point of the path against the ground and against the
 * world's solid things (rock, trees, the arch), so the camera never grazes or passes through anything. Pure: the
 * obstacles come in as coast-coordinate points (tools/journey/obstacles.ts decodes the world's files into them).
 */
import type { HeightAt, Table } from './flight';
import type { Vec3 } from './types';

/** A spatial hash of points, `cell` metres square in plan. */
export interface Obstacles {
  cell: number;
  points: Map<string, Vec3[]>;
}

const key = (i: number, j: number) => `${i},${j}`;

export function obstaclesFrom(points: readonly Vec3[], cell = 8): Obstacles {
  const map = new Map<string, Vec3[]>();
  for (const p of points) {
    const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell));
    const list = map.get(k);
    if (list) list.push(p);
    else map.set(k, [p]);
  }
  return { cell, points: map };
}

export interface Hit {
  /** metres along the path */
  s: number;
  at: Vec3;
  distance: number;
  what: 'ground' | 'mesh';
}

/** The nearest obstacle point to `p` within `reach` metres (Infinity when none). */
export function nearest(obs: Obstacles, p: Vec3, reach: number): number {
  const i0 = Math.floor((p[0] - reach) / obs.cell);
  const i1 = Math.floor((p[0] + reach) / obs.cell);
  const j0 = Math.floor((p[1] - reach) / obs.cell);
  const j1 = Math.floor((p[1] + reach) / obs.cell);
  let best = Number.POSITIVE_INFINITY;
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++)
      for (const q of obs.points.get(key(i, j)) ?? []) {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        if (d < best) best = d;
      }
  return best;
}

/** Pure: every sample of the path closer than `mesh` m to an obstacle point or `ground` m to the ground. */
export function clearanceHits(
  t: Table,
  obs: Obstacles,
  heightAt: HeightAt,
  opts: { mesh: number; ground: number; every: number } = { mesh: 1.5, ground: 0.45, every: 0.5 },
): Hit[] {
  const hits: Hit[] = [];
  const stride = Math.max(1, Math.round(opts.every / t.step));
  for (let i = 0; i < t.pos.length; i += stride) {
    const p = t.pos[i] as Vec3;
    const s = i * t.step;
    const above = p[2] - Math.max(0, heightAt(p[0], p[1]));
    if (above < opts.ground - 1e-6) hits.push({ s, at: p, distance: above, what: 'ground' });
    const d = nearest(obs, p, opts.mesh);
    if (d < opts.mesh) hits.push({ s, at: p, distance: d, what: 'mesh' });
  }
  return hits;
}
