import { attribute, float, mix, smoothstep, vec3 } from 'three/tsl';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { SHOTS } from '../journey/shots';
import { STOP_IDS, toThree, type Vec3 } from '../journey/types';
import type { WorldPart } from './part';

/**
 * First light's far stacks (s39, finish plan §3 VIII; the First light render: two sea stacks and a low reef stand far
 * out on the left, dark against the pink horizon, mirrored in the still water). The headland's own stacks stand behind
 * the left cliff from this camera, so these are their own: made here, ~400 m out, one draw, unlit dark rock that the
 * scene's fog and mist pale with distance. Shown only around First light (its stop and rides); hidden by an empty draw
 * range, never by `visible` (finish plan §4.7: a mesh first drawn mid-ride stalls the phone). `?fst=0` none.
 */

/** Each rock: bearing from First light's camera (deg, coast az), distance (m), height (m), foot radius (m), seed. */
export const FAR_STACKS: [number, number, number, number, number][] = [
  [-15.5, 415, 27, 6.5, 1],
  [-19.2, 470, 19, 5.0, 2],
  [-11.5, 430, 7, 13, 3],
  [-8.0, 480, 5, 10, 4],
  [-4.0, 520, 3.6, 8, 5],
];

export function farStacksOn(search: string): boolean {
  return new URLSearchParams(search).get('fst') !== '0';
}

/** The rocks' mesh in coast axes (x east, y north, z up): lumpy lathed columns with a flared foot. Pure. */
export function farStacksGeometry(cam: readonly number[]): {
  position: Float32Array;
  shade: Float32Array;
  index: Uint32Array;
} {
  const pos: number[] = [];
  const shade: number[] = [];
  const idx: number[] = [];
  const SEG = 18;
  const RINGS = 12;
  for (const [az, d, h, r0, seed] of FAR_STACKS) {
    const a = (az * Math.PI) / 180;
    const cx = (cam[0] ?? 0) + Math.sin(a) * d;
    const cy = (cam[1] ?? 0) + Math.cos(a) * d;
    const tall = h / r0 > 1.5;
    const base = pos.length / 3;
    for (let j = 0; j <= RINGS; j++) {
      const t = j / RINGS;
      // a spire narrows upward over a flared, wave-cut foot; a reef is a low flattened lump
      const prof = tall
        ? (1 - 0.42 * t) * (1 + 0.35 * Math.exp(-t * 14)) * (t > 0.92 ? 1 - (t - 0.92) * 6 : 1)
        : Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.15 * Math.exp(-t * 8));
      for (let k = 0; k < SEG; k++) {
        const th = (k / SEG) * Math.PI * 2;
        const lump =
          1 +
          0.16 * Math.sin(th * 3 + seed * 1.7 + t * 2.1) +
          0.09 * Math.sin(th * 5 + seed * 4.1 - t * 3.3) +
          0.06 * Math.sin(th * 9 + seed * 2.3);
        const r = r0 * prof * lump;
        // a broken, slanted top on the spires
        const zTop = tall ? h * (t + (t > 0.85 ? 0.06 * Math.sin(th + seed) : 0)) : h * t;
        pos.push(cx + Math.cos(th) * r, cy + Math.sin(th) * r, zTop - 1.5);
        // a little light on the side toward the dawn (the sun's bearing at First light, az -28) and up the spire
        shade.push(0.5 + 0.5 * Math.cos(th - (Math.PI / 2 - (-28 * Math.PI) / 180)));
      }
    }
    for (let j = 0; j < RINGS; j++)
      for (let k = 0; k < SEG; k++) {
        const k1 = (k + 1) % SEG;
        const a0 = base + j * SEG + k;
        const a1 = base + j * SEG + k1;
        const b0 = base + (j + 1) * SEG + k;
        const b1 = base + (j + 1) * SEG + k1;
        idx.push(a0, a1, b1, a0, b1, b0);
      }
    const top = pos.length / 3;
    pos.push(cx, cy, h - 1.5);
    shade.push(0.5);
    const last = base + RINGS * SEG;
    for (let k = 0; k < SEG; k++) idx.push(last + k, last + ((k + 1) % SEG), top);
  }
  return { position: new Float32Array(pos), shade: new Float32Array(shade), index: new Uint32Array(idx) };
}

export function createFarStacks(): WorldPart {
  const cam = SHOTS.firstlight.cam;
  const g = farStacksGeometry(cam);
  const world = new Float32Array(g.position.length);
  for (let i = 0; i < g.position.length; i += 3)
    world.set(toThree([g.position[i] ?? 0, g.position[i + 1] ?? 0, g.position[i + 2] ?? 0] as Vec3), i);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(world, 3));
  geometry.setAttribute('shade', new BufferAttribute(g.shade, 1));
  geometry.setIndex(new BufferAttribute(g.index, 1));
  const material = new MeshBasicNodeMaterial();
  material.name = 'farStacks.material';
  const shade = attribute('shade', 'float');
  // dark wet rock, a cool grey-violet; the side toward the dawn a touch lighter and warmer
  material.colorNode = mix(
    vec3(0.012, 0.012, 0.02),
    vec3(0.03, 0.022, 0.03),
    smoothstep(0.4, 1, shade).mul(float(0.8)),
  );
  const mesh = new Mesh(geometry, material);
  mesh.name = 'farStacks';
  mesh.frustumCulled = false;
  const n = g.index.length;
  const FL = STOP_IDS.indexOf('firstlight');
  geometry.setDrawRange(0, 0);
  return {
    object: mesh,
    update(f) {
      const near = f.state.a === FL || f.state.b === FL;
      geometry.setDrawRange(0, near ? n : 0);
    },
    setTier() {},
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
