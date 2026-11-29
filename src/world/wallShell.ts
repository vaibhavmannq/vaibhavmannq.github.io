import { mulberry32 } from '../shared/random';
import { runAll } from '../shared/slice';
import { BOWL, FALLS_AZ, wallHeight, wallRadius } from './bowl';

/**
 * s37 (Phase 3 finish plan §3 Night 1; the render `night_hybrid_vivid.jpg`): Night's walls as one continuous cliff of
 * layered stone instead of ~1 900 thin prisms in a ring (R275: "a fence of vertical columns", a picket fence once
 * brown). The render's wall is chunky blocks 5-11 m wide parted by deep rounded grooves, crossed by horizontal strata
 * that alternate in tone and relief, some blocks broken lower with the wall set back behind them (stepped tiers), and a
 * lumpy rim that rolls over under moss. Here that is a grid over (azimuth, a cross-section: the face up, the rim's roll,
 * the top back to the crater's crest, the back down), pure data, drawn in the shared rock material (D13).
 * `?wall=columns` keeps the prisms. Coast axes: x east, y north, z up, metres; azimuths from north, clockwise.
 */
export type WallKind = 'shell' | 'columns';
export const WALL_DEFAULT: WallKind = 'shell'; // s37: after the full-size review (shots .superpowers/w100/s37/r1, sh12-16)
export function wallKind(search: string = typeof location === 'undefined' ? '' : location.search): WallKind {
  const q = new URLSearchParams(search).get('wall');
  return q === 'shell' || q === 'columns' ? q : WALL_DEFAULT;
}

/** One turn of the wall measured on its mean line, metres. */
const L = 2 * Math.PI * BOWL.radius;

/** TEMP s37 (prototype): `?wsh=du,rows` the grid's density while its cost is measured. */
const WSH = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('wsh') ?? '');
  const [d, n, sp] = q.split(',').map(Number);
  return {
    du: Number.isFinite(d) && (d as number) > 0 ? (d as number) : 0.8, // s37: 0.42 x 128 cost +2.0 ms at low; 0.8 x 72 +0.1 (abs/)
    rows: Number.isFinite(n) && (n as number) > 8 ? Math.round(n as number) : 72,
    spur: Number.isFinite(sp) ? (sp as number) : 5.2,
  };
})();
export const SHELL = {
  /** grid steps: along the wall (m on the mean line), and the face's rows (count) */
  du: WSH.du,
  faceRows: WSH.rows,
  /** the face starts under the lagoon (its floor is ~-3 m at the wall) */
  foot: -3.2,
  /** the rim's roll-over radius, m */
  lip: 1.6,
  /** the top runs back this far from the face, falling this much, to meet the crater's crest (coast.py) */
  top: 14,
  topFall: 2.6,
  /** the falls' slot: half-width and its shoulders (degrees), its back face behind wallRadius (m) */
  notch: { half: 8.5, edge: 3.5, back: 2.0 },
  /** how far the eye's buttress (BOWL.spur) stands back from the prisms' line, m */
  spurBack: WSH.spur,
  seed: 77,
} as const;

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function hash2(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise, 0..1. */
function vnoise(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
/** Noise along the wall that closes on itself (s in metres round the turn), -0.5..0.5. */
function ringNoise(s: number, z: number, f: number, seed: number): number {
  const a = vnoise(s * f, z * f, seed);
  if (s < L - 12) return a - 0.5;
  const b = vnoise((s - L) * f, z * f, seed);
  return a + (b - a) * smooth(L - 12, L, s) - 0.5;
}

interface Groove {
  u: number;
  depth: number;
  width: number;
  z0: number;
  z1: number;
}
export interface Block {
  /** where it starts round the wall (m on the mean line) and its width */
  s0: number;
  w: number;
  /** how far it stands proud of the wall's line toward the lagoon, m */
  out: number;
  /** how far its top stands under the rim, m */
  drop: number;
  /** its tier: below this share of the rim the block stands proud, above it the wall is set back by `back` m */
  tier: number;
  back: number;
  /** the groove that parts it from the next block: depth and half-width, m; its wander's phase */
  crease: number;
  cw: number;
  phase: number;
  /** its tone (± share) */
  tone: number;
  /** shallower grooves inside it */
  grooves: Groove[];
}

/** Pure: the blocks round the wall, seeded; the two beside the falls' slot stand proud and full height. */
export function shellBlocks(): Block[] {
  const r = mulberry32(SHELL.seed);
  const out: Block[] = [];
  // from the falls' slot's east side round to its west side; the slot is a block of its own (its face is the notch's)
  const notchS = (SHELL.notch.half / 360) * L;
  const end = L - notchS;
  let s = notchS;
  while (s < end - 0.01) {
    let w = 6.5 + 10 * r() ** 1.4;
    if (end - (s + w) < 6) w = end - s;
    const tiered = r() < 0.38;
    const g: Groove[] = [];
    const ng = Math.floor(r() * (w > 11 ? 3.2 : 1.8));
    for (let i = 0; i < ng; i++) {
      const z0 = -2 + 14 * r();
      g.push({ u: 0.22 + 0.56 * r(), depth: 0.45 + 0.6 * r(), width: 0.35 + 0.4 * r(), z0, z1: z0 + 8 + 26 * r() });
    }
    out.push({
      s0: s % L,
      w,
      out: -1.1 + 2.9 * r(),
      drop: r() < 0.25 ? 1.5 + 3.5 * r() : 1.0 * r(),
      tier: tiered ? 0.3 + 0.38 * r() : 9,
      back: 1.4 + 2.2 * r(),
      // some joints deep clefts, some nearly closed (an even depth beat a rhythm of posts at a slant)
      crease: r() < 0.3 ? 0.3 + 0.4 * r() : 1.3 + 1.6 * r(),
      cw: 0.75 + 0.6 * r(),
      phase: r() * 6.283,
      tone: (r() - 0.5) * 0.26,
      grooves: g,
    });
    s += w;
  }
  // the falls' flanks (the render: the falls in a slot between two blocks that stand forward)
  const first = out[0] as Block;
  const last = out[out.length - 1] as Block;
  for (const b of [first, last]) Object.assign(b, { out: 1.3, drop: 0, tier: 9 });
  out.push({ s0: end, w: 2 * notchS, out: 0, drop: 0, tier: 9, back: 0, crease: 0.6, cw: 0.6, phase: 0, tone: -0.1, grooves: [] });
  return out;
}

interface Stratum {
  z: number;
  relief: number;
  tone: number;
}
/** Pure: the horizontal strata, foot to rim: 2.2-4.4 m thick, alternating in tone, each a little proud or recessed. */
export function shellStrata(): Stratum[] {
  const r = mulberry32(SHELL.seed + 5);
  const out: Stratum[] = [];
  let z = -4;
  let i = 0;
  while (z < 44) {
    out.push({ z, relief: (r() - 0.45) * 1.0, tone: (i % 2 ? 0.32 : -0.26) + (r() - 0.5) * 0.18 });
    z += 2.2 + 2.2 * r();
    i++;
  }
  return out;
}

const BLOCKS = shellBlocks();
const STRATA = shellStrata();
const BLEND = 1.3;

function blockAt(s: number): number {
  let lo = 0;
  let hi = BLOCKS.length - 1;
  if (s < (BLOCKS[0] as Block).s0) return BLOCKS.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if ((BLOCKS[m] as Block).s0 <= s) lo = m;
    else hi = m - 1;
  }
  return lo;
}
const nb = (k: number) => BLOCKS[(k + BLOCKS.length) % BLOCKS.length] as Block;
/** A block boundary's sideways wander up the wall, m (no joint is a ruled line). */
const shift = (b: Block, z: number) => 0.5 * Math.sin(0.19 * z + b.phase) + 0.28 * Math.sin(0.53 * z + 2 * b.phase);

interface At {
  k: number;
  /** the share of the neighbouring block in this point's values (0.5 on the boundary) */
  mix: number;
  other: Block;
  /** distance to the nearest boundary, m; the point's place across its block (0..1) */
  d: number;
  u: number;
}
function at(s: number, z: number): At {
  const k = blockAt(s);
  const b = nb(k);
  let ds = s - b.s0;
  if (ds < 0) ds += L;
  const dl = ds - shift(b, z);
  const dr = b.w + shift(nb(k + 1), z) - ds;
  const left = dl < dr;
  const d = left ? dl : dr;
  return { k, mix: 1 - smooth(-BLEND, BLEND, d), other: left ? nb(k - 1) : nb(k + 1), d, u: ds / b.w };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The falls' slot: 1 inside it, 0 past its shoulders. */
function notchShare(az: number): number {
  return 1 - smooth(SHELL.notch.half, SHELL.notch.half + SHELL.notch.edge, Math.abs(wrap(az - FALLS_AZ)));
}

/** Pure: the top of the wall at an azimuth (before the rim's lumps), m. */
export function shellTop(az: number): number {
  const s = ((((az % 360) + 360) % 360) / 360) * L;
  const p = at(s, 30);
  const drop = lerp(nb(p.k).drop, p.other.drop, p.mix);
  const n = notchShare(az);
  return lerp(
    wallHeight(az) - drop + 0.9 * ringNoise(s, 0, 0.22, SHELL.seed + 3) + 0.5 * ringNoise(s, 5, 0.6, SHELL.seed + 8),
    wallHeight(az),
    n,
  );
}

function strataAt(z: number, az: number, b: Block): { relief: number; tone: number; j: number } {
  const a = rad(az);
  // each block's strata sit a little higher or lower (a block settles on its own), so no band is a ruled line round
  // the wall; and the bands wave
  const zz =
    z +
    0.6 * Math.sin(b.phase * 3.1) +
    0.35 * Math.sin(2 * a + 1.3) +
    0.25 * Math.sin(6 * a + 0.4) +
    0.15 * Math.sin(17 * a);
  let j = 0;
  while (j < STRATA.length - 1 && (STRATA[j + 1] as Stratum).z <= zz) j++;
  const cur = STRATA[j] as Stratum;
  const next = STRATA[Math.min(j + 1, STRATA.length - 1)] as Stratum;
  const prev = STRATA[Math.max(j - 1, 0)] as Stratum;
  // a sharp step at each boundary (0.25 m), so the relief reads as ledges and overhangs
  const up = smooth(next.z - 0.25, next.z, zz);
  const dn = 1 - smooth(cur.z, cur.z + 0.25, zz);
  // a band's relief swells and pinches out along the wall (eroded unevenly)
  const swell = 0.35 + 0.65 * vnoise((rad(az) * BOWL.radius) / 9, j * 1.7, SHELL.seed + 6);
  const relief =
    (cur.relief + (next.relief - cur.relief) * up * 0.5 + (prev.relief - cur.relief) * dn * 0.5) * swell;
  const tone = cur.tone + (next.tone - cur.tone) * up * 0.5 + (prev.tone - cur.tone) * dn * 0.5;
  return { relief, tone, j };
}

/** Pure: the face's radius from the bowl's middle at an azimuth and a height, m (and what made it). */
export function shellFace(
  az: number,
  z: number,
  /** the top here (shellTop), when the caller has it */
  topHere?: number,
): { r: number; crease: number; groove: number; tone: number; stratum: number; block: number; ledge: number } {
  const s = ((((az % 360) + 360) % 360) / 360) * L;
  const p = at(s, z);
  const b = nb(p.k);
  const o = p.other;
  const top = topHere ?? shellTop(az);
  const out = lerp(b.out, o.out, p.mix);
  const tier = lerp(b.tier, o.tier, p.mix) * top;
  const back = lerp(b.back, o.back, p.mix);
  const crease = lerp(b.crease, o.crease, 0.5) * Math.exp(-((p.d / lerp(b.cw, o.cw, 0.5)) ** 2));
  let groove = 0;
  for (const g of b.grooves)
    groove +=
      g.depth *
      Math.exp(-((((p.u - g.u) * b.w) / g.width) ** 2)) *
      smooth(g.z0, g.z0 + 2.5, z) *
      (1 - smooth(g.z1 - 2.5, g.z1, z));
  const bulge = 0.85 * Math.sin(Math.PI * clamp01(p.u)) ** 0.6 * (1 - p.mix);
  const st = strataAt(z, az, b);
  const ledge = smooth(tier, tier + 0.45, z);
  const noise =
    0.5 * ringNoise(s, z * 0.8, 0.12, SHELL.seed + 7) +
    0.26 * ringNoise(s, z, 0.33, SHELL.seed + 1) +
    0.12 * ringNoise(s, z, 1.05, SHELL.seed + 2);
  // the buttress on the eye's left stands back (s37: 3.4 m from the lens it filled the left view as one flat dark wall)
  const spur = SHELL.spurBack * Math.exp(-((wrap(az - BOWL.spur.az) / BOWL.spur.width) ** 2));
  let r = wallRadius(az) + 0.6 + spur - out - bulge + crease + groove + st.relief + back * ledge + noise;
  const n = notchShare(az);
  if (n > 0) r = lerp(r, wallRadius(az) + SHELL.notch.back + 0.1 * noise, n);
  return {
    r,
    crease: crease + groove,
    groove,
    tone: b.tone * (1 - p.mix) + o.tone * p.mix + st.tone,
    stratum: st.j,
    block: p.mix < 0.5 ? p.k : (BLOCKS.indexOf(o) as number),
    ledge,
  };
}

export interface ShellData {
  /** coast axes */
  position: Float32Array;
  normal: Float32Array;
  light: Float32Array;
  moss: Float32Array;
  column: Float32Array;
  index: Uint32Array;
}

/** Rows of the cross-section past the face: the rim's roll, the top, the back. */
const LIP_ROWS = 4;
const TOP_ROWS = 7;
const BACK_ROWS = 2;
/** The eye's near field for the finer relief, m. */
const NEAR = 16;
const N_OF = () => Math.round(L / SHELL.du);
export const SHELL_ROWS = SHELL.faceRows + 1 + LIP_ROWS + TOP_ROWS + BACK_ROWS;
/** The rock material's column cell (arch.ts COLUMN): one cell per stratum, so each band takes a tone of its own. */
const COLUMN = 1.8;
/** Toward Night's aurora (corona.ts: its main fold's foot, az ~-20, el ~18-25), coast axes. */
const AUR = [Math.sin(rad(-20)) * Math.cos(rad(25)), Math.cos(rad(-20)) * Math.cos(rad(25)), Math.sin(rad(25))] as const;
/** Toward Night's moon (shots.json night.moon: az 140, el 22), coast axes. */
const MOON = [
  Math.sin(rad(140)) * Math.cos(rad(22)),
  Math.cos(rad(140)) * Math.cos(rad(22)),
  Math.sin(rad(22)),
] as const;
/** The face's cells, m: along the wall and up it. */
const CELL_W = 6.5;
const CELL_H = 1.5;

/** Pure: the wall as a closed ring grid with the rock material's per-vertex values (`fallsAt` for the spray's moss). */
export function shellGeometry(fallsAt: { x: number; y: number }, eye?: { x: number; y: number }): ShellData {
  return runAll(shellGeometrySteps(fallsAt, eye));
}

/** The same in steps (boot runs it in slices, so the lantern room keeps drawing: ~110-170 ms here at once). */
export function* shellGeometrySteps(
  fallsAt: { x: number; y: number },
  /** the stop's eye: the rock within NEAR m of it gets finer relief and cracks (the left view's buttress, R275) */
  eye?: { x: number; y: number },
): Generator<void, ShellData> {
  const nearOf = (x: number, y: number) => (eye ? 1 - smooth(NEAR * 0.4, NEAR, Math.hypot(x - eye.x, y - eye.y)) : 0);
  const near = new Float32Array(N_OF() * SHELL_ROWS);
  const N = Math.round(L / SHELL.du);
  const R = SHELL_ROWS;
  const nv = N * R;
  const position = new Float32Array(nv * 3);
  const zone = new Uint8Array(nv); // 0 face, 1 rim's roll, 2 top, 3 back
  const crease = new Float32Array(nv);
  const tone = new Float32Array(nv);
  const block = new Float32Array(nv);
  for (let i = 0; i < N; i++) {
    const az = (i / N) * 360;
    const sa = Math.sin(rad(az));
    const ca = Math.cos(rad(az));
    const s = (i / N) * L;
    const n = notchShare(az);
    const top = shellTop(az);
    const lip = lerp(SHELL.lip, 0.25, n);
    const zf = top - lip;
    const put = (j: number, r: number, z: number, zn: number, f?: ReturnType<typeof shellFace>) => {
      const v = i * R + j;
      position[v * 3] = BOWL.x + sa * r;
      position[v * 3 + 1] = BOWL.y + ca * r;
      position[v * 3 + 2] = z;
      zone[v] = zn;
      crease[v] = f?.crease ?? 0;
      tone[v] = f?.tone ?? 0;
      block[v] = f?.block ?? -1;
    };
    for (let j = 0; j <= SHELL.faceRows; j++) {
      const z = SHELL.foot + ((zf - SHELL.foot) * j) / SHELL.faceRows;
      const f = shellFace(az, z, top);
      const w = nearOf(BOWL.x + sa * f.r, BOWL.y + ca * f.r);
      const rr = w > 0 ? f.r + w * (0.32 * ringNoise(s, z, 0.85, SHELL.seed + 12) + 0.14 * ringNoise(s, z, 2.6, SHELL.seed + 13)) : f.r;
      near[i * R + j] = w;
      put(j, rr, z, 0, f);
    }
    const f0 = shellFace(az, zf, top);
    const rc = f0.r + lip;
    for (let k = 1; k <= LIP_ROWS; k++) {
      const ph = (k / LIP_ROWS) * (Math.PI / 2);
      put(SHELL.faceRows + k, rc - lip * Math.cos(ph), zf + lip * Math.sin(ph), 1, f0);
    }
    const rEnd = wallRadius(az) + SHELL.top;
    for (let k = 1; k <= TOP_ROWS; k++) {
      const t = k / TOP_ROWS;
      const r = rc + (rEnd - rc) * t;
      const lump = 0.55 * ringNoise(s, r * 0.6, 0.3, SHELL.seed + 4) * Math.sin(Math.PI * t);
      put(SHELL.faceRows + LIP_ROWS + k, r, top + lump - SHELL.topFall * t * t, 2);
    }
    put(SHELL.faceRows + LIP_ROWS + TOP_ROWS + 1, rEnd + 0.6, top - SHELL.topFall - 2, 3);
    put(SHELL.faceRows + LIP_ROWS + TOP_ROWS + 2, rEnd + 1.6, SHELL.foot, 3);
    if (i % 24 === 23) yield;
  }
  // quads round the ring; the face looks toward the bowl's middle
  const index = new Uint32Array(N * (R - 1) * 6);
  let t = 0;
  for (let i = 0; i < N; i++) {
    const i1 = (i + 1) % N;
    for (let j = 0; j < R - 1; j++) {
      const a = i * R + j;
      const b = i1 * R + j;
      const c = i1 * R + j + 1;
      const d = i * R + j + 1;
      index.set([a, b, c, a, c, d], t);
      t += 6;
    }
  }
  const normal = new Float32Array(nv * 3);
  const P = position;
  const add = (v: number, nx: number, ny: number, nz: number) => {
    normal[v] = (normal[v] as number) + nx;
    normal[v + 1] = (normal[v + 1] as number) + ny;
    normal[v + 2] = (normal[v + 2] as number) + nz;
  };
  for (let q = 0; q < index.length; q += 3) {
    const a = (index[q] as number) * 3;
    const b = (index[q + 1] as number) * 3;
    const c = (index[q + 2] as number) * 3;
    const ax = P[a] as number;
    const ay = P[a + 1] as number;
    const az = P[a + 2] as number;
    const e1x = (P[b] as number) - ax;
    const e1y = (P[b + 1] as number) - ay;
    const e1z = (P[b + 2] as number) - az;
    const e2x = (P[c] as number) - ax;
    const e2y = (P[c + 1] as number) - ay;
    const e2z = (P[c + 2] as number) - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    add(a, nx, ny, nz);
    add(b, nx, ny, nz);
    add(c, nx, ny, nz);
    if (q % 60000 === 59997) yield;
  }
  for (let v = 0; v < nv; v++) {
    const l = Math.hypot(normal[v * 3] as number, normal[v * 3 + 1] as number, normal[v * 3 + 2] as number) || 1;
    normal[v * 3] = (normal[v * 3] as number) / l;
    normal[v * 3 + 1] = (normal[v * 3 + 1] as number) / l;
    normal[v * 3 + 2] = (normal[v * 3 + 2] as number) / l;
  }
  const light = new Float32Array(nv);
  const moss = new Float32Array(nv);
  const column = new Float32Array(nv * 2);
  for (let v = 0; v < nv; v++) {
    const x = position[v * 3] as number;
    const y = position[v * 3 + 1] as number;
    const z = position[v * 3 + 2] as number;
    const nz = normal[v * 3 + 2] as number;
    const zn = zone[v] as number;
    const azr = Math.atan2(x - BOWL.x, y - BOWL.y);
    const height = clamp01((z + 2) / 40);
    // dark wet seeps down from the rim in streaks (as the prisms', bowlGeometry)
    const streak = Math.sin(azr * 23 + 1.1) * 0.6 + Math.sin(azr * 41 + 0.3) * 0.4;
    const seep = clamp01((streak - 0.45) / 0.4);
    // the grooves and the undersides of the strata's overhangs see less sky
    const occl = 1 - 0.62 * clamp01((crease[v] as number) / 1.6) - 0.4 * clamp01(-nz * 2.2);
    const sky = 0.22 + 0.78 * height ** 1.15;
    // the moon's side (Night's moon, az 140, 22 deg up, behind the eye on the right): the bowl lies in the south rim's
    // shadow, so the light it scatters is baked here: faces turned to it lighter, faces turned away darker, so each
    // block reads round (the render's blocks: a lit flank and a dark one)
    const toMoon =
      (normal[v * 3] as number) * MOON[0] + (normal[v * 3 + 1] as number) * MOON[1] + nz * MOON[2];
    // and the aurora's (north-west, ~25 deg up): it lights the faces turned to it, most of all the near buttress
    const toAur =
      (normal[v * 3] as number) * AUR[0] + (normal[v * 3 + 1] as number) * AUR[1] + nz * AUR[2];
    const side = 0.72 + 0.6 * clamp01(toMoon) - 0.12 * clamp01(-toMoon) + (0.6 + 0.4 * (near[v] as number)) * clamp01(toAur);
    const nw = near[v] as number;
    light[v] = Math.max(
      0.12,
      (1 + 0.45 * nw) * sky * side * (1 + (tone[v] as number)) * occl * (1 - 0.35 * seep * (0.4 + 0.6 * height)),
    );
    const spray = Math.max(0, 1 - Math.hypot(x - fallsAt.x, y - fallsAt.y) / 28);
    const wet = Math.max(0, 1 - Math.max(0, z - 0.6) / 2.6) * 0.75;
    // the rim's roll: moss in cushions, bare rock between (a full cap drew a neon outline under the aurora's green)
    const cushion = smooth(0.42, 0.62, vnoise(Math.atan2(x - BOWL.x, y - BOWL.y) * 9, z * 0.3, SHELL.seed + 11));
    moss[v] =
      zn === 1
        ? 0.05 + 0.6 * cushion
        : zn === 2
          ? 0.5 + 0.5 * cushion
        : zn === 3
          ? 0.6
          : Math.min(
              1,
              smooth(0.22, 0.6, nz) * 0.9 +
                wet +
                spray * 0.4 +
                // cushions of moss on the near rock (the left view: its form shows where they catch the aurora)
                (near[v] as number) * 0.75 * smooth(0.5, 0.7, vnoise(x * 0.45, z * 0.6 + y * 0.3, SHELL.seed + 14)),
            );
    // the material's cell pattern laid on the face itself (along the wall x up, its z drift taken out): cells wider
    // than tall, so the per-pixel joints read as bedded, jointed stone, not upright columns; the rim's top and back one
    // cell (moss covers them). The ring's seam (s = L -> 0) lies behind the falls.
    if (zn === 0) {
      // near the eye the cells are finer (a crack every metre or two, not six), blended so the pattern stays whole
      const sv = ((v / R) | 0) * SHELL.du;
      const k = 1 + 1.6 * (near[v] as number);
      column[v * 2] = sv * k * (COLUMN / CELL_W) - z * 0.04;
      column[v * 2 + 1] = z * k * (COLUMN / CELL_H) + z * 0.03;
    } else {
      column[v * 2] = COLUMN * 0.5 - z * 0.04;
      column[v * 2 + 1] = COLUMN * 0.5 + z * 0.03;
    }
    if (v % 16384 === 16383) yield;
  }
  return { position, normal, light, moss, column, index };
}

/**
 * Pure (shell walls): shrubs on the tiers' ledges, the ones the stop faces, as grove instances (10 floats each: model,
 * x, y, z, scale ×3, 0, 0, turn), most near the falls; none in the falls' slot.
 */
export function shellLedgePlants(): Float32Array {
  const r = mulberry32(SHELL.seed + 9);
  const out: number[] = [];
  for (const b of BLOCKS) {
    if (b.tier > 1) continue;
    for (let q = 0; q < 2; q++) {
      const s = b.s0 + b.w * (0.25 + 0.5 * r());
      const az = (s / L) * 360;
      const off = Math.abs(wrap(az - FALLS_AZ));
      if (off < SHELL.notch.half + SHELL.notch.edge + 2 || off > 75 || r() > 0.8) continue;
      const z = b.tier * shellTop(az);
      const f = shellFace(az, z + 0.6);
      const rr = f.r - 0.6 * b.back * 0.5;
      const scale = 0.9 + 0.6 * r();
      out.push(3, BOWL.x + Math.sin(rad(az)) * rr, BOWL.y + Math.cos(rad(az)) * rr, z + 0.1, scale, scale, scale, 0, 0, r() * 6.283);
    }
  }
  return Float32Array.from(out);
}
