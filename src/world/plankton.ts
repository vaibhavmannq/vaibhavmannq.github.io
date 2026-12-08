import {
  attribute,
  cameraPosition,
  dot,
  exp,
  float,
  floor,
  fract,
  mix,
  saturate,
  select,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  AdditiveBlending,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Node,
  SpriteNodeMaterial,
  Vector4,
} from 'three/webgpu';
import { mulberry32 } from '../shared/random';
import { EYE_ONLY_LAYER } from './meadow';
import type { WorldPart } from './part';
import { createStirs, STIR_N, type Stirs } from './stir';
import { fieldAt, WIND_ON } from './windField';

type F = Node<'float'>;

/**
 * Pure: where rock meets the water (z = 0), from a rock part's triangles (coast axes, z up, positions relative to `at`).
 * Every triangle edge that crosses the waterline gives one point; points are thinned to one per `step` metres square.
 * Returns coast (x, y) pairs, absolute.
 */
export function waterline(
  position: Float32Array,
  index: ArrayLike<number>,
  at: { x: number; y: number },
  step = 0.35,
  level = 0,
): Float32Array {
  const seen = new Set<string>();
  const out: number[] = [];
  const edge = (i: number, j: number) => {
    const za = (position[i * 3 + 2] as number) - level;
    const zb = (position[j * 3 + 2] as number) - level;
    if (za > 0 === zb > 0) return;
    const t = za / (za - zb);
    const x = (position[i * 3] as number) + ((position[j * 3] as number) - (position[i * 3] as number)) * t + at.x;
    const y =
      (position[i * 3 + 1] as number) + ((position[j * 3 + 1] as number) - (position[i * 3 + 1] as number)) * t + at.y;
    const key = `${Math.floor(x / step)},${Math.floor(y / step)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(x, y);
  };
  for (let k = 0; k + 2 < index.length; k += 3) {
    const a = index[k] as number;
    const b = index[k + 1] as number;
    const c = index[k + 2] as number;
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  return Float32Array.from(out);
}

/** The stir points every plankton draw reads: the pointer's trail and a wading visitor's feet (boot.ts lays them). */
export const planktonStirs: Stirs = createStirs();

/** How many sparks of each kind: the rock's waterline, the open flats, and STIR_SPARKS round each stir point. */
export const FEET_MAX = 2400;
/**
 * s43b: 5 000 covered too much (owner: "sparse but not that sparse"); 1 800 by default, `?pkn=<count>` to try others
 * (half of them on the near tile).
 */
export const FLATS = 1800;
export const STIR_SPARKS = 40;
/** `?wind`: the wake's sparks: how many, on a tile this wide round the eye, and how bright at the field's full
 *  strength (TEMP `?wl=`) */
const WAKE_SPARKS = 3000;
const WAKE_TILE = 36;
const WAKE_LIGHT = (() => {
  const v = Number(typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('wl') ?? ''));
  return Number.isFinite(v) && v > 0 ? v : 4.5;
})();
/** A near rock's ring spark (createPlankton's `ring`): breath level and swing, the crest's flare, size in pixels. */
export const RING = { base: 0.52, swing: 0.22, flare: 1.1, px: [4, 8] as const };
/** The flats' sparks repeat on a tile this wide (metres) round the eye, so they stay put in the world as it moves. */
const TILE = 40;
/**
 * s43b: this many of the flats repeat on a smaller tile, NEAR_TILE wide, so the water 2–8 m from the eye holds sparks
 * (from Blue hour's eye, 0.4 m over the water, the 40 m tile's sparks crowd into a band at the horizon).
 */
export const FLATS_NEAR = Math.round(FLATS / 2);
const NEAR_TILE = 16;
/** A flats spark (s43b): its glow's floor and peak as it breathes, and the rare flash on top. */
export const FLAT_GLOW = [0.3, 0.9, 0.8] as const;
/** A flats spark's size in pixels, dim to bright (under ~4 px its soft core falls below a pixel at low and is lost). */
export const FLAT_PX = [5, 8] as const;

/**
 * Pure: the long ripple the sea draws first (sea.ts WAVES[0]), whose crests set when the waterline flares: direction
 * (three.js x, z), wavenumber (rad/m) and angular speed (rad/s), so the flares arrive with the ripples you see.
 */
export const LONG_RIPPLE = { dx: 0.9, dz: 0.42, k: 0.6, w: Math.sqrt(9.8 * 0.6) * 0.6 };

/**
 * Sea sparkle (plan M4 Task 1; reference book §6; owner `plankton` 1–6, videos 1–3; research/m4-blue-hour-references.md):
 * blue sparks only where water moves, never a steady glow.
 * - Where the arch and the stacks meet the water: the waterline flares as each slow ripple reaches it, spark by spark,
 *   each lit within a fraction of a second and gone in about half a second; not every crest lights every spark.
 * - On the open flats: a rare spark, each on its own clock (a fish, a gust): the first sparks of the night.
 * - Where the pointer stirs the water, or a wading visitor's feet: a burst that spreads with the ripple and fades in
 *   about 1.5 s; water stirred again at once is dimmer (stir.ts).
 * One sprite draw, additive, drawn for the eye only (a spark on the surface is its own reflection). Each spark keeps
 * a few pixels whatever its distance, as the render's plankton did (coast.py `build_plankton`), and the shader drops
 * the ones that are dark this frame to nothing. Under reduced motion nothing flashes on its own: only the water the
 * visitor stirs lights, without the flicker.
 * `ring`: waterline sparks laid by the caller (coast x, y pairs, already spread over the wash), all kept, never thinned
 * (Blue hour's near rocks, nearRocks.ts). Seen from a few metres, the far feet's brief flares never showed (and the
 * high tier's TAAU averages a half-second flash on a 3 px point into the dark water), so a ring spark breathes: a slow
 * glow, each on its own 3–6 s clock, never dark, flaring brighter as the long ripple's crest passes; larger and cyan.
 */
export function createPlankton(
  feet: Float32Array,
  reduced = false,
  ring: Float32Array = new Float32Array(0),
): WorldPart {
  const oldFlats = false;
  const nFar = Math.min(FEET_MAX, feet.length / 2);
  const nFeet = nFar + ring.length / 2;
  const nFlats = oldFlats ? 1600 : FLATS;
  const nWake = WIND_ON ? WAKE_SPARKS : 0;
  const n = nFeet + nFlats + STIR_N * STIR_SPARKS + nWake;
  const r = mulberry32(475);
  // spark: (x, z) for the waterline (three.js axes), a seed, the kind (0 waterline, 1 flats, 2 stir) / stir index
  const spark = new Float32Array(n * 4);
  // the waterline points, thinned at random to FEET_MAX and nudged up to 1.2 m from the line (the wash's width)
  const pick = Array.from({ length: feet.length / 2 }, (_, i) => i);
  for (let i = pick.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pick[i], pick[j]] = [pick[j] as number, pick[i] as number];
  }
  for (let i = 0; i < nFar; i++) {
    const p = pick[i] as number;
    const a = r() * 2 * Math.PI;
    const d = 1.2 * r() * r();
    spark.set(
      [(feet[p * 2] as number) + Math.cos(a) * d, -((feet[p * 2 + 1] as number) + Math.sin(a) * d), i + 1, 0],
      i * 4,
    );
  }
  for (let i = nFar; i < nFeet; i++)
    spark.set([ring[(i - nFar) * 2] as number, -(ring[(i - nFar) * 2 + 1] as number), i + 1, -1], i * 4);
  // the stirs, then the flats last, near ones first, so a lower tier draws fewer far flats by drawing fewer instances
  // (s43b); each keeps the seed it had when the flats came before the stirs (the same places and clocks)
  const nStir = STIR_N * STIR_SPARKS;
  for (let s = 0; s < STIR_N; s++)
    for (let k = 0; k < STIR_SPARKS; k++) {
      const j = s * STIR_SPARKS + k;
      spark.set([0, 0, nFeet + nFlats + j + 1, 2 + s], (nFeet + j) * 4);
    }
  // `?wind`: the wake's own sparks (kind 1.75), before the flats so a lower tier's trim never reaches them
  for (let i = 0; i < nWake; i++) spark.set([0, 0, nFeet + nFlats + nStir + i + 1, 1.75], (nFeet + nStir + i) * 4);
  // the kind 1.25 marks a near flats spark (FLATS_NEAR; none under `?pkf=old`)
  for (let i = 0; i < nFlats; i++)
    spark.set([0, 0, nFeet + i + 1, i < FLATS_NEAR && !oldFlats ? 1.25 : 1], (nFeet + nStir + nWake + i) * 4);

  const g = new InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  );
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.setAttribute('spark', new InstancedBufferAttribute(spark, 4));
  g.instanceCount = n;

  const strength = uniform(0);
  const nowS = uniform(0);
  /** the height of one screen pixel at 1 m, radians: 2·tan(fov/2) / height in pixels */
  const pxAngle = uniform(0.001);
  const stirVecs = Array.from({ length: STIR_N }, () => new Vector4(0, 0, -1e4, 0));
  const stirs = uniformArray(stirVecs, 'vec4');

  const sp = attribute('spark', 'vec4');
  const seed = sp.z;
  const kindRaw = sp.w;
  const hash = (k: number): F => fract(sin(seed.mul(12.9898).add(k * 78.233)).mul(43758.5453));
  const h1 = hash(1);
  const h2 = hash(2);
  const h3 = hash(3);
  const h4 = hash(4);
  const h5 = hash(5);
  const isFeet = kindRaw.lessThan(0.5);
  const isRing = kindRaw.lessThan(-0.5);
  const isFlats = kindRaw.greaterThan(0.5).and(kindRaw.lessThan(1.5));
  const cam = vec2(cameraPosition.x, cameraPosition.z);

  // where: the waterline's own point; a flats spark on its tile nearest the eye; a stir spark round its stir point
  const isWake = kindRaw.greaterThan(1.6).and(kindRaw.lessThan(1.9));
  const tile0 = select(kindRaw.greaterThan(1.1), float(NEAR_TILE), float(TILE));
  const tile = WIND_ON ? select(isWake, float(WAKE_TILE), tile0) : tile0;
  const o = vec2(h1, h2).mul(tile);
  const flatsAt = o.add(floor(cam.sub(o).div(tile).add(0.5)).mul(tile));
  const sIdx = kindRaw.sub(2).max(0).toInt();
  const s = stirs.element(sIdx) as unknown as Node<'vec4'>;
  const age = nowS.sub(s.z);
  const ang = h1.mul(2 * Math.PI);
  // a hand's width at first, spreading with the ripple it made (0.2–0.3 m/s, book §3)
  const rad = float(0.04)
    .add(h2.sqrt().mul(0.4))
    .mul(float(0.8).add(age.min(2).mul(0.4)))
    .mul(s.w.max(0.5)); // a footstep stirs a wider ring than a hand
  const stirAt = vec2(s.x, s.y).add(vec2(ang.cos(), ang.sin()).mul(rad));
  const at = select(isFeet, sp.xy, select(WIND_ON ? isFlats.or(isWake) : isFlats, flatsAt, stirAt)) as Node<'vec2'>;
  const dist = vec3(at.x, 0, at.y).sub(cameraPosition).length();

  // when: the waterline flares a beat after each crest of the long ripple passes it (65 % of crests light a spark)
  const { dx, dz, k, w } = LONG_RIPPLE;
  const cyc = at.x
    .mul(dx * k)
    .add(at.y.mul(dz * k))
    .add(time.mul(w))
    .div(2 * Math.PI);
  const since = fract(cyc)
    .mul((2 * Math.PI) / w)
    .sub(h3.mul(0.4));
  const fires = step(0.35, fract(sin(floor(cyc).add(seed.mul(7.13))).mul(43758.5453)));
  const feetB = step(0, since)
    .mul(exp(since.div(-0.45)))
    .mul(fires)
    .mul(h4.mul(0.5).add(0.5))
    .mul(smoothstep(450, 220, dist));
  // a near rock's ring: a slow breath (0.3–0.75), never dark, the crest's flare on top
  const breathe = reduced
    ? float(RING.base)
    : sin(
        time
          .mul(2 * Math.PI)
          .div(h5.mul(3).add(3))
          .add(h1.mul(6.283)),
      )
        .mul(RING.swing)
        .add(RING.base);
  const ringB = breathe.add(feetB.mul(RING.flare * (reduced ? 0 : 1)));
  // the flats (s43b): a faint glow that breathes on its own 4–9 s clock (the render's steady scatter of cyan points;
  // a quarter-second flash every 6–20 s alone was lit ~2 % of the time and never showed), a rare flash on top
  const fb = reduced
    ? float(0.5)
    : sin(
        time
          .mul(2 * Math.PI)
          .div(h3.mul(5).add(4))
          .add(h2.mul(6.283)),
      )
        .mul(0.5)
        .add(0.5);
  const glow = mix(float(FLAT_GLOW[0]), float(FLAT_GLOW[1]), fb.mul(fb)).mul(h5.mul(0.5).add(0.5));
  const ownLight = reduced ? 0 : 1;
  const period = h3.mul(14).add(6);
  const tt = fract(time.div(period).add(h4)).mul(period);
  const flash = reduced ? float(0) : exp(tt.div(-0.35)).mul(FLAT_GLOW[2]);
  const tileFade = smoothstep(tile.mul(0.5), tile.mul(0.5).sub(tile.mul(0.2)), cam.sub(at).length());
  // `?pkf=old` (s43b): the flats before, the flash alone (gone under reduced motion), blue, 2.6–6 px
  const flatsB = (oldFlats ? exp(tt.div(-0.25)).mul(h5.mul(0.5).add(0.5)).mul(ownLight) : glow.add(flash)).mul(
    tileFade,
  );
  // the wind's wake (`?wind`): a dense layer of sparks dark except in the wake field, each flickering on its own, so
  // the wake reads as a band of plankton under and ahead of the wind (owner, D90: "planktons are the highlight")
  const wakeB = WIND_ON
    ? fieldAt(at)
        .sub(0.08)
        .max(0)
        .mul(WAKE_LIGHT)
        .mul(
          sin(time.mul(9).add(h5.mul(6.28)))
            .mul(reduced ? 0 : 0.3)
            .add(0.7),
        )
        .mul(h4.mul(0.6).add(0.6))
        .mul(tileFade)
    : float(0);
  // a stir: lit within 20 ms of the touch (book §6), spreading outward, gone in about 1.5 s
  const lag = h3.mul(0.12).add(rad.mul(0.08));
  const st = age.sub(lag);
  const stirB = step(0, st)
    .mul(exp(st.div(h4.mul(0.6).add(0.5).mul(s.w.max(1)).negate()))) // a footstep's wake lasts longer
    .mul(s.w)
    .mul(h5.mul(0.8).add(0.9))
    .mul(
      sin(time.mul(31).add(h5.mul(6.28)))
        .mul(reduced ? 0 : 0.2)
        .add(0.8),
    );
  const stirOrWake = WIND_ON ? select(isWake, wakeB, stirB) : stirB;
  const b = select(isRing, ringB, select(isFeet, feetB.mul(ownLight), select(isFlats, flatsB, stirOrWake))).mul(
    strength,
  ) as F;

  const m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  m.name = 'plankton.material';
  // lifted with distance so far sparks never sink into the sea's depth (s16: coplanar things sink past ~100 m)
  m.positionNode = vec3(at.x, dist.mul(0.001).add(0.03), at.y);
  // a few pixels whatever the distance, a little larger very near; nothing at all when dark
  const px = select(
    isRing,
    mix(float(RING.px[0]), float(RING.px[1]), saturate(b)),
    select(
      isFlats.and(!oldFlats),
      mix(float(FLAT_PX[0]), float(FLAT_PX[1]), saturate(b)),
      mix(float(2.6), float(6), saturate(b)),
    ),
  ).add(smoothstep(5, 0.8, dist).mul(6));
  // a flats spark lies on the water, seen edge-on from a low eye: a little wider than tall (the render's points)
  const sw = px.mul(dist).mul(pxAngle).mul(step(0.004, b));
  m.scaleNode = vec2(sw, sw.mul(select(isFlats.and(!oldFlats), float(0.55), float(1))));
  const q = uv().sub(0.5).mul(2);
  const core = exp(dot(q, q).mul(-9));
  // electric blue (≈475 nm), the brightest going cyan-white (owner `plankton` 3, 6)
  // a ring spark leans cyan (the render's near sparks, owner kevin-wolf's wash)
  // the flats too (s43b: the render's near water)
  const deep = select(isRing.or(isFlats.and(!oldFlats)), vec3(0.1, 0.72, 1.0), vec3(0.05, 0.36, 1.0));
  // Brightness and hue reach the fragment stage as varyings, worked out once per spark in the vertex stage (s43b). Built
  // again in the fragment stage, three r186 TSL placed the shared `at` and `isFeet` inside the ring's `if` branch (the
  // first to need them) and every other branch read them unassigned: (0, 0) and false. Every waterline and flats spark
  // came out black there from M4 on, while its quad was drawn at full size (the vertex stage builds `at` first).
  const bF = varying(b) as F;
  const col = mix(varying(deep), vec3(0.62, 0.93, 1.0), saturate(bF.mul(bF)).mul(core));
  m.colorNode = col.mul(core).mul(bF).mul(3.0);
  m.opacityNode = float(1);

  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2; // after the sea (transparent, renderOrder 1)
  mesh.layers.set(EYE_ONLY_LAYER);
  mesh.visible = false;

  return {
    object: mesh,
    update(f) {
      strength.value = f.hour.plankton;
      mesh.visible = f.hour.plankton > 0.001;
      if (!mesh.visible) return;
      nowS.value = f.timeS;
      const fov = ((f.pose.fov ?? 50) * Math.PI) / 180;
      pxAngle.value = (2 * Math.tan(fov / 2)) / Math.max(1, globalThis.innerHeight ?? 1080);
      const d = planktonStirs.data;
      for (let i = 0; i < STIR_N; i++)
        (stirVecs[i] as Vector4).set(
          d[i * 4] as number,
          d[i * 4 + 1] as number,
          d[i * 4 + 2] as number,
          d[i * 4 + 3] as number,
        );
    },
    setTier(t) {
      // the far flats follow the tier's grass share (low 0.4: 1 260 of 1 800; s43b, +1 ms at low with 5 000 of them)
      if (oldFlats) return;
      g.instanceCount = n - Math.round((FLATS - FLATS_NEAR) * (1 - t.grass));
    },
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}
