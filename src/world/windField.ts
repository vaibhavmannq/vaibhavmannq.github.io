/**
 * The wake field (north star §4.2; every visitor's since Stage 2a): one small texture in world space around the camera,
 * 256² cells about half a metre each. Each frame the wind's footprint and bow (journey/windTrack.ts, the one source)
 * are stamped in and the whole field decays (~2 s). Parts read it by world x, z with ONE tap: R the strength, G/B its
 * slope per metre: the meadow bends away from it, the sea takes it as a wake.
 *
 * Spec 2026-12-10 §2.5 (T4): the field lives on the GPU, two half-float render targets in ping-pong, one full-screen
 * quad a frame (read the last frame's field: decay, stamp up to MAX_STAMPS capsules, its slope by central difference,
 * one frame late). The CPU only writes the stamps' uniforms (was 0.5-1.7 ms decaying and uploading 65 536 cells).
 * Known pattern: three.js's GPGPU ping-pong (`GPUComputationRenderer`, the `webgl_gpgpu_water` heightfield stamped by
 * the mouse); the cells are addressed by world position modulo the window, so nothing shifts as the camera moves
 * (geometry clipmaps' toroidal update, Losasso and Hoppe 2004); what lies past half the window is masked in the read.
 * The pass draws only while the field holds something (a rest draws nothing once it has faded), and is drawn twice
 * when attached, during the load, so its pipeline is never built in a move.
 */
import { Fn, float, Loop, max, mod, smoothstep, texture, uniform, uniformArray, uv, vec2, vec4 } from 'three/tsl';
import {
  HalfFloatType,
  LinearFilter,
  type Node,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  RepeatWrapping,
  type Texture,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu';
import {
  createTrack,
  DECAY_S,
  footprint,
  MAX_STAMPS,
  type Stamp,
  stampsFor,
  WINDOW,
  WINDOW_AHEAD,
} from '../journey/windTrack';

/** the window, metres */
const SIZE = WINDOW;
export const FIELD_N = 256;
/** metres: the slope's half step (as the five-tap reads had it) */
const SLOPE_E = 1.2;

const makeTarget = (): RenderTarget => {
  const rt = new RenderTarget(FIELD_N, FIELD_N, { type: HalfFloatType, depthBuffer: false });
  const t = rt.texture;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  return rt;
};
const targets = [makeTarget(), makeTarget()] as const;
/** which target holds the field now */
let front = 0;

/** the field as parts read it: its value follows the front target (every `sample` of it does) */
const fieldTex = texture(targets[0].texture as Texture);
/** the pass's read of the last frame's field */
const prevTex = texture(targets[1].texture as Texture);

/** the window's middle (three.js x, z), WINDOW_AHEAD of the eye along the gaze: the field is valid within half the
 * window of it */
const camXZ = uniform(new Vector2(0, 0));
/** the wind's strength now, 0..1 (speed and nearness to the ground), for parts that answer as a whole */
export const windGust = uniform(0);
/** how much of the wake the water shows, 0..1: none where the plankton answers the wind instead (Blue hour) */
export const wakeWater = uniform(1);
/**
 * TEMP (spec §2.7, `?wk2`, the owner's pick in his end batch): the wake on fast water. `a` (default): the fast
 * crossings stay calm mirrors (the water's wake fades out between 60 and 120 m/s, about where it faded before T5; the
 * plankton and the pointer still answer there); `b`: the strength-at-speed footprint shows on the water too, a long
 * light trail.
 */
const WK2 = typeof location === 'undefined' ? 'a' : (new URLSearchParams(location.search).get('wk2') ?? 'a');
/** how much of the wake the water shows at this speed (`?wk2`) */
export const wakeSpeed = uniform(1);

/** The field at world x, z (three.js), one tap, masked past the window: x the strength 0..1, y/z its slope per metre
 * (points toward the wake's middle). Usable in a vertex or a fragment stage. */
export function fieldSample(xz: Node<'vec2'>): Node<'vec4'> {
  const mask = smoothstep(SIZE * 0.5, SIZE * 0.38, xz.sub(camXZ).length());
  return fieldTex.sample(xz.div(SIZE)).level(float(0)).mul(mask) as unknown as Node<'vec4'>;
}

// the pass: decay, stamp, slope
const decay = uniform(1);
const stampA = uniformArray(
  Array.from({ length: MAX_STAMPS }, () => new Vector4()),
  'vec4',
);
const stampB = uniformArray(
  Array.from({ length: MAX_STAMPS }, () => new Vector4()),
  'vec4',
);
// a bare NodeMaterial written by its fragment node, as three's own full-screen passes (RTTNode, RenderPipeline): the
// values go to the target raw, and the quad's vertex program is theirs
const passMaterial = new NodeMaterial();
passMaterial.name = 'windField.pass';
passMaterial.fragmentNode = Fn(() => {
  // uv(): the quad's vertex program is then the one three's own passes already have (one varying, the uv)
  const st = uv();
  const last = prevTex.sample(st).level(float(0));
  // the world cell this texel holds now: the one within half the window of the camera
  const corner = camXZ.sub(SIZE * 0.5);
  const p = corner.add(mod(st.mul(SIZE).sub(corner), SIZE));
  const v = last.x.mul(decay).toVar();
  Loop(MAX_STAMPS, ({ i }) => {
    const a = stampA.element(i) as unknown as Node<'vec4'>;
    const b = stampB.element(i) as unknown as Node<'vec4'>;
    const ab = a.zw.sub(a.xy);
    const t = p
      .sub(a.xy)
      .dot(ab)
      .div(max(ab.dot(ab), 1e-6))
      .clamp(0, 1);
    const d = p
      .sub(a.xy.add(ab.mul(t)))
      .length()
      .div(max(b.x, 1e-3));
    const f = float(1).sub(d.mul(d)).max(0);
    v.assign(max(v, b.y.mul(f).mul(f)));
  });
  const e = SLOPE_E / SIZE;
  const gx = prevTex
    .sample(st.add(vec2(e, 0)))
    .level(float(0))
    .x.sub(prevTex.sample(st.sub(vec2(e, 0))).level(float(0)).x);
  const gz = prevTex
    .sample(st.add(vec2(0, e)))
    .level(float(0))
    .x.sub(prevTex.sample(st.sub(vec2(0, e))).level(float(0)).x);
  return vec4(v, gx.mul(decay).div(2 * SLOPE_E), gz.mul(decay).div(2 * SLOPE_E), 1);
})();
const quad = new QuadMesh(passMaterial);

let renderer: WebGPURenderer | null = null;
/** seconds since the last stamp: once the field has faded (several decays) the pass stops drawing */
let quiet = Number.POSITIVE_INFINITY;
const QUIET_S = DECAY_S * 6;

function draw(r: WebGPURenderer): void {
  const read = targets[front] as RenderTarget;
  const write = targets[1 - front] as RenderTarget;
  prevTex.value = read.texture;
  const before = r.getRenderTarget();
  r.setRenderTarget(write);
  quad.render(r);
  r.setRenderTarget(before);
  front = 1 - front;
  fieldTex.value = write.texture;
}

/** The renderer the pass draws with. Draws it twice now (both targets cleared to an empty field; the pipeline built
 * during the load, never in a move). */
export function attachField(r: WebGPURenderer): void {
  renderer = r;
  decay.value = 0;
  for (const s of stampB.array as Vector4[]) s.set(1, 0, 0, 0);
  draw(r);
  draw(r);
}

/** tools only: the target holding the field now (its texel (i, j) holds the world cell x ≡ (i + ½)·SIZE/N, z likewise,
 * modulo the window) */
export const fieldTarget = (): RenderTarget => targets[front] as RenderTarget;

/** the wind's footprints for the parts that run on the CPU */
export const windTrack = createTrack();

let last: [number, number] | null = null;
// TEMP s62 (Stage 1, the wind's CPU budget): `?wf=N` draws the pass every Nth frame (its stamp a capsule from the last
// drawn point, its decay over the summed dt), so three's per-render cost is paid 1/N as often; the CPU parts' track
// still takes every frame's stamps. Default 2 (s62: wind CPU 0.48 -> 0.22 ms median, the field read back vs the CPU
// track within the same 0.06-0.13 as every frame); `?wf=1` = every frame, for the owner's A/B.
const WF = Math.max(1, Math.round(Number(new URLSearchParams(globalThis.location?.search ?? '').get('wf')) || 2));
let lastDrawn: [number, number] | null = null;
let skipped = 0;
let dtSum = 0;

/**
 * Once a frame: stamp the footprint from where the camera was to where it is (three.js x, z), with the height over the
 * ground `agl` and the speed `v` (m/s), and decay the rest. Returns the CPU's time, ms.
 */
export function updateField(x: number, z: number, agl: number, v: number, dt: number, yaw = 0, timeS = 0): number {
  const t0 = performance.now();
  camXZ.value.set(x + Math.sin(yaw) * WINDOW_AHEAD * SIZE, z - Math.cos(yaw) * WINDOW_AHEAD * SIZE);
  windGust.value = footprint(agl, v).s;
  wakeSpeed.value = WK2 === 'b' ? 1 : 1 - Math.min(1, Math.max(0, (v - 60) / 60));
  const stamps: Stamp[] = stampsFor(last, [x, z], agl, v, yaw);
  last = [x, z];
  windTrack.push(stamps, timeS);
  quiet = stamps.length > 0 ? 0 : quiet + Math.max(0, dt);
  dtSum += Math.max(0, dt);
  if (renderer && quiet < QUIET_S && ++skipped >= WF) {
    const drawn = WF === 1 ? stamps : stampsFor(lastDrawn, [x, z], agl, v, yaw);
    skipped = 0;
    lastDrawn = [x, z];
    decay.value = Math.exp(-dtSum / DECAY_S);
    dtSum = 0;
    const a = stampA.array as Vector4[];
    const b = stampB.array as Vector4[];
    for (let i = 0; i < MAX_STAMPS; i++) {
      const s = drawn[i];
      (a[i] as Vector4).set(s?.ax ?? 0, s?.az ?? 0, s?.bx ?? 0, s?.bz ?? 0);
      (b[i] as Vector4).set(s?.r ?? 1, s?.s ?? 0, 0, 0);
    }
    draw(renderer);
  } else if (!renderer || quiet >= QUIET_S) {
    lastDrawn = [x, z];
    dtSum = 0;
  }
  return performance.now() - t0;
}
