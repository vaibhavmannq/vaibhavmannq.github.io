import {
  attribute,
  cameraPosition,
  dot,
  float,
  fwidth,
  max,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  pow,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { STOP_IDS } from '../journey/types';
import type { LightUniforms } from './light';
import { EYE_ONLY_LAYER } from './meadow';
import type { WorldPart } from './part';
import { coastFbm } from './scatter';

/**
 * Deep midnight's ranges (plan M6 Task 4; research/m6-midnight-references.md "Peaks fading with distance"; owner
 * `night-sky` 6, `mist` 2; reference book §1 "far layers get paler"): several ridgelines at rising distance, each
 * paler and bluer than the one in front, their feet in the cloud. Silhouettes, made here (no download): one mesh, one
 * unlit material. A thin moonlit rim on the tops near the moon's bearing.
 */
export interface PeakLayer {
  /** distance from the eye, metres */
  dist: number;
  /** the tops' lowest and highest height, metres above sea */
  low: number;
  high: number;
  /** how jagged: the share of the height in sharp peaks */
  sharp: number;
}
export const PEAK_LAYERS: readonly PeakLayer[] = [
  // the nearest dips under the deck (about 200 m at its lump tops) in places: islands, not a wall (mist 2)
  { dist: 1500, low: 140, high: 310, sharp: 0.5 },
  { dist: 2800, low: 170, high: 440, sharp: 0.6 },
  { dist: 4800, low: 260, high: 660, sharp: 0.7 },
  { dist: 7500, low: 380, high: 920, sharp: 0.55 },
];
/** the arc each range spans either side of the view's yaw, degrees (the view is 74° wide; look-around reaches ±60°) */
export const PEAK_SPAN = 95;
/** the ranges' feet, metres: below the cloud deck's lowest level, so the deck hides them */
export const PEAK_FOOT = 120;
const COLUMNS = 600;
const ramp = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pure: the height of a range's top at arc fraction t (0..1). Ridged noise gives sharp peaks; seeded per layer. */
export function peakTop(layer: PeakLayer, index: number, t: number): number {
  const x = t * (6 + index * 3) + index * 17.3;
  const broad = coastFbm(x * 0.6 + 2, index * 3.1, 3);
  const ridge = 1 - Math.abs(2 * coastFbm(x * 2.2 + 5, index * 7.7 + 1, 4) - 1);
  const shape = (1 - layer.sharp) * broad + layer.sharp * ridge ** 2.2;
  const s = Math.min(1, Math.max(0, (shape - 0.25) / 0.6));
  // small broken edges on every slope, so no top is a clean line of facets
  const rough = (coastFbm(x * 16 + 3, index * 2.3 + 8, 3) - 0.5) * 0.07;
  return layer.low + (layer.high - layer.low) * (s + rough);
}

/**
 * Pure: the ribbons, coast axes in, three.js axes out. Per vertex: `layer` (0 near .. 1 far), `below` (metres under the
 * top at this column, for the rim and the fade into the deck).
 */
/** The far plain's height, metres: under the deck's highest lumps (172 + 0.95 × 30), where the ranges' feet are plain. */
export const PLAIN_Z = 188;

/** Pure: how far a ray from `eye` along (dx, dy) runs inside `box` (x0, x1, y0, y1) before leaving it; 0 if outside. */
export function boxExit(eye: { x: number; y: number }, dx: number, dy: number, box: readonly number[]): number {
  const [x0, x1, y0, y1] = box as [number, number, number, number];
  let lo = 0;
  let hi = Number.POSITIVE_INFINITY;
  for (const [o, d, a, b] of [
    [eye.x, dx, x0, x1],
    [eye.y, dy, y0, y1],
  ] as const) {
    if (Math.abs(d) < 1e-9) {
      if (o < a || o > b) return 0;
      continue;
    }
    const t0 = (a - o) / d;
    const t1 = (b - o) / d;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
  }
  return hi > lo ? hi : 0;
}

/**
 * s38 (finish plan §3 VI, Task 21f; render `midnight_hybrid_vivid`, owner `night-sky` 3 and 6): the old four ranges of
 * ridged noise read as saw teeth and their nearest islands as witch hats. Instead: a few low rounded islands in the
 * deck, one low dark range, one dominant soft peak on a broad massif (the render's), a faint far range beyond its
 * flanks. Heights of the far two are given as angles above the eye, so the frame holds whatever the distance.
 */
export interface MassifLayer {
  dist: number;
  /** 0 near (almost black navy) .. 1 far (a little darker than the sky) */
  shade: number;
  /** the top at arc fraction t (0..1) for an eye at eyeZ, metres above sea */
  top: (t: number, eyeZ: number) => number;
}
const deg = (a: number) => (a * Math.PI) / 180;
/** arc fraction t to the azimuth offset from the view's yaw, degrees (positive: right of centre) */
const offsetOf = (t: number) => -PEAK_SPAN + 2 * PEAK_SPAN * t;
/** the dominant peak's bearing, degrees right of the view's yaw (the render: just left of the moon, near the centre) */
export const MASSIF_PEAK = 1.5;
/** Pure: the massif's top in degrees above the eye at offset a (degrees from the yaw). */
export function massifDeg(a: number): number {
  const x = a - MASSIF_PEAK;
  const broad = 2.6 + 1.6 * (coastFbm(a * 0.035 + 4.1, 2.7, 3) - 0.5) * 2;
  const peak = 7.6 * Math.exp(-((Math.abs(x) / 11) ** 1.35));
  const shoulders = 2.2 * Math.exp(-(((x + 17) / 7) ** 2)) + 1.6 * Math.exp(-(((x - 19) / 9) ** 2));
  const rough = (coastFbm(a * 0.9 + 2.2, 6.1, 3) - 0.5) * 0.35;
  // the massif falls away beyond the view's flanks, so the far range shows past it
  const flank = 1 - ramp(Math.abs(a), 42, 75);
  return (broad + peak + shoulders) * flank + rough - 1.2 * (1 - flank);
}
export const MASSIF_LAYERS: readonly MassifLayer[] = [
  // low rounded islands, most of the arc under the deck (mist 2: dark humps standing out of it, soft feet)
  {
    dist: 1600,
    shade: 0,
    top: (t) => {
      const s = Math.min(1, Math.max(0, (coastFbm(t * 5 + 1.7, 0.4, 3) - 0.47) / 0.22));
      return 150 + 95 * s ** 1.4 + (coastFbm(t * 40 + 3, 1.9, 2) - 0.5) * 6;
    },
  },
  // one low dark range, gently rolling (the render's low headland under the peak)
  {
    dist: 3400,
    shade: 0.3,
    top: (t) => 205 + 120 * coastFbm(t * 3.2 + 8.8, 5.5, 4) ** 1.3 + (coastFbm(t * 30 + 1, 3.3, 2) - 0.5) * 8,
  },
  { dist: 9500, shade: 0.72, top: (t, z) => z + 9500 * Math.tan(deg(massifDeg(offsetOf(t)))) },
  // faint and far, only past the massif's flanks
  {
    dist: 13000,
    shade: 1,
    top: (t, z) => z + 13000 * Math.tan(deg(1.6 + 2.2 * coastFbm(t * 4 + 2.5, 9.1, 4) ** 1.5)),
  },
];

/** Pure: is the old saw-tooth look asked for (`?mpk=old`)? */
export const peaksOld = (search: string): boolean => new URLSearchParams(search).get('mpk') === 'old';

export function peakGeometry(
  eye: { x: number; y: number; z?: number },
  yawDeg: number,
  box?: readonly number[],
  old = true,
) {
  const position: number[] = [];
  const layer: number[] = [];
  const below: number[] = [];
  const index: number[] = [];
  const eyeZ = eye.z ?? 286;
  const layers: { dist: number; shade: number; top: (t: number) => number; wander: number }[] = old
    ? PEAK_LAYERS.map((L, li) => ({
        dist: L.dist,
        shade: li / (PEAK_LAYERS.length - 1),
        top: (t: number) => peakTop(L, li, t),
        wander: 0.12,
      }))
    : MASSIF_LAYERS.map((L) => ({ dist: L.dist, shade: L.shade, top: (t: number) => L.top(t, eyeZ), wander: 0.05 }));
  layers.forEach((L, li) => {
    const base = position.length / 3;
    for (let c = 0; c <= COLUMNS; c++) {
      const t = c / COLUMNS;
      const az = ((yawDeg - PEAK_SPAN + 2 * PEAK_SPAN * t) * Math.PI) / 180;
      // a slightly wandering line, not a circle
      const d = L.dist * (1 + L.wander * (coastFbm(t * 4 + li * 9, 3.3, 2) - 0.5));
      const x = eye.x + d * Math.sin(az);
      const y = eye.y + d * Math.cos(az);
      // s38: the new ranges' feet at the deck's line: below it they stood as pale walls where low land thins the deck
      const foot = old ? PEAK_FOOT : PLAIN_Z - 6;
      const top = Math.max(foot + 1, L.top(t));
      for (const z of [foot, top]) {
        position.push(x, z, -y);
        layer.push(L.shade);
        below.push(top - z);
      }
    }
    for (let c = 0; c < COLUMNS; c++) {
      const a = base + c * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  // M8.5 #10: the far plain the deck merges into (research "The sea of cloud"), a flat fan at the deck's height from
  // where the deck's box ends (less an overlap) out past the farthest range, so the ranges' pale feet stand in one
  // surface: from a little above the eye the ribbons' feet showed as stripes with sky between them.
  if (box) {
    const base = position.length / 3;
    const far = layers[layers.length - 1]!.dist * 1.2;
    for (let c = 0; c <= COLUMNS; c++) {
      const az = ((yawDeg - PEAK_SPAN + (2 * PEAK_SPAN * c) / COLUMNS) * Math.PI) / 180;
      const dx = Math.sin(az);
      const dy = Math.cos(az);
      // s38: under the whole of the deck's wider fade at the eye (450 m), or the sea shows dark through it
      const near = Math.max(300, boxExit(eye, dx, dy, box) - (old ? 120 : 520));
      for (const d of [near, far]) {
        position.push(eye.x + d * dx, PLAIN_Z, -(eye.y + d * dy));
        layer.push(1);
        below.push(1000);
      }
    }
    for (let c = 0; c < COLUMNS; c++) {
      const a = base + c * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  return {
    position: new Float32Array(position),
    layer: new Float32Array(layer),
    below: new Float32Array(below),
    index: new Uint32Array(index),
  };
}

const MIDNIGHT = STOP_IDS.indexOf('midnight');

/**
 * Pure (M8.5 #10): how much of the ranges shows with the camera at (x, y, z) in coast metres. They are ribbons built
 * round Midnight's eye, true only from there: the rides in and out climb ~120 m over it and pass 300-700 m from it,
 * where the ribbons read as cut-out cards and their pale feet as stripes (owner: "cloud lines and static images").
 * Full within 50 m and 20 m of height of the eye, gone by 170 m away or 60 m above or below.
 */
export function peakPresence(eye: { x: number; y: number; z: number }, x: number, y: number, z: number): number {
  const d = Math.hypot(x - eye.x, y - eye.y);
  return ramp(d, 170, 50) * ramp(Math.abs(z - eye.z), 60, 20);
}

export function createPeaks(
  eye: { x: number; y: number; z: number },
  yawDeg: number,
  u: LightUniforms,
  /** the cloud deck's box (coast x0, x1, y0, y1): the far plain starts where it ends */
  box?: readonly number[],
): WorldPart {
  const old = typeof location !== 'undefined' && peaksOld(location.search);
  const d = peakGeometry(eye, yawDeg, box, old);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(d.position, 3));
  geometry.setAttribute('layer', new BufferAttribute(d.layer, 1));
  geometry.setAttribute('below', new BufferAttribute(d.below, 1));
  geometry.setIndex(new BufferAttribute(d.index, 1));
  // see-through from the start (one pipeline, built before the ranges first show; R38), faded by `presence`
  const material = new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true });
  material.name = 'peaks.material';
  const presence = uniform(1);
  material.fog = false;
  const layer = attribute('layer', 'float');
  const below = attribute('below', 'float');
  // near: almost black navy; far: barely darker than the sky at the horizon (night-sky 6, four layers of blue hills)
  // (s19: sampled against the sky at the horizon, sRGB about 19, 34, 68: the farthest range a little darker than it)
  const near = vec3(0.0012, 0.0017, 0.0042);
  const far = vec3(0.0105, 0.0155, 0.034);
  const body = mix(near, far, pow(layer, 1.25));
  // the side toward the moon: a thin rim on the tops, strongest on the bearing of the moon (it sits low ahead)
  const v = normalize(positionWorld.sub(cameraPosition));
  const toward = pow(max(dot(vec3(v.x, 0, v.z).normalize(), vec3(u.moonDir.x, 0, u.moonDir.z).normalize()), 0), 40);
  const rim = smoothstep(3, 0, below)
    .mul(toward)
    .mul(mix(0.6, 0.1, layer));
  const moon = (u.keyColor as unknown as ReturnType<typeof vec3>).mul(u.keyStrength).mul(0.18);
  // Their feet stand in the deck: where the box's lumps end, the far deck is a flat white plain (research "The sea of
  // cloud": far away the lumps merge into a plain to the horizon), so each range fades into its colour at the deck's
  // height (sampled s19: the deck's far edge sRGB about 121, 135, 163).
  const plainNear = vec3(0.12, 0.135, 0.19);
  // s38: the plain darkens with distance to the horizon (it read as one pale band behind the deck), and keeps a broad
  // silver lobe under the moon (the deck's road carried on)
  const flat = vec3(positionWorld.x.sub(eye.x), 0, positionWorld.z.add(eye.y));
  // on 1/distance, which is close to the height on screen, so the fade runs evenly up the band, not all at its foot
  const distant = float(1).sub(smoothstep(0.22, 1.1, float(2300).div(flat.length())));
  const road = pow(max(dot(normalize(flat), vec3(u.moonDir.x, 0, u.moonDir.z).normalize()), 0), 24);
  const plainNew = mix(vec3(0.038, 0.048, 0.095), vec3(0.02, 0.03, 0.07), distant).add(
    vec3(0.025, 0.028, 0.04).mul(road).mul(float(1).sub(distant)),
  );
  const plain = old ? plainNear : plainNew;
  const inDeck = smoothstep(old ? 240 : 225, 190, positionWorld.y);
  material.colorNode = mix(body.add(moon.mul(rim)), plain, inDeck);
  material.opacityNode = presence;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'peaks';
  mesh.frustumCulled = false;
  mesh.layers.set(EYE_ONLY_LAYER);
  // s38: after the aurora (0) so the massif stands in front of its curtains, as the render's peak does; before the cards
  if (!old) mesh.renderOrder = 0.25;
  mesh.visible = false;
  return {
    object: mesh,
    update(f) {
      const [px, py, pz] = f.pose.position;
      presence.value = peakPresence(eye, px, -pz, py);
      mesh.visible = (f.state.a === MIDNIGHT || f.state.b === MIDNIGHT) && presence.value > 0.004;
    },
    setTier() {},
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
