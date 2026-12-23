import {
  cameraPosition,
  cos,
  dot,
  Fn,
  float,
  If,
  normalize,
  normalWorld,
  positionWorld,
  saturate,
  sin,
  smoothstep,
  sqrt,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { Color, type Node, Vector3 } from 'three/webgpu';
import type { RGB } from '../journey/types';
import type { LightValues } from './light';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/**
 * `?lit`: light that gives the backlit rock its form (the arch and stacks at Sunset and Blue hour were flat cut-outs:
 * the arch's left leg spanned four levels of 255 at Sunset). Off unless asked for, and then nothing of it is built.
 *
 * Why they were flat: the sun stands behind them, the baked shadow closes the arch's opening (the bake is a height
 * field: rock over an opening is solid to it), and what was left, an even fill, sat under the grade's shadow floor. The
 * mesh itself has the form (ledges, flutes, undercuts); no light was asking for it. So nothing here lifts a floor: every term
 * is a direction the face either turns to or does not, and faces that turn to none stay as dark as before.
 *
 * - `glow`: the bright low sky round the sun, a wide source that wraps onto side faces and the opening's inner wall; only
 *   on rock seen against it (front-lit rock has the key light already).
 * - `sky`: the cool half of the sky, high and to one side, away from the glow: shaded planes turn violet-blue, not grey.
 * - `bounce`: light off the water on the lowest metres.
 * - `rim`: a thin edge where a face turns side-on against the glow.
 */
const query = new URLSearchParams(globalThis.location?.search ?? '');
/** the walk's own strength (owner, from the three compared: "go with soft light"); `?lit` still sets another */
export const SOFT = '0.65';
const asked = query.get('lit') ?? (query.has('walk') ? SOFT : null);
/**
 * `?lit=0.6`: how strong, 0..1.5 (`?lit` alone is 1). The cool sky side falls faster than the warm edges: full, it can
 * read as light from the viewer's side, while the edges are what says the sun is behind the rock.
 */
export const litStrength = (value: string | null): number => {
  if (value === null) return 0;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? Math.min(1.5, Math.max(0, n)) : 1;
};
const STRENGTH = litStrength(asked);
export const LIT = STRENGTH > 0;

const PARTS = ['sky', 'glow', 'bounce', 'rim'] as const;
type Look = Record<(typeof PARTS)[number], RGB>;
/** The hours' own weights (light.ts), 0..1, already blended through rides and the hour bar. */
type Weight = 'grade' | 'sunsetLook' | 'duskLook' | 'silhouette' | 'dawnBank' | 'dawnRose' | 'sunrise';

/**
 * Each hour's four colours, linear, as they should land on screen (divided by the exposure in `apply`), × the rock's
 * albedo. Night and Midnight have none: the moon and the aurora already give the arch its form.
 */
export const ROCK_LOOKS: Readonly<Record<Weight, Look>> = {
  // Golden
  grade: { sky: [0.8, 0.72, 1.7], glow: [14, 7.7, 3.8], bounce: [0.8, 0.45, 0.35], rim: [14, 7.5, 3] },
  sunsetLook: { sky: [1.1, 0.92, 2.2], glow: [17, 8.1, 4.6], bounce: [0.9, 0.45, 0.45], rim: [16, 7.6, 3] },
  duskLook: { sky: [0.6, 0.58, 1.5], glow: [8.5, 3.9, 3.7], bounce: [0.5, 0.28, 0.4], rim: [7, 3.4, 2.8] },
  // Blue hour: the owner's silhouettes (D63) stay dark masses; form, not daylight
  silhouette: { sky: [0.58, 0.68, 1.42], glow: [12, 5.6, 5.9], bounce: [0.7, 0.4, 0.6], rim: [9, 4.5, 4] },
  // Before dawn, First light
  dawnBank: { sky: [0.4, 0.5, 1.05], glow: [3.6, 2.8, 3.4], bounce: [0.2, 0.2, 0.3], rim: [3, 2.3, 2.6] },
  dawnRose: { sky: [0.5, 0.6, 1.1], glow: [5, 2.9, 2.6], bounce: [0.4, 0.28, 0.32], rim: [5, 3, 2.6] },
  sunrise: { sky: [0.5, 0.55, 1.0], glow: [5, 3, 1.8], bounce: [0.4, 0.28, 0.22], rim: [6, 3.8, 2.2] },
};
const WEIGHTS = Object.keys(ROCK_LOOKS) as Weight[];

/** Pure: one part's colour at this light, before the exposure. */
export function rockLook(v: Pick<LightValues, Weight | 'exposure'>, part: (typeof PARTS)[number]): RGB {
  const at = (i: 0 | 1 | 2) => WEIGHTS.reduce((sum, w) => sum + ROCK_LOOKS[w][part][i] * v[w], 0) / v.exposure;
  return [at(0), at(1), at(2)];
}

/** Where the cool half of the sky stands, against the glow's bearing: up, to the glow's left, a little behind the eye. */
const COOL = { up: 0.62, side: 0.72, back: 0.25 } as const;

export function createRockLit() {
  const u = {
    /** 0 at the hours with no look: the rock pays one compare */
    on: uniform(0),
    sky: uniform(new Color(0, 0, 0)),
    glow: uniform(new Color(0, 0, 0)),
    bounce: uniform(new Color(0, 0, 0)),
    rim: uniform(new Color(0, 0, 0)),
    toGlow: uniform(new Vector3(1, 0, 0)),
    toSky: uniform(new Vector3(0, 1, 0)),
  };
  return {
    ...u,
    apply(v: LightValues) {
      u.on.value = WEIGHTS.reduce((sum, w) => sum + v[w], 0);
      for (const p of PARTS)
        u[p].value.setRGB(...rockLook(v, p)).multiplyScalar(p === 'sky' ? STRENGTH * STRENGTH : STRENGTH);
      const g = u.toGlow.value.set(v.keyDir[0], 0, v.keyDir[2]).normalize();
      u.toSky.value.set(g.z * COOL.side - g.x * COOL.back, COOL.up, -g.x * COOL.side - g.z * COOL.back).normalize();
    },
  };
}
export type RockLit = ReturnType<typeof createRockLit>;

/**
 * The arch and its stacks alone (three.js x, z; the stacks reach 340 m from here, the next rock is over a kilometre off).
 * All the coast's rock is one material, and tried everywhere this turned the cove's cliffs chalk-lilac and the falls'
 * walls into a striped fence: those stand round their places, not against a glow, and are lit by their own looks.
 */
const HEADLAND = { at: [-1150, -1260], r: 400 } as const;
/** How far the glow wraps past the faces turned to it (0 none, 1 all the way round), and the cap on faces full to it. */
const WRAP = 0.8;
const GLOW_CAP = 3.2;
/** Faces this far off the cool sky still take none of it: the shaded core between the two lights stays dark. */
const SKY_FROM = 0.15;
/** Metres over which the water's bounce fades with height. */
const BOUNCE_M = 9;

/** How far a column's faces turn the light, and the pixel size (in columns) where that fades out, before it shimmers. */
const FACE = 0.38;
const FACE_PX = [0.1, 0.32] as const;

/** The rock pattern's column under the pixel (arch.ts): which of its six faces, its hash, a wall's share, pixel size. */
export interface ColumnFace {
  facet: F;
  hash: F;
  wall: F;
  px: F;
}

/**
 * TSL: the light above on rock of this albedo (add to the emissive). `open`: the baked share of the sky, already in the
 * albedo; the stacks stand in all of it and the arch in half, so the wide lights lean back the other way.
 */
export const rockLit = (lit: RockLit, albedo: V3, open: F, column: ColumnFace): V3 =>
  Fn(() => {
    const o = vec3(0).toVar();
    const here = positionWorld.xz
      .sub(vec2(...HEADLAND.at))
      .length()
      .lessThan(HEADLAND.r);
    If(lit.on.greaterThan(0.001).and(here), () => {
      // the mesh alone lights like wax; its columns' own flat faces turn with it
      const a = column.facet
        .add(0.5)
        .sub(column.hash.mul(6))
        .mul(Math.PI / 3);
      const flat = smoothstep(FACE_PX[1], FACE_PX[0], column.px).mul(column.wall).mul(FACE);
      const n = normalize(normalWorld.add(vec3(cos(a), 0, sin(a).negate()).mul(flat)));
      const toGlow = dot(n, lit.toGlow);
      const wrapped = saturate(toGlow.add(WRAP).div(1 + WRAP));
      const g = wrapped.mul(sqrt(wrapped)).toVar();
      const sky = saturate(
        dot(n, lit.toSky)
          .sub(SKY_FROM)
          .div(1 - SKY_FROM),
      );
      const toEye = normalize(cameraPosition.sub(positionWorld));
      const against = saturate(dot(toEye, lit.toGlow).negate());
      const wide = lit.sky.mul(sky).add(lit.glow.mul(against.mul(against)).mul(g.div(g.mul(GLOW_CAP).add(1))));
      const low = saturate(positionWorld.y.div(-BOUNCE_M).exp()).mul(saturate(float(0.6).sub(n.y.mul(0.6))));
      const side = float(1).sub(dot(normalWorld, toEye).abs());
      const edge = side
        .mul(side)
        .mul(side)
        .mul(smoothstep(-0.3, 0.3, toGlow))
        .mul(against);
      o.assign(
        albedo.mul(
          wide
            .mul(float(2).sub(open.mul(1.65)))
            .add(lit.bounce.mul(low))
            .add(lit.rim.mul(edge)),
        ),
      );
    });
    return o;
  })() as unknown as V3;
