import { mulberry32 } from '../shared/random';
import { BOWL } from './bowl';
import type { HeightAt } from './heights';
import type { Pebble } from './pebbles';
import { coastFbm, PLANT, PLANT_STRIDE, TURF_SLOPE } from './scatter';

/**
 * s63 T6: move 3's plateau (owner: "fix this barren land while we go from blue hour to waterfall"; picked a dense
 * meadow, trees and woods, rocks and streams, and the boxy clumps gone). The crossing (flightPath.ts pass2/lagoon) comes
 * in off the sea 60 m up, reaches land at ~(−660, 65) and rides the plateau (22–35 m, rising to the west) south-east into
 * the bowl's west gap. Real coastal heath above a cliff coast (NOTES T6: the Faroes' and Iceland's south coast): heather
 * and rank grass in patches, rounded boulders in drifts, a burn running off the high ground and over the cliff into the
 * sea, birch and rowan copses in the hollows, thicker toward the shelter of the crater. All pure and seeded; seen from
 * 30–60 m up, so sizes grow a little with distance from the line and nothing is placed where the eye never looks.
 */
export const PLATEAU = {
  /** the line the crossing takes over the land, coast axes (flightPath.ts keys), bowl end first */
  line: [
    [-405, -345],
    [-455, -285],
    [-520, -170],
    [-590, -53],
    [-680, 100],
  ] as readonly (readonly [number, number])[],
  /** clear of the bowl's wall: its radius plus this (its own columns and rim trees) */
  bowlClear: 14,
  /** how far either side of the line the meadow reaches */
  half: 150,
  /** the burn's spring on the high ground west of the line */
  spring: [-700, -125] as const,
} as const;

/** The plateau meadow's owner in the plant data: after the cove's five, Midnight's ridge (5) and move 1's (6). */
export const PLATEAU_OWNER = 7;

/** Pure: distance (m) from (x, y) to the crossing's line over the land. */
export function toLine(x: number, y: number): number {
  let best = Number.POSITIVE_INFINITY;
  const L = PLATEAU.line;
  for (let i = 0; i < L.length - 1; i++) {
    const [ax, ay] = L[i] as readonly [number, number];
    const [bx, by] = L[i + 1] as readonly [number, number];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

/** the plateau's sea lies north of it */
const SEAWARD = [0, 1] as const;
const fromBowl = (x: number, y: number) => Math.hypot(x - BOWL.x, y - BOWL.y);
const inBowl = (x: number, y: number) => fromBowl(x, y) < BOWL.radius + PLATEAU.bowlClear;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const slope = (h: HeightAt, x: number, y: number) =>
  Math.hypot(h(x + 1, y) - h(x - 1, y), h(x, y + 1) - h(x, y - 1)) / 2;

/**
 * Pure: the burn's course from its spring to the sea, as (x, y, water level, width) per ~3 m: down the steepest way
 * with some inertia (a stream does not zig-zag on every bump), through lumps of the ground up to 1.2 m (the level never
 * rises; the ribbon lies on the ground, stream.ts), until it meets the sea or has run 900 m. 1.4 m wide at the spring,
 * 3.6 m at the mouth. The spring sits in the shallow trough west of the crossing that runs north to the sea.
 */
export function streamCourse(h: HeightAt, spring: readonly [number, number] = PLATEAU.spring): Float32Array {
  const STEP = 3;
  const pts: number[] = [];
  let [x, y] = spring;
  let z = h(x, y);
  let dx = 0;
  let dy = 1;
  let run = 0;
  // the level a few steps back: a burn that has stopped falling is in a hollow and cuts out of it seaward
  const levels: number[] = [];
  for (let i = 0; i < 300 && z > 0.3 && run < 900; i++) {
    pts.push(x, y, z, 0);
    levels.push(z);
    const cutting = levels.length > 8 && (levels[levels.length - 9] as number) - z < 0.05;
    const gx = (h(x + 2, y) - h(x - 2, y)) / 4;
    const gy = (h(x, y + 2) - h(x, y - 2)) / 4;
    const g = Math.hypot(gx, gy);
    let nx = dx;
    let ny = dy;
    if (cutting) {
      // out of a hollow: toward the sea (SEAWARD), a little downhill, through a lip of up to 4 m
      nx = SEAWARD[0] - 0.3 * (g > 1e-3 ? gx / g : 0);
      ny = SEAWARD[1] - 0.3 * (g > 1e-3 ? gy / g : 0);
      const n = Math.hypot(nx, ny) || 1;
      nx /= n;
      ny /= n;
    } else if (g > 1e-3) {
      nx = 0.55 * dx - 0.45 * (gx / g);
      ny = 0.55 * dy - 0.45 * (gy / g);
      const n = Math.hypot(nx, ny) || 1;
      nx /= n;
      ny /= n;
    }
    // never uphill: of the way ahead and a few either side of it, the lowest
    let best: [number, number, number] | null = null;
    for (const turn of [0, -0.35, 0.35, -0.7, 0.7]) {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const tx = nx * c - ny * s;
      const ty = nx * s + ny * c;
      const zz = h(x + tx * STEP, y + ty * STEP);
      // over a bump of up to 1.2 m (the sampled ground's lumps; a real burn cuts through them)
      const lip = cutting ? 4 : 1.2;
      if (zz <= z + lip && (!best || zz < best[2] - 0.02 || (turn === 0 && zz <= best[2]))) best = [tx, ty, zz];
    }
    if (!best) break;
    [dx, dy] = [best[0], best[1]];
    x += dx * STEP;
    y += dy * STEP;
    z = Math.min(z, best[2]);
    run += STEP;
  }
  pts.push(x, y, Math.min(z, h(x, y)), 0);
  const n = pts.length / 4;
  for (let i = 0; i < n; i++) pts[i * 4 + 3] = 1.4 + 2.2 * (i / Math.max(1, n - 1));
  return Float32Array.from(pts);
}

const offStream = (course: Float32Array, x: number, y: number) => {
  let d = Number.POSITIVE_INFINITY;
  for (let i = 0; i < course.length; i += 4)
    d = Math.min(
      d,
      Math.hypot(x - (course[i] as number), y - (course[i + 1] as number)) - (course[i + 3] as number) / 2,
    );
  return d;
};

/**
 * Pure: grove instances (10 floats each: model, x, y, z, scale ×3, 0, 0, turn; grove.ts) for the plateau's woods:
 * copses in the hollows, more and larger toward the crater's shelter, and a line of trees and shrubs along the burn.
 */
export function plateauWoods(h: HeightAt, course: Float32Array, seed = 63): Float32Array {
  const r = mulberry32(seed);
  const out: number[] = [];
  const place = (x: number, y: number, tree: boolean, size: number) => {
    const z = h(x, y);
    if (z < 0.8 || inBowl(x, y) || offStream(course, x, y) < 2.5 || slope(h, x, y) > TURF_SLOPE) return;
    const model = tree ? (r() < 0.5 ? 1 : 2) : 3;
    // seen from 30-60 m up: the bowl's rim trees needed 2.1x their listed size not to read as specks (bowl.ts)
    const s = tree ? 2.2 + 1.2 * size : 2 + 1.2 * size;
    out.push(model, x, y, z, s, s, s, 0, 0, r() * Math.PI * 2);
  };
  // copses: centres along the line, either side, kept more often toward the bowl
  for (let c = 0; c < 70; c++) {
    const [ax, ay] = PLATEAU.line[0] as readonly [number, number];
    const [bx, by] = PLATEAU.line[PLATEAU.line.length - 1] as readonly [number, number];
    const f = r();
    const side = (r() - 0.5) * 2 * (40 + 170 * r());
    const len = Math.hypot(bx - ax, by - ay);
    const cx = ax + (bx - ax) * f - ((by - ay) / len) * side;
    const cy = ay + (by - ay) * f + ((bx - ax) / len) * side;
    const keep = 0.2 + 0.8 * smooth(520, 120, fromBowl(cx, cy));
    if (r() > keep) continue;
    const n = 3 + Math.floor(r() * (6 + 8 * keep));
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2;
      const d = (5 + 3 * n) * Math.sqrt(r());
      place(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r() < 0.65, r() * (0.5 + 0.5 * keep));
    }
  }
  // along the burn: trees and shrubs 4-10 m off its banks, now one side, now the other
  for (let i = 0; i < course.length; i += 4 * 4) {
    if (r() > 0.6) continue;
    const j = Math.min(i + 4, course.length - 4);
    const tx = (course[j] as number) - (course[i] as number);
    const ty = (course[j + 1] as number) - (course[i + 1] as number);
    const tl = Math.hypot(tx, ty) || 1;
    const side = r() < 0.5 ? -1 : 1;
    const d = 4 + 6 * r();
    place(
      (course[i] as number) - (ty / tl) * d * side,
      (course[i + 1] as number) + (tx / tl) * d * side,
      r() < 0.5,
      r(),
    );
  }
  return Float32Array.from(out);
}

/** Pure: rounded boulders in drifts on the plateau (pebbles.ts's shape and the rock's material), half sunk. */
export function plateauBoulders(h: HeightAt, course: Float32Array, seed = 64): Pebble[] {
  const r = mulberry32(seed);
  const out: Pebble[] = [];
  for (let i = 0; i < 9000 && out.length < 420; i++) {
    const x = -760 + 420 * r();
    const y = -420 + 560 * r();
    if (toLine(x, y) > 190) continue;
    if (coastFbm(x * 0.022 + 11, y * 0.022 + 5, 3) < 0.56) continue;
    const z = h(x, y);
    const rad = 0.6 + 2.0 * r() ** 2;
    if (z < 0.8 || inBowl(x, y) || offStream(course, x, y) < rad + 1) continue;
    out.push({ x, y, z, r: rad, flat: 0.5 + 0.3 * r(), yaw: r() * Math.PI * 2, tilt: (r() - 0.5) * 0.4 });
  }
  return out;
}

/**
 * Pure: the plateau's meadow as plant data (PLANT_STRIDE floats each, meadow.ts), for `owner`: heather in broad patches,
 * rank grass between, drifts of pale flowers (cotton grass and daisies read under the moon), bare gaps; densest near
 * the line, out to PLATEAU.half; larger further from the line so far ones still read from 60 m up.
 */
export function plateauPlants(h: HeightAt, course: Float32Array, owner: number, candidates = 14000): Float32Array {
  const r = mulberry32(65);
  const out: number[] = [];
  const L = PLATEAU.line;
  const seg = L.slice(1).map((b, i) => {
    const a = L[i] as readonly [number, number];
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const total = seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates; i++) {
    let along = r() * total;
    let k = 0;
    while (k < seg.length - 1 && along > (seg[k] as number)) along -= seg[k++] as number;
    const [ax, ay] = L[k] as readonly [number, number];
    const [bx, by] = L[k + 1] as readonly [number, number];
    const f = along / (seg[k] as number);
    const d = PLATEAU.half * r() ** 1.3;
    const a = r() * Math.PI * 2;
    const x = ax + (bx - ax) * f + Math.cos(a) * d;
    const y = ay + (by - ay) * f + Math.sin(a) * d;
    const turn = r() * Math.PI * 2;
    const sz = r();
    if (toLine(x, y) > PLATEAU.half) continue;
    const z = h(x, y);
    if (z < 0.8 || inBowl(x, y) || slope(h, x, y) > TURF_SLOPE || offStream(course, x, y) < 0.8) continue;
    if (coastFbm(x * 0.09 + 3, y * 0.09 + 8, 3) < 0.3) continue; // bare gaps
    const far = 1 + Math.min(1, d / 120);
    const heath = coastFbm(x * 0.03 + 21, y * 0.03 + 4, 4);
    const pale = coastFbm(x * 0.06 + 40, y * 0.06 + 13, 3);
    // from 30-60 m up a grass tuft is a pixel: heather cushions 1.2-2.4 m across, rank grass in tall clumps, pale drifts
    let kind: number;
    let tall: number;
    if (pale > 0.6 && sz < 0.7) [kind, tall] = [PLANT.white, 0.5 * (0.9 + 0.5 * sz) * far];
    else if (heath > 0.44) [kind, tall] = [PLANT.heather, 1.1 * (0.8 + 0.6 * sz) * far];
    else if (sz < 0.55) [kind, tall] = [PLANT.tall, 1.2 * (0.75 + 0.6 * sz) * far];
    else continue;
    out.push(x, y, z, turn, tall, kind, owner);
  }
  // PLANT_STRIDE floats each; shuffled so a lower tier draws an even share
  const n = out.length / PLANT_STRIDE;
  const rs = mulberry32(66);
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
