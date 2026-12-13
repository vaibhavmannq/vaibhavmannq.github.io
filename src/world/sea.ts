import {
  cameraPosition,
  cos,
  dot,
  exp,
  Fn,
  float,
  fwidth,
  If,
  max,
  mix,
  mx_worley_noise_vec2,
  normalize,
  positionWorld,
  reflect,
  reflector,
  smoothstep,
  step,
  texture,
  time,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import type { Camera, RenderTarget } from 'three/webgpu';
import {
  DataTexture,
  DataUtils,
  Group,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  PlaneGeometry,
  RedFormat,
  Vector2,
} from 'three/webgpu';
import type { TierSettings } from '../quality/tiers';
import { BOWL } from './bowl';
import type { GridMeta } from './heights';
import { fishRing, RING_SPEED } from './life';
import { GOLDEN_WATER, glitterCarry, glitterPower, type LightUniforms, MOON_SHOWN } from './light';
import { EYE_ONLY_LAYER } from './meadow';
import { mirrorCubic } from './mirrorSample';
import { noise3, noise3v } from './noise';
import type { WorldPart } from './part';

/** Six analytic ripples: direction x, direction z, amplitude, frequency (the slice's). */
const WAVES: [number, number, number, number][] = [
  [0.9, 0.42, 0.012, 0.6],
  [-0.35, 0.94, 0.009, 0.9],
  [0.6, -0.8, 0.006, 1.7],
  [-0.95, -0.3, 0.004, 2.6],
  [0.2, 0.98, 0.003, 4.1],
  [0.75, 0.66, 0.0025, 6.3],
];

/**
 * Dusk's long ripples (s35b, Task 18f; the Dusk render, owner "yes for ripples"): [turn from the wind's heading, degrees;
 * wavelength, m; slope a·k]. Metres long, so from the cliff top they still span pixels and break the mirror into
 * bands; × u.ripple (Dusk only). `?rp=slope×,mirror,fade` while tuning.
 */
const RIPPLES: [number, number, number][] = [
  [0, 6.5, 0.05],
  [28, 9.5, 0.04],
  [-35, 4.2, 0.03],
];
// s35b shots `18f`, `18f2`: at full slope the mirror smeared the clouds away; 0.6 keeps them, broken into bands
const RP: number[] = [0.6, 0.5, 0.012];
/**
 * s49 (scene 1, "light on water"; the Sunset render's tall bright road under the sun): Sunset's road, by its own weight
 * (HourPreset.sunsetLook): × the far road's brightness, the lobe's width (÷ its power) and a third, 12 m facet that
 * keeps glinting where the 2 m ones have faded to their mean, and the far road broken in dashes (owner D85 "Better").
 * gain, width, far, dashes (1, 1, 0, 0 before).
 */
const SSR: number[] = [6.5, 0.45, 1, 1];
/**
 * The eye's speed, m/s, over which the glints fade to the road's mean: 25 cm facets from 0.5 to 4, 2 m facets from 2 to
 * 12 (s53: move 4's approach to the inlet, 2560×1080 at ultra, frames ~0.12 s apart: pixels lit then dark in the next
 * frame 3.3 → 0.3 per pair, the water's brightness unchanged). At a rest the eye drifts ~0.04 m/s: all facets glint.
 */
const GL = [0.5, 4, 2, 12] as const;
function smoothstepJs(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** How much of the foam Dusk takes away (s35b, 18e). */
const FOAM_DUSK = 0.6;
/**
 * s44 L4 (looks plan, owner kept it): on by default; the shore as the owner's beach references show it: a thin bright foam line at the
 * water's edge that runs up the shallows and slides back (swash, a set every ~11 s, its phase drifting along the
 * beach), lace of foam cells left behind it and trailing seaward, in place of the soft pale band. `?sh=0` the shore
 * before. `?shk=period s,reach (m of depth, at most),line m,lace m` while tuning.
 */
export const SH = true;
/** s62: the swash sheet's lace held to the swash, metres from the waterline (see foam0); on by default (A/B: the
 * arch's cell net at Midnight gone, Golden/Sunset/Sunrise/Dusk/Midnight/Before dawn beaches unchanged); TEMP `?sw=0`. */
const SW = new URLSearchParams(globalThis.location?.search ?? '').get('sw') !== '0';
const SHK: number[] = [11, 0.22, 0.35, 3];
/** Dusk's wind heading (shots.json dusk world.windAz): the ripples run with it. */
const DUSK_WIND_AZ = 305;

/**
 * The swell (plan world-to-100 Phase 2 Task 13, C7 "still water"; reference book §3: "swell arrives in sets"), behind
 * `?sea=swell` while the original water stays the default (D48). Long waves from a far storm, arriving from the open sea
 * to the north-north-west (where the night's winds come from, 330–355°), in sets: two close wavelengths beat into groups,
 * a third crosses at an angle. They only tilt the surface (no level change anywhere: R164, the "divided water" came from
 * lifting the whole sea), fade out over the shallows (depth 1.5 → 10 m) and where a wave is under a pixel. Each row:
 * [turn from the swell's heading, degrees; wavelength, m; slope amplitude a·k].
 */
export const SWELL: readonly [number, number, number][] = [
  [0, 96, 0.026],
  [4, 84, 0.022],
  [22, 61, 0.012],
];
/** Night's lagoon, metres from the bowl's centre: no swell inside (boot's `lagoon` r 62, and its walls). */
const LAGOON_R = 90;
/** How far the swell's tilt moves the mirror's image (screen share per unit slope, near the eye). */
const SWELL_MIRROR = 0.34;
/** Where the swell travels, three.js x and z: from 340° (north-north-west) toward the coast. */
const SWELL_FROM_DEG = 340;
export type SeaMode = 'original' | 'swell' | 'waves';
/** The swell since the owner chose it on his phone (s31, D57). */
export const SEA_MODE: SeaMode = 'swell';

/**
 * `?sea=waves`: a wind sea of short waves, normals only (no level change: R164), so the mirror breaks into moving facets
 * when the camera skims a few metres over it. [turn from the swell's heading, degrees; wavelength, m; slope a·k]; their
 * slopes sum to an rms near 0.1, Cox and Munk's open-sea figure for a light breeze (reference book §3). Scaled by the
 * hour's chop (Beaufort), faded where a wave is under a pixel and over the shallows.
 */
const WIND_SEA: readonly [number, number, number][] = [
  [-30, 11, 0.045],
  [15, 7.3, 0.042],
  [-8, 4.6, 0.04],
  [35, 3.1, 0.036],
  [-45, 2.1, 0.032],
  [20, 1.4, 0.028],
  [-15, 0.95, 0.024],
  [50, 0.65, 0.02],
];

/** Pure: a swell component's heading (three.js x, z) and wavenumber; deep water, ω = √(g·k). */
export function swellWave(turnDeg: number, lengthM: number): { dx: number; dz: number; k: number; omega: number } {
  const az = ((SWELL_FROM_DEG + turnDeg) * Math.PI) / 180;
  const k = (2 * Math.PI) / lengthM;
  // travelling away from where it comes from: north component −cos(az), east −sin(az); three.js z is −north
  return { dx: -Math.sin(az), dz: Math.cos(az), k, omega: Math.sqrt(9.8 * k) };
}

/** The heights as a half-float texture, for the shore foam (the depth under the water). */
export function heightTexture(q: Uint16Array, m: GridMeta): DataTexture {
  const data = new Uint16Array(q.length);
  const k = (m.hi - m.lo) / 65535;
  for (let i = 0; i < q.length; i++) data[i] = DataUtils.toHalfFloat(m.lo + (q[i] as number) * k);
  const t = new DataTexture(data, m.nx, m.ny, RedFormat, HalfFloatType);
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * Pure: how much surf foam the wind force allows (plan M3 Task 3). Reference book §2: force 0 is "like a mirror",
 * force 1 ripples with no crests, force 2 glassy wavelets; §3: a white line of foam that comes and goes where the sea
 * meets the land. So at force 0–1 the edge line is faint and the swash sheet nearly gone; both full from force 2.
 */
export function foamLevel(beaufort: number): { edge: number; sheet: number } {
  const b = Math.max(0, beaufort);
  return { edge: Math.min(1, 0.35 + 0.65 * Math.min(1, b / 2)), sheet: Math.min(1, Math.max(0, (b - 0.5) / 1.5)) };
}

/**
 * Where the sea's mirror draws, for a given eye camera: its own camera (a clone made on first use) and its render target.
 * The pipeline builds every part's shaders for it ahead of time (R38, plan M6): the mirror draws one level deeper than
 * the scene pass, which three.js r186 keys apart, so a part first seen in the mirror was built mid-flight.
 */
export interface Mirror {
  camera(eye: Camera): Camera;
  target(eye: Camera): RenderTarget;
}

/** The sea sheet's tile lines along one axis, metres from the world's centre: SEA_TILE apart over the coast, then wider. */
const SEA_TILE = 100;
const SEA_FINE = 2400;
const SEA_HALF = 8000;
export function seaLines(): number[] {
  const out: number[] = [];
  for (let v = -SEA_FINE; v <= SEA_FINE; v += SEA_TILE) out.push(v);
  for (let v = SEA_FINE * 1.35; v < SEA_HALF; v *= 1.35) out.push(v, -v);
  out.push(SEA_HALF, -SEA_HALF);
  return out.sort((a, b) => a - b);
}

/**
 * The sea's sheet (facing +z, as PlaneGeometry), in tiles. s67 (owner's recording, the way into the inlet: the waterline
 * jumped metres back and its foam flashed for single frames): as one 16 km quad, what the GPU interpolates across it (the
 * place each pixel reads its depth at, and its own distance) was off by a different amount at every camera pose.
 */
function seaSheet(): PlaneGeometry {
  const lines = seaLines();
  const n = lines.length;
  const g = new PlaneGeometry(1, 1, n - 1, n - 1);
  const pos = g.getAttribute('position');
  // PlaneGeometry's rows run from +y down
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) pos.setXY(j * n + i, lines[i] as number, lines[n - 1 - j] as number);
  g.computeBoundingSphere();
  return g;
}

/** The camera has not moved more than 2 mm nor turned more than ~0.01° between these two world matrices. Pure. */
export function stillSince(a: Matrix4, b: Matrix4): boolean {
  const x = a.elements;
  const y = b.elements;
  for (let i = 0; i < 12; i++) if (Math.abs((x[i] as number) - (y[i] as number)) > 2e-4) return false;
  for (let i = 12; i < 15; i++) if (Math.abs((x[i] as number) - (y[i] as number)) > 2e-3) return false;
  return true;
}

export function createSea(
  heights: DataTexture,
  meta: GridMeta,
  u: LightUniforms,
  tier: TierSettings,
  mode: SeaMode = 'original',
): WorldPart & { mirror: Mirror | null } {
  const reflection = reflector({ resolutionScale: tier.reflect });
  reflection.target.rotateX(-Math.PI / 2);
  // The mirror's camera is a clone of the eye's, made on first use: it leaves out the cove's plants (EYE_ONLY_LAYER),
  // whose cost the mirror would double for blades it barely shows (plan M3 Task 1).
  const base = (
    reflection as unknown as {
      reflector?: { getVirtualCamera(c: Camera): Camera; getRenderTarget(c: Camera): RenderTarget };
    }
  ).reflector;
  if (base) {
    const own = base.getVirtualCamera.bind(base);
    base.getVirtualCamera = (c: Camera) => {
      const v = own(c);
      v.layers.disable(EYE_ONLY_LAYER);
      return v;
    };
  }
  // While the camera is still, the mirror is redrawn every `mirrorEvery` frames (TierSettings; s33, R252: at low the
  // mirror cost 3–4 ms at the sunlit stops). Still: moved under 2 mm and turned under ~0.01° since the last redraw (the
  // resting drift moves ~0.1 mm a frame). A look-around drag, a ride or a tier change redraws at once.
  let mirrorEvery = tier.mirrorEvery;
  let skipped = 0;
  const lastPose = new Matrix4();
  let posed = false;
  const mirrorNode = base as unknown as { updateBefore?: (frame: { camera?: Camera }) => unknown } | undefined;
  if (mirrorNode?.updateBefore) {
    const redraw = mirrorNode.updateBefore.bind(mirrorNode);
    mirrorNode.updateBefore = (frame) => {
      const cam = frame.camera;
      if (cam && mirrorEvery > 1 && posed && skipped + 1 < mirrorEvery && stillSince(lastPose, cam.matrixWorld)) {
        skipped++;
        return undefined;
      }
      skipped = 0;
      if (cam) {
        lastPose.copy(cam.matrixWorld);
        posed = true;
      }
      return redraw(frame);
    };
  }
  const chop = uniform(1);
  const foamEdge = uniform(1);
  const foamSheet = uniform(1);
  const glitterPow = uniform(glitterPower(0.55));
  /** how far the glitter's facets have drifted along the wind, metres (three.js x, z; light.ts glitterCarry) */
  const carried = uniform(new Vector2(0, 0));
  /** 0..1 per facet size (25 cm, 2 m): how much each still glints; a fast eye sees them as a strobe, so they fade to the
   * road's mean with the eye's speed (the RTX ride's flicker in move 4: a different set of facets lit every frame) */
  const steadyFine = uniform(1);
  const steadyMid = uniform(1);
  let lastX = Number.NaN;
  let lastZ = Number.NaN;
  let lastY = 0;
  let eyeSpeed = 0;

  const p = vec2(positionWorld.x, positionWorld.z);
  const pixel = fwidth(p).length();
  let gx: Node<'float'> = float(0);
  let gz: Node<'float'> = float(0);
  for (const [dx, dz, a, f] of WAVES) {
    const phase = p.x
      .mul(dx * f)
      .add(p.y.mul(dz * f))
      .add(time.mul(Math.sqrt(9.8 * f) * 0.6));
    // Fine ripples fade where they would alias into stripes (s02).
    const c = cos(phase)
      .mul(a * f * 0.35)
      .mul(chop)
      .mul(smoothstep(1.2, 0.35, pixel.mul(f)));
    gx = gx.add(c.mul(dx));
    gz = gz.add(c.mul(dz));
  }
  // First light's fish ring (plan M3 Task 6, life.ts; reference book §3, §10): one ring and no splash, spreading at
  // RING_SPEED, a few ripples wide, gone within seconds. It tilts the facets, so it shows as a ring broken in the mirror.
  const rd = p.sub(fishRing.at);
  const rl = rd.length().max(0.001);
  const off = rl.sub(fishRing.age.mul(RING_SPEED));
  const ringSlope = cos(off.mul((2 * Math.PI) / 0.5))
    .mul(exp(off.div(0.6).pow(2).negate()))
    .mul(exp(fishRing.age.div(-2.2)))
    .mul(smoothstep(0, 0.3, fishRing.age))
    .mul(fishRing.amp)
    .mul(1.6);
  gx = gx.add(rd.x.div(rl).mul(ringSlope));
  gz = gz.add(rd.y.div(rl).mul(ringSlope));
  // The depth under the water, from the heights (the shore's foam below; the swell fades over the shallows).
  const x1 = meta.x0 + (meta.nx - 1) * meta.step;
  const y1 = meta.y0 + (meta.ny - 1) * meta.step;
  const hu = vec2(
    positionWorld.x.sub(meta.x0).div(x1 - meta.x0),
    positionWorld.z
      .negate()
      .sub(meta.y0)
      .div(y1 - meta.y0),
  );
  const inside = step(0, hu.x).mul(step(hu.x, 1)).mul(step(0, hu.y)).mul(step(hu.y, 1));
  const depth = mix(float(-30), texture(heights, hu).r, inside).negate();
  const toCam = cameraPosition.sub(positionWorld);
  const dist = toCam.length();
  const flatten = smoothstep(450.0, 25.0, dist);
  let sx: Node<'float'> = float(0);
  let sz: Node<'float'> = float(0);
  if (mode !== 'original') {
    // none in Night's lagoon: fresh water inside the crater, out of the sea's reach (coast axes: y north = −z)
    const fromLagoon = vec2(p.x.sub(BOWL.x), p.y.add(BOWL.y)).length();
    const deep = smoothstep(1.5, 10.0, depth).mul(smoothstep(LAGOON_R, LAGOON_R + 40, fromLagoon));
    for (const [turn, length, slope] of SWELL) {
      const w = swellWave(turn, length);
      const c = cos(
        p.x
          .mul(w.dx * w.k)
          .add(p.y.mul(w.dz * w.k))
          .sub(time.mul(w.omega)),
      )
        .mul(slope)
        .mul(deep)
        .mul(smoothstep(1.2, 0.35, pixel.mul(w.k)));
      sx = sx.add(c.mul(w.dx));
      sz = sz.add(c.mul(w.dz));
    }
    if (mode === 'waves') {
      const shallow = smoothstep(0.4, 4.0, depth).mul(smoothstep(LAGOON_R, LAGOON_R + 40, fromLagoon));
      for (const [turn, length, slope] of WIND_SEA) {
        const w = swellWave(turn, length);
        const c = cos(
          p.x
            .mul(w.dx * w.k)
            .add(p.y.mul(w.dz * w.k))
            .sub(time.mul(w.omega)),
        )
          .mul(chop.mul(slope * 2.2))
          .mul(shallow)
          .mul(smoothstep(1.2, 0.35, pixel.mul(w.k)));
        sx = sx.add(c.mul(w.dx));
        sz = sz.add(c.mul(w.dz));
      }
    }
  }
  // Dusk's long ripples, along the hour's wind (three.js x, z), only where the hour asks (u.ripple)
  // in a branch on u.ripple (s35 close: three cos per sea pixel at every hour cost time where they are multiplied by 0)
  const rippleOn = u.ripple as unknown as Node<'float'>;
  const ripple = Fn(() => {
    const out = vec2(0).toVar();
    If(rippleOn.greaterThan(0.001), () => {
      let rx: Node<'float'> = float(0);
      let rz: Node<'float'> = float(0);
      for (const [turn, length, slope] of RIPPLES) {
        const a = ((DUSK_WIND_AZ + turn) * Math.PI) / 180;
        const dx = -Math.sin(a);
        const dz = Math.cos(a);
        const k = (2 * Math.PI) / length;
        const c = cos(
          p.x
            .mul(dx * k)
            .add(p.y.mul(dz * k))
            .sub(time.mul(Math.sqrt(9.8 * k) * 0.5)),
        )
          .mul(slope * RP[0])
          .mul(smoothstep(1.2, 0.35, pixel.mul(k)));
        rx = rx.add(c.mul(dx));
        rz = rz.add(c.mul(dz));
      }
      out.assign(vec2(rx, rz).mul(rippleOn));
    });
    return out;
  })();
  const rx = ripple.x;
  const rz = ripple.y;
  const n = normalize(vec3(gx.negate().mul(flatten).sub(sx).sub(rx), 1, gz.negate().mul(flatten).sub(sz).sub(rz)));
  const v = normalize(toCam);
  const fresnel = float(0.02).add(
    float(0.98).mul(
      float(1)
        .sub(max(dot(v, n), 0))
        .pow(5),
    ),
  );
  if (reflection.uvNode) reflection.uvNode = reflection.uvNode.add(n.xz.mul(0.12).div(dist.mul(0.08).add(1)));
  // the swell bends the mirror in slow broad bands, far out too (a reflection 300 m off sways a few pixels): its own
  // offset, fading far more gently than the ripples'
  if (mode !== 'original' && reflection.uvNode)
    reflection.uvNode = reflection.uvNode.add(vec2(sx, sz).mul(SWELL_MIRROR).div(dist.mul(0.004).add(1)));
  if (reflection.uvNode) reflection.uvNode = reflection.uvNode.add(vec2(rx, rz).mul(RP[1]).div(dist.mul(RP[2]).add(1)));
  const body = (u.ambSky as unknown as Node<'vec3'>).mul(vec3(0.05, 0.07, 0.08));
  // The sun's or moon's road as glitter (plan M2.5 Task 5; reference book §3: thousands of separate glints from wave
  // facets; a calmer sea gives a narrower road). Each facet gets its own small random slope and glints only when it
  // mirrors the sun or moon exactly; the spread of slopes sets the road's width (glitterPower's lobe: σ ≈ 0.04 at
  // force 1, less on a mirror). Facets drift 0.05 m/s with the wind. Two sizes (25 cm near, 2 m far); each fades to the
  // road's mean where one facet is under two pixels (Review Focus 4: no far shimmer). Ruling R23: the plan's single
  // 0.6 cycles/m read as cartoon spots under a 0.75 m-high camera.
  const sigma = chop.mul(0.04 / 0.55);
  const r0 = reflect(v.negate(), n);
  const ssk = u.sunsetLook as unknown as Node<'float'>;
  // the far road in broken dashes (the render; every far sun road): a noise long across the sun's bearing (~25 m) and
  // short along it (~4 m, a few pixels tall at 500 m), drifting with the swell; Sunset's weight only
  const sunF = normalize(vec2(u.keyDir.x, u.keyDir.z).add(vec2(0.0001, 0)));
  const along = dot(p, sunF);
  const across = dot(p, vec2(sunF.y.negate(), sunF.x));
  const dn = noise3(vec3(across.mul(0.04), along.mul(0.25), time.mul(0.35)))
    .mul(0.5)
    .add(0.5);
  const roadDashes = mix(float(1), smoothstep(0.35, 0.75, dn).mul(1.9).add(0.15), ssk.mul(SSR[3] ?? 1).min(1));
  const roadPow = glitterPow.div(float(1).add(ssk.mul(SSR[1] - 1)));
  // s65 (T12, hour sheet v3: a white blob on the arch's water at Deep midnight): the road lies under the moon that is
  // drawn. Deep midnight's key lamp stays at 82° west, 7° up (it lights the land), but s63 drew its moon at 145°/17°
  // (hours.ts SKY_MOON), so a road shone with no moon above it. Night's drawn moon is its lamp: unchanged there.
  const roadDir = mix(u.keyDir, u.moonDir, step(0.001, u.moonStrength));
  const mean = max(dot(r0, roadDir), 0)
    .pow(roadPow)
    .mul(0.35)
    .mul(float(1).add(ssk.mul(SSR[0] - 1)))
    .mul(roadDashes);
  const facetGlint = (freq: number, seed: number, steady: Node<'float'> = float(1)) => {
    const q = p.add(carried);
    const t = noise3v(vec3(q.mul(freq), time.mul(0.6).add(seed)));
    const nf = normalize(n.add(vec3(t.x, 0, t.y).mul(sigma.mul(2.2))));
    const hit = max(dot(reflect(v.negate(), nf), roadDir), 0)
      .pow(1800)
      .mul(5.0);
    const facetPx = float(1 / freq).div(pixel.max(1e-4));
    return mix(mean, hit, smoothstep(2.0, 4.0, facetPx).mul(steady));
  };
  // no road from a light that is out (s17: Blue hour's sun is 6° down with strength 0; a breath of wind let its facets
  // glint as a white blob on the flats)
  const glint = (
    SSR[2] > 0
      ? max(
          max(facetGlint(4.0, 0, steadyFine), facetGlint(0.5, 11, steadyMid)),
          mix(mean, facetGlint(0.08, 23), ssk.mul(SSR[2]).min(1)),
        )
      : max(facetGlint(4.0, 0, steadyFine), facetGlint(0.5, 11, steadyMid))
  )
    .mul(u.keyColor)
    .mul(6.0)
    .mul(smoothstep(0.0, 0.05, u.keyStrength))
    // and none while the key light swings from one light to another (M8.5 #3b: a blob on Blue hour → Night's water)
    .mul(u.road)
    // owner (s62): no moon, so no moon road: the key at night is the moon's (moonStrength > 0 only at the moon's hours)
    .mul(MOON_SHOWN ? float(1) : float(1).sub(step(0.001, u.moonStrength)));
  // the mirror read smooth (mirrorSample.ts): one bilinear tap stair-stepped its edges at 3–8× magnification (s22)
  const mirrored = reflection.uvNode ? mirrorCubic(reflection, reflection.uvNode as Node<'vec2'>) : reflection.rgb;
  // Golden's water (s35; the Golden render: darker violet water under a bright sky, the clouds and the sun's white
  // reflection in it). At Golden's low eye the sea mirrored the gold sky almost whole, a pale sheet; now the mirrored
  // sky dims and leans violet there (a ruffled sea mirrors less than a flat one), and light far brighter than the sky
  // (the sun and its road) is kept. Golden only, through its rides (u.grade); `?water=old` for the A/B (D48).
  const gw = (u.grade as unknown as Node<'float'>).mul(GOLDEN_WATER);
  // in a branch on its weight (s35 close); the mirror's reads stay outside it
  const mirroredG = Fn(() => {
    const m = vec3(mirrored).toVar();
    If(gw.greaterThan(0.001), () => {
      const mirLum = dot(m, vec3(0.2126, 0.7152, 0.0722));
      const mirrorTone = mix(vec3(0.5, 0.42, 0.66), vec3(1, 1, 1), smoothstep(1.2, 3.5, mirLum));
      m.assign(m.mul(mix(vec3(1, 1, 1), mirrorTone, gw)));
    });
    return m;
  })();
  const bodyG = body.mul(mix(vec3(1, 1, 1), vec3(0.8, 0.6, 1.3), gw));
  let col = mix(bodyG, mirroredG, fresnel).add(glint);

  // S2 (s45): the shore's foam is worked out only where it can show: within a metre of depth of the waterline (a bit
  // more on steep shores, where the trail reaches further) and inside 160 m. Its noise (four Perlin reads and a Worley
  // read since L4) ran on every sea pixel and was thrown away on the open water: 5-9 ms of the laptop's frame was the sea.
  // The slope and widths come from screen derivatives, so they are read before the branch (WGSL allows derivatives only
  // in uniform control flow).
  const slopeS = fwidth(depth).div(fwidth(p).length().max(1e-4)).max(0.004);
  const wS = max(slopeS.mul(SHK[2]), fwidth(depth).mul(1.5));
  const tinyS = smoothstep(0.12, 0.45, fwidth(p).length().mul(3.0));
  const shoreTop = max(float(1.0), max(wS, slopeS.mul(SHK[3] * 0.7)).add(SHK[1] + 0.05));
  const nearShore = depth
    .lessThan(shoreTop)
    .and(depth.greaterThan(wS.add(0.06).negate()))
    .and(dist.lessThan(160.0));
  const foam0 = Fn(() => {
    const f = float(0).toVar();
    If(nearShore, () => {
      // Shore: foam at the edge, a sheet in the swash, transparent shallows (slice); the depth is read above.
      const lace = smoothstep(
        0.05,
        0.5,
        noise3(vec3(p.mul(1.6), time.mul(0.25)))
          .mul(0.5)
          .add(0.5),
      );
      const edge = exp(depth.sub(0.07).div(0.05).pow(2).negate());
      const sheet = smoothstep(1.0, 0.15, depth)
        .mul(smoothstep(0, 0.12, depth))
        .mul(0.45);
      let foam0 = max(edge.mul(foamEdge), sheet.mul(foamSheet)).mul(lace);
      if (SH) {
        // L4: the swash. Where the run is (0 back, 1 up the beach): up fast, back slow; its phase drifts along the shore
        const drift = noise3(vec3(p.mul(0.035), 0.0));
        const phase = time.div(SHK[0]).add(drift.mul(0.9)).fract();
        const run = smoothstep(0.0, 0.22, phase).mul(float(1).sub(smoothstep(0.3, 1.0, phase)));
        // the beach's slope, so the run and the lace are metres wide, not depth wide:
        // First light's flat beach turned 0.15 m of depth into a net of foam metres across
        // the slope from the depth's change pixel to pixel (what is drawn, so a flat bar reads flat)
        const slope = slopeS;
        // the run up the shallows: SHK[1] m of depth at most, and never more than ~4 m of beach
        const reach = slope.mul(4.0).min(SHK[1]);
        const front = mix(reach, float(0.012), run);
        // the lace: SHK[3] m wide behind the front, 0.7 of that before it, in depth
        const band = slope.mul(SHK[3]);
        // the line's width in depth, never under a pixel's worth (a thin line far off would crawl)
        const w = wS;
        // foam cells: the gaps between Worley cells are the foam's threads (the lace of a spent wave)
        const warp = noise3v(vec3(p.mul(0.6), time.mul(0.05))).xy.mul(0.5);
        const cells = mx_worley_noise_vec2(vec3(p.add(warp).mul(3.0), time.mul(0.12)));
        // threads in patches, not one net: lace has holes and clots
        const clots = smoothstep(
          0.35,
          0.75,
          noise3(vec3(p.mul(0.9), time.mul(0.07)))
            .mul(0.5)
            .add(0.5),
        );
        // far off a cell is under a few pixels and the threads would fill in grey: there they fade to their average
        const tiny = tinyS;
        const threads = mix(float(1).sub(smoothstep(0.0, 0.1, cells.y.sub(cells.x))), float(0.18), tiny).mul(
          clots.mul(0.85).add(0.15),
        );
        const fine = noise3(vec3(p.mul(7.0), time.mul(0.3)))
          .mul(0.5)
          .add(0.5);
        const line = float(1)
          .sub(smoothstep(w.mul(0.4), w, depth.sub(front).abs()))
          .mul(smoothstep(0.15, 0.55, fine).mul(0.35).add(0.65));
        // s50 (R4 at full size: the threads still stood as rows of hard white specks on the flat sunrise beach, seen at a
        // grazing angle from 2 m): in Sunrise's light the threads widen into soft clots, faint (Golden's untouched)
        const laceThreads = mix(
          threads,
          float(1)
            .sub(smoothstep(0.0, 0.4, cells.y.sub(cells.x)))
            .mul(clots)
            .mul(0.4),
          u.sunrise,
        );
        // left behind as the water slides back: threads between the waterline and the front, thinning as it goes
        const behind = smoothstep(front.add(w), front, depth)
          .mul(smoothstep(front.sub(band), front, depth).pow(2))
          .mul(smoothstep(0.0, 0.01, depth))
          .mul(laceThreads)
          .mul(float(1).sub(run).mul(0.5).add(0.25));
        // trailing seaward of the front, fading in ~0.15 m of depth
        const trail = smoothstep(front.add(band.mul(0.7)), front, depth)
          .pow(2)
          .mul(step(front, depth))
          .mul(laceThreads)
          .mul(0.45);
        // the meniscus: a faint fixed line where the sand leaves the water
        const rim = exp(depth.sub(0.008).div(0.012).pow(2).negate()).mul(0.35);
        // on a near-flat bar a centimetre under (Golden's right), every point is "at the front" and "at the rim": foam
        // there only as a little lace, or the whole bar fills white
        const shelving = smoothstep(0.0015, 0.006, slope);
        // s47 (owner, the end: "those straws look uneven"): on the inlet's flat beach at sunrise the lace's threads
        // stretch into hard white dashes; in Sunrise's light they soften to a faint even lace (Golden's untouched)
        const laceKeep = float(1).sub(u.sunrise.mul(0.5));
        // s50: the front line and the meniscus are thin bands of depth; on the rippled sunrise sand the depth flickers
        // across them and they break into rows of white dots at a grazing angle. The inlet is still water at sunrise
        // (the vision): they fade to a trace in its light
        const edgeKeep = float(1).sub(u.sunrise.mul(0.85));
        // s62 (`?sw=0` = before, hour sheet v2 fault 4, found by dropping each term): the sheet's lace held to the swash,
        // ~3-6 m of beach from the waterline (metres wide, not depth wide, as the run above): on the arch's gentle
        // shelf 0.15-1 m of depth spans the whole view and netted it with threads at every hour with wind
        const swash = SW ? smoothstep(slope.mul(6.0), slope.mul(3.0), depth) : float(1);
        foam0 = max(line, rim)
          .mul(shelving)
          .mul(edgeKeep)
          .max(max(behind, trail).mul(shelving.mul(0.85).add(0.15)).mul(laceKeep))
          .mul(foamEdge)
          .add(sheet.mul(foamSheet).mul(0.25).mul(laceThreads).mul(swash));
      }
      f.assign(foam0);
    });
    return f;
  })();
  const foamShore = foam0.mul(smoothstep(160.0, 40.0, dist));
  const foam = foamShore;
  // s65 (T12; hour sheet v2 fault 2, s62's `?fk=1`): the key's share of the foam's light follows its strength. A set
  // sun's colour lit the foam at Dusk and Before dawn, and the moon's full colour drew a bright white line on the sand
  // at Night and Deep midnight (its moon key 0.96, which s62's 0-1.5 ramp kept at 0.7). The sunlit hours (key >= 1.8:
  // Golden, Sunset, Sunrise) keep 1; Night 0.42 -> 0, Deep midnight -> 0.17, the twilights (0) -> 0.
  const keyShare = smoothstep(0.7, 1.7, u.keyStrength);
  col = mix(col, u.ambSky.mul(1.8).add(u.keyColor.mul(0.45).mul(keyShare)), foam.clamp(0, 1));

  const material = new MeshBasicNodeMaterial({ transparent: true });
  material.name = 'sea.material';
  material.colorNode = col;
  material.opacityNode = smoothstep(0.0, 0.35, depth).mul(0.85).add(fresnel.mul(0.15)).max(foam).clamp(0, 1);
  const sea = new Mesh(seaSheet(), material);
  sea.rotation.x = -Math.PI / 2;
  sea.renderOrder = 1;
  const group = new Group();
  group.add(sea, reflection.target);
  const mirror: Mirror | null = base
    ? {
        camera: (eye) => base.getVirtualCamera(eye),
        target: (eye) => base.getRenderTarget(base.getVirtualCamera(eye)),
      }
    : null;

  return {
    object: group,
    mirror,
    update(f) {
      // reference book §2 (Beaufort, "on water"): the chop grows with the force, 0.3 calm to 1.3 at force 4
      chop.value = 0.3 + 0.25 * f.hour.world.beaufort;
      glitterPow.value = glitterPower(chop.value);
      const fl = foamLevel(f.hour.world.beaufort);
      // Dusk (s35b, Task 18e): from the cliff top the foam at the far beach's edge read as one bright white line, the
      // brightest thing in the left view after the lanterns; a calm force-1 swash at dusk is a faint grey lace.
      // f.hour.ripple is Dusk's weight through its rides (hours.ts RIPPLE). `?fm=` while tuning.
      const dusk = 1 - FOAM_DUSK * f.hour.ripple;
      foamEdge.value = fl.edge * dusk;
      foamSheet.value = fl.sheet * dusk;
      const [cx, cz] = glitterCarry([carried.value.x, carried.value.y], f.hour.world, f.dtS);
      carried.value.set(cx, cz);
      // the eye's speed, m/s, smoothed over ~0.3 s (a rest's drift and a look-around stay near 0)
      const [px, py, pz] = f.pose.position;
      if (!Number.isNaN(lastX) && f.dtS > 0) {
        const sp = Math.hypot(px - lastX, py - lastY, pz - lastZ) / f.dtS;
        eyeSpeed += (Math.min(sp, 400) - eyeSpeed) * (1 - Math.exp(-f.dtS / 0.3));
      }
      lastX = px;
      lastY = py;
      lastZ = pz;
      steadyFine.value = 1 - smoothstepJs(GL[0], GL[1], eyeSpeed);
      steadyMid.value = 1 - smoothstepJs(GL[2], GL[3], eyeSpeed);
      // The plane follows the camera so it always reaches the horizon.
      sea.position.x = f.pose.position[0];
      sea.position.z = f.pose.position[2];
    },
    setTier(t) {
      reflection.reflector.resolutionScale = t.reflect;
      mirrorEvery = t.mirrorEvery;
      posed = false; // the next frame redraws at the new size
    },
    dispose() {
      sea.geometry.dispose();
      material.dispose();
    },
  };
}
