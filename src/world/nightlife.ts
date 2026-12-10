import {
  atan,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  cos,
  dot,
  exp,
  float,
  mix,
  normalize,
  positionLocal,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  AdditiveBlending,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  SpriteNodeMaterial,
  Vector3,
} from 'three/webgpu';
import { SHOTS } from '../journey/shots';
import { STOP_IDS, type StopId } from '../journey/types';
import { relativeHour, type When } from '../journey/when';
import type { TierSettings } from '../quality/tiers';
import { mulberry32 } from '../shared/random';
import { BOWL, wallRadius } from './bowl';
import { EYE_ONLY_LAYER } from './meadow';
import type { WorldPart } from './part';

type F = Node<'float'>;

/**
 * Night's living lights (plan M5 Task 4; reference book §6; owner `fireflies` videos 1–3, photo 1;
 * research/m5-night-references.md "Fireflies", "Glowing reed tips"). Two draws, eye only (the mirror's first build is
 * where Night's first-trip hitch lives, R38): fireflies as sprites, reeds as instanced blades in the near shallows.
 */

/** s36: the new reeds' light (Task 20f), a third of the agent's first value. */
const REED_LIGHT = 0.25;
export const FIREFLIES = 72;
export const REEDS = 170;
/** A flash: on about ¾ s (book §6: one flash of ~¾ s every 5–6 s, measured 5.9 ± 0.6 s). */
export const FLASH_S = 0.75;
const NIGHT = STOP_IDS.indexOf('night');

/** Pure: the period of a firefly's flash clock, seconds, from its seed (0..1): 5.3–6.5 s, each its own. */
export function flashPeriod(seed: number): number {
  return 5.3 + 1.2 * seed;
}

/**
 * Pure: a firefly's brightness at time t (s): a faint glow between flashes, and a flash of FLASH_S once per period
 * that rises fast and fades slower, its phase set by the seed so no two blink together.
 */
export function fireflyLight(t: number, seed: number): number {
  const period = flashPeriod(seed);
  const p = (((t + seed * 37.1) % period) + period) % period;
  if (p > FLASH_S) return 0.05;
  const k = p / FLASH_S;
  return 0.05 + 0.95 * Math.sin(Math.PI * k ** 0.6);
}

/** How much of Night is in the frame: 1 at the stop, falling over the flights either side. */
export function nightWeight(state: { a: number; b: number; hourWeight: number }): number {
  if (state.a === state.b) return state.a === NIGHT ? 1 : 0;
  return (state.a === NIGHT ? 1 - state.hourWeight : 0) + (state.b === NIGHT ? state.hourWeight : 0);
}

/** s62 (Stage 3 spec §4.6): the hours the falls' night life (fireflies, lit reeds) belongs to. */
export const FIREFLY_HOURS: Partial<Record<StopId, number>> = { night: 1, midnight: 1 };

/**
 * Pure: how much of the falls' night life shows: the place's share of Night (`nightWeight` of the place) × the hour's
 * night relative to the place's own hour. With the hour at home that ratio is exactly 1 (today's weight).
 */
export function fireflyWeight(state: { a: number; b: number; hourWeight: number }, when: When): number {
  const w = nightWeight(state);
  return w > 0 ? w * relativeHour(FIREFLY_HOURS, state, when) : 0;
}

const cam = () => ({ x: SHOTS.night.cam[0], y: SHOTS.night.cam[1], yaw: SHOTS.night.look[0] });

/**
 * Pure: where each firefly lives (coast axes), and its seed: over the near shallows and the drums in front of the
 * stop, 2.5–18 m out across the view, 0.3–2 m over the water (book §6: low, a metre or so over the plants). Inside the
 * bowl only.
 */
export function fireflyHomes(n = FIREFLIES): Float32Array {
  const r = mulberry32(61);
  const c = cam();
  const out = new Float32Array(n * 4);
  let i = 0;
  while (i < n) {
    const a = ((c.yaw + (r() - 0.5) * 110) * Math.PI) / 180;
    const d = 2.5 + 15.5 * r() ** 1.6;
    const x = c.x + Math.sin(a) * d;
    const y = c.y + Math.cos(a) * d;
    const az = (Math.atan2(x - BOWL.x, y - BOWL.y) * 180) / Math.PI;
    if (Math.hypot(x - BOWL.x, y - BOWL.y) > wallRadius(az) - 1.5) continue;
    out.set([x, y, 0.3 + 1.7 * r() ** 1.5, r()], i * 4);
    i++;
  }
  return out;
}

/**
 * Pure: the reeds (coast axes): clumps in the near shallows at the foot of the frame and along the drums on the left,
 * 2.5–11 m from the eye; each reed x, y, height, lean direction (radians), lean (radians), seed.
 */
export function reedPlants(n = REEDS): Float32Array {
  const r = mulberry32(67);
  const c = cam();
  const out = new Float32Array(n * 6);
  // clumps framing the view, never across it (s18: a curtain of reeds hid the falls): the left among the drums, the
  // right foreground, a few short ones at the foot of the frame. [bearing from the gaze (deg), distance (m), spread,
  // tallest (m)]
  const clumps: (readonly [number, number, number, number])[] = [];
  for (let k = 0; k < 7; k++) clumps.push([-58 + 22 * r(), 3 + 5 * r(), 0.5 + 0.7 * r(), 1.1]);
  for (let k = 0; k < 6; k++) clumps.push([36 + 12 * r(), 2.6 + 5 * r(), 0.5 + 0.7 * r(), 1.0]);
  for (let k = 0; k < 4; k++) clumps.push([-25 + 45 * r(), 2.2 + 1.2 * r(), 0.4 + 0.3 * r(), 0.45]);
  for (let i = 0; i < n; i++) {
    const [bearing, dist, spread, tall] = clumps[i % clumps.length] as readonly [number, number, number, number];
    const a0 = ((c.yaw + bearing) * Math.PI) / 180;
    const cx = c.x + Math.sin(a0) * dist;
    const cy = c.y + Math.cos(a0) * dist;
    const a = r() * Math.PI * 2;
    const d = Math.min(spread, dist * 0.22) * Math.sqrt(r()); // a clump never spreads across the view
    out.set(
      [
        cx + Math.cos(a) * d,
        cy + Math.sin(a) * d,
        tall * (0.45 + 0.55 * r()),
        r() * Math.PI * 2,
        0.05 + 0.2 * r() ** 2,
        r(),
      ],
      i * 6,
    );
  }
  return out;
}

/**
 * Task 20f (gap 5): `?nr=0` keeps M5's reeds (scattered over the lower half: cyan dots and black sticks) and the bowl's
 * boxy drums near the eye; otherwise the reeds stand in dense clumps in both lower corners and along the buttress's
 * foot, and the drums within ROUND_NEAR m of the eye are rounded stones (bowl.ts).
 */
export const NIGHT_REEDS_ON = true;
/** Task 20g (gap 6): warm bokeh discs near the lens, trails far; off, M5's fireflies (2–3 px specks) kept (s36 brutal
 * review: hard-edged discs like soap bubbles, too big and too many). */
export const NIGHT_FLIES_ON = false;

/** The clumped reeds at the high tier (D54: low draws a share of every clump, never fewer clumps). */
export const CLUMP_BLADES = 800; // s37 (finish plan §3 Night 2): sparser (was 1500)
/** The share of CLUMP_BLADES each tier draws: low a complete picture first, denser up the tiers. */
export function reedShare(grass: number): number {
  return Math.min(1, Math.max(0.5, grass));
}
/** Near-lens fireflies (bokeh discs) among the FIREFLIES. */
export const FLY_NEAR = 10;

/**
 * Pure (Task 20f; render out3 night_hybrid_vivid: dense teal blades fanning from clumps in both bottom corners; s31's
 * left view: a black buttress over black water): the clumps, [x, y (coast), spread (m), tallest (m), blades' share].
 * The corners at 1.7–4 m (the frame's foot is the water at 1.5 m), bearings clear of the middle third and of the
 * falls' column and its reflection (+17°); the buttress's foot a row of taller clumps 3.5–6 m off the wall.
 */
export function reedClumpSites(): [number, number, number, number, number][] {
  const c = cam();
  const r = mulberry32(71);
  const at = (bearing: number, dist: number): [number, number] => {
    const a = ((c.yaw + bearing) * Math.PI) / 180;
    return [c.x + Math.sin(a) * dist, c.y + Math.cos(a) * dist];
  };
  const out: [number, number, number, number, number][] = [];
  // [bearing from the gaze (deg), distance (m), spread (m), tallest (m)]
  const corners: readonly (readonly [number, number, number, number])[] = [
    [-41, 1.9, 0.42, 0.8],
    [-32, 2.3, 0.45, 0.95],
    [-25, 1.8, 0.27, 0.6],
    [-37, 3.3, 0.55, 1.05],
    [-27, 3.8, 0.5, 0.9],
    [-48, 2.7, 0.5, 0.9],
    [36, 1.9, 0.32, 0.75],
    [42, 2.5, 0.42, 0.95],
    [49, 1.8, 0.35, 0.7],
    [38, 3.5, 0.5, 1.05],
    [46, 3.9, 0.5, 0.95],
  ];
  for (const [b, d, sp, tall] of corners) {
    const [x, y] = at(b + (r() - 0.5) * 3, d * (0.95 + 0.1 * r()));
    out.push([x, y, Math.min(sp, d * 0.16), tall, sp * sp * 4]);
  }
  // along the buttress (BOWL.spur): its foot from the stop's side round past its nose
  for (let az = BOWL.spur.az - 10; az <= BOWL.spur.az + 14; az += 3) {
    const a = az + (r() - 0.5) * 1.5;
    const rr = wallRadius(a) - 3.5 - 2.5 * r(); // clear of the drums' heap, in the shallows
    const x = BOWL.x + Math.sin((a * Math.PI) / 180) * rr;
    const y = BOWL.y + Math.cos((a * Math.PI) / 180) * rr;
    // none in front of the lanterns (bearing -22..-5) or nearer than 3 m
    const bearing = ((((Math.atan2(x - c.x, y - c.y) * 180) / Math.PI - c.yaw + 540) % 360) - 180) as number;
    if (Math.hypot(x - c.x, y - c.y) < 3 || bearing > -31) continue;
    out.push([x, y, 0.6 + 0.4 * r(), 1.0 + 0.4 * r(), 0.9]);
  }
  return out;
}

/**
 * Pure: the clumped reeds, x, y, height, lean direction, lean, seed, width (m) each, in a seeded random order so any
 * leading share takes some of every clump (the tier's count is a prefix). Each blade leans out from its clump's middle,
 * the outer ones arching most, the middle tallest (the render's fans).
 */
export function reedClumps(n = CLUMP_BLADES): Float32Array {
  const sites = reedClumpSites();
  const c = cam();
  const r = mulberry32(73);
  const total = sites.reduce((t, s) => t + s[4], 0);
  const blades: { rank: number; v: number[] }[] = [];
  let made = 0;
  sites.forEach((s, si) => {
    const [cx, cy, spread, tall, share] = s;
    const m = si === sites.length - 1 ? n - made : Math.round((n * share) / total);
    made += m;
    const dist = Math.hypot(cx - c.x, cy - c.y);
    for (let i = 0; i < m; i++) {
      const a = r() * Math.PI * 2;
      const e = Math.sqrt(r());
      const x = cx + Math.cos(a) * spread * e;
      const y = cy + Math.sin(a) * spread * e;
      // the falls' bearing stays under the far shore (as M5's rule)
      const bearing = ((((Math.atan2(x - c.x, y - c.y) * 180) / Math.PI - c.yaw + 540) % 360) - 180) as number;
      let h = tall * (0.45 + 0.55 * r()) * (1 - 0.35 * e);
      if (Math.abs(bearing - 17) < 10) h = Math.min(h, 0.45);
      // lean out from the clump (coast axes: the direction's angle is x→cos, y→sin, as the shader reads it)
      const dir = a + (r() - 0.5) * 0.8;
      const lean = 0.08 + 0.55 * e ** 1.3 + 0.12 * r();
      // a pixel or more wide wherever it stands (far blades a little wider, no shimmer)
      const width = (0.0075 + 0.0035 * r()) * Math.max(1, dist / 4.5); // s37: thinner (was 0.011 + 0.005)
      blades.push({ rank: r(), v: [x, y, h, dir, lean, r(), width] });
    }
  });
  blades.sort((p, q) => p.rank - q.rank);
  const out = new Float32Array(n * 7);
  blades.forEach((b, i) => {
    out.set(b.v, i * 7);
  });
  return out;
}

/**
 * Pure (Task 20g; owner `fireflies` photos: soft discs near the lens): fireflyHomes, with the first FLY_NEAR moved to
 * 0.9–3 m in front of the eye, across the lower view (their discs read as the lens's blur, not as big bugs).
 */
export function fireflyHomesNear(n = FIREFLIES): Float32Array {
  const out = fireflyHomes(n);
  const r = mulberry32(79);
  const c = cam();
  for (let i = 0; i < Math.min(FLY_NEAR, n); i++) {
    const a = ((c.yaw + (r() - 0.5) * 70) * Math.PI) / 180;
    const d = 0.9 + 2.1 * r();
    out.set([c.x + Math.sin(a) * d, c.y + Math.cos(a) * d, 0.35 + 1.0 * r(), out[i * 4 + 3] as number], i * 4);
  }
  return out;
}

/** Where the pointer last met the water at Night (three.js x, z) and when (s); boot.ts writes it, the part reads it. */
export const nightLure = { x: 0, z: 0, atS: -1e9 };

export function createNightLife(reduced: boolean): WorldPart {
  const newFlies = NIGHT_FLIES_ON;
  const newReeds = NIGHT_REEDS_ON;
  const group = new Group();
  const weight = uniform(0);
  /** the lure point (three.js), eased, and how far the fireflies have come to it (0..1) */
  const lureAt = uniform(new Vector3());
  const lureW = uniform(0);
  const pxAngle = uniform(0.001);

  // --- fireflies: one sprite draw
  const homes = newFlies ? fireflyHomesNear() : fireflyHomes();
  const fg = new InstancedBufferGeometry();
  fg.setAttribute(
    'position',
    new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  );
  fg.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  fg.setAttribute('home', new InstancedBufferAttribute(homes, 4));
  fg.instanceCount = FIREFLIES;
  const home = attribute('home', 'vec4');
  const seed = home.w;
  const h = (k: number): F =>
    sin(seed.mul(91.7).add(k * 13.1))
      .mul(43758.5453)
      .fract() as F;
  // the flash clock (fireflyLight's twin)
  const period = seed.mul(1.2).add(5.3);
  const ph = time.add(seed.mul(37.1)).mod(period);
  const k = ph.div(FLASH_S).clamp(0, 1);
  const on = step(ph, float(FLASH_S));
  const glow = float(0.05).add(on.mul(sin(k.pow(0.6).mul(Math.PI))).mul(0.95));
  // a slow wander, 0.3–0.6 m/s, and the rising swoop of a flash (book §6)
  const wanderT = time.mul(h(1).mul(0.08).add(0.05));
  const homeXyz = vec3(home.x, home.z, home.y.negate());
  // Task 20g: the near-lens ones wander less (a 1.8 m wander would bring one into the eye)
  const reach = newFlies ? smoothstep(1.5, 5, homeXyz.sub(cameraPosition).length()).mul(0.75).add(0.25) : float(1);
  const wander = reduced
    ? vec3(0)
    : vec3(
        sin(wanderT.add(h(2).mul(6.28))).mul(1.8),
        sin(wanderT.mul(1.7).add(h(3).mul(6.28)))
          .mul(0.35)
          .add(on.mul(k).mul(0.3)),
        cos(wanderT.mul(0.8).add(h(4).mul(6.28))).mul(1.8),
      ).mul(reach);
  const own = homeXyz.add(wander);
  // toward the pointer: each its own share of the way and its own place in a loose swarm round it (R94)
  const swarm = vec3(h(5).sub(0.5).mul(4), h(6).mul(1.2).add(0.4), h(7).sub(0.5).mul(4));
  const follow = lureW.mul(h(8).mul(0.6).add(0.3));
  const at = mix(own, lureAt.add(swarm).add(wander.mul(0.5)), follow);
  const dist = at.sub(cameraPosition).length();
  let fm: SpriteNodeMaterial;
  if (!newFlies) {
    fm = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
    fm.positionNode = at;
    const px = mix(float(3.5), float(12), glow).add(smoothstep(6, 1.5, dist).mul(5));
    // s37 (finish plan §3 Night 3; the render: warm round glows with soft halos): the quad 2.8x the core, a halo round
    // it, warmer (the halo amber, the core pale gold) instead of a bare yellow-green dot
    const HALO_ROOM = 2.8;
    fm.scaleNode = vec2(px.mul(HALO_ROOM).mul(dist).mul(pxAngle));
    const q = uv()
      .sub(0.5)
      .mul(2 * HALO_ROOM);
    const core = exp(dot(q, q).mul(-7));
    const halo = exp(dot(q, q).mul(-0.55)).mul(0.22);
    const col = mix(vec3(1.0, 0.72, 0.22), vec3(1.0, 0.95, 0.72), core.mul(glow));
    fm.colorNode = col.mul(core.add(halo)).mul(glow).mul(weight).mul(3.2);
    fm.opacityNode = float(1);
  } else {
    // Task 20g (gap 6; render: warm round glows with halos; owner `fireflies`: soft discs near the lens, thin streaks
    // farther, yellow-green). Depth written where the glow shows (R261: the high tier's TAAU erased moving sprites that
    // wrote none); drawn last of Night's see-through things (renderOrder 4), so nothing behind them loses a pixel.
    fm = new SpriteNodeMaterial({ transparent: true, depthWrite: true, blending: AdditiveBlending });
    fm.alphaTest = 0.03;
    fm.positionNode = at;
    // a dot of 4–13 px with a halo; within ~3.5 m of the lens a soft disc of ~40 px (out of focus)
    const blur = smoothstep(3.5, 1.2, dist);
    const corePx = mix(float(4), float(13), glow);
    const discPx = mix(corePx, glow.mul(10).add(36), blur);
    const size = discPx.mul(mix(float(3), float(1.3), blur)); // the quad's height, px (room for the halo)
    // a thin trail on about one in four of the far ones, while it flashes (a long exposure's streak)
    const trail = step(h(9), float(0.28))
      .mul(smoothstep(7, 11, dist))
      .mul(glow.sub(0.25).max(0).mul(1.33));
    const half = trail.mul(corePx).mul(h(10).mul(2.5).add(1.5)); // the streak's half-length past the dot, px
    const wide = size.add(half.mul(2));
    fm.scaleNode = vec2(wide, size).mul(dist).mul(pxAngle);
    // the streak lies along the way it flies, as seen (the wander's derivative, in view axes)
    const vel = vec3(
      cos(wanderT.add(h(2).mul(6.28))).mul(1.8),
      cos(wanderT.mul(1.7).add(h(3).mul(6.28))).mul(0.6),
      sin(wanderT.mul(0.8).add(h(4).mul(6.28))).mul(-1.44),
    );
    const seen = cameraViewMatrix.mul(vec4(vel, 0)).xy;
    fm.rotationNode = atan(seen.y, seen.x.add(1e-4));
    // pixels from the middle; the streak a capsule (a segment's distance), a dot when it has no trail
    const p = uv().sub(0.5).mul(vec2(wide, size));
    const d = vec2(p.x.sub(clamp(p.x, half.negate(), half)), p.y).length();
    const rc = corePx.mul(0.5);
    const dr = d.div(rc);
    const core = exp(dr.mul(dr).mul(-1.5));
    const dh = d.div(rc.mul(2.6));
    // the halo: round on a dot, faint along a streak (a streak is thin)
    const halo = exp(dh.mul(dh).mul(-1.2))
      .mul(float(0.3).sub(trail.mul(0.2)))
      .mul(smoothstep(size.mul(0.5), size.mul(0.33), d));
    const rd = discPx.mul(0.5);
    const disc = smoothstep(rd, rd.mul(0.8), d).mul(smoothstep(rd.mul(0.45), rd.mul(0.95), d).mul(0.3).add(0.7));
    const shape = mix(core.add(halo), disc.mul(0.35), blur);
    // warm pale cores, yellow-green halos and discs; none a hand's width from the eye
    const col = mix(vec3(0.72, 0.95, 0.2), vec3(1.0, 0.92, 0.6), core.mul(glow).mul(float(1).sub(blur)));
    const fade = smoothstep(0.45, 0.85, dist);
    fm.colorNode = col.mul(glow).mul(weight).mul(3.2);
    fm.opacityNode = clamp(shape.mul(fade), 0, 1);
  }
  fm.name = 'fireflies.material';
  const flies = new Mesh(fg, fm);
  flies.frustumCulled = false;
  flies.renderOrder = 4;
  flies.layers.set(EYE_ONLY_LAYER);

  // --- reeds: one instanced draw of tapered blades, four segments each, bending more toward the tip
  const SEG = 4;
  const bladePos: number[] = [];
  const bladeUv: number[] = [];
  for (let s = 0; s < SEG; s++) {
    const v0 = s / SEG;
    const v1 = (s + 1) / SEG;
    for (const [u, v] of [
      [-1, v0],
      [1, v0],
      [1, v1],
      [-1, v0],
      [1, v1],
      [-1, v1],
    ] as const) {
      bladePos.push(u, v, 0);
      bladeUv.push(u * 0.5 + 0.5, v);
    }
  }
  const rg = new InstancedBufferGeometry();
  rg.setAttribute('position', new Float32BufferAttribute(bladePos, 3));
  rg.setAttribute('uv', new Float32BufferAttribute(bladeUv, 2));
  const count = newReeds ? CLUMP_BLADES : REEDS;
  const stride = newReeds ? 7 : 6;
  const plants = newReeds ? reedClumps() : reedPlants();
  const base = new Float32Array(count * 4);
  const bend = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const o = i * stride;
    const wide = newReeds ? (plants[o + 6] as number) : 0.012;
    base.set([plants[o] as number, plants[o + 1] as number, plants[o + 2] as number, wide], i * 4);
    bend.set([plants[o + 3] as number, plants[o + 4] as number, plants[o + 5] as number, 0], i * 4);
  }
  rg.setAttribute('base', new InstancedBufferAttribute(base, 4));
  rg.setAttribute('bend', new InstancedBufferAttribute(bend, 4));
  rg.instanceCount = newReeds ? Math.round(CLUMP_BLADES * reedShare(0.4)) : REEDS;
  const rb = attribute('base', 'vec4');
  const rbend = attribute('bend', 'vec4');
  const v = positionLocal.y;
  const height = rb.z;
  // force 0 at Night: they barely move, together, a slow breath (book §2: one wind)
  const sway = reduced ? float(0) : sin(time.mul(0.45).add(rb.x.mul(0.3))).mul(0.025);
  const lean = rbend.y.add(sway).mul(v.pow(1.6));
  const dir = vec2(cos(rbend.x), sin(rbend.x));
  const root = vec3(rb.x, -0.05, rb.y.negate());
  // the blade turns its face toward the eye (about the vertical), rb.w wide at the root (M5's 1.2 cm), a point at the
  // tip
  const toEye = normalize(vec2(cameraPosition.x.sub(root.x), cameraPosition.z.sub(root.z)));
  const side = vec3(toEye.y.negate(), 0, toEye.x);
  const width = rb.w.mul(float(1).sub(v.mul(0.85)));
  const rm = new MeshBasicNodeMaterial({ side: DoubleSide });
  rm.name = 'reeds.material';
  rm.positionNode = root
    .add(side.mul(positionLocal.x.mul(width)))
    .add(vec3(dir.x.mul(lean).mul(height), v.mul(height), dir.y.negate().mul(lean).mul(height)));
  const along = uv().y;
  if (newReeds) {
    // Task 20f (render: teal blades lit along their upper half against black water): dark at the root, a dim teal up
    // the blade, a little brighter at the tip; every blade its own strength (never one even sheet)
    // s37 (finish plan §3 Night 2; R275: "bright gamey cyan blades"): dark teal stems, only the upper third catching the
    // light and the tip a little brighter
    const lit = smoothstep(0.5, 0.95, along);
    const teal = vec3(0.03, 0.15, 0.13)
      .mul(lit)
      .add(vec3(0.1, 0.42, 0.32).mul(smoothstep(0.84, 0.99, along)));
    // s36 shots (`s36/nn/on-0.png`): at Night's exposure the blades read as bright cartoon cyan; the render's are dark
    // teal lit only along their upper half: their light × REED_LIGHT (`?nrb=` while tuning)
    rm.colorNode = vec3(0.004, 0.009, 0.01)
      .add(teal.mul(rbend.z.mul(0.65).add(0.35)).mul(REED_LIGHT))
      .mul(weight.mul(0.95).add(0.05));
  } else {
    // dark stems against the water; the top 8 % a steady, faint blue-green (book §6: never blinking, lighting nothing)
    const tip = smoothstep(0.9, 0.985, along);
    rm.colorNode = mix(vec3(0.004, 0.009, 0.01), vec3(0.09, 0.42, 0.34).mul(rbend.z.mul(0.6).add(0.4)), tip).mul(
      weight.mul(0.95).add(0.05),
    );
  }
  const reeds = new Mesh(rg, rm);
  reeds.frustumCulled = false;
  reeds.layers.set(EYE_ONLY_LAYER);

  group.add(reeds, flies);
  group.visible = false;
  const target = new Vector3();
  let lastS = 0;
  return {
    object: group,
    update(f) {
      const w = fireflyWeight(f.state, f.when);
      weight.value = w;
      group.visible = w > 0.001;
      if (!group.visible) return;
      const fov = ((f.pose.fov ?? 50) * Math.PI) / 180;
      pxAngle.value = (2 * Math.tan(fov / 2)) / Math.max(1, globalThis.innerHeight ?? 1080);
      const dt = Math.min(0.1, Math.max(0, f.timeS - lastS));
      lastS = f.timeS;
      // they gather slowly (about 4 s), and drift off again once the pointer has gone for 3 s
      target.set(nightLure.x, 1, nightLure.z);
      const want = !reduced && f.timeS - nightLure.atS < 3 ? 1 : 0;
      lureW.value += (want - lureW.value) * (1 - Math.exp(-dt / (want ? 4 : 6)));
      if (want) lureAt.value.lerp(target, 1 - Math.exp(-dt / 2.5));
      if (lureW.value < 0.01) lureAt.value.copy(target);
    },
    setTier(t: TierSettings) {
      // D54: low draws every clump, thinner; high all of each
      if (newReeds) rg.instanceCount = Math.round(CLUMP_BLADES * reedShare(t.grass));
    },
    dispose() {
      fg.dispose();
      fm.dispose();
      rg.dispose();
      rm.dispose();
    },
  };
}
