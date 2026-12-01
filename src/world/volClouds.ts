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
  max,
  mix,
  normalize,
  screenCoordinate,
  smoothstep,
  sqrt,
  texture3D,
  time,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import {
  Data3DTexture,
  LinearFilter,
  type Node,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
} from 'three/webgpu';
import type { StopId } from '../journey/types';
import { STOP_IDS } from '../journey/types';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/**
 * Volumetric clouds (s43b; owner: "the best look you can create - like 100% without any care for performance", after
 * "cloud looks like water painted blobs"). Raymarched in the sky dome (so the sea's mirror shows them): a layer of
 * cumulus 1.2–3.5 km up over a curved earth, shaped by baked Perlin-Worley and Worley noise (Horizon Zero Dawn's Nubis,
 * Schneider 2015/2017; tools/world/cloud_noise.py), lit by the key light (sun or moon) with Beer-Powder, a two-lobe phase
 * and multiple-scattering octaves (Wrenninge 2013), an energy-conserving step (Hillaire 2016), and the sky above as
 * ambient. Behind `?sky=vol` while it is judged; the cards stay the default until the owner picks.
 * `?vcl=light,ambient,density,cover` scales the look while tuning (each × its default).
 */
export const volCloudsOn = (search = typeof location === 'undefined' ? '' : location.search): boolean =>
  new URLSearchParams(search).get('sky') === 'vol';

const VCL = (() => {
  const q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('vcl') ?? '');
  const v = q.split(',').map((x) => (x === '' ? Number.NaN : Number(x)));
  return [1, 1, 1, 1].map((d, i) => (Number.isFinite(v[i]) ? (v[i] as number) : d));
})();

/** How much of the sky each hour's clouds cover (0..1), and how dense they are; blended through the rides. */
const COVER: Record<StopId, number> = {
  golden: 0.38,
  sunset: 0.55,
  dusk: 0.45,
  bluehour: 0.4,
  night: 0.3,
  midnight: 0.22,
  beforedawn: 0.55,
  firstlight: 0.5,
  sunrise: 0.55,
};

const VCD = Number((typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('vcd')) ?? 0);
const VCE =
  Number((typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('vce')) ?? '') || 0.2;
const EARTH_R = 6_360_000;
const BASE = 1200;
const TOP = 3500;
const STEPS = 128;
const LIGHT_STEPS = 6;
/** extinction per metre at density 1 */
const SIGMA = 0.045;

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

export interface VolNoise {
  shape: Data3DTexture;
  detail: Data3DTexture;
}

export async function loadVolNoise(base = './world/clouds/'): Promise<VolNoise> {
  const [shape, detail] = await Promise.all([load3D(`${base}shape.bin`, 128), load3D(`${base}detail.bin`, 32)]);
  return { shape, detail };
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

export function createVolClouds(noise: VolNoise, light: VolLight): VolClouds {
  const cover = uniform(0.5);
  const wind = uniform(new Vector2(0, 0));

  const hg = (cosT: F, g: number): F => {
    const gg = float(g);
    const d = float(1).add(gg.mul(gg)).sub(gg.mul(cosT).mul(2)).max(1e-4);
    return float(1)
      .sub(gg.mul(gg))
      .div(d.mul(sqrt(d)).mul(4 * Math.PI)) as F;
  };

  /** Density at a world point (three.js axes, metres) of height share `h` (0 base … 1 top); fresh nodes each call. */
  const density = (p: V3, h: F, detailed: boolean): F => {
    const q = vec3(p.x.add(wind.x), p.y, p.z.add(wind.y));
    // the coverage: the shape texture's slow Worley channel read very wide, as a weather map
    const weather = texture3D(noise.shape, vec3(q.x.div(52000), 0.37, q.z.div(52000))).level(float(0)).g;
    const c = clamp(float(cover).mul(VCL[3]).add(weather.sub(0.48).mul(1.1)), 0, 1);
    // explicit level: a plain sample is not allowed in the march's branches (WGSL uniformity)
    const s = texture3D(noise.shape, q.div(5200)).level(float(0)) as unknown as Node<'vec4'>;
    const fbm = s.g.mul(0.625).add(s.b.mul(0.25)).add(s.a.mul(0.125));
    // Nubis: remap(r, fbm − 1, 1, 0, 1)
    let base = clamp(s.r.sub(fbm.sub(1)).div(float(2).sub(fbm)), 0, 1) as F;
    // cumulus: a flat dark base, rounded tops
    const grad = smoothstep(0.0, 0.08, h).mul(smoothstep(1.0, 0.55, h));
    base = base.mul(grad) as F;
    // coverage cuts the field: only the shape's upper part stays, with a soft edge (VCE wide), so the sky between the
    // clouds is clear (a gentler cut read as one overcast fog over kilometres of path)
    // the shaped noise sits at 0.63–0.96 (10th–95th percentile, cloud_noise.py), so cover 0..1 cuts it between 0.96 and
    // 0.80: half cover keeps the top ~15 % of the volume, which over kilometres of path covers about half the sky
    const thr = mix(float(0.96), float(0.8), c);
    // a wide soft edge: density grows over the shape's whole upper range (a narrow one left a thin shell that caught
    // the full light: neon outlines)
    base = smoothstep(
      thr,
      thr
        .add(
          float(1)
            .sub(thr)
            .mul(VCE * 4.5),
        )
        .min(1),
      base,
    ).pow(1.4) as F;
    if (detailed) {
      const d = texture3D(noise.detail, q.div(520).add(vec3(0, time.mul(0.002), 0))).level(
        float(0),
      ) as unknown as Node<'vec4'>;
      const df = d.r.mul(0.625).add(d.g.mul(0.25)).add(d.b.mul(0.125));
      // wispy at the base, billowed at the top
      const dm = mix(df, float(1).sub(df), smoothstep(0.0, 0.25, h)).mul(0.55);
      base = clamp(base.sub(dm).div(float(1).sub(dm)), 0, 1) as F;
    }
    return base.mul(VCL[2]) as F;
  };

  const march = Fn(([col, dir, zenith, horizon]: [V3, V3, V3, V3]) => {
    const out = vec3(0).toVar();
    out.assign(col);
    If(dir.y.greaterThan(-0.01), () => {
      // the eye over a curved earth (centre straight below the world origin)
      const o = vec3(cameraPosition.x, cameraPosition.y.max(0).add(EARTH_R), cameraPosition.z);
      const b = dot(o, dir);
      const cIn = dot(o, o).sub((EARTH_R + BASE) ** 2);
      const cOut = dot(o, o).sub((EARTH_R + TOP) ** 2);
      const tIn = b.negate().add(sqrt(b.mul(b).sub(cIn).max(0)));
      const tOut = b.negate().add(sqrt(b.mul(b).sub(cOut).max(0)));
      const span = tOut.sub(tIn).min(45000);
      const dt = span.div(STEPS);
      // a different start in each pixel and frame: banding into noise (the high tier's TAAU smooths it)
      const jitter = dot(screenCoordinate.xy, vec2(12.9898, 78.233)).add(time.mul(17.0)).sin().mul(43758.5453).fract();
      const t = tIn.add(dt.mul(jitter)).toVar();
      const T = float(1).toVar();
      const L = vec3(0).toVar();
      const ld = normalize(light.keyDir as V3);
      const cosT = dot(dir, ld);
      // moonlight on clouds is a fraction of the moon key's strength in this world (it lights land for the eye)
      const moonShare = mix(float(1), float(0.22), smoothstep(0.0, 0.01, light.moonStrength));
      const sunCol = (light.keyColor as V3)
        .mul(light.keyStrength)
        .mul(moonShare)
        .mul(VCL[0] * 2.2);
      const amb = zenith.mul(VCL[1] * 0.45);
      const ambLow = horizon.mul(VCL[1] * 0.15);
      Loop(STEPS, () => {
        const p = vec3(cameraPosition.x, cameraPosition.y.max(0), cameraPosition.z).add(dir.mul(t));
        const alt = vec3(p.x, p.y.add(EARTH_R), p.z).length().sub(EARTH_R);
        const h = alt
          .sub(BASE)
          .div(TOP - BASE)
          .clamp(0, 1);
        const dens = density(p, h, true);
        If(dens.greaterThan(0.002), () => {
          // the light's way out toward the key: six reads, each twice the last
          const od = float(0).toVar();
          let step = 60;
          let at = 0;
          for (let j = 0; j < LIGHT_STEPS; j++) {
            at += step * 0.5;
            const lp = p.add(ld.mul(at));
            const lalt = vec3(lp.x, lp.y.add(EARTH_R), lp.z).length().sub(EARTH_R);
            od.addAssign(
              density(
                lp,
                lalt
                  .sub(BASE)
                  .div(TOP - BASE)
                  .clamp(0, 1),
                false,
              ).mul(step),
            );
            at += step * 0.5;
            step *= 2;
          }
          const tau = od.mul(SIGMA * 0.55);
          // multiple scattering (Wrenninge): three octaves, each weaker, less forward, less absorbed
          const scatter = vec3(0).toVar();
          let a = 1;
          let bb = 1;
          let cc = 1;
          // octaves: each 0.6 as strong, 0.3 as absorbed (interiors carry light, as multiply-scattered clouds do)
          for (let k = 0; k < 3; k++) {
            const phase = mix(hg(cosT, 0.55 * cc), hg(cosT, -0.25 * cc), 0.35);
            scatter.addAssign(vec3(1).mul(exp(tau.mul(-bb)).mul(phase).mul(a)));
            a *= 0.6;
            bb *= 0.3;
            cc *= 0.5;
          }
          const powder = float(1)
            .sub(exp(dens.mul(SIGMA * -260)))
            .mul(0.7)
            .add(0.3);
          const lightIn = sunCol
            .mul(scatter)
            .mul(powder)
            .mul(4 * Math.PI);
          const ambIn = mix(ambLow, amb, h.mul(0.8).add(0.2));
          const S = lightIn.add(ambIn).mul(dens.mul(SIGMA));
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
      // far clouds melt into the haze toward the horizon
      const far = exp(tIn.div(-24000)).mul(smoothstep(-0.01, 0.04, dir.y));
      out.assign(mix(col, col.mul(T).add(L), far));
      if (VCD === 1) out.assign(vec3(1, 0, 0));
      if (VCD === 2) out.assign(vec3(float(1).sub(T)));
      if (VCD === 3) out.assign(vec3(tIn.div(20000)));
      if (VCD === 4)
        out.assign(vec3(density(vec3(cameraPosition.x, 2000, cameraPosition.z).add(dir.mul(3000)), float(0.4), false)));
    });
    return out;
  });

  return {
    apply: (col, dir, zenith, horizon) => march(col, dir, zenith, horizon) as unknown as V3,
    update(state, dtS) {
      const ca = COVER[STOP_IDS[state.a] ?? 'golden'];
      const cb = COVER[STOP_IDS[state.b] ?? 'golden'];
      cover.value = ca + (cb - ca) * state.hourWeight;
      // a slow drift (about 6 m/s at 2 km reads as stately)
      wind.value.x += 6 * dtS;
      wind.value.y += 2.5 * dtS;
    },
  };
}
