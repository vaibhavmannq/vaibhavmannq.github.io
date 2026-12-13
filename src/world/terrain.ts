import {
  cameraPosition,
  dot,
  Fn,
  float,
  fwidth,
  If,
  max,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  reflect,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  NoColorSpace,
  type Node,
  RepeatWrapping,
  Sphere,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three/webgpu';
import { STOPS } from '../journey/stops';
import { STOP_IDS } from '../journey/types';
import { runAll } from '../shared/slice';
import { groundWeightsNode } from './ground';
import type { GridMeta, RingMeta } from './heights';
import { approachShown, INLET } from './inlet';
import type { LightUniforms } from './light';
import { EYE_ONLY_LAYER } from './meadow';
import { noise3 } from './noise';
import type { WorldPart } from './part';
import { type FreshWater, seaWetNode, tideBands } from './rock';
import type { Sky } from './sky';
import { mixSurface, surfaceAt, surfaces, toViewNormal, W2, W2K } from './surface';

const dequant = (q: number, lo: number, hi: number) => lo + (q * (hi - lo)) / 65535;

/** The base grid as one mesh (three.js axes), with UVs onto the north-up colour map. */
/** Night's index: the stop where the ground leaves the mirror (R203). */
const NIGHT = STOP_IDS.indexOf('night');

export function baseGeometry(q: Uint16Array, m: GridMeta): BufferGeometry {
  return runAll(baseGeometrySteps(q, m));
}

/**
 * `baseGeometry` as steps (shared/slice.ts; s29 Task 7b: built in one go, with three's `computeVertexNormals`, it froze
 * the lantern room ~0.15 s). The normals are three's own sum (each face's (c − b) × (a − b) added to its corners, kept
 * in float32, then normalised), worked out here a few rows at a time: the same numbers to the bit.
 */
export function* baseGeometrySteps(
  q: Uint16Array,
  m: GridMeta,
  /** a patch of finer ground (Task 10): its UVs map onto the base's colour map */
  patchOf?: GridMeta,
  /**
   * The base's cells to leave out (Task 10): under each patch, whose edges lie on the 8 m lines. Left out of the mesh, not
   * cut per pixel (s30: on the phone the base drawn under the patch and thrown away pixel by pixel cost ~3 fps in rides).
   */
  holes: readonly { x0: number; y0: number; x1: number; y1: number }[] = [],
): Generator<void, BufferGeometry> {
  const frame = patchOf ?? m;
  const uSpan = (frame.nx - 1) * frame.step;
  const vSpan = (frame.ny - 1) * frame.step;
  const pos = new Float32Array(m.nx * m.ny * 3);
  const uvs = new Float32Array(m.nx * m.ny * 2);
  for (let j = 0; j < m.ny; j++) {
    if ((j & 31) === 0) yield;
    for (let i = 0; i < m.nx; i++) {
      const k = j * m.nx + i;
      pos[k * 3] = m.x0 + i * m.step;
      pos[k * 3 + 1] = dequant(q[k] as number, m.lo, m.hi);
      pos[k * 3 + 2] = -(m.y0 + j * m.step);
      uvs[k * 2] = patchOf ? (m.x0 + i * m.step - frame.x0) / uSpan : i / (m.nx - 1);
      uvs[k * 2 + 1] = patchOf ? (m.y0 + j * m.step - frame.y0) / vSpan : j / (m.ny - 1);
    }
  }
  const index = new Uint32Array((m.nx - 1) * (m.ny - 1) * 6);
  let n = 0;
  const inHole = (i: number, j: number) => {
    const cx = m.x0 + (i + 0.5) * m.step;
    const cy = m.y0 + (j + 0.5) * m.step;
    return holes.some((h) => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1);
  };
  for (let j = 0; j < m.ny - 1; j++)
    for (let i = 0; i < m.nx - 1; i++) {
      if (holes.length && inHole(i, j)) continue;
      const a = j * m.nx + i;
      const b = a + 1;
      const c = a + m.nx;
      const d = c + 1;
      index.set([a, b, c, b, d, c], n);
      n += 6;
    }
  yield;
  const used = index.subarray(0, n);
  const nrm = new Float32Array(pos.length);
  const addTo = (v: number, x: number, y: number, z: number) => {
    nrm[v * 3] = (nrm[v * 3] as number) + x;
    nrm[v * 3 + 1] = (nrm[v * 3 + 1] as number) + y;
    nrm[v * 3 + 2] = (nrm[v * 3 + 2] as number) + z;
  };
  for (let f = 0; f < used.length; f += 3) {
    if (f % 30000 === 0) yield;
    const va = used[f] as number;
    const vb = used[f + 1] as number;
    const vc = used[f + 2] as number;
    const bx = pos[vb * 3] as number;
    const by = pos[vb * 3 + 1] as number;
    const bz = pos[vb * 3 + 2] as number;
    const cbx = (pos[vc * 3] as number) - bx;
    const cby = (pos[vc * 3 + 1] as number) - by;
    const cbz = (pos[vc * 3 + 2] as number) - bz;
    const abx = (pos[va * 3] as number) - bx;
    const aby = (pos[va * 3 + 1] as number) - by;
    const abz = (pos[va * 3 + 2] as number) - bz;
    const x = cby * abz - cbz * aby;
    const y = cbz * abx - cbx * abz;
    const z = cbx * aby - cby * abx;
    addTo(va, x, y, z);
    addTo(vb, x, y, z);
    addTo(vc, x, y, z);
  }
  for (let v = 0; v < nrm.length; v += 3) {
    if (v % 90000 === 0) yield;
    const x = nrm[v] as number;
    const y = nrm[v + 1] as number;
    const z = nrm[v + 2] as number;
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    nrm[v] = x * s;
    nrm[v + 1] = y * s;
    nrm[v + 2] = z * s;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setIndex(new BufferAttribute(n === index.length ? index : index.slice(0, n), 1));
  g.setAttribute('normal', new BufferAttribute(nrm, 3));
  return g;
}

/** Metres per repeat of the ground's detail: seen from above (grass, sand, soil), and on a face (rock, sideways). */
const DETAIL_TILE = 3.2;
const ROCK_TILE = 5.5;
/** The detail is whole up to NEAR metres from the eye and gone by FAR: past it the colour map is the ground, as before. */
const DETAIL_NEAR = 45;
const DETAIL_FAR = 140;
/** How far the detail swings brightness (×(1 ± 2·STRENGTH·(d − 0.5)); one standard deviation is ±0.16 · 2 · STRENGTH). */
const DETAIL_STRENGTH = 0.9;
/** A light tint per ground, over the colour map's own paint: rock greyer, sand paler and warmer, soil browner. */
const TINT = { rock: [0.86, 0.87, 0.92], grass: [1, 1, 1], sand: [1.06, 1.02, 0.93], soil: [1.02, 0.9, 0.78] } as const;

/**
 * The ground's close-up detail (plan world-to-100 Task 9, C2): which ground a point is (ground.ts, by slope and height),
 * that ground's brightness detail (prep_ground.py) and tint, faded out with distance. Rock on a face reads its detail
 * sideways (projected along the face's main horizontal direction), so a cliff shows strata, not stretched streaks.
 */
function groundDetail(
  tex: Texture,
  macroTex: Texture,
  wxy: Node<'vec2'>,
  z: Node<'float'>,
  /** s44 (`?w2=1`): how much of the painted close-up detail stays under the scanned surfaces (1: all, as before) */
  keep = 1,
): Node<'vec3'> {
  for (const t of [macroTex]) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.colorSpace = NoColorSpace;
    // s63 T7: seen at a graze from move 4's descent, an isotropic read smeared the turf along the view
    t.anisotropy = 8;
  }
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = NoColorSpace;
  tex.anisotropy = 8;
  const n = normalWorld;
  const [rock, grass, sand, soil] = groundWeightsNode(n.y as Node<'float'>, z, float(0) as Node<'float'>);
  const top = texture(tex, wxy.div(DETAIL_TILE)).rgb;
  // the face's main horizontal direction picks the projection: along x (three.js), the face shows y-z; else x-z
  const across = mix(wxy.x, wxy.y, step(n.z.abs(), n.x.abs()));
  const side = texture(tex, vec2(across, z.mul(1.6)).div(ROCK_TILE)).r;
  const rockD = mix(top.r, side, smoothstep(0.85, 0.6, n.y));
  const soilD = top.g.add(top.b).mul(0.5);
  const d = rockD.mul(rock).add(top.g.mul(grass)).add(top.b.mul(sand)).add(soilD.mul(soil));
  const fade = smoothstep(DETAIL_FAR, DETAIL_NEAR, cameraPosition.sub(positionWorld).length());
  const t = (c: readonly number[]) => vec3(c[0] ?? 1, c[1] ?? 1, c[2] ?? 1);
  const tint = t(TINT.rock)
    .mul(rock)
    .add(t(TINT.grass).mul(grass))
    .add(t(TINT.sand).mul(sand))
    .add(t(TINT.soil).mul(soil));
  const bright = d
    .sub(0.5)
    .mul(2 * DETAIL_STRENGTH)
    .add(1);
  const near = mix(vec3(1), tint.mul(bright), fade);
  // The macro layer (s29): from the stops most land is 50-400 m away, where the close-up detail averages to flat (the
  // meadows read as one smooth olive sheet). Patches of tone from a low-frequency pattern (prep_ground.py
  // ground-macro.jpg: R dry/lush grass, G light/dark, B a second scale), holding out to MACRO_FAR.
  // s66: on steep ground the patches are read sideways, as the rock's detail is: read straight down they stretched into
  // streaks down the fall line (the inlet's bank on move 4's descent)
  const steep = smoothstep(0.85, 0.6, n.y);
  const faceXy = vec2(across, z);
  const m = mix(texture(macroTex, wxy.div(MACRO_TILE)).rgb, texture(macroTex, faceXy.div(MACRO_TILE)).rgb, steep);
  const m2 = mix(
    texture(macroTex, vec2(wxy.y, wxy.x.negate()).div(MACRO_TILE * 0.37)).b,
    texture(macroTex, vec2(z, across.negate()).div(MACRO_TILE * 0.37)).b,
    steep,
  );
  const dry = smoothstep(0.3, 0.7, m.r);
  // Sunset's meadow (Task 16e D, s33; prep-16e.md): around its eye the turf is a dry summer clifftop, gold-olive like the
  // plants on it (where plants thinned, a lawn-green ground read as lawn); full to 120 m, gone by 180 m
  const meadowDry = smoothstep(180, 120, wxy.sub(vec2(SUNSET_EYE[0], SUNSET_EYE[1])).length()).mul(DRY);
  const grassHue = mix(
    vec3(1),
    mix(mix(vec3(0.9, 1.04, 0.93), vec3(1.1, 1.0, 0.78), dry), vec3(1.16, 0.98, 0.66), meadowDry),
    grass,
  );
  const shade = m.g
    .add(m2)
    .sub(1)
    .mul(2 * MACRO_STRENGTH)
    .add(1);
  const macroFade = smoothstep(MACRO_FAR, MACRO_FAR * 0.4, cameraPosition.sub(positionWorld).length());
  const macro = mix(vec3(1), grassHue.mul(shade), macroFade);
  return (keep >= 1 ? near.mul(macro) : mix(vec3(1), near, keep).mul(macro)) as Node<'vec3'>;
}

/** Sunset's eye (coast x, y) for its dry meadow ring, and the ring's strength (s33 16e D). */
const SUNSET_EYE = STOPS.find((s) => s.id === 'sunset')?.cam ?? [0, 0, 0];
const DRY = 1;

/** The macro layer: metres per repeat, how far it holds, and its swing (see groundDetail). */
const MACRO_TILE = 64;
const MACRO_FAR = 600;
const MACRO_STRENGTH = 0.45;

/** Flip triangle winding if the normals point down (the slice's check). */
function faceUp(g: BufferGeometry): void {
  const normals = g.getAttribute('normal');
  let up = 0;
  for (let i = 0; i < normals.count; i += 97) up += normals.getY(i);
  if (up >= 0) return;
  const ix = g.index?.array;
  if (!ix) return;
  for (let i = 0; i < ix.length; i += 3) {
    const t = ix[i + 1] as number;
    ix[i + 1] = ix[i + 2] as number;
    ix[i + 2] = t;
  }
  g.computeVertexNormals();
}

/**
 * The base grid cut into tiles that share its vertices (s33, R252: the 401 × 501 grid was one mesh with culling off, so
 * its 400 k triangles were drawn whole for the eye and again for the mirror at every stop, the biggest cost at low).
 * Each triangle goes to the tile its centre falls in; each tile gets its own index and bounding sphere, so the camera
 * and the mirror's camera skip the tiles out of view. Pure: the same triangles, in the same order within a tile.
 */
export function tileGeometry(g: BufferGeometry, tilesX: number, tilesZ: number): BufferGeometry[] {
  const pos = g.getAttribute('position');
  const idx = g.getIndex();
  if (!idx) return [g];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let v = 0; v < pos.count; v++) {
    minX = Math.min(minX, pos.getX(v));
    maxX = Math.max(maxX, pos.getX(v));
    minZ = Math.min(minZ, pos.getZ(v));
    maxZ = Math.max(maxZ, pos.getZ(v));
  }
  const lists: number[][] = Array.from({ length: tilesX * tilesZ }, () => []);
  const at = (v: number) => idx.getX(v);
  for (let t = 0; t < idx.count; t += 3) {
    const a = at(t);
    const b = at(t + 1);
    const c = at(t + 2);
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    const tx = Math.min(tilesX - 1, Math.floor(((cx - minX) / (maxX - minX || 1)) * tilesX));
    const tz = Math.min(tilesZ - 1, Math.floor(((cz - minZ) / (maxZ - minZ || 1)) * tilesZ));
    (lists[tz * tilesX + tx] as number[]).push(a, b, c);
  }
  return lists
    .filter((l) => l.length > 0)
    .map((l) => {
      const t = new BufferGeometry();
      for (const name of Object.keys(g.attributes)) t.setAttribute(name, g.getAttribute(name));
      t.setIndex(new BufferAttribute(new Uint32Array(l), 1));
      const box = new Box3();
      const p = new Vector3();
      for (const v of l) box.expandByPoint(p.fromBufferAttribute(pos, v));
      t.boundingBox = box;
      t.boundingSphere = box.getBoundingSphere(new Sphere());
      return t;
    });
}

/** The horizon ring out to 7 km: quads inside the base grid are skipped, edge vertices tuck 1.2 m under it (slice). */
export function ringGeometry(q: Uint16Array, r: RingMeta, base: GridMeta): BufferGeometry {
  const x1 = base.x0 + (base.nx - 1) * base.step;
  const y1 = base.y0 + (base.ny - 1) * base.step;
  const margin = 2 * base.step;
  const pos = new Float32Array(r.nr * r.na * 3);
  const uvs = new Float32Array(r.nr * r.na * 2);
  const inner = new Uint8Array(r.nr * r.na);
  for (let ri = 0; ri < r.nr; ri++) {
    const radius = r.r0 * (r.r1 / r.r0) ** (ri / (r.nr - 1));
    for (let a = 0; a < r.na; a++) {
      const t = (2 * Math.PI * a) / r.na;
      const x = r.cx + radius * Math.sin(t);
      const y = r.cy + radius * Math.cos(t);
      const k = ri * r.na + a;
      const inside = x > base.x0 && x < x1 && y > base.y0 && y < y1;
      inner[k] = x > base.x0 + margin && x < x1 - margin && y > base.y0 + margin && y < y1 - margin ? 1 : 0;
      pos[k * 3] = x;
      pos[k * 3 + 1] = dequant(q[k] as number, r.lo, r.hi) - (inside ? 1.2 : 0);
      pos[k * 3 + 2] = -y;
      uvs[k * 2] = Math.min(1, Math.max(0, (x - base.x0) / (x1 - base.x0)));
      uvs[k * 2 + 1] = Math.min(1, Math.max(0, (y - base.y0) / (y1 - base.y0)));
    }
  }
  const index: number[] = [];
  for (let ri = 0; ri < r.nr - 1; ri++)
    for (let a = 0; a < r.na; a++) {
      const a1 = (a + 1) % r.na;
      const p = ri * r.na + a;
      const q2 = ri * r.na + a1;
      const s = (ri + 1) * r.na + a;
      const u = (ri + 1) * r.na + a1;
      if (inner[p] && inner[q2] && inner[s] && inner[u]) continue;
      index.push(p, q2, s, q2, u, s);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  faceUp(g);
  return g;
}

/** Dusk's turf toward the violet (s41): its share (0 none). `?dkt=`. */
const DUSK_TURF = 0.6;

export function createTerrain(
  heights: Uint16Array,
  ring: Uint16Array,
  colour: Texture,
  meta: { heights: GridMeta; ring: RingMeta },
  sky: Sky,
  fresh?: FreshWater,
  light?: Pick<
    LightUniforms,
    'keyDir' | 'keyColor' | 'keyStrength' | 'moonStrength' | 'baked' | 'dawnRose' | 'sunrise' | 'duskLook'
  >,
  /** the base grid already built (in slices, `baseGeometrySteps`); otherwise it is built here at once */
  baseGeo?: BufferGeometry,
  /** the ground's close-up detail (prep_ground.py: R rock, G grass, B sand); none: the colour map alone */
  groundTex?: { detail: Texture; macro: Texture },
  /** finer ground near places (Task 10): each patch's mesh (baseGeometrySteps with its patch); the base has holes under them */
  patches: readonly BufferGeometry[] = [],
): WorldPart & { material: MeshStandardNodeMaterial } {
  colour.colorSpace = SRGBColorSpace;
  colour.anisotropy = 8;
  /** 1 while the way into the inlet is in play (inlet.ts approachShown), else 0 */
  const approach = uniform(0);
  const material = new MeshStandardNodeMaterial();
  const wxy = vec2(positionWorld.x, positionWorld.z.negate());
  const z = positionWorld.y;
  // Broad tone variation and the ribs' warp as products of sines, not gradient noise (plan M8 Task 10, s22: the terrain
  // cost 5–8 ms at mid on this laptop, its three noise calls 2.3–3 ms of it; these two only need slow, irregular change)
  const sines = (q: Node<'vec2'>) =>
    sin(q.x.add(sin(q.y.mul(0.63)).mul(1.7)))
      .mul(sin(q.y.mul(0.81).add(sin(q.x.mul(0.47)).mul(1.3))))
      .mul(0.5);
  const variation = sines(wxy.mul(0.02 * 2.4))
    .mul(0.18)
    .add(1.0);
  // Sand ribs under shallow water (plan M4 Task 4; research/m4-blue-hour-references.md: wave ripples 5–15 cm apart,
  // about 1 cm high): a faint rippled bottom seen through the water near the feet. Sharp crests, broad troughs, the
  // lines bent by noise; gone wherever one rib is under about two pixels (no stripes far off), and only under water.
  const ribWarp = sines(wxy.mul(1.3 * 2.4).add(7.0)).mul(3.0);
  const ribPhase = wxy.x
    .mul(0.83)
    .add(wxy.y.mul(0.56))
    .mul((2 * Math.PI) / 0.12)
    .add(ribWarp.mul(Math.PI));
  const rib = sin(ribPhase).mul(0.5).add(0.5).pow(3.0);
  const ribFade = smoothstep(1.4, 0.45, fwidth(ribPhase))
    .mul(smoothstep(-0.03, -0.12, z))
    .mul(smoothstep(-1.2, -0.6, z));
  // s39 (finish plan §3 VIII; the First light render: the whole beach before the eye is wet, dark blue-grey sand in
  // ripples with films of standing water that mirror the pink sky). First light and its rides (HourPreset.dawnRose),
  // within ~1.3 m of the sea and near the eye; `?dcl=0` none.
  const wetBeach = light
    ? light.dawnRose
        .mul(smoothstep(1.3, 0.55, z))
        .mul(smoothstep(-0.4, 0.0, z))
        .mul(smoothstep(60.0, 25.0, cameraPosition.sub(positionWorld).length()))
    : float(0);
  const beachRibs = smoothstep(1.4, 0.45, fwidth(ribPhase))
    .mul(wetBeach)
    .mul(smoothstep(-0.05, 0.1, z));
  const ribs = rib.mul(0.36).sub(0.09).mul(ribFade).add(rib.mul(0.5).sub(0.14).mul(beachRibs)).add(1);
  // tide bands where the ground is a sea cliff (rock.ts; flat sand keeps its colour)
  const painted = texture(colour, uv())
    .rgb.mul(variation)
    .mul(ribs)
    .mul(tideBands(z, normalWorld.y, seaWetNode(wxy, fresh)))
    .mul(
      groundTex
        ? groundDetail(groundTex.detail, groundTex.macro, wxy, z, W2 && surfaces() !== null ? W2K.keep : 1)
        : vec3(1),
    );
  // s63 T7 (owner, the inlet: "fake beach"; a real sand beach): from the air (move 4's way into the inlet, 40-80 m up)
  // the colour map's coarse paint showed as pale and dark blotches. Sand further than ~25 m from the eye goes even and
  // warm (near sand keeps its scanned grain: Golden's approved beach), with fine wind ripples, a darker wet band at the
  // water's edge and a broken strand line of wrack up the beach, at every hour; the inlet only (`INLET`, inlet.ts)
  const weightsHere = groundWeightsNode(normalWorld.y as Node<'float'>, z, float(0) as Node<'float'>);
  // the inlet only (owner's ask was the inlet's beach; every other beach keeps its approved look)
  const inletArea = smoothstep(
    INLET.radius + 70,
    INLET.radius,
    wxy.sub(vec2(INLET.centre[0], INLET.centre[1])).length(),
  );
  const sandAll = (weightsHere[2] as Node<'float'>).mul(inletArea);
  const sandW = sandAll.mul(smoothstep(25.0, 60.0, cameraPosition.sub(positionWorld).length()));
  const ripplePhase = wxy.x
    .mul(0.6)
    .add(wxy.y.mul(0.8))
    .mul((2 * Math.PI) / 0.35)
    .add(ribWarp.mul(2.0));
  const ripples = sin(ripplePhase)
    .mul(0.06)
    .mul(smoothstep(1.2, 0.4, fwidth(ripplePhase)))
    .add(1);
  const evenSand = vec3(0.3, 0.245, 0.17).mul(variation).mul(ripples);
  const wetSand = smoothstep(0.55, 0.15, z).mul(smoothstep(-0.5, -0.05, z));
  const wrack = smoothstep(0.95, 1.1, z)
    .mul(smoothstep(1.45, 1.25, z))
    .mul(smoothstep(0.05, 0.3, sines(wxy.mul(0.45).add(5.0))));
  // s63 T7 (owner, the inlet's "fake ... green": the turf from the air a smooth smear; the colour map is 8 m a texel):
  // the inlet's grass in tussocks and patches, light and dark at ~2 m, ~7 m and ~25 m (`sines` repeats every 2π/scale),
  // each scale fading where it would shimmer (under ~2 px); plants are sub-pixel from move 4's 50-150 m, so the
  // clumping is in the ground. Light clumps dry and buff, dark ones the green of the hollows. Inlet only (inlet.ts)
  const inletMask = inletArea.mul(weightsHere[1] as Node<'float'>);
  // (s66: in 3D, so a slope does not stretch them)
  const turf = (scale: number, off: number): [Node<'float'>, Node<'float'>] => {
    const q = vec3(wxy, z).mul(scale).add(off) as Node<'vec3'>;
    return [noise3(q) as Node<'float'>, smoothstep(1.4, 0.5, fwidth(q).length()) as Node<'float'>];
  };
  // baked noise (one volume read each, noise.ts; the owner: "baked for the rest")
  const [tuft, tuftS] = turf(0.7, 0);
  const [clump, clumpS] = turf(0.18, 17);
  const [patch] = turf(0.05, 31);
  const tussock = tuft.mul(tuftS).mul(0.45).add(clump.mul(clumpS).mul(0.6)).add(patch.mul(0.45)).mul(inletMask);
  const turfTone = mix(
    vec3(1),
    mix(vec3(0.5, 0.66, 0.46), vec3(1.6, 1.42, 1.0), tussock.mul(0.6).add(0.5).clamp(0, 1)),
    tussock.abs().mul(1.6).min(0.85),
  );
  // s67 (owner, move 4: "just green sheet"): the turf the way into the inlet looks over breaks into heath: broad drifts of
  // heather brown, straw-dry grass between, dark damp hollows, at ~60 m and ~17 m. That flight and its rest only
  const heathed = Fn(() => {
    const out = vec3(1).toVar();
    const share = approach.mul(weightsHere[1] as Node<'float'>).mul(smoothstep(2, 4.5, z));
    If(share.greaterThan(0.01), () => {
      const broad = noise3(vec3(wxy.mul(0.017), 3.0));
      const small = noise3(vec3(wxy.mul(0.06), 9.0));
      const drift = broad.add(small.mul(0.55));
      // moor turf, not lawn: less green all over
      out.assign(vec3(0.86, 0.66, 0.95));
      out.assign(mix(out, vec3(0.92, 0.66, 1.0), smoothstep(0.04, 0.26, drift)));
      out.assign(mix(out, vec3(1.45, 1.22, 1.15), smoothstep(-0.08, -0.3, drift).mul(smoothstep(8, 18, z))));
      out.mulAssign(small.mul(0.7).add(1).clamp(0.55, 1.4));
      out.assign(mix(vec3(1), out, share));
    });
    return out;
  })();
  const ground = mix(painted.mul(turfTone).mul(heathed), evenSand, sandW.mul(0.8))
    .mul(mix(vec3(1), vec3(0.55, 0.55, 0.6), wetSand.mul(sandAll)))
    .mul(mix(float(1), float(0.62), wrack.mul(sandAll)));
  // Under the moon the eye sees little colour (reference book §1, the Purkinje shift; plan M6 Task 4): in the moon's
  // hours the turf greys toward a cool blue, keeping a third of its own green (Midnight's hills read as daylight turf).
  const moonlit = light ? smoothstep(0.0, 4.0, light.moonStrength) : float(0);
  const greyGround = vec3(dot(ground, vec3(0.2126, 0.7152, 0.0722))).mul(vec3(0.8, 0.92, 1.25));
  // s40 (the Sunrise render: the bay under the eye dark, deep water mirroring the sky; ours showed the sand's pale bed and
  // its dark flecks through the shallows from 35 m up): at Sunrise the bed under water goes dark and even, its detail
  // fading with depth. The water's own shader is untouched (D48). Sunrise and its rides (HourPreset.sunrise).
  const bed = light ? light.sunrise.mul(smoothstep(-0.05, -0.7, z)).mul(0.85) : float(0);
  const bedDark = vec3(dot(ground, vec3(0.2126, 0.7152, 0.0722)).mul(0.4)).mul(vec3(0.85, 0.8, 1.0));
  // s41 (finish plan §3 III; Dusk's left view: the beach turf an olive-yellow patch, garish against the violet): after
  // sunset the colours fade and lean to the sky's violet; Dusk and its rides (HourPreset.duskLook), `?dkt=` its share
  const dusked = light
    ? mix(
        ground,
        vec3(dot(ground, vec3(0.2126, 0.7152, 0.0722))).mul(vec3(0.85, 0.75, 1.05)),
        light.duskLook.mul(DUSK_TURF),
      )
    : ground;
  material.colorNode = mix(
    mix(mix(dusked, greyGround, moonlit.mul(0.62)), ground.mul(vec3(0.42, 0.45, 0.56)), wetBeach),
    bedDark,
    bed,
  );
  // Wet sand near the waterline mirrors the sky, only near the camera (s02: far sheen drew white lines on every shore).
  const wet = smoothstep(0.42, 0.31, z).mul(smoothstep(-0.4, 0.0, z));
  const v = normalize(cameraPosition.sub(positionWorld));
  const fresnel = float(0.02).add(float(0.98).mul(float(1).sub(max(v.y, 0)).pow(5)));
  const near = smoothstep(70.0, 20.0, cameraPosition.sub(positionWorld).length());
  // only wet sand near the eye reads the sky (s34, Sunrise at low: the ground was 3.5 ms of 13, and every ground pixel
  // paid two sky reads and the glow's maths for a sheen that shows on a few); the sky's reads take an explicit level, so
  // they may sit in this per-pixel branch
  // Wet sand shines where a film of water lies, in streaks along the swash, not as one smooth sheet (s34, Golden: a
  // grazing sun stretched the smooth sheet's highlight into a straight white bar to the lens). Two slow sine products
  // (no noise call): long streaks across the beach broken into patches.
  const film = smoothstep(
    -0.05,
    0.35,
    sines(wxy.mul(vec2(0.35, 1.6)).add(3.0)).add(sines(wxy.mul(1.1).add(11.0)).mul(0.6)),
  );
  const sheenW = wet
    .mul(0.35)
    .max(wetBeach.mul(mix(float(0.1), float(0.75), film)))
    .mul(fresnel)
    .mul(near);
  const sheen = Fn(() => {
    const out = vec3(0).toVar();
    If(sheenW.greaterThan(0.0005), () => {
      out.assign(sky.colorAt(reflect(v.negate(), vec3(0, 1, 0))).mul(sheenW));
    });
    return out;
  })();
  // s16: a meadow seen against a low sun glows (reference book §8: grass backlit shows bright yellow-green tops); the
  // 8 m ground has no blades, so its gentle grassy slopes above the beach take the meadow's own light-through term
  // (meadow.ts `through`, in patches: denser and thinner grass). Sunset's mid-ground was a flat dark brown.
  // the gradient noise only where the glow can show (s34: it ran on every ground pixel at every hour); the texture reads
  // stay outside the branch
  const glowW = light
    ? pow(saturate(dot(v.negate(), light.keyDir)), 4.0)
        .mul(smoothstep(0.82, 0.95, normalWorld.y))
        .mul(smoothstep(2.0, 5.0, z))
    : float(0);
  const patchy = Fn(() => {
    const out = float(0).toVar();
    If(glowW.greaterThan(0.002), () => {
      out.assign(
        noise3(vec3(wxy.mul(0.09), 4.0))
          .mul(0.45)
          .add(0.8),
      ); // denser and thinner patches
    });
    return out;
  })();
  const backlit = light
    ? light.keyColor
        .mul(light.keyStrength)
        .mul(vec3(0.42, 0.55, 0.14))
        .mul(patchy)
        .mul(glowW)
        .mul(texture(colour, uv()).g.mul(2.2).clamp(0, 1))
        .mul(light.baked.shadowCheap) // no glow through turf the sun does not reach (Task 11; one coarse texel, 11d)
        .mul(0.5)
    : vec3(0);
  // a crescent behind the turf lights no glow through it (Midnight's hills glowed daylight green, plan M6 Task 4)
  material.emissiveNode = sheen.add(backlit.mul(float(1).sub(moonlit)));
  material.roughnessNode = mix(float(0.92), mix(float(0.62), float(0.22), film), wet);
  // s44, audit item 2 (`?w2=1`): scanned ground by kind (sea rock, turf, sand with a shingle band at the tide line,
  // soil): real grain, stones and blades in the light, the colour map's art colour kept on average
  const sf = W2 ? surfaces() : null;
  if (sf) {
    const [gRock, gGrass, gSand, gSoil] = groundWeightsNode(
      normalWorld.y as Node<'float'>,
      z,
      float(0) as Node<'float'>,
    );
    const shingle = smoothstep(0.15, 0.45, z)
      .mul(smoothstep(1.6, 1.0, z))
      .mul(gSand);
    const sandS = mixSurface(surfaceAt(sf.sand, 1.7), surfaceAt(sf.shingle, 1.3), shingle);
    const rockS = surfaceAt(sf.rock, 3.0);
    const turfS = surfaceAt(sf.turf, 2.2);
    const soilS = surfaceAt(sf.soil, 2.0);
    const tot = gRock.add(gGrass).add(gSand).add(gSoil).max(1e-3);
    const wR = gRock.div(tot);
    const wG = gGrass.div(tot);
    const wS = gSand.div(tot);
    const wD = gSoil.div(tot);
    const albedo = rockS.albedo.mul(wR).add(turfS.albedo.mul(wG)).add(sandS.albedo.mul(wS)).add(soilS.albedo.mul(wD));
    const nrm = normalize(
      rockS.normal.mul(wR).add(turfS.normal.mul(wG)).add(sandS.normal.mul(wS)).add(soilS.normal.mul(wD)),
    );
    const rgh = rockS.rough.mul(wR).add(turfS.rough.mul(wG)).add(sandS.rough.mul(wS)).add(soilS.rough.mul(wD));
    const occ = rockS.ao.mul(wR).add(turfS.ao.mul(wG)).add(sandS.ao.mul(wS)).add(soilS.ao.mul(wD));
    // wet sand stays smooth and dark where the film lies; elsewhere the scan's roughness
    material.colorNode = (material.colorNode as Node<'vec3'>).mul(albedo);
    material.normalNode = toViewNormal(mix(nrm, normalWorld as unknown as Node<'vec3'>, wet.mul(0.7)) as Node<'vec3'>);
    material.roughnessNode = mix(rgh, material.roughnessNode as Node<'float'>, wet);
    material.aoNode = occ;
  }
  // No baked sky share on the ground (s30, R225): it barely read in any of the 90 views and cost the phone a tier's worth of
  // reads on every ground pixel at every hour. The plants keep theirs (one read gives both).
  material.metalnessNode = float(0);

  const group = new Group();
  // the base grid in 5 × 5 tiles the camera and the mirror can skip (s33, R252)
  const base = tileGeometry(baseGeo ?? baseGeometry(heights, meta.heights), 5, 5).map((g) => new Mesh(g, material));
  const far = new Mesh(ringGeometry(ring, meta.ring, meta.heights), material);
  far.frustumCulled = false;
  const fine = patches.map((g) => new Mesh(g, material));
  group.add(...base, far, ...fine);
  const all = [...base, far, ...fine];
  return {
    object: group,
    material,
    update(f) {
      approach.value = approachShown(f.state) ? 1 : 0;
      // R203 (s27): resting at Night, the lagoon's mirror sees the bowl's walls, never the ground behind them (shots with
      // and without match); leaving the ground out there saves ~1 ms at low. Everywhere else the water mirrors the land.
      const restingAtNight = f.state.kind === 'stop' && f.state.a === NIGHT;
      for (const m of all) m.layers.set(restingAtNight ? EYE_ONLY_LAYER : 0);
    },
    setTier() {},
    dispose() {
      for (const m of all) m.geometry.dispose();
      material.dispose();
    },
  };
}
