import { BufferAttribute, BufferGeometry, Mesh, type MeshStandardNodeMaterial } from 'three/webgpu';
import { SHOTS } from '../journey/shots';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS } from '../journey/types';
import { mulberry32 } from '../shared/random';
import type { HeightAt } from './heights';
import type { WorldPart } from './part';
import { waterline } from './plankton';

/**
 * Blue hour's near layer (plan world-to-100 Task 19g; gap 6; owner-references §1, plankton kevin-wolf: the wash's
 * edge). Nothing stood near the lens on the ankle-deep flats: the lower half of the frame was an empty dark mirror. A
 * few dark low rocks, half in the water, 5–23 m out, off to either side so the middle third of the frame (the arch)
 * stays clear, every top below the eye (so below the horizon line). Each wears a thin ring of plankton sparks at its
 * waterline (fed to plankton.ts as an always-kept ring): a slow breathing glow that flares brighter with the long
 * ripple (round 2: the far rocks' brief flares alone never showed from the stop). Each rock is a huddle of broken basalt
 * column stubs, faceted (round 2: smooth lumps read as pebbles scaled up), with a wet sheen just over the waterline.
 * Made here (no download) as one merged mesh with the attributes the shared rock material reads, like Golden's pebbles:
 * no new material. Drawn in the mirror too (a rock on a still mirror without its double reads pasted on).
 * `?bn=0` leaves it out (today's Blue hour).
 */
export interface NearRock {
  /** coast axes, the rock's middle on the water; z the ground under it */
  x: number;
  y: number;
  ground: number;
  /** width across (m), and its top above the water (m) */
  w: number;
  top: number;
  yaw: number;
}

/**
 * Where they stand, round Blue hour's eye: bearing from the gaze (degrees, + to the right), distance (m), width (m),
 * top above the water (m). Uneven on purpose (owner §6: never in an even row): two on the left and a far one beside
 * the arch's left leg, one well left for the look-around, three on the right under the stacks.
 */
export const NEAR_ROCKS: readonly { a: number; d: number; w: number; top: number }[] = [
  { a: -26, d: 5.2, w: 0.95, top: 0.24 },
  { a: -35, d: 8.6, w: 0.5, top: 0.14 },
  { a: -23, d: 16.5, w: 1.15, top: 0.26 },
  { a: -52, d: 6.8, w: 0.75, top: 0.2 },
  { a: 25, d: 7.4, w: 1.2, top: 0.27 },
  { a: 33, d: 11.8, w: 0.42, top: 0.1 },
  { a: 21.5, d: 23, w: 0.85, top: 0.18 },
];

/** waterline points this far apart (m), three sparks each, spread up to `SPREAD` m out over the wash */
const RING_STEP = 0.08;
const SPREAD = 0.35;

/** `?bn=0` leaves Blue hour's near rocks out (today's Blue hour). */
export function nearRocksOn(search: string): boolean {
  // s36 brutal review (owner): flat slabs with LED-strip spark lines, worse than none: off by default, `?bn=1`
  return new URLSearchParams(search).get('bn') === '1';
}

/** Pure: the rocks in coast axes on the ground as drawn. */
export function nearRockField(groundAt: HeightAt): NearRock[] {
  const s = SHOTS.bluehour;
  const [cx, cy] = s.cam;
  const r = mulberry32(419);
  return NEAR_ROCKS.map((p) => {
    const az = ((s.look[0] + p.a) * Math.PI) / 180;
    const x = cx + p.d * Math.sin(az);
    const y = cy + p.d * Math.cos(az);
    return { x, y, ground: groundAt(x, y), w: p.w, top: p.top, yaw: r() * 2 * Math.PI };
  });
}

/** Shown at Blue hour and over the first part of the flight away, and the last part of the flight in (as the pebbles). */
export function nearRocksInPlay(s: Pick<FrameState, 'a' | 'b' | 'kind' | 't'>): boolean {
  const at = STOP_IDS.indexOf('bluehour');
  return (s.a === at && (s.kind === 'stop' || s.t < 0.6)) || (s.kind === 'flight' && s.b === at && s.t > 0.6);
}

/** One basalt column stub: a hexagon (corners jittered) standing on the sand, its top broken. Coast axes. */
interface Stub {
  x: number;
  y: number;
  /** corner angles (radians) and radii (m), six of each */
  az: number[];
  rad: number[];
  /** each corner's top height (m, sea level 0), and the top's middle */
  tops: number[];
  mid: number;
  /** where the foot is (m) */
  foot: number;
  /** the lean: the top ring's shift per metre of height (coast x, y) */
  lx: number;
  ly: number;
  tone: number;
}

/**
 * Pure, seeded: each rock as a few broken basalt column stubs huddled together (owner cliffs-and-columns: the cove's
 * own columns), not one smooth lump. Every top is a broken plane tilted its own way, often with two corners snapped
 * lower (a step); the rock's tallest corner is at `top`, the other stubs stand lower; the two biggest rocks are split
 * by a narrow crack. Sides near vertical (3–9° lean).
 */
export function nearRockStubs(field: readonly NearRock[]): Stub[][] {
  const r = mulberry32(83);
  return field.map((rock, ri) => {
    const m = rock.w < 0.5 ? 2 : rock.w < 0.9 ? 3 : 4;
    const rr = (rock.w / 2) * (m === 2 ? 0.55 : m === 3 ? 0.46 : 0.4);
    const split = rock.w >= 1.1 ? 0.07 + 0.05 * r() : 0;
    const stubs: Stub[] = [];
    for (let k = 0; k < m; k++) {
      // the first a little off the middle, the rest round it, touching (or across the split)
      const a = rock.yaw + (k * 2 * Math.PI) / Math.max(1, m - 1) + (r() - 0.5) * 0.6;
      const off = k === 0 ? rr * 0.3 * r() : rr * (1.5 + 0.2 * r()) + (k === 1 ? split : 0);
      const x = rock.x + Math.cos(a) * off;
      const y = rock.y + Math.sin(a) * off;
      // the tallest stub reaches `top`; the others stand lower (a step down)
      const high = k === 0 ? rock.top : rock.top * (0.45 + 0.45 * r());
      const tilt = 0.18 + 0.35 * r(); // the broken top's slope (rise per metre)
      const tiltAz = r() * 2 * Math.PI;
      const snapAt = Math.floor(r() * 6);
      const snap = r() < 0.55 ? 0.04 + 0.08 * r() : 0; // two corners broken off lower
      const spin = r() * Math.PI;
      const lean = (3 + 6 * r()) * (Math.PI / 180);
      const leanAz = r() * 2 * Math.PI;
      const az: number[] = [];
      const rad: number[] = [];
      for (let c = 0; c < 6; c++) {
        az.push(spin + (c * Math.PI) / 3 + (r() - 0.5) * 0.35);
        rad.push(rr * (0.8 + 0.35 * r()));
      }
      // heights on the tilted plane through the stub's middle, then lifted so the highest corner is `high`
      const raw = az.map((q, c) => {
        const along = Math.cos(q - tiltAz) * (rad[c] as number);
        const broken = c === snapAt || c === (snapAt + 1) % 6 ? snap : 0;
        return along * tilt - broken - 0.015 * r();
      });
      const lift = high - Math.max(...raw);
      stubs.push({
        x,
        y,
        az,
        rad,
        tops: raw.map((h) => h + lift),
        mid: lift - 0.01 - 0.02 * r(),
        foot: rock.ground - 0.12,
        lx: Math.tan(lean) * Math.cos(leanAz),
        ly: Math.tan(lean) * Math.sin(leanAz),
        tone: (0.42 + 0.25 * r()) * (ri % 2 ? 0.9 : 1),
      });
    }
    return stubs;
  });
}

/**
 * Pure: the merged rocks (coast axes, z up, absolute; flat triangles, so every face is its own facet), where each
 * rock's vertices start, and their waterline sparks (coast x, y pairs).
 */
export function nearRockMesh(field: readonly NearRock[]): {
  position: Float32Array;
  normal: Float32Array;
  light: Float32Array;
  column: Float32Array;
  starts: number[];
  ring: Float32Array;
} {
  const pos: number[] = [];
  const nrm: number[] = [];
  const light: number[] = [];
  const column: number[] = [];
  const starts: number[] = [];
  const ring: number[] = [];
  const r = mulberry32(97);
  const tri = (a: number[], b: number[], c: number[], tone: number, cx: number, cy: number) => {
    const ux = (b[0] as number) - (a[0] as number);
    const uy = (b[1] as number) - (a[1] as number);
    const uz = (b[2] as number) - (a[2] as number);
    const vx = (c[0] as number) - (a[0] as number);
    const vy = (c[1] as number) - (a[1] as number);
    const vz = (c[2] as number) - (a[2] as number);
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    for (const q of [a, b, c]) {
      pos.push(q[0] as number, q[1] as number, q[2] as number);
      nrm.push(nx / nl, ny / nl, nz / nl);
      // tops see the sky, the sides a little less
      light.push(tone * (nz / nl > 0.6 ? 1 : 0.82));
      // one cell per stub: the material's column pattern gives each stub its own shade, no joints across it
      column.push(cx, cy);
    }
  };
  nearRockStubs(field).forEach((stubs, i) => {
    const rock = field[i] as NearRock;
    const from = pos.length / 3;
    starts.push(from);
    for (const s of stubs) {
      const corner = (c: number, z: number) => {
        const k = c % 6;
        const h = z - s.foot;
        return [
          s.x + Math.cos(s.az[k] as number) * (s.rad[k] as number) + s.lx * h,
          s.y + Math.sin(s.az[k] as number) * (s.rad[k] as number) + s.ly * h,
          z,
        ];
      };
      for (let c = 0; c < 6; c++) {
        const b0 = corner(c, s.foot);
        const b1 = corner(c + 1, s.foot);
        const t0 = corner(c, s.tops[c] as number);
        const t1 = corner(c + 1, s.tops[(c + 1) % 6] as number);
        tri(b0, b1, t1, s.tone, s.x, s.y);
        tri(b0, t1, t0, s.tone, s.x, s.y);
      }
      const hm = s.mid - s.foot;
      const m = [s.x + s.lx * hm, s.y + s.ly * hm, s.mid];
      for (let c = 0; c < 6; c++)
        tri(m, corner(c, s.tops[c] as number), corner(c + 1, s.tops[(c + 1) % 6] as number), s.tone, s.x, s.y);
    }
    // its waterline, three sparks per point, spread out over the wash (most close to the rock)
    const n = pos.length / 3 - from;
    const local = Float32Array.from(pos.slice(from * 3));
    const line = waterline(
      local,
      Array.from({ length: n }, (_, k) => k),
      { x: 0, y: 0 },
      RING_STEP,
    );
    for (let k = 0; k < line.length; k += 2) {
      const px = line[k] as number;
      const py = line[k + 1] as number;
      const dx = px - rock.x;
      const dy = py - rock.y;
      const dl = Math.hypot(dx, dy) || 1;
      for (let j = 0; j < 3; j++) {
        const out = 0.02 + SPREAD * r() * r();
        const side = (r() - 0.5) * RING_STEP;
        ring.push(px + (dx / dl) * out - (dy / dl) * side, py + (dy / dl) * out + (dx / dl) * side);
      }
    }
  });
  return {
    position: Float32Array.from(pos),
    normal: Float32Array.from(nrm),
    light: Float32Array.from(light),
    column: Float32Array.from(column),
    starts,
    ring: Float32Array.from(ring),
  };
}

/** The part and its ring of sparks (for createPlankton's `ring`). */
export function createNearRocks(
  groundAt: HeightAt,
  rock: MeshStandardNodeMaterial,
): { part: WorldPart; ring: Float32Array } {
  const built = nearRockMesh(nearRockField(groundAt));
  const n = built.position.length / 3;
  const position = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // coast (x, y, z) -> three.js (x, z, -y)
    position[i * 3] = built.position[i * 3] as number;
    position[i * 3 + 1] = built.position[i * 3 + 2] as number;
    position[i * 3 + 2] = -(built.position[i * 3 + 1] as number);
    normal[i * 3] = built.normal[i * 3] as number;
    normal[i * 3 + 1] = built.normal[i * 3 + 2] as number;
    normal[i * 3 + 2] = -(built.normal[i * 3 + 1] as number);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('light', new BufferAttribute(built.light, 1));
  // below zero: the rock material's wet sheen just above the waterline (arch.ts WET_SHEEN), and never moss
  geometry.setAttribute('moss', new BufferAttribute(new Float32Array(n).fill(-1), 1));
  geometry.setAttribute('column', new BufferAttribute(built.column, 2));
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, rock);
  mesh.name = 'nearrocks';
  // s36 (the phone, III → IV): turned visible at 0.6 of the ride, the rocks' first draw set up their buffers and
  // bindings mid-flight (a 117–134 ms frame every ride; with `?bn=0` none). So they are processed every frame from the
  // first one (never culled), set up while the world loads, and hidden by an empty draw range instead.
  mesh.frustumCulled = false;
  const count = position.length / 3;
  geometry.setDrawRange(0, 0);
  return {
    part: {
      object: mesh,
      update(f) {
        geometry.setDrawRange(0, nearRocksInPlay(f.state) ? count : 0);
      },
      setTier() {},
      dispose() {
        geometry.dispose();
      },
    },
    ring: built.ring,
  };
}
