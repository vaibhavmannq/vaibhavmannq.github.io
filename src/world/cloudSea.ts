import {
  cameraPosition,
  dot,
  Fn,
  float,
  fwidth,
  If,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  type Texture,
  Vector2,
} from 'three/webgpu';
import { windVector } from '../journey/hours';
import type { CloudShot } from '../journey/shots';
import type { GridMeta } from './heights';
import type { LightUniforms } from './light';
import { fbm2 } from './noise';
import type { WorldPart } from './part';
import { peakPresence } from './peaks';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Metres between the deck's vertices. */
export const CLOUD_STEP = 8;
/** The share of `amp` the swell and the crests can add above the deck's level (0.5 swell + 0.45 crests). */
const TOP_SHARE = 0.95;
/** How strongly the moon and the sky light the deck, tuned against the Midnight render. */
const MOON_GAIN = 0.13;
const SKY_GAIN = 0.36;
/** The moon's road on the deck (plan M6 Task 5): forward scatter toward a low moon, broken by the lumps. */
const ROAD_GAIN = 2.6;
/** How narrow the road's lobe is (a power of the cosine between the view and the moon). */
export const ROAD_POWER = 55;
/** The billows' height as a share of `amp`: gentler than coast.py's 0.45, whose crests Blender's soft light flattened. */
const CREST_SHARE = 0.26;
/** Valley fog lies under an inversion and moves slower than the ridge wind above it (reference book §4: slow), so the deck drifts at this share of the wind. */
export const DECK_WIND_SHARE = 0.4;

/**
 * s38: Midnight's deck carried out west and south (coast x0, x1, y0, y1) on a 24 m grid beyond its 8 m box, so the
 * billows run on toward the far peaks; past it the far plain (peaks.ts) only where the deck is a thin line on screen.
 */
export const DECK_OUTER = [-3600, 380, -3600, 1400] as const;

/** Pure: is the old deck asked for (`?deck=old`)? */
export const deckOld = (search = typeof location === 'undefined' ? '' : location.search): boolean =>
  new URLSearchParams(search).get('deck') === 'old';

/** The highest the deck can reach, metres. */
export const cloudTop = (cfg: CloudShot): number => cfg.z + TOP_SHARE * cfg.amp;

/**
 * How much of the deck shows: the hour's share, and nothing until the camera is clear above it. The lagoon lies under
 * the deck's edge, so the flight out of it climbs through that height; a sheet seen from below or from inside is a
 * hard line, so the deck only forms beneath a camera that has risen above it (8 m clear, full by 48 m).
 */
export function deckWeight(hourCloud: number, cameraZ: number, cfg: CloudShot): number {
  const t = Math.min(1, Math.max(0, (cameraZ - cloudTop(cfg) - 8) / 40));
  return hourCloud * t * t * (3 - 2 * t);
}

/**
 * Pure: the grid's lines along one axis: every `stepM` over [a, b], then every `outerStep` out to [oa, ob] (s38: the
 * deck carried far out, coarse where it is small on screen; one grid, so no T-junctions between the two).
 */
export function gradedLines(a: number, b: number, stepM: number, oa = a, ob = b, outerStep = stepM): number[] {
  const out: number[] = [];
  const outer = Math.max(1, Math.ceil((a - oa) / outerStep));
  if (oa < a) for (let i = 0; i < outer; i++) out.push(oa + ((a - oa) * i) / outer);
  const n = Math.floor((b - a) / stepM);
  for (let i = 0; i <= n; i++) out.push(a + i * stepM);
  const last = a + n * stepM;
  if (ob > last) {
    const m = Math.max(1, Math.ceil((ob - last) / outerStep));
    for (let i = 1; i <= m; i++) out.push(last + ((ob - last) * i) / m);
  }
  return out;
}

/** A flat grid over the box (x0, x1, y0, y1 in coast coordinates), in three.js axes at height 0; coarser out to `outer`. */
export function cloudGrid(
  box: CloudShot['box'],
  stepM: number,
  outer?: readonly number[],
  outerStep = 24,
): BufferGeometry {
  const [x0, x1, y0, y1] = box;
  const [ox0, ox1, oy0, oy1] = (outer ?? box) as [number, number, number, number];
  const xs = gradedLines(x0, x1, stepM, Math.min(ox0, x0), Math.max(ox1, x1), outerStep);
  const ys = gradedLines(y0, y1, stepM, Math.min(oy0, y0), Math.max(oy1, y1), outerStep);
  const nx = xs.length;
  const ny = ys.length;
  const pos = new Float32Array(nx * ny * 3);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3;
      pos[k] = xs[i] as number;
      pos[k + 2] = -(ys[j] as number);
    }
  const index = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let n = 0;
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      index.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], n);
      n += 6;
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/**
 * The sea of cloud under the midnight ridge (spec §9.10): one grid at the render's level, raised into a slow swell
 * with billowed crests in the vertex shader (coast.py's `build_cloudsea` shape), lit by the moon with a soft wrap and
 * a rim toward it, thinning to nothing where the hills rise through it. Moonlit cloud inversions roll like a slow
 * ocean: the whole deck drifts with the one wind at DECK_WIND_SHARE of its speed, about 1 m/s at Beaufort 2.
 */
export function createCloudSea(
  cfg: CloudShot,
  heights: Texture,
  meta: GridMeta,
  u: LightUniforms,
  /** M8.5 #10: Midnight's eye; away from it the box's edges are feathered wide and broken by noise */
  eye?: { x: number; y: number; z: number },
  /** s38: the deck carried out to this box (x0, x1, y0, y1) on a coarser grid; its edges fade there */
  outer?: readonly number[],
): WorldPart {
  /** How far the wind has carried the deck, coast metres (reference book §2: the cloud deck drifts with the one wind). */
  const carried = uniform(new Vector2());
  const weight = uniform(0);
  const detail = uniform(1);
  /** metres over which the box's edges fade: 150 at Midnight's eye (its view is built on it), 700 away from it */
  const edgeWidth = uniform(150);
  const eyeEdge = deckOld() ? 150 : 450;
  const [x0, x1, y0, y1] = cfg.box;

  /** Height above the deck's level at coast (x, y): a long swell plus sharper crests, both drifting. */
  const lift = (at: V2): F => {
    const p = at.sub(carried);
    const swell = fbm2(p.mul(0.006).add(vec2(3, 7)), 2)
      .sub(0.5)
      .mul(1.7)
      .clamp(-0.5, 0.5);
    // Billows: rounded tops with creases between them (|noise|), 70 m across with a finer set riding on them.
    const q = p.mul(0.014).add(vec2(1, 5));
    const puff = mx_noise_float(q)
      .abs()
      .add(
        mx_noise_float(q.mul(2.3).add(vec2(7.1, 3.3)))
          .abs()
          .mul(0.4),
      );
    const crests = puff.mul(1.25).min(1);
    // plan M8 Task 7 (owner cloud-sea 3; s19 carry "rolling swells"): the long swell at half its height, so the deck
    // reads as many small lumps on a near-level sea, not snowdrifts
    return swell.mul(cfg.amp * 0.5).add(crests.mul(CREST_SHARE * cfg.amp));
  };

  const flat = vec2(positionLocal.x, positionLocal.z.negate());
  const h = lift(flat);
  const E = CLOUD_STEP;
  const hx = lift(flat.add(vec2(E, 0)));
  const hy = lift(flat.add(vec2(0, E)));
  // three.js axes: x east, y up, z = -north
  const smoothNormal = varying(normalize(vec3(h.sub(hx), E, hy.sub(h)))) as V3;

  // one pass (s12: three.js draws transparent two-sided materials back faces first, a pipeline stage B's compile never
  // built, so the deck's first frame in view cost 0.82 s); the deck is seen from above, its back faces hardly ever
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    side: DoubleSide,
    alphaTest: 0.02,
    forceSinglePass: true,
  });
  material.name = 'cloudSea.material';
  material.positionNode = vec3(positionLocal.x, h.add(cfg.z), positionLocal.z);

  // Finer billows only tilt the light, and fade out where one is smaller than two pixels (no shimmer far away).
  const wxy = vec2(positionWorld.x, positionWorld.z.negate());
  const pixel = fwidth(wxy).length();
  // (s09: the old 'tilt' noise, two reads per pixel, is replaced by the lumps' own moon-facing shading below)
  const n = normalize(smoothNormal);
  const toCam = cameraPosition.sub(positionWorld);
  const v = normalize(toCam);

  const tops = smoothstep(cfg.z - cfg.amp * 0.5, cfg.z + cfg.amp * 0.7, positionWorld.y);
  // s09, against the owner's cloud-sea photo 3: the deck is thousands of small rounded lumps with bright tops and blue
  // shadow between, not a few smooth swells. Lumps about 16 m and 7 m across, drawn in light only (the mesh stays at
  // 8 m), each lit on its side toward the moon; gone where a lump is under about two pixels (no far shimmer).
  // Shaded from the noise's height (round bright tops, shadow pooling between), not |noise|, whose zero lines s09 saw
  // as dark veins (marble, not cotton).
  // s38 (finish plan §3 VI, 21e; `?deck=old`): at 1920 the 10 m and 4 m lumps read as crumpled foil, not the render's
  // soft cotton; 20 m and 8 m with the finer set weaker, a gentler side toward the moon and softer creases
  const soft = !deckOld();
  const [bigM, smallM, smallW] = soft ? [20, 8, 0.25] : [10, 4, 0.35];
  const lumpAt = (p: V2): F =>
    // s19 (plan M6 Task 5; owner cloud-sea 3: lumps much smaller and more numerous): 10 m and 4 m (were 16 and 6.7)
    mx_noise_float(p.mul(1 / bigM))
      .mul(1 - smallW)
      .add(mx_noise_float(p.mul(1 / smallM).add(vec2(5.2, 1.3))).mul(smallW))
      .mul(0.5)
      .add(0.5);
  const lp = wxy.sub(carried);
  const lump = lumpAt(lp);
  const toMoon = normalize(vec2(u.moonDir.x, u.moonDir.z.negate()).add(vec2(0.0001, 0)));
  // s09 cost table: the side of each lump toward the moon costs two more noise reads per pixel (Midnight at mid ran
  // 47 fps); only the high tier pays for it. A uniform branch: every pixel takes the same way, so the GPU skips it.
  const facing = Fn(() => {
    const f = float(0).toVar();
    If(detail.greaterThan(0.5), () => {
      f.assign(
        lump
          .sub(lumpAt(lp.add(toMoon.mul(soft ? 5 : 2.5))))
          .mul(soft ? 2.6 : 4)
          .clamp(-1, 1),
      );
    });
    return f;
  })();
  const lumps = soft ? smoothstep(8, 2.4, pixel) : smoothstep(4, 1.2, pixel);
  // plan M8 Task 7: deeper blue shadow between the lumps (owner cloud-sea 3: bright tops, dark gaps)
  // s38: far off, where the small lumps fade, big soft heaps (about 90 m) keep the deck from going flat (it read as a lake)
  // (high tier only, a uniform branch as `facing`: one more noise read per deck pixel cost ~1 ms at low)
  const bigLump = soft
    ? Fn(() => {
        const b = float(0.5).toVar();
        If(detail.greaterThan(0.5), () => {
          b.assign(
            mx_noise_float(lp.mul(1 / 90).add(vec2(2.3, 8.1)))
              .mul(0.5)
              .add(0.5),
          );
        });
        return b;
      })()
    : float(0.5);
  const farFlat = soft ? smoothstep(0.15, 0.85, bigLump).mul(0.4).add(0.66) : float(0.85);
  const crease = mix(
    farFlat,
    soft ? smoothstep(0.12, 0.72, lump).mul(0.62).add(0.38) : smoothstep(0.2, 0.62, lump).mul(0.72).add(0.28),
    lumps,
  );
  const shade = crease.mul(float(1).add(facing.mul(0.35).mul(lumps)));
  // the valleys between the big swells sit in shadow (m2-references §2.2)
  const valleyNear = smoothstep(cfg.z - cfg.amp * 0.35, cfg.z + cfg.amp * 0.45, positionWorld.y);
  // s38: far off the swells' valleys read as dark stripes edge-on (the deck carried out); they fade to an even mid
  const valley = soft ? mix(valleyNear, float(0.7), smoothstep(700, 2200, toCam.length())) : valleyNear;
  const shadowTint = vec3(0.5, 0.58, 0.9);
  const lit = mix(float(0.5), float(1), valley.mul(shade).clamp(0, 1.3));
  const base = mix(vec3(...cfg.low), vec3(...cfg.high), tops)
    .mul(mix(shadowTint, vec3(1, 1, 1), lit.clamp(0, 1)))
    .mul(lit);
  // Soft all the way round, as light inside cloud is: even the side away from the moon keeps a third of it.
  const wrap = dot(n, u.moonDir).mul(0.5).add(0.5).clamp(0, 1).mul(0.65).add(0.35);
  const moonlight = (u.keyColor as unknown as V3).mul(u.keyStrength);
  // light through the thin crests when looking toward the moon: wider than a rim, strongest on the lump tops
  const rim = float(1)
    .sub(max(dot(n, v), 0))
    .pow(1.6)
    // s19 (plan M6 Task 5): squared, this lobe lit the whole deck evenly whenever the view faced a low moon
    .mul(max(dot(v.negate(), u.moonDir), 0).pow(12))
    .mul(tops.mul(0.6).add(0.4))
    .mul(crease);
  // The sky's light, half drained of its colour: cloud is white, and the aurora's green must not dye the deck.
  const sky = u.ambSky as unknown as V3;
  const skyLight = mix(sky, vec3(dot(sky, vec3(0.2126, 0.7152, 0.0722))), 0.5);
  // The moon's road (research/m6-midnight-references.md "The sea of cloud"; owner night-sky 4, 5, 8: the moon lights the
  // cloud beside it): cloud scatters forward, so the tops between the eye and a low moon brighten into a broad silver
  // band toward it, widest under the moon, broken where a lump faces away; the troughs stay in shade.
  const forward = max(dot(v.negate(), u.moonDir), 0);
  const road = pow(forward, ROAD_POWER)
    .mul(smoothstep(0.25, 0.75, lump).mul(lumps).add(float(1).sub(lumps).mul(0.6)))
    .mul(tops.mul(0.7).add(0.3))
    .mul(facing.mul(0.4).add(1));
  material.colorNode = base
    .mul(skyLight.mul(SKY_GAIN).add(moonlight.mul(wrap).mul(MOON_GAIN)))
    .add(moonlight.mul(rim).mul(0.5))
    .add(
      moonlight
        .mul(road)
        .mul(ROAD_GAIN)
        .mul(vec3(0.92, 0.96, 1.0)),
    );

  // Thin where the ground comes up through it (coast.py's feather), and at the box's edges.
  const gx1 = meta.x0 + (meta.nx - 1) * meta.step;
  const gy1 = meta.y0 + (meta.ny - 1) * meta.step;
  const hu = vec2(wxy.x.sub(meta.x0).div(gx1 - meta.x0), wxy.y.sub(meta.y0).div(gy1 - meta.y0));
  const inside = step(0, hu.x).mul(step(hu.x, 1)).mul(step(0, hu.y)).mul(step(hu.y, 1));
  const ground = mix(float(-30), texture(heights, hu).r, inside);
  // s38: a wider feather far off, so low land under the carried-out deck shows as soft dark islands, not cut stripes
  const feather = soft
    ? mix(float(Math.max(cfg.feather, 1)), float(45), smoothstep(600, 2500, toCam.length()))
    : float(Math.max(cfg.feather, 1));
  const thick = positionWorld.y.sub(ground).div(feather).clamp(0, 1).pow(0.7);
  // M8.5 #10 (owner: "cloud lines"): from the rides, high over the deck, its straight box edge read as a cut. Away from
  // Midnight's eye the edge fades over up to 700 m and wanders by noise, so the deck ends in broken banks.
  const ragged = mx_noise_float(lp.mul(1 / 260))
    .mul(0.5)
    .add(0.5)
    .mul(edgeWidth.sub(eyeEdge));
  const border = min(min(wxy.x.sub(x0), float(x1).sub(wxy.x)), min(wxy.y.sub(y0), float(y1).sub(wxy.y)))
    .sub(ragged)
    .div(edgeWidth)
    .clamp(0, 1);
  material.opacityNode = thick.mul(border).mul(weight);

  const geometry = cloudGrid(cfg.box, CLOUD_STEP, outer);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const cx = (x0 + x1) / 2;
  const cz = -(y0 + y1) / 2;

  return {
    object: mesh,
    update(f) {
      const [wx, wy] = windVector(f.hour.world);
      carried.value.x += wx * DECK_WIND_SHARE * f.dtS;
      carried.value.y += wy * DECK_WIND_SHARE * f.dtS;
      const far = Math.hypot(f.pose.position[0] - cx, f.pose.position[2] - cz) > 4000;
      weight.value = deckWeight(f.hour.cloud, f.pose.position[1], cfg);
      // s38: at the eye a wider fade (450 m, 150 with `?deck=old`), so the deck thins into the far plain, no cut
      edgeWidth.value = eye
        ? eyeEdge +
          (700 - eyeEdge) * (1 - peakPresence(eye, f.pose.position[0], -f.pose.position[2], f.pose.position[1]))
        : 150;
      mesh.visible = weight.value > 0.001 && !far;
    },
    setTier(t) {
      detail.value = t.bloom && t.scale >= 1 ? 1 : 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
