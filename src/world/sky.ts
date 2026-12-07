import {
  atan,
  cameraPosition,
  dot,
  equirectUV,
  exp,
  Fn,
  float,
  floor,
  fract,
  fwidth,
  If,
  length,
  max,
  min,
  mix,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  step,
  time,
  vec2,
  vec3,
} from 'three/tsl';
import { BackSide, Mesh, MeshBasicNodeMaterial, type Node, SphereGeometry, type Texture } from 'three/webgpu';
import type { SkyStore } from '../assets/skies';
import { SHOTS } from '../journey/shots';
import { type LightUniforms, MIN_MOON_RADIUS } from './light';
import type { WorldPart } from './part';
import { slotTexture } from './slotTexture';
import { createVolClouds, highSheetScale, type VolNoise } from './volClouds';

type V3 = Node<'vec3'>;
type F = Node<'float'>;

/** The sky files store e = (x / (1 + x))^(1/2.2) (tools/world/prep_sky.py); this gives x back. */
const decode = (e: V3): V3 => {
  const p = e.pow(2.2);
  return p.div(float(1).sub(p).max(0.03));
};

/** A hash of a 3D cell: a repeatable random number per cell. */
const hash3 = (c: V3): F => fract(sin(dot(c, vec3(127.1, 311.7, 74.7))).mul(43758.5453));

/** Where the painted horizon rows are read: inside the bottom HORIZON_ROWS (6) rows of a 1024-row photo. */
const HORIZON_V = 2.5 / 1024;

/**
 * The sky photo's compass smoothing (s36): how many texels along u the dome's sample is averaged over (`?ss=0` turns it
 * off). The clear-sky copies rise one 8-bit level every ~8 texels (the JPEG's blocks), a staircase the decode sharpens.
 */
const SKY_SMOOTH = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('ss') ?? '');
  const n = Number.parseFloat(q);
  return Number.isFinite(n) ? n : 8;
})();

/** The gold lobe toward a low sun: strength, width (1 − cos), height (in y); picked against the render (s33, R241). */
const GLOW = [1.6, 0.25, 0.18] as const;

/** The sun's aureole: core, skirt, wide strengths (s33, R241). */
const AUR = [2, 0.6, 0.12] as const;
/** Golden's sun (s40; the Golden render: a blown-out white sun with a wide hot bloom): a larger core and skirt on top of
 * the aureole, Golden only (HourPreset.grade). `?gsun=core,skirt` (`?gsun=0,0` the sun before). */
const GSUN = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('gsun') ?? '');
  const [a, b] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  return [Number.isFinite(a) ? (a as number) : 6, Number.isFinite(b) ? (b as number) : 1.2] as const;
})();

/**
 * The violet high sky (Task 16h): strength, brightness kept (× the sky's own), from and to which height (dir.y) it
 * comes in. `?violet=a,b,c,d` while tuning (s34).
 */
const VIOLET: number[] = [0.55, 0.9, 0.08, 0.55];
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('violet') ?? '');
  q.split(',').forEach((v, i) => {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n) && i < VIOLET.length) VIOLET[i] = n;
  });
}
/**
 * Dusk's violet high sky (s36, Task 18): strength, brightness kept (× the sky's own), from and to which height (dir.y),
 * and how much of it the sea's mirror shows (0: the water as before; D48, the water is the owner's). `?dv=a,b,c,d,e`.
 */
const DUSK_VIOLET: number[] = [0.8, 0.62, 0.04, 0.5, 0];
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('dv') ?? '');
  q.split(',').forEach((v, i) => {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n) && i < DUSK_VIOLET.length) DUSK_VIOLET[i] = n;
  });
}
/**
 * Blue hour's glow in the arch (s37, Task 19b; the Blue hour render): strength (the core's brightness × the haze's own
 * at its aim, the same across the compass; 0 turns it off, nothing built), width (the core's Gaussian e-fold in degrees
 * along the compass: 7 is ~12° at half height, the opening's width from the stop, which spans az −75.5 … −63.1; the rose
 * skirt is 2.5× wider), height (dir.y where the skirt has faded into the sky: 0.22 ≈ 13°; the core's own fall is 0.35×
 * that), how much of it the sea's mirror shows (the render has its column in the water; kept modest, D48), how much of
 * it the haze (fog) takes (0: the arch and stacks stay dark against it, 19d), and where it aims (0: the set sun's
 * azimuth, 1: the arch's opening from the Blue hour camera). `?bglow=a,b,c,d,e,f`.
 * Round 1 scaled the sky's own colour; the photo is brighter to the right of the arch, so a wide lobe peaked there.
 */
// s36 shots (`bg2-sheet.jpg`, `bg3-sheet.jpg`): 10,9,0.26 filled the opening as a white sheet; 8,7,0.18 keeps the core low, fading up as the render
const BGLOW: number[] = [8, 7, 0.18, 0.6, 0, 1];
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('bglow') ?? '');
  q.split(',').forEach((v, i) => {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n) && i < BGLOW.length) BGLOW[i] = n;
  });
}
/**
 * The arch's opening seen from the Blue hour camera, flat, three.js axes: the arch's origin (coast.py ARCH pos, the
 * manifest's base.arch x, y), az −69.0° from the camera; the opening measured from arch.bin spans −75.5 … −63.1 at
 * 1–12° up (centre −69.3°). The set sun's azimuth is −69° too: both aims agree to 0.3°.
 */
const ARCH_XZ = (() => {
  const cam = SHOTS.bluehour.cam;
  const a = Math.atan2(-1171.4 - cam[0], 1218.9 - cam[1]) + (-0.3 * Math.PI) / 180;
  return [Math.sin(a), -Math.cos(a)] as const;
})();
const ARCH_FLAT = vec3(ARCH_XZ[0], 0, ARCH_XZ[1]);

/**
 * Where Blue hour's glow aims, flat (three.js x, z; unit): the set sun's azimuth mixed toward the arch's opening by
 * BGLOW[5]. The glow (archGlowFn) and the clouds' shade by bearing (cloudCards.ts, Task 19c) read this one aim.
 */
export function blueGlowAimXZ(keyX: number, keyZ: number): [number, number] {
  const k = Math.hypot(keyX, keyZ) || 1;
  const w = BGLOW[5] as number;
  const x = (keyX / k) * (1 - w) + ARCH_XZ[0] * w;
  const z = (keyZ / k) * (1 - w) + ARCH_XZ[1] * w;
  const n = Math.hypot(x, z) || 1;
  return [x / n, z / n];
}
/** The same aim in a shader, from the key light's direction (the set sun's at Blue hour). */
export function blueGlowAim(keyDir: V3): V3 {
  const sunFlat = normalize(vec3(keyDir.x, 0, keyDir.z).add(vec3(0.0001, 0, 0)));
  return normalize(mix(sunFlat, ARCH_FLAT, BGLOW[5] as number).add(vec3(0.0001, 0, 0)));
}
/**
 * A hue at unit brightness (linear light), as a literal vec3. s43b: a hue written as `vec3(…).div(lum)` is a shared
 * node that three r186 TSL stores in a shader variable the first time it is built; built first inside one hour's
 * branch, every other hour's branch read it unassigned (black). A literal is written out at each use.
 */
function unitHue(r: number, g: number, b: number): Node<'vec3'> {
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return vec3(r / l, g / l, b / l);
}
/** The glow's white-rose core and its rose skirt, at unit brightness (linear light). */
const BGLOW_CORE = unitHue(1.0, 0.85, 0.9);
const BGLOW_ROSE = unitHue(1.0, 0.6, 0.78);

/** Before dawn's pale lobe toward the coming sun (s39), unit brightness. */
const DAWN_WHITE = unitHue(0.95, 0.92, 1.0);
/** Before dawn's low bank on the dome (s39; the render's ~#2c3170), unit brightness, linear light. */
/** Sunrise's sky (s40; the Sunrise render): peach low toward the sun, rose through the middle, mauve overhead. Unit
 * brightness, linear light. `?srs=peach,rose,mauve,lift` while tuning (each 0..1 how far toward the hue). */
const SR_PEACH = unitHue(1.0, 0.62, 0.45);
const SR_ROSE = unitHue(0.95, 0.5, 0.58);
const SR_MAUVE = unitHue(0.55, 0.38, 0.66);
const SRS = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('srs') ?? '');
  const [a, b, c, d] = q.split(',').map((v) => (v === '' ? Number.NaN : Number(v)));
  const f = (v: number | undefined, dflt: number) => (Number.isFinite(v) ? (v as number) : dflt);
  return [f(a, 0.6), f(b, 0.55), f(c, 0.5), f(d, 0.15)] as const;
})();
const DAWN_BAND_HUE = unitHue(0.05, 0.055, 0.11);
/** Violet at unit brightness, linear light (the render's overhead: ~#6a4a9a). */
const VIOLET_HUE = unitHue(0.141, 0.069, 0.325);

/**
 * The crepuscular rays: strength, reach (1 − cos: 0.1 ≈ 26°), how much a shadow beam darkens, how much a light beam
 * adds of the sun's gold, drift (radians of fan per second). `?rays=a,b,c,d,e` while tuning (s34).
 */
/** s43b: Sunset's cloud cards read the true violet high sky (`?scv=1`); off by default, the owner's pick (R286). */
const SUNSET_VIOLET_TOPS =
  (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('scv')) === '1';

// D73 (owner, s44 review: "these sunrays are awful", every hour, old and new): off; `?rays=2,…` brings them back
const RAYS: number[] = [0, 0.11, 0.25, 0.65, 0.004];
/** Golden's share of the rays' strength, and how much higher they reach there (`?rg=a,b` while tuning, s34). */
const RAYS_GOLDEN: number[] = [1.15, 0.8]; // s40: [0.8, 0] read faint against the render's fan
{
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('rays') ?? '');
  q.split(',').forEach((v, i) => {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n) && i < RAYS.length) RAYS[i] = n;
  });
  const g = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('rg') ?? '');
  g.split(',').forEach((v, i) => {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n) && i < RAYS_GOLDEN.length) RAYS_GOLDEN[i] = n;
  });
}

export interface Sky extends WorldPart {
  /** The sky colour seen along a direction (three.js axes), for reflections in water and wet sand. */
  /** `darkTops` (s43b): Sunset's high sky toward black, not violet (the cloud cards' later reads; `?scv=1` off). */
  colorAt(dir: V3, darkTops?: boolean): V3;
  /** The sky's soft colour at the horizon in the compass direction of `dir`: what distant things fade into. */
  horizonAt(dir: V3): V3;
}

export function createSky(
  u: LightUniforms,
  skies: SkyStore,
  first: Texture,
  /** s43b: the volumetric clouds' noise (`?sky=vol`), null for the cards */
  vol: VolNoise | null = null,
): Sky {
  // each slot its own binding, so the shaders built at a stop (one texture in both) serve the flights (R121)
  const texA = slotTexture(first, 'sky-a');
  const texB = slotTexture(first, 'sky-b');

  // Task 16b (s33; the Sunset render: gold toward the sun along the horizon, violet overhead and away; reference book
  // §light): under a low sun the haze toward it glows gold, a lobe ~40° wide hugging the horizon. In the sky's own
  // colour, so the fog, the water's reflections and the clouds' fade agree with it. Only from the sun, only when low.
  // a factory, built afresh in each branch (s43b: one shared node was first built inside Sunset's violet branch, and
  // every other hour's branch read it unassigned: zero, so Golden's glow, Before dawn's lobe and Sunrise's warm side
  // never pointed at the sun)
  const sunFlat = () => normalize(vec3(u.keyDir.x, 0, u.keyDir.z).add(vec3(0.0001, 0, 0)));
  const glowOn = smoothstep(0.42, 0.04, u.keyDir.y)
    .mul(smoothstep(-0.1, -0.015, u.keyDir.y))
    .mul(float(1).sub(step(0.001, u.moonStrength)))
    .mul(min(u.keyStrength, 1));
  // the rays reach up to Golden's 3.6° sun (s34); the violet stays Sunset's
  const raysOn = glowOn.mul(smoothstep(0.1, 0.05, u.keyDir.y));
  const violetOn = glowOn
    .mul(smoothstep(0.06, 0.03, u.keyDir.y))
    .mul(
      (typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('s34off') ?? '')).includes(
        'sky',
      )
        ? 0
        : 1,
    );
  const keyCol = u.keyColor as unknown as V3;
  const glowHue = () => mix(keyCol.div(dot(keyCol, vec3(0.2126, 0.7152, 0.0722)).max(1e-3)), vec3(1.45, 0.9, 0.3), 0.6);
  /** The sky's colour `c` along `dir`, turned gold and lifted toward a low sun (its own brightness kept as the scale). */
  // Every material's haze reads colorAt, so the glow's maths sits behind a uniform branch: skipped at every hour whose
  // sun is not low and up (s33: the night stops paid +0.3–0.9 ms at low for a glow of 0). Values are passed in, not read
  // through a closure (the Fn body runs when the shader is built; s32 lesson).
  const glowFn = Fn(([c, dir]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(glowOn.greaterThan(0.001), () => {
      const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(0.0001, 0, 0)));
      const across = float(1).sub(dot(flat, sunFlat())); // 0 toward the sun; ~0.13 at 30°
      const lobe = across.div(GLOW[1]).negate().exp().mul(dir.y.max(0).div(GLOW[2]).negate().exp()).mul(glowOn);
      const gold = glowHue().mul(dot(c, vec3(0.2126, 0.7152, 0.0722)));
      out.assign(mix(c, gold, lobe.mul(GLOW[0]).min(1)).mul(lobe.mul(GLOW[0]).mul(0.15).add(1)));
      // Task 16h (s34; the Sunset render: violet overhead and away from the sun; reference book §light: once the sun is
      // on the horizon the high sky is lit only through the long path, its red and blue left, the green taken by ozone).
      // The high sky turns violet at its own brightness, a little deeper; the gold lobe keeps its side. Only a sun on the
      // horizon (Sunset), as the rays. The clouds read this colour, so their tops away from the sun follow.
      // (its own function, violetFn: the haze every material reads per pixel is at the horizon, where it is 0; s34 phone)
    });
    return out;
  });
  // s43b: `darkTops` mixes the high sky toward black instead of violet: what Sunset's cloud cards read from s34 to
  // s43b (a shader bug, R283), which the owner preferred to the true violet ("old sunset is better"). Only the cards'
  // second-on reads take it (cloudCards.ts), so the dome and the first read keep their violet. `?scv=1` the violet.
  const makeVioletFn = (darkTops: boolean) =>
    Fn(([c, dir]: [V3, V3]) => {
      const out = vec3(0).toVar();
      out.assign(c);
      If(violetOn.greaterThan(0.001), () => {
        const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(0.0001, 0, 0)));
        const across = float(1).sub(dot(flat, sunFlat()));
        const lobe = across.div(GLOW[1]).negate().exp().mul(dir.y.max(0).div(GLOW[2]).negate().exp()).mul(glowOn);
        const high = smoothstep(VIOLET[2], VIOLET[3], dir.y)
          .mul(float(1).sub(lobe.mul(GLOW[0]).min(1)))
          .mul(violetOn)
          .mul(VIOLET[0]);
        const lc = dot(c, vec3(0.2126, 0.7152, 0.0722));
        out.assign(mix(c, (darkTops ? vec3(0, 0, 0) : VIOLET_HUE).mul(lc.mul(VIOLET[1])), high));
      });
      // s36 (Task 18; the Dusk render): with the sun under the horizon the sky over the cove goes deep violet while the
      // low sky keeps its brightness. No glow or rays are added (the owner turned the afterglow off); this is his call:
      // `?dv=0` is the sky before. Its own weight (Dusk and its rides).
      If(u.highSky.greaterThan(0.001), () => {
        // the mirror's eye stands under the sea plane: there only DUSK_VIOLET[4] of it (the water unchanged by default)
        const seen = mix(float(DUSK_VIOLET[4]), float(1), step(0, cameraPosition.y));
        const high = smoothstep(DUSK_VIOLET[2], DUSK_VIOLET[3], dir.y).mul(u.highSky).mul(DUSK_VIOLET[0]).mul(seen);
        const lc = dot(out, vec3(0.2126, 0.7152, 0.0722));
        out.assign(mix(out, VIOLET_HUE.mul(lc.mul(DUSK_VIOLET[1])), high));
      });
      return out;
    });
  const violetFn = makeVioletFn(false);
  const violetFnDark = makeVioletFn(!SUNSET_VIOLET_TOPS);
  // s37 (Task 19b; the Blue hour render): with the sun 3° under the horizon the sky low at its azimuth glows white to
  // rose, ~25° wide, fading up into the violet by ~15°; seen through the arch from the stop. Sunset's gold lobe (glowFn)
  // needs a sun above the horizon, so this is its own weight (Blue hour and its rides) behind its own uniform branch:
  // every other hour pays nothing. The key's direction at Blue hour is the set sun's (no moon; sun_az −69°).
  const archGlowFn = Fn(([c, dir, share]: [V3, V3, F]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(u.archGlow.greaterThan(0.001), () => {
      // the mirror's eye stands under the sea plane: there only BGLOW[3] of it
      const seen = mix(float(BGLOW[3]), float(1), step(0, cameraPosition.y));
      const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(0.0001, 0, 0)));
      const aim = blueGlowAim(u.keyDir as unknown as V3);
      // the haze's brightness at the aim: one level for the whole glow, so it peaks where it aims, not where the photo
      // is brightest (two taps, Blue hour only)
      const st = vec2(equirectUV(aim).x, HORIZON_V);
      const haze = mix(
        decode(texA.sample(st).level(float(0)).rgb as unknown as V3),
        decode(texB.sample(st).level(float(0)).rgb as unknown as V3),
        u.skyWeight,
      )
        .mul(u.skyGain)
        .mul(u.skyTint);
      const ref = dot(haze, vec3(0.2126, 0.7152, 0.0722));
      // 1 − cos ≈ angle² / 2: a Gaussian across the compass of BGLOW[1] degrees, and a skirt 2.5× as wide
      const across = float(1).sub(dot(flat, aim)).mul(2);
      const w = (BGLOW[1] * Math.PI) / 180;
      const core = across
        .div(w * w)
        .negate()
        .exp();
      const skirt = across
        .div(6.25 * w * w)
        .negate()
        .exp();
      // the core hugs the horizon (full to 0.9° up, half by ~4°: the opening's low half); the skirt fades by BGLOW[2]
      const coreV = dir.y
        .sub(0.015)
        .max(0)
        .div(BGLOW[2] * 0.35)
        .negate()
        .exp();
      const skirtV = float(1)
        .sub(smoothstep(0, BGLOW[2], dir.y))
        .pow(1.5);
      const k = u.archGlow.mul(seen).mul(share);
      const coreW = core.mul(coreV).mul(k).min(1);
      const skirtW = skirt.mul(skirtV).mul(k).min(1);
      const lc = dot(out, vec3(0.2126, 0.7152, 0.0722));
      // rose first over the wide skirt, a little over the haze's level (never darker than the sky there); then the
      // white-rose core at BGLOW[0] × the haze's level
      out.assign(mix(out, BGLOW_ROSE.mul(lc.max(ref.mul(1 + (BGLOW[0] - 1) * 0.15))), skirtW.mul(0.85)));
      const lr = dot(out, vec3(0.2126, 0.7152, 0.0722));
      out.assign(mix(out, BGLOW_CORE.mul(lr.max(ref.mul(BGLOW[0]))), coreW));
    });
    return out;
  });
  const archGlow = (c: V3, dir: V3, share: number): V3 =>
    BGLOW[0] > 0 && share > 0 ? (archGlowFn(c, dir, float(share)) as unknown as V3) : c;
  const horizonGlow = (c: V3, dir: V3): V3 => glowFn(c, dir) as unknown as V3;
  // s39 (finish plan §3 VII; the Before dawn render): a dark blue-violet cloud bank lies low across the horizon under
  // the bright sky, and the sea under it reads dark. On the dome's own pixels only (§4.6: never in the cards' reads);
  // the mirror reflects the dome, so the sea keeps it. Before dawn and its rides (HourPreset.dawnBank, `?dcl=0` off).
  const dawnBandFn = Fn(([c, dir]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(u.dawnBank.greaterThan(0.001), () => {
      const band = smoothstep(0.13, 0.035, dir.y.abs()).mul(u.dawnBank).mul(0.85);
      const lc = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // above the bank the dawn sky is the brightest thing in the view (the render's mouth is near white)
      const above = smoothstep(0.08, 0.3, dir.y).mul(u.dawnBank);
      // and brightest toward the coming sun (straight out of the cave's mouth): a broad pale lobe
      const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(0.0001, 0, 0)));
      // s49 (s50's ask): a broad cosine falloff; smoothstep(0.55, 0.98) went from full to none over ~45° of azimuth and
      // a wide lens in move 4 saw it as a pink/navy seam down the sky
      const lt = dot(flat, sunFlat()).mul(0.5).add(0.5);
      const lobe = lt.mul(lt).mul(lt).mul(above);
      out.assign(
        mix(mix(c, DAWN_BAND_HUE.mul(lc.mul(0.3)), band), DAWN_WHITE.mul(lc), lobe.mul(0.5)).mul(
          above.mul(0.55).add(lobe.mul(0.5)).add(1),
        ),
      );
    });
    return out;
  });
  // s40 (finish plan §3 IX; the Sunrise render): the sky pink-peach, warmest low toward the sun, mauve overhead; ours a
  // pale grey lilac. Hue only, at the pixel's own brightness (a little darker overhead, lifted low toward the sun); on
  // the dome's own pixels (§4.6), the mirror reflects it. Sunrise and its rides (HourPreset.sunrise, `?srl=0` off).
  const sunriseSkyFn = Fn(([c, dir]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(u.sunrise.greaterThan(0.001), () => {
      const k = u.sunrise;
      const lc = dot(c, vec3(0.2126, 0.7152, 0.0722));
      const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(0.0001, 0, 0)));
      const toward = smoothstep(-0.2, 0.9, dot(flat, sunFlat()));
      const y = dir.y.max(0);
      const low = smoothstep(0.35, 0.0, y);
      const high = smoothstep(0.12, 0.6, y);
      const lowHue = mix(SR_ROSE, SR_PEACH, toward);
      const hue = mix(mix(SR_ROSE, lowHue, low), SR_MAUVE, high);
      const amt = mix(mix(float(SRS[1]), mix(float(SRS[1]), float(SRS[0]), toward), low), float(SRS[2]), high).mul(k);
      const gain = float(1).add(low.mul(toward).mul(SRS[3])).sub(high.mul(0.12)).mul(k).add(float(1).sub(k));
      out.assign(mix(c, hue.mul(lc), amt).mul(gain));
    });
    return out;
  });
  // s36 (Task 18e, "the sky's vertical streaks"): the photos are 8-bit JPEGs, and along the compass the clear sky
  // changes so slowly that it climbs one level per ~8 texels, a staircase whose steps the decode's curve sharpens into
  // vertical lines (worst in Dusk's pale low sky; measured in dusk-clear.jpg: a sawtooth of period 8). The dome's
  // sample is the mean of four taps across SKY_SMOOTH texels along u, a ramp instead of steps. A sub-pixel dither was
  // tried first: the edge smoothing averaged it away. The haze rows (row given) keep one tap.
  const sampleSky = (tex: typeof texA, st: Node<'vec2'>, smooth: boolean): V3 => {
    if (!smooth || SKY_SMOOTH <= 0) return tex.sample(st).level(float(0)).rgb as unknown as V3;
    const du = SKY_SMOOTH / 4 / 2048;
    let acc = tex.sample(st.add(vec2(-1.5 * du, 0))).level(float(0)).rgb as unknown as V3;
    for (const k of [-0.5, 0.5, 1.5])
      acc = acc.add(tex.sample(st.add(vec2(k * du, 0))).level(float(0)).rgb) as unknown as V3;
    return acc.mul(0.25) as unknown as V3;
  };
  // `smooth` only for the dome's own pixels: the clouds read the sky five times a pixel (s36 sweep: +0.1–0.8 ms with
  // the taps everywhere), and their colour differs by under a level.
  const colorAt = (dir: V3, row?: number, smooth = false, darkTops = false): V3 => {
    const st = row === undefined ? equirectUV(dir) : vec2(equirectUV(dir).x, row);
    const dome = row === undefined && smooth;
    const glowed = horizonGlow(
      mix(decode(sampleSky(texA, st, dome)), decode(sampleSky(texB, st, dome)), u.skyWeight)
        .mul(u.skyGain)
        .mul(u.skyTint),
      dir,
    );
    // the horizon row (the haze) is never violet: skip it there; it takes BGLOW[4] of Blue hour's glow (0: none)
    // Blue hour's glow on the dome's own pixels only (s36, the phone: the clouds read the sky five times a pixel over
    // ~6 screens of cards, and the glow's two haze reads there cost a 117–184 ms frame and ~2 fps on III → IV; the
    // cards tint toward the glow by their own branch, 19c). The mirror reflects the dome, so the water keeps it.
    if (row === undefined) {
      const v = (darkTops ? violetFnDark : violetFn)(glowed, dir) as unknown as V3;
      return smooth ? (sunriseSkyFn(dawnBandFn(archGlow(v, dir, 1), dir), dir) as unknown as V3) : v;
    }
    // the haze too at Before dawn (s39): the far sea fades into the bank's dark, not a pale line under it
    return dawnBandFn(archGlow(glowed, dir, BGLOW[4]), dir) as unknown as V3;
  };

  // Far things fade into the sky's soft horizon colour in their compass direction (horizonAt, used as the scene's fog),
  // and the sky below the horizon is that same colour: the far sea and land meet the sky with no line, whatever the
  // hour (M0 look note). The soft colours are painted into each photo's bottom rows when it is decoded (skyHorizon.ts).
  const horizonAt = (d: V3): V3 => colorAt(normalize(vec3(d.x, 0, d.z)), HORIZON_V);
  const dir = normalize(positionWorld.sub(cameraPosition));
  let col = mix(colorAt(dir, undefined, true), horizonAt(dir), smoothstep(0.0, -0.025, dir.y));

  // The sun's disc, only while the key light is the sun (at night the key is the moon, drawn below), and not while the
  // key swings from one light to another (M8.5 #3b: a false sun crossed Blue hour → Night's sky, mirrored as a blob).
  const isSun = float(1).sub(step(0.001, u.moonStrength));
  const sunDisc = smoothstep(0.999984, 0.999994, dot(dir, u.keyDir))
    .mul(40.0)
    .mul(min(u.keyStrength, 1))
    .mul(isSun)
    .mul(u.road);
  col = col.add(u.keyColor.mul(sunDisc));
  // The sun's aureole (Task 16b, s33; the Sunset render's hot gold bloom; reference book §light: forward scattering by
  // haze, a bright core ~2° and a wide skirt ~10°, strongest when the sun is low and its light crosses the most air).
  // The clear-sky copies (R235) blurred the photos' own aureole away; this puts it back, the sun's colour, not white.
  const cosSun = max(dot(dir, u.keyDir), 0);
  const low = smoothstep(0.45, 0.02, u.keyDir.y);
  const aureole = cosSun
    .pow(2000)
    .mul(AUR[0])
    .add(cosSun.pow(180).mul(AUR[1]))
    .add(cosSun.pow(18).mul(AUR[2]))
    .mul(min(u.keyStrength, 1))
    .mul(isSun)
    .mul(u.road)
    .mul(low)
    .mul(smoothstep(-0.04, 0.01, dir.y));
  col = col.add(u.keyColor.mul(aureole));
  if (GSUN[0] > 0 || GSUN[1] > 0) {
    const gs = cosSun
      .pow(9000)
      .mul(GSUN[0])
      .add(cosSun.pow(700).mul(GSUN[1]))
      .mul(u.grade)
      .mul(isSun)
      .mul(u.road)
      .mul(smoothstep(-0.02, 0.01, dir.y));
    col = col.add(mix(u.keyColor, vec3(1, 0.95, 0.85), 0.6).mul(gs));
  }
  // s49 (s50's ask; the Sunrise render): Sunrise's sun was a pale dot in a pale sky. A warm disc with a hot core, a
  // peach bloom ~4° and a wide warm lobe ~20° that tints the sky (and the clouds' fade) toward it. Sunrise's own
  // weight, its own uniform branch (no other hour pays). `?srsun=core,bloom,lobe` while tuning.
  const SR_SUN = (() => {
    const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('srsun') ?? '');
    const v = q.split(',').map(Number);
    // s50 (owner: "the sun is still a pale bloom, not a sunrise"; the Sunrise render): the sky was near white round the
    // sun after ACES, so no bloom could show. The dome at half its light (Sunrise only), a deep-gold lobe ~25° wide and a
    // ~8° gold ring: gold toward the sun, mauve away, the disc reads. `?srsun=core,bloom,lobe,deep,lobePow,ring,gain`;
    // `?srsun=6,0.8,0.5,0,14,0,1` the look before
    return [0, 1, 2, 3, 4, 5, 6].map((i, k) =>
      Number.isFinite(v[i]) && q !== '' && v[i] !== undefined && q.split(',')[i] !== ''
        ? (v[i] as number)
        : ([14, 2, 1, 1, 6, 0.5, 0.5][k] as number),
    );
  })();
  const sunriseSunFn = Fn(([c, d]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(u.sunrise.greaterThan(0.001), () => {
      const cs = max(dot(d, u.keyDir as unknown as V3), 0);
      // fresh nodes only in this branch (s43b's trap: a node first built inside one branch reads as zero elsewhere)
      const sunOnly = float(1).sub(step(0.001, u.moonStrength as unknown as F));
      const k = u.sunrise
        .mul(u.road)
        .mul(sunOnly)
        .mul(smoothstep(-0.02, 0.01, d.y));
      // s50: the dome's light at Sunrise (the sun needs a darker sky to stand out)
      out.assign(out.mul(mix(float(1), float(SR_SUN[6] as number), u.sunrise)));
      const l = dot(out, vec3(0.2126, 0.7152, 0.0722));
      // the lobe: the sky's own brightness, turned peach and lifted toward the sun
      const lobe = cs
        .pow(SR_SUN[4] as number)
        .mul(SR_SUN[2])
        .mul(k);
      const tint = mix(vec3(1.0, 0.7, 0.5), vec3(1.0, 0.52, 0.2), SR_SUN[3] as number);
      out.assign(mix(out, tint.mul(l.mul(1.25)), lobe.min(0.85)));
    });
    return out;
  });
  col = sunriseSunFn(col, dir) as unknown as V3;
  // the disc and bloom go on after the high sheet (below): the sun shines through thin high cloud
  const sunriseBloomFn = Fn(([c, d]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    If(u.sunrise.greaterThan(0.001), () => {
      const cs = max(dot(d, u.keyDir as unknown as V3), 0);
      const sunOnly = float(1).sub(step(0.001, u.moonStrength as unknown as F));
      const k = u.sunrise
        .mul(u.road)
        .mul(sunOnly)
        .mul(smoothstep(-0.02, 0.01, d.y));
      const bloom = cs
        .pow(12000)
        .mul(SR_SUN[0])
        .add(cs.pow(700).mul(SR_SUN[1]))
        .add(cs.pow(90).mul(SR_SUN[5] as number));
      out.addAssign(vec3(1.0, 0.56, 0.3).mul(bloom).mul(k));
    });
    return out;
  });

  // Crepuscular rays (Task 16g, s34; reference book §light): a low sun behind cloud past the horizon throws a fan of
  // light and shadow beams across the hazy sky, radiating from the sun, strongest 3-30° from it, gone by ~60°. Each beam
  // is a direction around the sun (its polar angle), so the fan is a sum of whole-number sines of that angle (no seam),
  // drifting slowly as the far clouds do. Light beams take the sun's gold, shadow beams only darken. Drawn on the dome
  // alone, so the sea's mirror shows them and nothing else pays; behind the glow's uniform branch.
  const raysFn = Fn(([c, d]: [V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(c);
    // only pixels in the low cone round the sun pay for the angle and the sines (s34 phone: II -> III)
    const inCone = raysOn
      .greaterThan(0.001)
      .and(dot(d, u.keyDir as unknown as V3).greaterThan(1 - 6 * RAYS[1]))
      .and(d.y.lessThan(0.42))
      .and(d.y.greaterThan(-0.005));
    If(inCone, () => {
      const s = normalize(u.keyDir as unknown as V3);
      const up = normalize(
        vec3(0, 1, 0)
          .sub(s.mul(s.y))
          .add(vec3(0, 0.0001, 0)),
      );
      const right = s.cross(up);
      const around = atan(dot(d, right), dot(d, up));
      const drift = time.mul(RAYS[4]);
      const beam = sin(around.mul(11).add(drift))
        .add(sin(around.mul(23).sub(drift.mul(1.7)).add(1.3)).mul(0.7))
        .add(sin(around.mul(41).add(drift.mul(0.6)).add(4.1)).mul(0.45))
        .add(sin(around.mul(67).add(2.6)).mul(0.3));
      // a few distinct beams of uneven width with wide gaps, not a regular sunburst: only the sum's tops are light beams,
      // only its troughs shadow; most of the fan is the sky as it was
      const lit = smoothstep(0.7, 1.9, beam)
        .sub(smoothstep(-0.9, -2.0, beam).mul(0.8))
        .add(0.5);
      const x = float(1).sub(dot(d, s)); // 1 − cos of the angle to the sun
      const reach = smoothstep(0.0012, 0.008, x)
        .mul(x.div(RAYS[1]).negate().exp())
        .mul(smoothstep(-0.005, 0.05, d.y))
        // the beams live in the low haze: gone by ~25 deg up (looking up, they read as searchlights; s34)
        .mul(smoothstep(0.42, 0.12, d.y))
        .mul(glowOn)
        // full for a sun on the horizon (Sunset 1°); Golden's 3.6° sun takes its own share (s34: at Sunset's strength
        // the fan read as a hard white sunburst there; the Golden render's rays are softer and reach higher)
        .mul(mix(float(RAYS_GOLDEN[0]), float(1), smoothstep(0.06, 0.03, s.y)))
        .mul(
          float(1).add(
            smoothstep(0.035, 0.06, s.y)
              .mul(RAYS_GOLDEN[1])
              .mul(smoothstep(0.42, 0.12, d.y).oneMinus()),
          ),
        );
      const k = reach.mul(RAYS[0]);
      const gold = glowHue().mul(dot(c, vec3(0.2126, 0.7152, 0.0722)));
      // lit: 0.5 the sky as it was, up to 1.5 a light beam, down to −0.3 a shadow one
      out.assign(
        c
          .mul(float(1).sub(k.mul(RAYS[2]).mul(float(0.5).sub(lit).max(0))))
          .add(gold.mul(k.mul(RAYS[3]).mul(lit.sub(0.5).max(0)))),
      );
    });
    return out;
  });
  if (RAYS[0] > 0) col = raysFn(col, dir) as unknown as V3;

  // The moon (owner night-sky-and-moon 3, 4, 5, 8): a small sharp disc, lit as a crescent by its phase, the dark part
  // faintly grey (earthshine), a soft halo that lights the sky and cloud beside it. Tested on squared angles
  // (light.ts moonCover): WGSL's cos is only good to ~5e-4, which erased the disc before (s07 bug).
  const radius = u.moonSize.mul(Math.PI / 360).max(MIN_MOON_RADIUS); // size 0: no NaN at the zenith (final review M12)
  const r2a = radius.mul(0.95).pow(2);
  const r2b = radius.mul(1.05).pow(2);
  const toMoon = float(1).sub(dot(dir, u.moonDir)).mul(2);
  const disc = float(1).sub(smoothstep(r2a, r2b, toMoon));
  const moonDark = float(1).sub(smoothstep(r2a, r2b, float(1).sub(dot(dir, u.moonShadowDir)).mul(2)));
  const moonLitPart = disc.mul(float(1).sub(moonDark));
  const earthshine = disc.mul(moonDark).mul(0.035);
  // s49 (s50's ask; owner night-sky 3): a crescent's halo is small and faint; the old e-fold of 4 radii (~3°) with the
  // bloom read as a full moon's glow. Now 1.8 radii, and weaker the thinner the crescent.
  const halo = toMoon.max(0).sqrt().div(radius.mul(1.8)).negate().exp().mul(u.moonLit.mul(0.8).add(0.2)).mul(0.16);
  col = col.add(vec3(1.0, 0.98, 0.94).mul(moonLitPart.add(earthshine)).mul(u.moonStrength).mul(0.1));
  col = col.add(vec3(0.75, 0.82, 1.0).mul(halo).mul(u.moonStrength).mul(0.1));

  // Stars (plan M4 Task 2; reference book §1; research/m4-blue-hour-references.md; owner night-sky-and-moon 1, 2, 7).
  // One candidate star per cell of a fine grid on the sky. Each has a magnitude from its hash, drawn so every step
  // fainter holds about 2.7× more stars, and it shows only where it outshines the sky behind it. So the brightest come
  // out first, the dark side of a twilight sky fills before the glow, and Night's dark sky holds a dense field, with no
  // per-hour count. Size grows with brightness and is never under a pixel (a smaller star crawls as the camera moves).
  // Colour by temperature: most white to pale orange, a few blue-white. Twinkle is stronger near the horizon.
  // Only an hour with stars pays for them (s17: the field cost ~1 ms at mid on this laptop at every stop): a uniform
  // branch, so the derivative inside stays in uniform control flow.
  // the sky the stars must outshine, fixed here: the Fn body runs when the shader is built, when `col` already holds the
  // clouds drawn over the stars (s32: read through the closure, the whole cloud layer was built inside the stars' If)
  const skyBehindStars = col;
  const starField = Fn(() => {
    const stars = vec3(0).toVar();
    If(u.stars.greaterThan(0.01), () => {
      const p = dir.mul(330.0);
      const cell = floor(p);
      const centre = vec3(hash3(cell), hash3(cell.add(17.0)), hash3(cell.add(31.0)))
        .sub(0.5)
        .mul(0.6);
      const cellsPerPx = fwidth(p).length().max(1e-4);
      const dPx = length(fract(p).sub(0.5).sub(centre)).div(cellsPerPx);
      // flux relative to the faintest star a cell can hold: N(< m) ∝ 10^(0.43 m) → flux = u^(−0.4 / 0.43)
      const flux = hash3(cell.add(5.0)).max(1e-4).pow(-0.93).min(600.0);
      const skyLum = dot(skyBehindStars, vec3(0.2126, 0.7152, 0.0722)).max(0.0015);
      // near the horizon a star looks through more air: up to two magnitudes dimmer (×0.16)
      const air = mix(float(0.16), float(1), smoothstep(0.0, 0.25, dir.y)).mul(smoothstep(-0.01, 0.03, dir.y));
      const seen = flux.mul(air).mul(max(u.stars, 0)).mul(0.0002);
      const shows = smoothstep(1.0, 3.0, seen.div(skyLum));
      const rPx = flux.log().mul(0.22).add(0.6).clamp(0.6, 2.2);
      const point = exp(dPx.div(rPx).pow(2).negate());
      const twinkleAmp = mix(float(0.3), float(0.04), smoothstep(0.02, 0.5, dir.y));
      const twinkle = sin(time.mul(hash3(cell.add(23.0)).mul(9.0).add(5.0)).add(hash3(cell.add(29.0)).mul(6.283)))
        .mul(twinkleAmp)
        .add(1);
      const temp = smoothstep(0.08, 0.98, hash3(cell.add(41.0)));
      const starCol = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.8, 0.6), temp);
      const glow = seen.sqrt().mul(0.2).min(1.6);
      stars.assign(starCol.mul(point.mul(shows).mul(glow).mul(twinkle)));
    });
    return stars;
  });
  col = col.add(starField());
  // s43b: the volumetric clouds over everything above (sun, moon, stars), `?sky=vol`
  const vc = vol
    ? createVolClouds(
        vol,
        {
          keyDir: u.keyDir as unknown as Node<'vec3'>,
          keyColor: u.keyColor as unknown as Node<'vec3'>,
          keyStrength: u.keyStrength as unknown as Node<'float'>,
          moonStrength: u.moonStrength as unknown as Node<'float'>,
        },
        highSheetScale(),
      )
    : null;
  if (vc) col = vc.apply(col, dir, colorAt(normalize(vec3(0.02, 1, 0.01))), horizonAt(dir));
  col = sunriseBloomFn(col, dir) as unknown as V3;

  // the clouds (Task 12, s32) are their own part (cloudCards.ts): cards in the world, drawn over this dome

  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  material.name = 'sky.material';
  material.colorNode = col;
  const mesh = new Mesh(new SphereGeometry(12000, 64, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;

  return {
    object: mesh,
    colorAt: (dir: V3, darkTops?: boolean) => colorAt(dir, undefined, false, darkTops),
    horizonAt,
    update(f) {
      skies.update(f.state);
      texA.value = skies.get(f.state.a);
      texB.value = skies.get(f.state.b);
      mesh.position.set(...f.pose.position);
      vc?.update(f.state, f.dtS);
    },
    setTier() {},
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
