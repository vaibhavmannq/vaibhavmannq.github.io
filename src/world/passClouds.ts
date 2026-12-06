/**
 * The tunnel of a cloud pass (spec §4; plan F2 Task 3): 40–80 camera-facing cards of our own (a procedural puff, D58)
 * along each crossing, 20–80 m across, off to either side and above and below the path, so billows rush past while the
 * fog holds the white. They take the fog's cloud colour (cloudFog.ts), brighter on their tops; each fades before the
 * eye comes near it (no card ever cuts the lens) and beyond 500 m.
 */
import {
  attribute,
  cameraPosition,
  cross,
  float,
  length,
  mix,
  normalize,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  DataTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import type { PassRange } from '../journey/cloudPass';
import type { HeightAt, Table } from '../journey/flight';
import { sampleTable } from '../journey/flight';
import type { SegmentName } from '../journey/flightPath';
import { mulberry32 } from '../shared/random';
import type { CloudFog } from './cloudFog';
import type { WorldPart } from './part';

export interface PassCard {
  pass: SegmentName;
  /** coast axes, metres */
  x: number;
  y: number;
  z: number;
  size: number;
  seed: number;
  /** 0..1 along its pass */
  at: number;
  /** 0..1: faint toward the pass's ends, whole in its middle */
  alpha: number;
}

const PER_PASS = 64;

/** Pure: the cards of every pass. */
export function placePassCards(table: Table, ranges: readonly PassRange[], heightAt: HeightAt, seed = 7): PassCard[] {
  const rand = mulberry32(seed);
  const path = table.pos.filter((_, i) => i % 4 === 0);
  const clearOfPath = (x: number, y: number, z: number) =>
    path.every((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) >= 6.5);
  const out: PassCard[] = [];
  for (const r of ranges) {
    for (let i = 0; i < PER_PASS; i++) {
      const at = (i + rand()) / PER_PASS;
      const s = r.s0 + at * (r.s1 - r.s0);
      const alpha = Math.min(1, Math.max(0, Math.min(at, 1 - at) - 0.02) / 0.23);
      const p = sampleTable(table, s).pos;
      const q = sampleTable(table, Math.min(table.length, s + 2)).pos;
      const o = sampleTable(table, Math.max(0, s - 2)).pos;
      const tx = q[0] - o[0];
      const ty = q[1] - o[1];
      const tl = Math.hypot(tx, ty) || 1;
      const [nx, ny] = [-ty / tl, tx / tl];
      const size = 20 + 60 * rand() ** 1.5;
      const side = rand() < 0.5 ? -1 : 1;
      const dz = -15 + 40 * rand();
      const cardSeed = rand();
      let lateral = 6 + size * 0.25 + 40 * rand();
      for (let tries = 0; tries < 6; tries++, lateral += 10) {
        const x = p[0] + nx * side * lateral;
        const y = p[1] + ny * side * lateral;
        const z = Math.max(p[2] + dz, Math.max(0, heightAt(x, y)) + 0.35 * size);
        if (clearOfPath(x, y, z)) {
          out.push({ pass: r.name, x, y, z, size, seed: cardSeed, at, alpha });
          break;
        }
      }
    }
  }
  return out;
}

/** Pure: an n×n RGBA puff: alpha a soft lumpy disc clear at the border; red its brightness, lit from the top. */
export function puffTexture(n: number, seed: number): Uint8Array {
  const rand = mulberry32(seed);
  const G = 9;
  const grid = Array.from({ length: G * G }, () => rand());
  const at = (gx: number, gy: number) => grid[(((gy % G) + G) % G) * G + (((gx % G) + G) % G)] as number;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = fade(x - x0);
    const fy = fade(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
  const fbm = (x: number, y: number) => (noise(x, y) * 4 + noise(x * 2.1, y * 2.1) * 2 + noise(x * 4.3, y * 4.3)) / 7;
  const px = new Uint8Array(n * n * 4);
  const half = n / 2;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = (i + 0.5 - half) / (half - 1);
      const dy = (j + 0.5 - half) / (half - 1);
      const r = Math.hypot(dx, dy);
      const f = fbm((i / n) * 4, (j / n) * 4);
      const radial = r >= 1 ? 0 : (1 - r) ** 0.7;
      // the noise eats the rim unevenly, so the outline is lumpy, not a disc
      const a = Math.max(0, Math.min(1, (radial * (0.55 + 0.9 * f) - 0.12) * 1.8));
      const k = (j * n + i) * 4;
      px[k] = Math.round(255 * Math.max(0, Math.min(1, 0.4 + 0.45 * (1 - j / n) + 0.9 * (f - 0.5))));
      px[k + 1] = px[k] as number;
      px[k + 2] = px[k] as number;
      px[k + 3] = Math.round(255 * a);
    }
  return px;
}

export function createPassClouds(fog: CloudFog, cards: readonly PassCard[]): WorldPart {
  const N = 128;
  const tex = new DataTexture(puffTexture(N, 11), N, N, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  const geo = new InstancedBufferGeometry();
  geo.copy(new PlaneGeometry(1, 1) as unknown as InstancedBufferGeometry);
  const iCard = new InstancedBufferAttribute(new Float32Array(cards.length * 4), 4);
  const iSeed = new InstancedBufferAttribute(new Float32Array(cards.length * 2), 2);
  cards.forEach((c, i) => {
    // three.js axes: x, z up, −y
    iCard.setXYZW(i, c.x, c.z, -c.y, c.size);
    iSeed.setXY(i, c.seed, c.alpha);
  });
  geo.setAttribute('iCard', iCard);
  geo.setAttribute('iSeed', iSeed);
  geo.instanceCount = cards.length;
  const card = attribute('iCard', 'vec4');
  const seedA = attribute('iSeed', 'vec2');
  const centre = card.xyz;
  const size = card.w;
  const toEye = cameraPosition.sub(centre);
  const fwd = normalize(toEye.add(vec3(0, 0.0001, 0)));
  const right = normalize(cross(vec3(0, 1, 0), fwd));
  const up = cross(fwd, right);
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  material.name = 'passClouds.material';
  const corner = uv();
  material.positionNode = centre
    .add(right.mul(corner.x.sub(0.5).mul(size)))
    .add(up.mul(corner.y.sub(0.5).mul(size.mul(0.5)))); // twice as wide as tall: billows, not balls
  // a mirrored puff for half the cards
  const flip = seedA.x.greaterThan(0.5).select(float(1), float(0));
  const at = vec2(mix(corner.x, float(1).sub(corner.x), flip), float(1).sub(corner.y));
  const puff = texture(tex, at);
  const d = length(toEye);
  const near = smoothstep(size.mul(0.15).add(4), size.mul(0.5).add(8), d);
  const far = float(1).sub(smoothstep(350, 600, d));
  // billows: darker cores and brighter tops than the fog round them, so they read against the white
  material.colorNode = fog.colour(normalize(positionWorld.sub(cameraPosition))).mul(mix(0.55, 1.3, puff.r));
  material.opacityNode = puff.a.mul(near).mul(far).mul(seedA.y).mul(0.85);
  const mesh = new Mesh(geo, material);
  mesh.name = 'passClouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return {
    object: mesh,
    update() {},
    setTier() {},
    dispose() {
      geo.dispose();
      material.dispose();
      tex.dispose();
    },
  };
}
