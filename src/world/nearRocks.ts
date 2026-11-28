import {
  BufferAttribute,
  BufferGeometry,
  IcosahedronGeometry,
  Mesh,
  type MeshStandardNodeMaterial,
} from 'three/webgpu';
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
 * waterline (fed to plankton.ts as an always-kept ring), flaring with the long ripple as the far rocks' feet do.
 * Made here (no download) as one merged mesh with the attributes the shared rock material reads, like Golden's pebbles:
 * no new material, no new shader. Drawn in the mirror too (a rock on a still mirror without its double reads pasted on).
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

/** The rock material's baked sky share for them: darker than the pebbles' 1 (the render's near rocks are black). */
const NEAR_LIGHT = 0.55;
/** waterline points this far apart (m), two sparks each, spread up to `SPREAD` m out over the wash */
const RING_STEP = 0.1;
const SPREAD = 0.35;

/** `?bn=0` leaves Blue hour's near rocks out (today's Blue hour). */
export function nearRocksOn(search: string): boolean {
  return new URLSearchParams(search).get('bn') !== '0';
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

/** An indexed unit icosphere (three's is a triangle soup: its normals would come out faceted). */
function unitSphere(): { pos: number[]; index: number[] } {
  const proto = new IcosahedronGeometry(1, 2);
  const p = proto.getAttribute('position').array as Float32Array;
  const key = new Map<string, number>();
  const pos: number[] = [];
  const index: number[] = [];
  for (let v = 0; v < p.length / 3; v++) {
    const x = p[v * 3] as number;
    const y = p[v * 3 + 1] as number;
    const z = p[v * 3 + 2] as number;
    const k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let i = key.get(k);
    if (i === undefined) {
      i = pos.length / 3;
      key.set(k, i);
      pos.push(x, y, z);
    }
    index.push(i);
  }
  proto.dispose();
  return { pos, index };
}

/**
 * Pure: the merged rocks (coast axes, z up, absolute) and their waterline sparks (coast x, y pairs). Each rock is a
 * lumpy ellipsoid, a little blunt on top, its top `top` above the water and its foot buried in the sand.
 */
export function nearRockMesh(field: readonly NearRock[]): {
  position: Float32Array;
  index: Uint32Array;
  column: Float32Array;
  ring: Float32Array;
} {
  const { pos, index: one } = unitSphere();
  const nv = pos.length / 3;
  const position = new Float32Array(field.length * nv * 3);
  const column = new Float32Array(field.length * nv * 2);
  const index = new Uint32Array(field.length * one.length);
  const ring: number[] = [];
  const r = mulberry32(83);
  field.forEach((rock, i) => {
    const c = Math.cos(rock.yaw);
    const s = Math.sin(rock.yaw);
    const ax = (rock.w / 2) * (1 + (r() - 0.5) * 0.3);
    const ay = (rock.w / 2) * (1 + (r() - 0.5) * 0.3) * 0.8;
    // the top `top` above the water, the foot 5 cm under the sand, widest near the waterline
    const cz = Math.max(rock.top, (rock.top - rock.ground + 0.05) / 2);
    const z0 = rock.top - cz;
    const ph = [r(), r(), r()].map((v) => v * 6.283);
    for (let v = 0; v < nv; v++) {
      const ux = pos[v * 3] as number;
      const uy = pos[v * 3 + 1] as number;
      const uz = pos[v * 3 + 2] as number;
      // lumps: a few slow waves over the sphere's directions, each rock its own
      const lump =
        1 +
        0.12 * Math.sin(ux * 2.3 + (ph[0] as number)) * Math.sin(uy * 1.9 + (ph[1] as number)) +
        0.08 * Math.sin(uz * 3.1 + ux * 1.7 + (ph[2] as number));
      const lx = ux * ax * lump;
      const ly = uy * ay * lump;
      // above the middle the lumps only push in, so no top rises past `top` (the eye stays above every rock)
      const lz = uz * cz * (uz > 0 ? Math.min(lump, 1) : lump);
      const o = (i * nv + v) * 3;
      position[o] = rock.x + lx * c - ly * s;
      position[o + 1] = rock.y + lx * s + ly * c;
      position[o + 2] = z0 + lz;
      // one cell per rock: the material's column pattern gives it one shade, no joints across it
      column[(i * nv + v) * 2] = rock.x;
      column[(i * nv + v) * 2 + 1] = rock.y;
    }
    for (let k = 0; k < one.length; k++) index[i * one.length + k] = (one[k] as number) + i * nv;
    // its waterline, two sparks per point, spread out over the wash (most close to the rock)
    const local = position.subarray(i * nv * 3, (i + 1) * nv * 3);
    const line = waterline(local, one, { x: 0, y: 0 }, RING_STEP);
    for (let k = 0; k < line.length; k += 2) {
      const px = line[k] as number;
      const py = line[k + 1] as number;
      const dx = px - rock.x;
      const dy = py - rock.y;
      const dl = Math.hypot(dx, dy) || 1;
      for (let j = 0; j < 2; j++) {
        const out = 0.02 + SPREAD * r() * r();
        const side = (r() - 0.5) * RING_STEP;
        ring.push(px + (dx / dl) * out - (dy / dl) * side, py + (dy / dl) * out + (dx / dl) * side);
      }
    }
  });
  return { position, index, column, ring: Float32Array.from(ring) };
}

/** The part and its ring of sparks (for createPlankton's `ring`). */
export function createNearRocks(
  groundAt: HeightAt,
  rock: MeshStandardNodeMaterial,
): { part: WorldPart; ring: Float32Array } {
  const built = nearRockMesh(nearRockField(groundAt));
  const n = built.position.length / 3;
  const position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // coast (x, y, z) -> three.js (x, z, -y)
    position[i * 3] = built.position[i * 3] as number;
    position[i * 3 + 1] = built.position[i * 3 + 2] as number;
    position[i * 3 + 2] = -(built.position[i * 3 + 1] as number);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('light', new BufferAttribute(new Float32Array(n).fill(NEAR_LIGHT), 1));
  geometry.setAttribute('moss', new BufferAttribute(new Float32Array(n), 1));
  geometry.setAttribute('column', new BufferAttribute(built.column, 2));
  geometry.setIndex(new BufferAttribute(built.index, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, rock);
  mesh.visible = false;
  return {
    part: {
      object: mesh,
      update(f) {
        mesh.visible = nearRocksInPlay(f.state);
      },
      setTier() {},
      dispose() {
        geometry.dispose();
      },
    },
    ring: built.ring,
  };
}
