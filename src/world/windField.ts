/**
 * The wake field (north star §4.2, Stage 0 prototype behind `?wind`): one small texture in world space around the
 * camera, 256² cells about half a metre each. Each frame the wind's footprint (a soft disc under the camera, strongest
 * low and fast) is stamped in along the way it came, and the whole field decays (~2 s). Parts read it by world x, z:
 * the meadow bends away from it, the sea takes it as a wake.
 *
 * Prototype form: the field lives on the CPU (a decay and a stamp over 65 536 cells, then one 64 KB upload). The cells
 * are addressed by world position modulo 256, so the texture never shifts as the camera moves; what lies past half the
 * window is masked out in the shader. A GPU ping-pong replaces this if the piece goes on (Stage 2).
 */
import { float, length, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  type Node,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
  Vector2,
} from 'three/webgpu';

const Q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
/** `?wind` turns the wind on (Stage 0: move 1 only). Off, no part builds any node of it: the look is unchanged. */
export const WIND_ON = Q.has('wind');
const num = (k: string, d: number[]): number[] => {
  const v = (Q.get(k) ?? '').split(',').map(Number);
  return d.map((x, i) => (Number.isFinite(v[i]) && Q.get(k) ? (v[i] as number) : x));
};
/** TEMP `?wf=window m,decay s,radius m,strength,height fade m,lead max m` */
const [SIZE, DECAY, RADIUS, STRENGTH, HFADE, LEAD_MAX] = num('wf', [120, 2, 7, 1, 16, 34]) as [
  number,
  number,
  number,
  number,
  number,
  number,
];

export const FIELD_N = 256;
const CELL = SIZE / FIELD_N;

const values = new Float32Array(FIELD_N * FIELD_N);
const bytes = new Uint8Array(FIELD_N * FIELD_N);
const tex = new DataTexture(bytes, FIELD_N, FIELD_N, RedFormat, UnsignedByteType);
tex.wrapS = RepeatWrapping;
tex.wrapT = RepeatWrapping;
tex.minFilter = LinearFilter;
tex.magFilter = LinearFilter;
tex.generateMipmaps = false;
tex.needsUpdate = true;

/** where the camera is (three.js x, z): the field is valid within half the window of it */
const camXZ = uniform(new Vector2(0, 0));
/** the wind's strength now, 0..1 (speed and nearness to the ground), for parts that answer as a whole */
export const windGust = uniform(0);
/** how much of the wake the water shows, 0..1: none where the plankton answers the wind instead (Blue hour) */
export const wakeWater = uniform(1);

/** The field at world x, z (three.js), 0..1; zero past the window. Usable in a vertex or a fragment stage. */
export function fieldAt(xz: Node<'vec2'>): Node<'float'> {
  const mask = smoothstep(SIZE * 0.5, SIZE * 0.38, length(xz.sub(camXZ)));
  return texture(tex, xz.div(SIZE)).level(float(0)).r.mul(mask);
}

/** The field's slope at world x, z, per metre (points toward the wake's middle). */
export function fieldGrad(xz: Node<'vec2'>, e = 1.2): Node<'vec2'> {
  const ax = fieldAt(xz.add(vec2(e, 0)));
  const bx = fieldAt(xz.sub(vec2(e, 0)));
  const az = fieldAt(xz.add(vec2(0, e)));
  const bz = fieldAt(xz.sub(vec2(0, e)));
  return vec2(ax.sub(bx), az.sub(bz)).div(float(2 * e));
}

let last: [number, number] | null = null;

/**
 * Once a frame: decay, then stamp the footprint from where the camera was to where it is (three.js x, z), with the
 * height over the ground `agl` and the speed `v` (m/s). Returns the work's time, ms.
 */
export function updateField(x: number, z: number, agl: number, v: number, dt: number, yaw = 0): number {
  const t0 = performance.now();
  camXZ.value.set(x, z);
  const k = Math.exp(-Math.max(0, dt) / DECAY);
  for (let i = 0; i < values.length; i++) values[i] = (values[i] as number) * k;
  const near = Math.max(0, Math.min(1, 1 - (agl - 2) / HFADE));
  const fast = Math.max(0, Math.min(1, v / 20));
  const s = STRENGTH * near * fast;
  windGust.value = s;
  const r = RADIUS * (1 + 0.5 * Math.min(1, v / 30));
  if (s > 0.01) {
    const [lx, lz] = last ?? [x, z];
    const segs = Math.max(1, Math.min(40, Math.ceil(Math.hypot(x - lx, z - lz) / (r * 0.4))));
    for (let q = 1; q <= segs; q++) stamp(lx + ((x - lx) * q) / segs, lz + ((z - lz) * q) / segs, r, s);
  }
  // and the bow: the wind arrives ahead of the camera, on the ground it is looking at (the ground under it is out of
  // view at 4-10 m with the gaze ahead), so the answer is seen as it happens. Yaw is from north, clockwise; three.js
  // north is −z.
  if (s > 0.01) {
    const lead = Math.max(8, Math.min(LEAD_MAX, agl * 2.2 + v * 0.35));
    const fx = Math.sin(yaw);
    const fz = -Math.cos(yaw);
    for (let q = 1; q <= 6; q++) {
      const t = (lead * q) / 6;
      stamp(x + fx * t, z + fz * t, r * (0.8 + 0.2 * (q / 6)), s * (0.55 + 0.45 * (q / 6)));
    }
  }
  last = [x, z];
  for (let i = 0; i < values.length; i++) bytes[i] = Math.min(255, (values[i] as number) * 255) | 0;
  tex.needsUpdate = true;
  return performance.now() - t0;
}

function stamp(x: number, z: number, r: number, s: number): void {
  const c0 = Math.floor((x - r) / CELL);
  const c1 = Math.floor((x + r) / CELL);
  const r0 = Math.floor((z - r) / CELL);
  const r1 = Math.floor((z + r) / CELL);
  for (let cz = r0; cz <= r1; cz++)
    for (let cx = c0; cx <= c1; cx++) {
      const d = Math.hypot((cx + 0.5) * CELL - x, (cz + 0.5) * CELL - z) / r;
      if (d >= 1) continue;
      const f = s * (1 - d * d) ** 2;
      const i = (((cx % FIELD_N) + FIELD_N) % FIELD_N) + (((cz % FIELD_N) + FIELD_N) % FIELD_N) * FIELD_N;
      if (f > (values[i] as number)) values[i] = f;
    }
}
