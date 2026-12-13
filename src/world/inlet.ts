import { STOPS } from '../journey/stops';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS } from '../journey/types';
import { mulberry32 } from '../shared/random';
import type { HeightAt } from './heights';
import type { Pebble } from './pebbles';
import { coastFbm, PLANT, PLANT_STRIDE, TURF_SLOPE } from './scatter';

/**
 * s63 T7 (owner, the inlet at the end of the ride: "fake beach and green"; picked a real sand beach, sharper denser
 * grass and a rocky shore). The inlet is the channel between the west cliffs (x ≈ −110, 18-60 m) and the east ones
 * (x ≈ 20-40, 11-33 m); its beach rises from the water at y ≈ 0 to ~7 m at y ≈ −100. Golden, First light and Sunrise all
 * stand in it, so what is placed here is the place's own and shows whenever the cove is in play (a stone that shows at
 * one hour and not the next was the owner's complaint): rounded rocks along the cliffs' toe where the sand meets them,
 * and rank grass in dense clumps over the clifftops. Pure and seeded.
 */
export const INLET = {
  centre: [-40, -40] as const,
  radius: 130,
  /** no plants or rocks this near a stop's eye (its own composed foreground) */
  eyeClear: 18,
} as const;

/** The inlet meadow's owner in the plant data (after the plateau's, plateau.ts PLATEAU_OWNER). */
export const INLET_OWNER = 8;

const COVE = ['golden', 'firstlight', 'sunrise'].map((id) => STOP_IDS.indexOf(id as (typeof STOP_IDS)[number]));
const eyes = STOPS.filter((s) => ['golden', 'firstlight', 'sunrise'].includes(s.id)).map((s) => s.cam);
const nearEye = (x: number, y: number) => eyes.some((c) => Math.hypot(x - c[0], y - c[1]) < INLET.eyeClear);
const inside = (x: number, y: number) => Math.hypot(x - INLET.centre[0], y - INLET.centre[1]) < INLET.radius;
const slope = (h: HeightAt, x: number, y: number) =>
  Math.hypot(h(x + 1, y) - h(x - 1, y), h(x, y + 1) - h(x, y - 1)) / 2;

/** Pure: whether the inlet's own rocks and grass are in play: at its three stops and on every flight to or from them. */
export function inletShown(state: Pick<FrameState, 'a' | 'b'>): boolean {
  return COVE.includes(state.a) || COVE.includes(state.b);
}

/** Pure: how far (m) the ground rises within `r` metres of (x, y): a cliff's toe has a tall rise beside it. */
function rise(h: HeightAt, x: number, y: number, r: number): number {
  const z = h(x, y);
  let top = z;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    top = Math.max(top, h(x + Math.cos(a) * r, y + Math.sin(a) * r));
  }
  return top - z;
}

/** Pure: rounded rocks along the cliffs' toe, on the sand and at the water's edge, in clusters, half sunk. */
export function inletToe(h: HeightAt, seed = 71): Pebble[] {
  const r = mulberry32(seed);
  const out: Pebble[] = [];
  for (let i = 0; i < 80000 && out.length < 700; i++) {
    const x = INLET.centre[0] - 110 + 190 * r();
    const y = INLET.centre[1] - 110 + 170 * r();
    const z = h(x, y);
    if (z < -0.3 || z > 7 || !inside(x, y) || nearEye(x, y)) continue;
    // at a toe: the cliff rises 4+ m within 6 m
    if (rise(h, x, y, 6) < 4) continue;
    if (coastFbm(x * 0.08 + 2, y * 0.08 + 9, 3) < 0.36) continue; // an apron in clusters, short gaps between
    // mostly small and flat, a few big; half sunk in the sand
    const rad = 0.25 + 1.4 * r() ** 3;
    out.push({
      x,
      y,
      z: z - 0.35 * rad,
      r: rad,
      flat: 0.35 + 0.25 * r(),
      yaw: r() * Math.PI * 2,
      tilt: (r() - 0.5) * 0.6,
    });
  }
  return out;
}

/**
 * Pure: the clifftops' rank grass as plant data (PLANT_STRIDE floats each, meadow.ts) for `owner`: tall clumps
 * 0.7-1.4 m in dense drifts with gaps, short turf tufts between, a little heather, on the gentle tops around the inlet.
 */
export function inletGrass(h: HeightAt, owner: number, candidates = 40000, seed = 72): Float32Array {
  const r = mulberry32(seed);
  const out: number[] = [];
  for (let i = 0; i < candidates; i++) {
    const a = r() * Math.PI * 2;
    const d = INLET.radius * Math.sqrt(r());
    const x = INLET.centre[0] + Math.cos(a) * d;
    const y = INLET.centre[1] + Math.sin(a) * d;
    const z = h(x, y);
    const sz = r();
    const turn = r() * Math.PI * 2;
    if (z < 8 || nearEye(x, y) || slope(h, x, y) > TURF_SLOPE) continue;
    if (coastFbm(x * 0.07 + 13, y * 0.07 + 3, 3) < 0.34) continue; // gaps of bare turf
    const heath = coastFbm(x * 0.04 + 7, y * 0.04 + 31, 3);
    if (heath > 0.62) out.push(x, y, z, turn, 0.7 * (0.8 + 0.5 * sz), PLANT.heather, owner);
    else if (sz < 0.7) out.push(x, y, z, turn, 0.7 + 0.7 * sz, PLANT.tall, owner);
    else out.push(x, y, z, turn, 0.32 * (0.8 + 0.6 * sz), PLANT.short, owner);
  }
  const n = out.length / PLANT_STRIDE;
  const rs = mulberry32(seed + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rs() * (i + 1));
    for (let q = 0; q < PLANT_STRIDE; q++) {
      const t = out[i * PLANT_STRIDE + q] as number;
      out[i * PLANT_STRIDE + q] = out[j * PLANT_STRIDE + q] as number;
      out[j * PLANT_STRIDE + q] = t;
    }
  }
  return Float32Array.from(out);
}

/**
 * s67 (owner's recording of move 4: "looks barren and just green sheet"): the land the way into the inlet looks over:
 * the hill under the path, the beach's back slope, the bank across the water and the country east of it
 * ([x0, x1, y0, y1, copses, how much larger its plants stand]: the far ones are specks at their own size).
 */
const APPROACH: readonly (readonly [number, number, number, number, number, number])[] = [
  [-245, -108, -225, 70, 26, 0.85],
  [-92, 40, -170, -28, 40, 0.55],
  [42, 330, -210, 160, 50, 1],
  [330, 900, -250, 190, 38, 1.45],
];
/** The path over that land (flightPath.ts pass3), kept clear of crowns. */
const APPROACH_PATH = [
  [-235, -222],
  [-160, -145],
  [-112, -88],
  [-84, -52],
  [-66, -25],
] as const;
const PATH_CLEAR = 17;
const MIDNIGHT = STOP_IDS.indexOf('midnight');

/** Pure: whether the approach's woods, boulders and heath are in play: from the flight out of the falls to the end. */
export function approachShown(state: Pick<FrameState, 'a' | 'b' | 'kind'>): boolean {
  return state.a >= MIDNIGHT || (state.kind === 'flight' && state.b >= MIDNIGHT);
}

function offPath(x: number, y: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < APPROACH_PATH.length - 1; i++) {
    const [ax, ay] = APPROACH_PATH[i] as readonly [number, number];
    const [bx, by] = APPROACH_PATH[i + 1] as readonly [number, number];
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
    );
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }
  return best;
}

/** Pure: grove instances (10 floats each, grove.ts) for those woods: copses of wind-shaped trees with shrubs round them. */
export function approachWoods(h: HeightAt, seed = 74): Float32Array {
  const r = mulberry32(seed);
  const out: number[] = [];
  const place = (x: number, y: number, tree: boolean, size: number) => {
    const z = h(x, y);
    // trees on the high ground only, shrubs down to the beach's back
    if (z < (tree ? 8 : 3.6) || offPath(x, y) < (tree ? PATH_CLEAR : 9) || nearEye(x, y) || slope(h, x, y) > TURF_SLOPE)
      return;
    const s = (tree ? 2 + 1.3 * r() : 1.6 + 1.3 * r()) * size;
    out.push(tree ? (r() < 0.5 ? 1 : 2) : 3, x, y, z, s, s * (0.85 + 0.25 * r()), s, 0, 0, r() * Math.PI * 2);
  };
  for (const [x0, x1, y0, y1, copses, size] of APPROACH)
    for (let c = 0; c < copses; c++) {
      const cx = x0 + (x1 - x0) * r();
      const cy = y0 + (y1 - y0) * r();
      // a few large copses, many small ones, some trees alone
      const n = 1 + Math.floor(9 * r() ** 1.7);
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2;
        const d = (3 + 2.4 * n) * Math.sqrt(r()) * size;
        place(cx + Math.cos(a) * d * 1.5, cy + Math.sin(a) * d, k === 0 || r() < 0.55, size);
      }
    }
  return Float32Array.from(out);
}

/** Pure: boulders in drifts on the same land, half sunk (pebbles.ts's shape, the rock's material). */
export function approachBoulders(h: HeightAt, seed = 75): Pebble[] {
  const r = mulberry32(seed);
  const out: Pebble[] = [];
  for (const [x0, x1, y0, y1, , size] of APPROACH.slice(0, 3)) {
    const most = out.length + 110;
    for (let i = 0; i < 4000 && out.length < most; i++) {
      const x = x0 + (x1 - x0) * r();
      const y = y0 + (y1 - y0) * r();
      const rad = (0.5 + 1.7 * r() ** 2) * size;
      if (coastFbm(x * 0.03 + 4, y * 0.03 + 17, 3) < 0.57 || nearEye(x, y)) continue;
      const z = h(x, y);
      if (z < 6) continue;
      out.push({
        x,
        y,
        z: z - 0.2 * rad,
        r: rad,
        flat: 0.5 + 0.3 * r(),
        yaw: r() * Math.PI * 2,
        tilt: (r() - 0.5) * 0.4,
      });
    }
  }
  return out;
}

/** The approach heath's owner in the plant data (after the inlet's). */
export const APPROACH_OWNER = 9;

/**
 * Pure: heath on the same land as plant data (PLANT_STRIDE floats each, meadow.ts) for `owner`: heather cushions in
 * broad drifts, rank grass between, bare turf gaps; within the plants' draw distance of the path.
 */
export function approachPlants(h: HeightAt, owner: number, candidates = 26000, seed = 76): Float32Array {
  const r = mulberry32(seed);
  const out: number[] = [];
  for (let i = 0; i < candidates; i++) {
    const x = -245 + 405 * r();
    const y = -225 + 385 * r();
    const sz = r();
    const turn = r() * Math.PI * 2;
    const line = offPath(x, y);
    if (line > 165 || nearEye(x, y)) continue;
    const z = h(x, y);
    if (z < 3.2 || slope(h, x, y) > TURF_SLOPE) continue;
    if (coastFbm(x * 0.06 + 31, y * 0.06 + 7, 3) < 0.36) continue;
    // seen from 15-60 m up: larger further from the path, so a far clump still reads
    const far = 1.3 + 0.8 * Math.min(1, line / 130);
    const heath = coastFbm(x * 0.035 + 2, y * 0.035 + 19, 4);
    if (heath > 0.5) out.push(x, y, z, turn, 0.8 * (0.75 + 0.6 * sz) * far, PLANT.heather, owner);
    else if (sz < 0.75) out.push(x, y, z, turn, (0.75 + 0.6 * sz) * far, PLANT.tall, owner);
  }
  // candidates are already in random order: a lower tier's share is an even one
  return Float32Array.from(out);
}
