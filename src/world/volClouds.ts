import {
  Break,
  cameraPosition,
  clamp,
  dot,
  exp,
  Fn,
  float,
  If,
  Loop,
  mix,
  normalize,
  screenCoordinate,
  smoothstep,
  sqrt,
  step,
  texture,
  texture3D,
  time,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import {
  ClampToEdgeWrapping,
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Node,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three/webgpu';
import { sunDir } from '../journey/hours';
import type { StopId } from '../journey/types';
import { STOP_IDS, toThree } from '../journey/types';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/**
 * Volumetric clouds (s43b, rebuilt s44; owner: "the best look you can create - like 100% without any care for
 * performance", after "cloud looks like water painted blobs"). Raymarched in the sky dome (so the sea's mirror shows
 * them), over a curved earth, in two layers as the renders' skies have them:
 *  - low (1.2–3.2 km): cumulus or stratocumulus (a per-hour type), shaped by baked Perlin-Worley/Worley noise (Horizon
 *    Zero Dawn's Nubis, Schneider 2015/2017; tools/world/cloud_noise.py);
 *  - high (5.8–6.8 km): altocumulus cells (Blue hour's mackerel sky) or cirrus streaks (Dusk, Before dawn, Sunrise),
 *    from a 2D weather texture read stretched along the wind.
 * Lit by the real sun (or the moon at Night/Midnight) through the atmosphere: a transmittance table (Rayleigh, Mie,
 * ozone over a curved earth, Bruneton 2008/Hillaire 2020) gives each cloud point the sun's colour where it is, so after
 * sunset the high cloud is still lit pink while the low lies in the earth's shadow, lit by the sky alone. Beer-Powder, a
 * two-lobe phase and multiple-scattering octaves (Wrenninge 2013), an energy-conserving step (Hillaire 2016).
 * Behind `?sky=vol` while it is judged; the cards stay the default until the owner picks.
 * `?vcl=light,ambient,density,cover` scales the look while tuning (each × its default).
 * `?vcx=lowCover,lowType,highCover,streak,gain,el,lowFar,sat` overrides the hour's own values (blank keeps one).
 */
export const volCloudsOn = (search = typeof location === 'undefined' ? '' : location.search): boolean =>
  new URLSearchParams(search).get('sky') === 'vol';

const QS = typeof location === 'undefined' ? new URLSearchParams('') : new URLSearchParams(location.search);
/** where, into a sheetless hour, the sheet is gone (hour weight): s49, 0.22 left orange-lit cells on the night sky a
 * quarter into move 3 (the sky darkens faster than the hour weight turns) */
const SFO = 0.08;
const nums = (key: string, n: number): number[] => {
  const v = (QS.get(key) ?? '').split(',').map((x) => (x === '' ? Number.NaN : Number(x)));
  return Array.from({ length: n }, (_, i) => v[i] ?? Number.NaN);
};
/**
 * s49 (D80, "cloud need improvement"): the high sheet alone (by default since s49; `?hs=0` the cards alone as before, a number scales its cover) over the cloud
 * cards: the fine altocumulus cells and cirrus streaks every render's sky has and the cards cannot make. No low layer,
 * no ray march: one sheet per sky pixel, its 1 MB weather texture only.
 */
export const highSheetScale = (search = typeof location === 'undefined' ? '' : location.search): number => {
  const v = new URLSearchParams(search).get('hs');
  if (v === null || v === '') return 1;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const VCL = nums('vcl', 4).map((v) => (Number.isFinite(v) ? v : 1));
const VCX = nums('vcx', 8);

/** Each hour's sky of cloud, read off its render (out3) and the owner's references. */
interface CloudHour {
  /** the light on the clouds: elevation and azimuth in degrees (coast.py's frame), the sun's or (moon) the moon's */
  el: number;
  az: number;
  moon?: boolean;
  /** × the light: the hour's sky is brighter or darker (hdri_gain), and this matches the clouds to it */
  gain: number;
  /** 0..1 of the sky the low layer covers; 0 cumulus … 1 a flat stratocumulus sheet */
  low: number;
  /** the low layer's cover far out (15–40 km: a bank on the horizon) */
  lowFar: number;
  lowType: number;
  /** 0..1 of the sky the high layer covers; 0 altocumulus cells … 1 cirrus streaks */
  high: number;
  streak: number;
  /** 0..1: how much of the air's colour the sunlight on the clouds keeps (1 the physical; less toward its brightness) */
  sat: number;
}

const HOURS: Record<StopId, CloudHour> = {
  // a dark bank low by the sun, small cumulus, streaks high (render: violet bank left of the sun, rays, clear above)
  golden: { el: 3.6, az: -33, gain: 9, low: 0.08, lowFar: 0.95, lowType: 0.85, high: 0.5, streak: 0.7, sat: 0.85 },
  // broken stratocumulus lit gold from under, violet tops; altocumulus high
  sunset: { el: 1, az: -40, gain: 9, low: 0.16, lowFar: 0.8, lowType: 0.8, high: 0.65, streak: 0.4, sat: 0.85 },
  // pink streaks high, violet clumps low on the horizon
  dusk: { el: -2, az: -62, gain: 7, low: 0.08, lowFar: 0.75, lowType: 0.9, high: 0.65, streak: 0.8, sat: 0.7 },
  // the mackerel sky: altocumulus cells overhead, lit rose toward the glow, violet away
  bluehour: { el: -2.5, az: -69, gain: 4, low: 0.05, lowFar: 0.55, lowType: 0.95, high: 0.78, streak: 0.15, sat: 0.55 },
  // clear for the aurora (renders), a trace of high cloud
  night: { el: 22, az: 140, moon: true, gain: 0.6, low: 0.0, lowFar: 0, lowType: 0.5, high: 0.0, streak: 0.8, sat: 1 },
  midnight: {
    el: 7,
    az: -82,
    moon: true,
    gain: 0.8,
    low: 0.0,
    lowFar: 0,
    lowType: 0.5,
    high: 0.0,
    streak: 0.8,
    sat: 1,
  },
  // pale stratus bands seen through the cave mouth
  beforedawn: { el: -2.5, az: -12, gain: 4, low: 0.12, lowFar: 0.7, lowType: 1, high: 0.66, streak: 0.9, sat: 0.5 },
  // broken altocumulus, rose on the sun's side
  firstlight: { el: -0.8, az: -28, gain: 6, low: 0.1, lowFar: 0.6, lowType: 0.9, high: 0.7, streak: 0.45, sat: 0.6 },
  // pink stratiform streaks over a clear far sea
  sunrise: { el: 3, az: 50, gain: 8, low: 0.06, lowFar: 0.6, lowType: 0.95, high: 0.68, streak: 0.8, sat: 0.7 },
};

/**
 * s49: each hour's high sheet when it is drawn alone over the cards (`?hs=`): cover (× the hour's `high`), streak
 * (0 cells … 1 streaks), and × the light, the sky's light and the density (softer, less white sheets where the cards'
 * own clouds are near). Read off the renders: Sunset's dappled sky lit gold toward the sun, Blue hour's mackerel sky.
 */
interface SheetHour {
  cover: number;
  streak: number;
  light: number;
  amb: number;
  dens: number;
  /** the sunlight's colour kept (× the hour's own `sat`, capped at 1) */
  sat?: number;
}
const SHEET: Record<StopId, SheetHour> = {
  golden: { cover: 0.7, streak: 0.25, light: 0.6, amb: 1, dens: 0.85 },
  sunset: { cover: 1.6, streak: 0.4, light: 0.42, amb: 1.15, dens: 0.9 },
  dusk: { cover: 1.3, streak: 0.6, light: 0.6, amb: 1.1, dens: 0.9 },
  bluehour: { cover: 1.4, streak: 0.15, light: 1, amb: 1, dens: 1 },
  night: { cover: 0, streak: 0.8, light: 1, amb: 1, dens: 1 },
  midnight: { cover: 0, streak: 0.8, light: 1, amb: 1, dens: 1 },
  beforedawn: { cover: 0, streak: 0.9, light: 1, amb: 1, dens: 1 },
  firstlight: { cover: 0, streak: 0.45, light: 1, amb: 1, dens: 1 },
  sunrise: { cover: 1.0, streak: 0.45, light: 0.7, amb: 1.1, dens: 0.9, sat: 1.45 },
};
const VCD = Number(QS.get('vcd') ?? 0);
const EARTH_R = 6_360_000;
const ATMOS_R = 6_460_000;
/** the far bank's share behind the eye relative to toward the sun */
const BANK_BEHIND = 0.45;
/** multiple scattering: each octave this share as absorbed (lower: more light through thick cloud) */
const VMS = Number(QS.get('vms') || 0.55);
/** where the far bank begins and is full (horizontal metres from the eye) */
const BANK_NEAR = Number(QS.get('vbk')?.split(',')[0] || 4000);
const BANK_FAR = Number(QS.get('vbk')?.split(',')[1] || 18000);
const LOW_BASE = 1200;
const LOW_TOP = 3200;
/** the high sheet's altitude, and its optical depth seen straight up at full density */
const HIGH_ALT = 7600;
const HIGH_TAU = 0.9;
const STEPS = 128;
const LIGHT_STEPS = 6;
/** extinction per metre at density 1 */
const SIGMA = 0.03;
const HIGH_SIGMA = 0.012;

/** the transmittance table: altitude 0..LUT_ALT m (rows) × the light's zenith cosine (columns, packed near 0) */
const LUT_W = 256;
const LUT_H = 64;
const LUT_ALT = 12000;
const MU_MIN = -0.12;

/**
 * Pure: how much of the light (RGB) gets through the air from a point `alt` m up toward a light whose zenith cosine is
 * `mu`: Rayleigh (8 km scale height), Mie for a hazy coast (1.2 km) and ozone (a tent at 25 km); 0 where the earth is
 * in the way, softened over the last 2 km of air (refraction and the sun's disc).
 */
export function transmittance(alt: number, mu: number): [number, number, number] {
  const r = EARTH_R + alt;
  const y0 = r * mu;
  const x0 = r * Math.sqrt(Math.max(0, 1 - mu * mu));
  // how close the light's ray comes to the earth's centre, if it heads down
  const minAlt = mu < 0 ? x0 - EARTH_R : alt;
  const shadow = Math.min(1, Math.max(0, (minAlt + 2000) / 2000));
  if (shadow <= 0) return [0, 0, 0];
  const tExit = -y0 + Math.sqrt(y0 * y0 - (r * r - ATMOS_R * ATMOS_R));
  const N = 240;
  const dt = tExit / N;
  let rr = 0;
  let mm = 0;
  let oo = 0;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * dt;
    const x = x0;
    const y = y0 + t;
    // the point on the ray, in the plane holding the earth's centre: (x0, y0 + t) from the centre
    const h = Math.max(0, Math.hypot(x, y) - EARTH_R);
    rr += Math.exp(-h / 8000) * dt;
    mm += Math.exp(-h / 1200) * dt;
    oo += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * dt;
  }
  const R = [5.802e-6, 13.558e-6, 33.1e-6];
  const M = 12e-6;
  const O = [0.65e-6, 1.881e-6, 0.085e-6];
  return [0, 1, 2].map((c) => Math.exp(-(R[c] * rr + M * mm + O[c] * oo)) * shadow) as [number, number, number];
}

function transmittanceTexture(): DataTexture {
  const data = new Uint16Array(LUT_W * LUT_H * 4);
  for (let j = 0; j < LUT_H; j++) {
    const alt = (j / (LUT_H - 1)) * LUT_ALT;
    for (let i = 0; i < LUT_W; i++) {
      const x = i / (LUT_W - 1);
      const mu = MU_MIN + x * x * (1 - MU_MIN);
      const t = transmittance(alt, mu);
      const k = (j * LUT_W + i) * 4;
      data[k] = DataUtils.toHalfFloat(t[0]);
      data[k + 1] = DataUtils.toHalfFloat(t[1]);
      data[k + 2] = DataUtils.toHalfFloat(t[2]);
      data[k + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const tex = new DataTexture(data, LUT_W, LUT_H, RGBAFormat, HalfFloatType);
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

async function load3D(url: string, n: number): Promise<Data3DTexture> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const data = new Uint8Array(await res.arrayBuffer());
  const t = new Data3DTexture(data, n, n, n);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

async function load2D(url: string, n: number): Promise<DataTexture> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const t = new DataTexture(new Uint8Array(await res.arrayBuffer()), n, n, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  // mips: the high sheet reads the level a pixel's footprint needs (far cells would shimmer)
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export interface VolNoise {
  /** null with the high sheet alone (`?hs=`) */
  shape: Data3DTexture | null;
  detail: Data3DTexture | null;
  weather: DataTexture;
}

export async function loadVolNoise(base = './world/clouds/'): Promise<VolNoise> {
  const [shape, detail, weather] = await Promise.all([
    load3D(`${base}shape.bin`, 128),
    load3D(`${base}detail.bin`, 32),
    load2D(`${base}weather.bin`, 512),
  ]);
  return { shape, detail, weather };
}

/** s49: the high sheet's texture only (`?hs=`), 1 MB */
export async function loadVolHigh(base = './world/clouds/'): Promise<VolNoise> {
  return { shape: null, detail: null, weather: await load2D(`${base}weather.bin`, 512) };
}

export interface VolLight {
  keyDir: Node<'vec3'>;
  keyColor: Node<'vec3'>;
  keyStrength: Node<'float'>;
  /** > 0 when the key is the moon */
  moonStrength: Node<'float'>;
}

export interface VolClouds {
  /** The sky colour `col` along `dir` with the clouds in front of it; `zenith` the sky straight up (the ambient). */
  apply(col: V3, dir: V3, zenith: V3, horizon: V3): V3;
  update(state: { a: number; b: number; hourWeight: number }, dtS: number): void;
}

const pick = (v: number, d: number) => (Number.isFinite(v) ? v : d);
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function createVolClouds(noise: VolNoise, _light: VolLight, highScale = 0): VolClouds {
  const highOnly = highScale > 0 || !noise.shape || !noise.detail;
  const shapeTex = noise.shape as Data3DTexture;
  const detailTex = noise.detail as Data3DTexture;
  const lut = transmittanceTexture();
  const lowCover = uniform(0.3);
  const lowFar = uniform(0.5);
  const lowType = uniform(0.5);
  const highCover = uniform(0.4);
  const streak = uniform(0.5);
  const gain = uniform(8);
  const sat = uniform(1);
  /** s49: the hour's × light, × sky light, × density (the high sheet alone; 1 with the full volumetric sky) */
  const kLight = uniform(1);
  const kAmb = uniform(1);
  const kDens = uniform(1);
  /** the light on the clouds (three.js axes), its colour above the air (the moon's bluer) */
  const lightDir = uniform(new Vector3(0, 0.1, -1));
  const lightTint = uniform(new Vector3(1, 1, 1));
  const wind = uniform(new Vector2(0, 0));

  const hg = (cosT: F, g: number): F => {
    const gg = float(g);
    const d = float(1).add(gg.mul(gg)).sub(gg.mul(cosT).mul(2)).max(1e-4);
    return float(1)
      .sub(gg.mul(gg))
      .div(d.mul(sqrt(d)).mul(4 * Math.PI)) as F;
  };

  /** the sun's colour reaching a point (world, metres) through the air: the table read at its altitude and angle */
  const sunAt = (p: V3): V3 => {
    const e = vec3(p.x, p.y.add(EARTH_R), p.z);
    const alt = e.length().sub(EARTH_R);
    const mu = dot(normalize(e), normalize(lightDir));
    const x = sqrt(
      mu
        .sub(MU_MIN)
        .div(1 - MU_MIN)
        .max(0),
    );
    const uv = vec2(
      x.mul((LUT_W - 1) / LUT_W).add(0.5 / LUT_W),
      alt
        .div(LUT_ALT)
        .clamp(0, 1)
        .mul((LUT_H - 1) / LUT_H)
        .add(0.5 / LUT_H),
    );
    return texture(lut, uv).level(float(0)).rgb as unknown as V3;
  };
  const altOf = (p: V3): F => vec3(p.x, p.y.add(EARTH_R), p.z).length().sub(EARTH_R) as F;

  /** Low layer density at a world point of height share `h` (0 base … 1 top); fresh nodes each call. */
  const lowDensity = (p: V3, h: F, detailed: boolean): F => {
    const q = vec3(p.x.add(wind.x), p.y, p.z.add(wind.y));
    // where the clouds are (Nubis: the coverage decides, the noise only erodes): the weather map's fbm over a 17 km
    // tile (clumps of 1–4 km) with two slower fields of other periods (61 km, 29 km) so no repeat or grid shows
    const m1 = texture(noise.weather, vec2(q.x, q.z).div(17000)).level(float(0)).r;
    const m2 = texture(noise.weather, vec2(q.x, q.z).div(61000).add(0.37)).level(float(0)).r;
    const m3 = texture3D(shapeTex, vec3(q.x.div(29000), 0.61, q.z.div(29000))).level(float(0)).g;
    const field = m1.mul(0.6).add(m2.mul(0.25)).add(m3.mul(0.15));
    const reach = vec2(p.x.sub(cameraPosition.x), p.z.sub(cameraPosition.z)).length();
    // the far bank lies thickest toward the sun's bearing (the renders' dark bank across a low sun), thinner behind
    const flat = vec2(p.x.sub(cameraPosition.x), p.z.sub(cameraPosition.z)).div(reach.max(1));
    const sunFlat = normalize(vec2(lightDir.x, lightDir.z).add(vec2(1e-4, 0)));
    const toSun = smoothstep(-0.3, 0.9, dot(flat, sunFlat));
    const far = float(lowFar).mul(mix(float(BANK_BEHIND), float(1), toSun));
    const cov = mix(float(lowCover), far, smoothstep(BANK_NEAR, BANK_FAR, reach)).mul(VCL[3]);
    const lo = float(0.86).sub(cov.mul(0.62));
    const coverage = smoothstep(lo, lo.add(0.22), field).mul(step(0.001, cov));
    const s = texture3D(shapeTex, q.div(4800)).level(float(0)) as unknown as Node<'vec4'>;
    const fbm = s.g.mul(0.625).add(s.b.mul(0.25)).add(s.a.mul(0.125));
    // Perlin-Worley eroded by the Worley fbm, stretched from its 0.6–1 range to 0–1
    const pw = clamp(s.r.sub(fbm.sub(1)).div(float(2).sub(fbm)), 0, 1);
    const bn = clamp(pw.sub(0.6).div(0.4), 0, 1);
    // cumulus: the bigger the clump, the taller (tops rounded); stratocumulus: the lower 35 %, flat-topped
    const topCu = coverage.mul(0.65).add(0.3);
    const top = mix(topCu, float(0.35), lowType);
    const grad = smoothstep(0.0, 0.06, h).mul(smoothstep(top, top.mul(0.55), h));
    // remap(shape × height, 1 − coverage, 1) × coverage
    let d = clamp(bn.mul(grad).sub(float(1).sub(coverage)).div(coverage.max(1e-3)), 0, 1).mul(coverage) as F;
    if (detailed) {
      const dd = texture3D(detailTex, q.div(560).add(vec3(0, time.mul(0.002), 0))).level(
        float(0),
      ) as unknown as Node<'vec4'>;
      const df = dd.r.mul(0.625).add(dd.g.mul(0.25)).add(dd.b.mul(0.125));
      // wispy at the base, billowed (cauliflower) at the top
      const dm = mix(df, float(1).sub(df), smoothstep(0.0, 0.3, h)).mul(0.35);
      d = clamp(d.sub(dm).div(float(1).sub(dm)), 0, 1) as F;
    }
    return d.mul(VCL[2] * 4.0) as F;
  };

  /**
   * The high layer as a thin sheet (a 2D field at HIGH_ALT): altocumulus cells or cirrus streaks; 0..1. A slab of it
   * marched at grazing angles smeared into curtains; a sheet stays crisp at any distance. `lod` the mip to read.
   */
  const highField = (x: F, z: F, lod: F): F => {
    const cov = texture(noise.weather, vec2(x, z).div(47000).add(vec2(0.31, 0.77))).level(lod.sub(3).max(0)).r;
    const c = clamp(float(highCover).mul(VCL[3]).mul(cov.mul(1.6).add(0.2)), 0, 1);
    // streaks along the wind (30° off the x axis), bent by a slow warp as cirrus fans
    const ca = Math.cos(0.52);
    const sa = Math.sin(0.52);
    const u = x.mul(ca).add(z.mul(sa));
    const v = z.mul(ca).sub(x.mul(sa));
    const warp = cov.sub(0.5).mul(2200);
    const st = texture(noise.weather, vec2(u.div(34000), v.add(warp).div(4600))).level(lod.sub(1).max(0)).g;
    const st2 = texture(noise.weather, vec2(u.div(12000), v.add(warp).div(1800)).add(0.5)).level(lod).g;
    const streaks = st.mul(0.75).add(st2.mul(0.25));
    // cells: inverted Worley (rounded puffs ~200 m) lined up across the wind, broken by a finer Worley
    const cl = texture(noise.weather, vec2(u.div(8200), v.div(6100))).level(lod.sub(0.6).max(0)).b;
    const cl2 = texture(noise.weather, vec2(u.div(3900), v.div(3100)).add(0.29)).level(lod).b;
    const fine = texture(noise.weather, vec2(x, z).div(4100)).level(lod).a;
    // big cells and small ones together, gathered into patches by the mid fbm (real altocumulus: rafts and gaps)
    const patch = texture(noise.weather, vec2(x, z).div(19000)).level(lod.sub(2).max(0)).g;
    const cells = cl.mul(0.55).add(cl2.mul(0.3)).add(fine.mul(0.2)).add(patch.sub(0.5).mul(0.5));
    // far away the fine terms average out (their mip means), so they fade toward those means rather than flicker
    const fade = smoothstep(1.0, 4.0, lod);
    const cellsF = mix(
      cells,
      cl
        .mul(0.55)
        .add(0.3 * 0.57 + 0.2 * 0.57)
        .add(patch.sub(0.5).mul(0.5)),
      fade,
    );
    const streaksF = mix(streaks, st.mul(0.75).add(0.25 * 0.5), fade);
    const field = mix(cellsF, streaksF.mul(0.9).add(mix(fine, float(0.57), fade).mul(0.15)), streak);
    const thr = mix(float(1.05), float(0.45), c);
    const edge = mix(float(0.22), float(0.38), streak).mul(lod.mul(0.35).add(1));
    return smoothstep(thr, thr.add(edge), field).mul(VCL[2]).mul(kDens) as F;
  };

  /** ray–shell distances from the eye: where `dir` enters and leaves the shell between radii a < b (eye below a) */
  const shell = (o: V3, dir: V3, a: number, b: number): [F, F] => {
    const bb = dot(o, dir);
    const oo = dot(o, o);
    const tIn = bb.negate().add(
      sqrt(
        bb
          .mul(bb)
          .sub(oo.sub((EARTH_R + a) ** 2))
          .max(0),
      ),
    );
    const tOut = bb.negate().add(
      sqrt(
        bb
          .mul(bb)
          .sub(oo.sub((EARTH_R + b) ** 2))
          .max(0),
      ),
    );
    return [tIn as F, tOut as F];
  };

  /** the light a cloud point scatters toward the eye: sun through the air and through the cloud toward it, plus sky */
  const shade = (
    p: V3,
    dir: V3,
    dens: F,
    h: F,
    od: F,
    sigma: number,
    zenith: V3,
    horizon: V3,
    powderK: number,
    occ: F,
  ): V3 => {
    const ld = normalize(lightDir);
    const cosT = dot(dir, ld);
    const tau = od.mul(sigma * 0.55);
    const scatter = vec3(0).toVar();
    let a = 1;
    let bb = 1;
    let cc = 1;
    // multiple scattering (Wrenninge): three octaves, each 0.6 as strong, 0.3 as absorbed, less forward
    for (let k = 0; k < 3; k++) {
      const phase = mix(hg(cosT, 0.6 * cc), hg(cosT, -0.25 * cc), 0.3);
      scatter.addAssign(vec3(1).mul(exp(tau.mul(-bb)).mul(phase).mul(a)));
      a *= 0.6;
      bb *= VMS;
      cc *= 0.5;
    }
    const powder = float(1)
      .sub(exp(dens.mul(sigma * -powderK)))
      .mul(0.7)
      .add(0.3);
    const raw = sunAt(p).mul(vec3(lightTint));
    const sun = mix(vec3(dot(raw, vec3(0.2126, 0.7152, 0.0722))), raw, sat)
      .mul(gain)
      .mul(VCL[0])
      .mul(kLight);
    const lightIn = sun
      .mul(scatter)
      .mul(powder)
      .mul(4 * Math.PI);
    // the sky's light: the zenith's on the tops, the horizon's on the bases
    // (occluded by the cloud above: shaded clouds keep their form, darker where thick)
    const amb = mix(horizon.mul(0.35), zenith.mul(0.9), h.mul(0.7).add(0.3)).mul(occ).mul(VCL[1]).mul(kAmb);
    return lightIn.add(amb) as V3;
  };

  const march = Fn(([col, dir, zenith, horizon]: [V3, V3, V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(col);
    If(dir.y.greaterThan(-0.01), () => {
      // the eye over a curved earth (centre straight below the world origin)
      const eye = vec3(cameraPosition.x, cameraPosition.y.max(0), cameraPosition.z).toVar();
      const o = vec3(eye.x, eye.y.add(EARTH_R), eye.z).toVar();
      const jitter = dot(screenCoordinate.xy, vec2(12.9898, 78.233))
        .add(time.mul(17.0))
        .sin()
        .mul(43758.5453)
        .fract()
        .toVar();

      // ---- low layer (none with the high sheet alone) ----
      const [lIn, lOut] = shell(o, dir, LOW_BASE, LOW_TOP);
      const tIn = lIn.toVar();
      const T = float(1).toVar();
      const L = vec3(0).toVar();
      if (!highOnly) {
        const span = lOut.sub(tIn).min(50000).toVar();
        const dt = span.div(STEPS).toVar();
        const t = tIn.add(dt.mul(jitter)).toVar();
        Loop(STEPS, () => {
          const p = eye.add(dir.mul(t));
          const h = altOf(p)
            .sub(LOW_BASE)
            .div(LOW_TOP - LOW_BASE)
            .clamp(0, 1);
          const dens = lowDensity(p, h, true);
          If(dens.greaterThan(0.002), () => {
            // the light's way out toward the key: six reads, each twice the last
            const ld = normalize(lightDir);
            const od = float(0).toVar();
            let step = 60;
            let at = 0;
            for (let j = 0; j < LIGHT_STEPS; j++) {
              at += step * 0.5;
              const lp = p.add(ld.mul(at));
              const lh = altOf(lp)
                .sub(LOW_BASE)
                .div(LOW_TOP - LOW_BASE)
                .clamp(0, 1);
              od.addAssign(lowDensity(lp, lh, j < 2).mul(step));
              at += step * 0.5;
              step *= 2;
            }
            // the sky's light from above: two reads up through the cloud
            const up = normalize(p.add(vec3(0, EARTH_R, 0)));
            const odUp = lowDensity(p.add(up.mul(150)), h.add(150 / (LOW_TOP - LOW_BASE)).min(1), false)
              .mul(300)
              .add(lowDensity(p.add(up.mul(500)), h.add(500 / (LOW_TOP - LOW_BASE)).min(1), false).mul(500));
            const occ = exp(odUp.mul(-SIGMA * 0.35))
              .mul(0.75)
              .add(0.25);
            const S = shade(p, dir, dens, h, od, SIGMA, zenith, horizon, 260, occ).mul(dens.mul(SIGMA));
            const sigE = dens.mul(SIGMA).max(1e-6);
            const tr = exp(sigE.mul(dt).negate());
            L.addAssign(T.mul(S.sub(S.mul(tr)).div(sigE)));
            T.mulAssign(tr);
          });
          If(T.lessThan(0.01), () => {
            Break();
          });
          t.addAssign(dt);
        });
      }

      // ---- high layer (behind the low): a thin sheet at HIGH_ALT ----
      const [hIn] = shell(o, dir, HIGH_ALT, HIGH_ALT + 1);
      const tIn2 = hIn.toVar();
      const T2 = float(1).toVar();
      const L2 = vec3(0).toVar();
      If(T.greaterThan(0.01).and(highCover.greaterThan(0.001)), () => {
        const p = eye.add(dir.mul(tIn2));
        const x = p.x.add(wind.x.mul(2.2));
        const z = p.z.add(wind.y.mul(2.2));
        // the mip a pixel's footprint asks for (a 1080p pixel ~0.0009 rad; 512 texels over the finest ~2.7 km tile)
        const cosV = dot(dir, normalize(p.add(vec3(0, EARTH_R, 0)))).max(0.03);
        const lod = tIn2
          .mul(0.0009)
          .div(cosV.sqrt())
          .div(3900 / 512)
          .max(1)
          .log2()
          .toVar();
        const d = highField(x, z, lod);
        If(d.greaterThan(0.002), () => {
          // relief: denser toward the light, the sheet shades itself (a lit side and a shadowed side to each cell)
          const ld = normalize(lightDir);
          const lf = normalize(vec3(ld.x, 0, ld.z).add(vec3(1e-4, 0, 0)));
          const toward = highField(x.add(lf.x.mul(140)), z.add(lf.z.mul(140)), lod)
            .mul(0.6)
            .add(highField(x.add(lf.x.mul(420)), z.add(lf.z.mul(420)), lod).mul(0.4));
          // the sheet's optical depth along the view: thicker seen edge-on
          const tau = d.mul(HIGH_TAU).div(cosV.max(0.08));
          const od = toward.add(d.mul(0.5)).mul(HIGH_TAU * 3.2);
          const occ = float(1).sub(d.mul(0.35));
          const S = shade(
            p,
            dir,
            d,
            d.mul(0.6).add(0.4),
            od.div(HIGH_SIGMA * 0.55),
            HIGH_SIGMA,
            zenith,
            horizon,
            600,
            occ,
          );
          T2.assign(exp(tau.negate()));
          L2.assign(S.mul(float(1).sub(T2)));
        });
      });

      // far clouds melt into the haze toward the horizon (aerial perspective: toward the sky behind them)
      const farLow = exp(tIn.div(-40000)).mul(smoothstep(-0.01, 0.05, dir.y));
      const farHigh = exp(tIn2.div(-60000)).mul(smoothstep(-0.01, 0.04, dir.y));
      const behind = mix(col, col.mul(T2).add(L2), farHigh).toVar();
      out.assign(mix(behind, behind.mul(T).add(L), farLow));
      if (VCD === 1) out.assign(vec3(1, 0, 0));
      if (VCD === 2) out.assign(vec3(float(1).sub(T.mul(T2))));
      if (VCD === 3) out.assign(sunAt(eye.add(dir.mul(tIn2))));
      if (VCD === 4) out.assign(vec3(T2));
    });
    return out;
  });

  const hourDir = (hr: CloudHour) => toThree(sunDir(hr.el, hr.az));
  const tint = (hr: CloudHour): [number, number, number] => (hr.moon ? [0.72, 0.8, 1.0] : [1, 1, 1]);
  const tmp = new Vector3();

  return {
    apply: (col, dir, zenith, horizon) => march(col, dir, zenith, horizon) as unknown as V3,
    update(state, dtS) {
      const A = HOURS[STOP_IDS[state.a] ?? 'golden'];
      const B = HOURS[STOP_IDS[state.b] ?? 'golden'];
      const w = state.hourWeight;
      const lerp = (x: number, y: number) => x + (y - x) * w;
      lowCover.value = pick(VCX[0] as number, lerp(A.low, B.low));
      lowFar.value = pick(VCX[6] as number, lerp(A.lowFar, B.lowFar));
      lowType.value = pick(VCX[1] as number, lerp(A.lowType, B.lowType));
      streak.value = pick(VCX[3] as number, lerp(A.streak, B.streak));
      if (highOnly) {
        const SA = SHEET[STOP_IDS[state.a] ?? 'golden'];
        const SB = SHEET[STOP_IDS[state.b] ?? 'golden'];
        const ls = (k: 'cover' | 'streak' | 'light' | 'amb' | 'dens') => SA[k] + (SB[k] - SA[k]) * w;
        // into an hour with no sheet (Night, the dawn hours) it is gone by SFO of the way; out of one it comes in
        // over the last third (s49: halfway to Night the sheet lit gold-white against the dark sky)
        const wc = SB.cover === 0 ? smooth(0, SFO, w) : SA.cover === 0 ? smooth(0.67, 1, w) : w;
        highCover.value =
          pick(VCX[2] as number, A.high * SA.cover + (B.high * SB.cover - A.high * SA.cover) * wc) * highScale;
        streak.value = pick(VCX[3] as number, ls('streak'));
        // dimming as it thins: a sheet going out never stands lit against a darkening sky
        kLight.value =
          ls('light') * (SB.cover === 0 || SA.cover === 0 ? 1 - Math.abs(wc - (SA.cover === 0 ? 1 : 0)) : 1);
        kAmb.value = ls('amb');
        kDens.value = ls('dens');
        const sa = Math.min(1, A.sat * (SA.sat ?? 1));
        const sb = Math.min(1, B.sat * (SB.sat ?? 1));
        sat.value = pick(VCX[7] as number, sa + (sb - sa) * w);
      } else highCover.value = pick(VCX[2] as number, lerp(A.high, B.high));
      gain.value = pick(VCX[4] as number, lerp(A.gain, B.gain));
      if (!highOnly) sat.value = pick(VCX[7] as number, lerp(A.sat, B.sat));
      // the light swings from one hour's to the next (sun to moon through Night's ride)
      const da = hourDir(Number.isFinite(VCX[5]) ? { ...A, el: VCX[5] as number } : A);
      const db = hourDir(Number.isFinite(VCX[5]) ? { ...B, el: VCX[5] as number } : B);
      tmp.set(lerp(da[0], db[0]), lerp(da[1], db[1]), lerp(da[2], db[2])).normalize();
      lightDir.value.copy(tmp);
      const ta = tint(A);
      const tb = tint(B);
      lightTint.value.set(lerp(ta[0], tb[0]), lerp(ta[1], tb[1]), lerp(ta[2], tb[2]));
      // a slow drift (about 6 m/s at 2 km reads as stately)
      wind.value.x += 6 * dtS;
      wind.value.y += 2.5 * dtS;
    },
  };
}
