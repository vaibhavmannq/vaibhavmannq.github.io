/**
 * The wind's clearance over solid things (spec 2026-12-10 §2.4, T6): a baked floor in the wind's own coordinates.
 *
 * Known pattern: configuration space (Lozano-Pérez 1983): grow every obstacle by the camera's radius and keep the
 * camera's point out of the grown shapes. A camera that only goes over things needs just the highest grown top over
 * each spot, a max-filtered floor height map, as terrain-following flight reads one.
 *
 * Ours: every solid thing's points (tools/journey/obstacles.ts: arch, stacks, cliffs, grove, rim trees, columns,
 * crags, dressing) grown by GROW metres, binned along the route (`s`, BIN m) and across it (`d`, BIN m, over the
 * corridor's width + 5 m); only the bins where something stands above the wind's own ground clearance are kept: a
 * sparse list in `public/world/journey/clear.bin`, with a hash of the route's keys (a stale bake is ignored, and fails
 * the tests). Pure; coast axes (x east, y north, z up).
 */
import type { HeightAt, Key, Table } from './flight';
import type { Vec3 } from './types';

/** metres: a bin's side, along and across the route */
export const BIN = 2;
/** metres: the camera's clearance from any point, plus a bin's half diagonal (the camera may stand anywhere in it) */
export const GROW = 2.5 + BIN * Math.SQRT1_2;
const MAGIC = 0x31524c43; // 'CLR1'
const HEADER = 12;
const RECORD = 6;

/** FNV-1a of the keys as the table is built from them (position, speed, width): a different route, a different hash. */
export function keysHash(keys: readonly Key[]): number {
  const text = keys.map((k) => `${k.x},${k.y},${k.v},${k.w ?? ''}`).join(';');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The route's frame at `s`: its point and its unit heading (as the flight works it out, from the samples 1 m either side). */
export function frameAt(t: Table, s: number): { x: number; y: number; dx: number; dy: number } {
  const at = (q: number) => {
    const f = Math.max(0, Math.min(t.pos.length - 1, q / t.step));
    const i = Math.min(t.pos.length - 2, Math.floor(f));
    const w = f - i;
    const a = t.pos[i] as Vec3;
    const b = t.pos[i + 1] as Vec3;
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w] as const;
  };
  const [x, y] = at(s);
  const [ax, ay] = at(Math.max(0, s - 1));
  const [bx, by] = at(s + 1);
  const l = Math.hypot(bx - ax, by - ay) || 1;
  return { x, y, dx: (bx - ax) / l, dy: (by - ay) / l };
}

export interface ClearRecord {
  s: number;
  d: number;
  /** the grown top, metres above sea level */
  top: number;
}

/**
 * Pure: bake the floor. For each bin centre along the route (every BIN m) and across it (every BIN m within the
 * corridor's width + 5 m), the highest point within GROW m in plan, plus the clearance; kept where it stands more than
 * `clear` over the wind's own ground there. `points` coast (x, y, z).
 */
export function bakeClear(t: Table, points: readonly Vec3[], ground: HeightAt, clear = 2.5): ClearRecord[] {
  const cell = 8;
  const hash = new Map<number, Vec3[]>();
  const key = (i: number, j: number) => i * 100003 + j;
  for (const p of points) {
    const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell));
    const l = hash.get(k);
    if (l) l.push(p);
    else hash.set(k, [p]);
  }
  const out: ClearRecord[] = [];
  const nS = Math.floor(t.length / BIN);
  for (let sb = 0; sb <= nS; sb++) {
    const s = sb * BIN;
    const f = frameAt(t, s);
    const width = (t.width[Math.min(t.width.length - 1, Math.round(s / t.step))] as number) + 5;
    const dMax = Math.ceil(width / BIN);
    for (let db = -dMax; db <= dMax; db++) {
      const d = db * BIN;
      // right of the heading: (dir.y, −dir.x), as windStep
      const x = f.x + f.dy * d;
      const y = f.y - f.dx * d;
      let top = Number.NEGATIVE_INFINITY;
      for (let i = Math.floor((x - GROW) / cell); i <= Math.floor((x + GROW) / cell); i++)
        for (let j = Math.floor((y - GROW) / cell); j <= Math.floor((y + GROW) / cell); j++)
          for (const p of hash.get(key(i, j)) ?? [])
            if (Math.hypot(p[0] - x, p[1] - y) <= GROW && p[2] + clear > top) top = p[2] + clear;
      if (top > Math.max(0, ground(x, y)) + clear + 0.1) out.push({ s: sb, d: db, top });
    }
  }
  return out;
}

/** Pure: the file's bytes. */
export function encodeClear(records: readonly ClearRecord[], hash: number): ArrayBuffer {
  const buf = new ArrayBuffer(HEADER + records.length * RECORD);
  const v = new DataView(buf);
  v.setUint32(0, MAGIC, true);
  v.setUint32(4, hash, true);
  v.setUint32(8, records.length, true);
  records.forEach((r, i) => {
    const o = HEADER + i * RECORD;
    v.setUint16(o, r.s, true);
    v.setInt16(o + 2, r.d, true);
    v.setInt16(o + 4, Math.ceil(r.top * 10), true);
  });
  return buf;
}

/** The floor at a point of the corridor. */
export interface ClearTable {
  readonly hash: number;
  readonly count: number;
  /** the highest grown top within a bin of (s, d), metres above sea level; −Infinity where nothing stands */
  top(s: number, d: number): number;
}

/** Pure: read the file (null if it is not one). */
export function decodeClear(buf: ArrayBuffer): ClearTable | null {
  if (buf.byteLength < HEADER) return null;
  const v = new DataView(buf);
  if (v.getUint32(0, true) !== MAGIC) return null;
  const hash = v.getUint32(4, true);
  const count = v.getUint32(8, true);
  if (buf.byteLength < HEADER + count * RECORD) return null;
  // by s bin: the records of each (the bake writes them in s order)
  const bySb = new Map<number, { d: number; top: number }[]>();
  for (let i = 0; i < count; i++) {
    const o = HEADER + i * RECORD;
    const sb = v.getUint16(o, true);
    const l = bySb.get(sb) ?? [];
    l.push({ d: v.getInt16(o + 2, true), top: v.getInt16(o + 4, true) / 10 });
    bySb.set(sb, l);
  }
  return {
    hash,
    count,
    top(s, d) {
      // the four bins around the point (conservative: the highest)
      const s0 = Math.floor(s / BIN);
      const d0 = Math.floor(d / BIN);
      let m = Number.NEGATIVE_INFINITY;
      for (let sb = s0; sb <= s0 + 1; sb++)
        for (const r of bySb.get(sb) ?? []) if ((r.d === d0 || r.d === d0 + 1) && r.top > m) m = r.top;
      return m;
    },
  };
}
