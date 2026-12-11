import {
  abs,
  attribute,
  cameraPosition,
  float,
  mix,
  normalize,
  positionWorld,
  smoothstep,
  time,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { STOP_IDS } from '../journey/types';
import type { HeightAt } from './heights';
import type { LightUniforms } from './light';
import { EYE_ONLY_LAYER } from './meadow';
import { fbm2, remap } from './noise';
import type { WorldPart } from './part';

type F = ReturnType<typeof float>;
type V3 = ReturnType<typeof vec3>;

/** How far over the ground the water lies (m): over the drawn ground's facets, under a 60 m eye's notice. */
const LIFT = 0.14;
/** Flow speed of the glints down the burn (m/s), and their size along it (m). */
const FLOW = 1.4;
const GLINT_M = 2.6;
/** The light on the water, as the waterfall takes it (waterfall.ts SKY_GAIN, MOON_GAIN). */
const SKY_GAIN = 1.24;
const MOON_GAIN = 0.19;
const BLUEHOUR = STOP_IDS.indexOf('bluehour');
const NIGHT = STOP_IDS.indexOf('night');

/**
 * Pure: the burn as a ribbon over the ground: two vertices across each course point (plateau.ts streamCourse: x, y,
 * level, width), lying on `groundAt`; uv x across (0..1), y along (metres). `steep` per vertex: the fall per metre
 * there, for the white water.
 */
export function streamGeometry(course: Float32Array, groundAt: HeightAt): BufferGeometry {
  const n = course.length / 4;
  const pos = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const steep = new Float32Array(n * 2);
  const index: number[] = [];
  let along = 0;
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, i - 1);
    const q = Math.min(n - 1, i + 1);
    const tx = (course[q * 4] as number) - (course[p * 4] as number);
    const ty = (course[q * 4 + 1] as number) - (course[p * 4 + 1] as number);
    const tl = Math.hypot(tx, ty) || 1;
    const [x, y, , w] = [course[i * 4], course[i * 4 + 1], course[i * 4 + 2], course[i * 4 + 3]] as number[] as [
      number,
      number,
      number,
      number,
    ];
    if (i > 0) along += Math.hypot(x - (course[i * 4 - 4] as number), y - (course[i * 4 - 3] as number));
    const fall =
      Math.max(
        0,
        groundAt(course[p * 4] as number, course[p * 4 + 1] as number) -
          groundAt(course[q * 4] as number, course[q * 4 + 1] as number),
      ) / tl;
    for (const side of [0, 1]) {
      const s = side === 0 ? -0.5 : 0.5;
      const bx = x - (ty / tl) * w * s;
      const by = y + (tx / tl) * w * s;
      const k = i * 2 + side;
      // coast (x, y, z) → three (x, z, −y)
      pos.set([bx, groundAt(bx, by) + LIFT, -by], k * 3);
      uvs.set([side, along], k * 2);
      steep[k] = fall;
    }
    if (i < n - 1) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setAttribute('steep', new BufferAttribute(steep, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** Pure: whether the plateau's parts (burn, boulders, woods) are in play: on move 3's crossing only. */
export function streamShown(state: { a: number; b: number; kind: string; t: number }): boolean {
  // from where the plateau first shows ahead (the crossing reaches the coast at ~0.5) until the bowl's walls hide it
  return state.kind === 'flight' && state.a === BLUEHOUR && state.b === NIGHT && state.t >= 0.33 && state.t <= 0.99;
}

/**
 * s63 T6: the plateau's burn (owner, move 3: "rocks and streams"), from its spring in the trough west of the crossing
 * to the sea. Dark water taking the sky's colour at a glance, glints running down it with the flow, white where it
 * falls steeply toward the shore, the banks darker. One draw, eye only (no mirror sees it), shown only on move 3.
 */
export function createStream(course: Float32Array, groundAt: HeightAt, u: LightUniforms, reduced: boolean): WorldPart {
  const geometry = streamGeometry(course, groundAt);
  const material = new MeshBasicNodeMaterial();
  material.name = 'stream.material';
  const across = uv().x;
  const along = uv().y;
  const flow = reduced ? float(0) : time.mul(FLOW);
  const light = (u.ambSky as unknown as V3)
    .mul(SKY_GAIN)
    .add((u.keyColor as unknown as V3).mul(u.keyStrength).mul(MOON_GAIN));
  // at a glance the water mirrors the sky's colour near the horizon (the hour's fog), more the flatter the look
  const view = normalize(positionWorld.sub(cameraPosition));
  const graze = float(1).sub(abs(view.y)).pow(3);
  const sky = (u.fogColor as unknown as V3).mul(mix(float(0.06), float(0.4), graze));
  const deep = vec3(0.012, 0.022, 0.032).mul(light);
  const ripple = fbm2(vec2(across.mul(2.2), along.sub(flow).div(GLINT_M)), 3) as F;
  const glint = remap(ripple, 0.66, 0.9).mul(0.25);
  const fall = smoothstep(0.16, 0.35, attribute('steep', 'float'));
  const white = fall.mul(remap(ripple, 0.35, 0.7));
  const bank = smoothstep(0, 0.22, across.min(float(1).sub(across)));
  const water = deep.add(sky).add(vec3(0.75, 0.85, 0.9).mul(light).mul(glint));
  const rgb = mix(water, vec3(0.7, 0.76, 0.78).mul(light), white).mul(mix(float(0.45), float(1), bank));
  material.colorNode = rgb;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'stream';
  mesh.layers.set(EYE_ONLY_LAYER);
  mesh.visible = false;
  return {
    object: mesh,
    update(f) {
      mesh.visible = streamShown(f.state);
    },
    setTier() {},
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
