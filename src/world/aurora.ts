import { attribute, exp, float, mix, sin, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  type Node,
  Vector2,
} from 'three/webgpu';
import type { AuroraShot } from '../journey/shots';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS, toThree } from '../journey/types';
import { smoothstep } from '../shared/math';
import { mulberry32 } from '../shared/random';
import { auroraDim } from './light';
import { fbm2Live, remap } from './noise';
import type { WorldPart } from './part';

type F = Node<'float'>;

/** The curtains' base lines baked from the Blender scene (tools/world/blender/export_parts.py). */
export interface AuroraData {
  /** Samples along each curtain. */
  samples: number;
  /** Per curtain, `samples` × (azimuth, foot elevation, height), degrees; azimuth as coast.py's sun_dir takes it. */
  night: number[][];
  midnight: number[][];
}

/** Quads up a curtain (coast.py's NV). */
export const ROWS = 10;
/** The sky dome the curtains hang on, metres; inside the sky sphere (12 km), beyond every hill. */
const RADIUS = 9000;
/** From Blender's emission strength to this renderer's light, tuned against the Night and Midnight renders. */
export const AURORA_GAIN = 0.5;
/** This renderer's noise is coarser than Blender's at the same scale: the rays need this much more to be as fine. */
const RAY_FINE = 1.6;
/** Owner's photos: pale mint cores, a magenta top. */
const MINT: [number, number, number] = [0.72, 1, 0.86];
const MAGENTA: [number, number, number] = [0.85, 0.22, 0.62];
const TOP_GAIN = 0.32;
const BURST_S = 5;

const NIGHT = STOP_IDS.indexOf('night');
const MIDNIGHT = STOP_IDS.indexOf('midnight');
const BLUEHOUR = STOP_IDS.indexOf('bluehour');
/** s50: how much of Night's corona stays lit under Midnight's light (move 4's sky ahead). */
const CORONA_LATE = 0.85;
/**
 * s65 (T12, sheet v3): the places the aurora reaches only by the visitor's hand on the hour (the beach, the cove, the
 * inlet). Night's corona hangs overhead, its feet 20-38° up everywhere, so from these low sea views it was a heavy band
 * cut across the top of the frame. There the aurora is Midnight's low curtains (feet 1-14° up, in the west), the dome
 * turned so they stand in the view as they stand behind the arch (its rest faces 67° west of north).
 */
const BY_HAND = new Set(['golden', 'sunset', 'firstlight', 'sunrise'].map((id) => STOP_IDS.indexOf(id as never)));
const ARCH_FACING = -67;
/** The dome's turn, radians about three.js's up axis, that shows `facing`'s view the arch's curtains. */
export const handTurn = (facing: number): number => (-(facing - ARCH_FACING) * Math.PI) / 180;
/** Deep midnight's softer foot: the share of the curtain over which its light rises (Night's is the shot's 0.07). */
export const LATE_FOOT = 0.34;
/** Deep midnight's aurora is weaker than Night's (late, and a crescent dims it): its shot strength × this. */
export const LATE_STRENGTH = 0.78;
const rad = (d: number) => (d * Math.PI) / 180;
/** A sky direction, coast axes (x east, y north, z up), from azimuth (from north, clockwise) and elevation. */
const sky = (az: number, el: number): [number, number, number] => [
  Math.sin(rad(az)) * Math.cos(rad(el)),
  Math.cos(rad(az)) * Math.cos(rad(el)),
  Math.sin(rad(el)),
];

/**
 * One hour's curtains as quad strips on the unit sphere (three.js axes). `uv` runs along the curtain (x) and up it
 * (y); `band` carries the curtain's noise seed, its brightness, its length in curtain units and which hour it is.
 */
export function auroraGeometry(curves: number[][], cfg: AuroraShot, set: 0 | 1): BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const band: number[] = [];
  const index: number[] = [];
  curves.forEach((flat, b) => {
    const n = flat.length / 3;
    const [az0, az1, , , , , k] = cfg.bands[b] ?? [0, 60, 0, 0, 0, 0, 1];
    const span = Math.abs(az1 - az0) / 60;
    const first = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const az = flat[i * 3] as number;
      const el = flat[i * 3 + 1] as number;
      const h = flat[i * 3 + 2] as number;
      const foot = sky(az, el);
      const toApex = cfg.apex ? sky(cfg.apex[0], cfg.apex[1]) : null;
      const angle = toApex
        ? Math.acos(Math.min(1, foot[0] * toApex[0] + foot[1] * toApex[1] + foot[2] * toApex[2]))
        : 0;
      for (let j = 0; j <= ROWS; j++) {
        const sv = j / ROWS;
        if (toApex && angle > 1e-4) {
          // up a great circle toward the apex (plan M5 Task 3: a corona)
          const w = Math.min(0.97, rad(h * sv) / angle);
          const s0 = Math.sin((1 - w) * angle) / Math.sin(angle);
          const s1 = Math.sin(w * angle) / Math.sin(angle);
          pos.push(
            ...toThree([s0 * foot[0] + s1 * toApex[0], s0 * foot[1] + s1 * toApex[1], s0 * foot[2] + s1 * toApex[2]]),
          );
        } else {
          const e = rad(el + h * sv);
          const a = rad(az + cfg.lean * sv);
          pos.push(...toThree([Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]));
        }
        uvs.push(i / (n - 1), sv);
        band.push(11 * b + 3, k, span, set);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < ROWS; j++) {
        const p = first + i * (ROWS + 1) + j;
        index.push(p, p + ROWS + 1, p + ROWS + 2, p, p + ROWS + 2, p + 1);
      }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute('band', new BufferAttribute(new Float32Array(band), 4));
  g.setIndex(index);
  return g;
}

/** One geometry holding both hours' curtains. */
function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['uv', 2],
    ['band', 4],
  ] as const) {
    const all = parts.flatMap((p) => Array.from(p.getAttribute(name).array as Float32Array));
    g.setAttribute(name, new BufferAttribute(new Float32Array(all), size));
  }
  const index: number[] = [];
  let offset = 0;
  for (const p of parts) {
    for (const i of p.index?.array ?? []) index.push(i + offset);
    offset += p.getAttribute('position').count;
    p.dispose();
  }
  g.setIndex(index);
  return g;
}

/**
 * How much of Night's and of Midnight's aurora shows: each hour's own curtains come and go with its light. Between the
 * two they cross-fade; from or to an hour without one they wait for the dark (M8.5 #3b), as the moon does (hours.ts).
 * s50 (move 3: frames 3-6 of 11 a dark empty sea, the curtains at 0 until w 0.3): from Blue hour into Night the sky is
 * night-dark by w ~0.08 (held frames), so Night's curtains come in over w 0.05-0.35, still after the blue has gone.
 */
export function auroraWeights(state: Pick<FrameState, 'a' | 'b' | 'hourWeight'>): [number, number] {
  const w = state.hourWeight;
  const both = (state.a === NIGHT || state.a === MIDNIGHT) && (state.b === NIGHT || state.b === MIDNIGHT);
  const out = both ? 1 - w : 1 - smoothstep(0.2, 0.7, w);
  const fromBlue = state.a === BLUEHOUR && state.b === NIGHT;
  const into = both ? w : fromBlue ? smoothstep(0.05, 0.35, w) : smoothstep(0.3, 0.8, w);
  const of = (stop: number) => (state.a === stop ? out : 0) + (state.b === stop ? into : 0);
  return state.a === state.b ? [state.a === NIGHT ? 1 : 0, state.a === MIDNIGHT ? 1 : 0] : [of(NIGHT), of(MIDNIGHT)];
}

/**
 * The aurora (D4, spec §9.4): folded curtains on the sky, their lower edge wobbling and yellow-green, rays of
 * different lengths fading to violet, brightness gathered in knots. coast.py's `aurora_mat`, node for node, on the
 * render's own curtain lines; alive the way real-time aurora films show it: a slow glow whose rays shimmer and whose
 * knots wander, never a pulse.
 */
export function createAurora(data: AuroraData, night: AuroraShot, midnight: AuroraShot, active = false): WorldPart {
  const weights = uniform(new Vector2(0, 0));
  const clock = uniform(0);
  /** What the moon's phase leaves of the aurora (reference book §1). */
  const dim = uniform(1);
  // The active state (m2-references §5.1, an option: `?aurora=active`): every 20-40 s, for 5 s, a brighter ripple runs
  // along the foot and the rays' flow runs six times faster. Real-time films show quiet glow most of the time.
  const burst = uniform(0);
  const burstAt = uniform(0);
  const c = night;

  const bandAttr = attribute('band', 'vec4');
  const seed = bandAttr.x;
  const span = bandAttr.z;
  const u = uv().x;
  const v = uv().y;
  /** coast.py's noise1d: a noise that varies along the curtain (and a little up it), `drift` moves it in time. */
  const along = (scaleU: number, scaleV: number, off: number, octaves: number, rough: number, drift: number): F =>
    fbm2Live(
      vec2(u.mul(span.mul(scaleU)).add(seed.add(off)), v.mul(scaleV).add(seed.add(off).mul(0.7)).add(clock.mul(drift))),
      octaves,
      rough,
    );

  // s09 cost table (Midnight at mid: 4.3 ms): what varies slowly along a band is worked out per vertex (131 per band)
  // and blended; only the fine rays stay per pixel.
  const vs = (n: F): F => varying(n) as unknown as F;
  const warp = vs(remap(along(5, 0, 0, 2, 0.45, 0.012), 0.3, 0.7).mul(c.warp));
  const vw = v.sub(warp);
  /** 1 on Midnight's curtains, 0 on Night's */
  const late = bandAttr.w;
  // Deep midnight's aurora is the late-night kind (plan M6 Task 6; reference book §5, pulsating aurora; brief "a softer
  // aurora foot"): no sharp bright lower edge, the light rising softly over a third of the curtain.
  const rise = vw.div(mix(float(c.foot), float(LATE_FOOT), late)).clamp(0, 1);
  const foot = mix(rise, rise.mul(rise).mul(rise.mul(-2).add(3)), late) as unknown as F;
  // s09, against the owner's aurora photos: rays are soft columns of very different widths, not a comb of thin bright
  // spikes. Wide soft rays carry most of the light; the fine ones ride on them at a lower contrast; ends are blunt.
  const wide = vs(remap(along(c.rays * 0.45, 0.5, 5.3, 2, 0.5, 0.03), 0.28, 0.75));
  const fineRays = remap(along(c.rays * RAY_FINE, 0.8, 3.1, 3, 0.45, 0.05), 0.25, 0.85);
  const rays = remap(wide.mul(0.56).add(fineRays.mul(0.44)), 0.12, 0.9, c.ray_min, 1);
  const rayLength = vs(remap(along(c.rays * 0.3 * RAY_FINE, 0, 7.7, 2, 0.5, 0.02), 0.3, 0.7, 0.4, 1));
  const endRays = remap(u, 0, 0.18, 0.45, 1).mul(remap(u, 1, 0.82, 0.45, 1));
  const fade = float(1)
    .sub(vw.div(rayLength.mul(endRays)))
    .clamp(0, 1)
    .pow(1.15);
  const knots = vs(remap(along(4, 0, 2.3, 3, 0.6, 0.02), 0.32, 0.72).pow(1.4));
  // s50 (move 4 looks up at the curtains from above the bowl: their ends stood as straight vertical cuts, panels): the
  // ends fade over 18 % of the length on an eased curve, and the rays there shorten (below), so a curtain thins out
  const edgeLin = remap(u, 0, 0.18).mul(remap(u, 1, 0.82));
  const edge = edgeLin.mul(edgeLin).mul(edgeLin.mul(-2).add(3));
  // the lower edge stays the sharp line, but the brightest part is a fold a little above it (owner-references §2)
  const lift = remap(vw, 0, 0.14, 0.62, 1);
  const curtain = rays.mul(fade).mul(foot).mul(lift);
  const haze = foot.mul(remap(vw, 1, 0).pow(1.3));
  const alpha = curtain.add(haze.mul(c.haze)).mul(knots).mul(edge);
  const low = mix(vec3(...c.core), vec3(...c.low), remap(vw, 0, 0.2));
  const colour = mix(low, vec3(...c.high), remap(vw, 0.4, 0.95));
  // pale mint to white where a fold is brightest (owner's photos 8, 9)
  const cored = mix(colour, vec3(...MINT), remap(curtain.mul(knots), 0.5, 1).mul(0.55));
  // a magenta-pink glow above the green, as in the owner's photos 1, 5, 7, 13 (oxygen's red high up, mixed)
  // patchy along the band, and gone before the ribbon's top edge (s09: a strong even wash showed the mesh's edge)
  const patches = vs(remap(along(1.6, 0, 9.1, 2, 0.5, 0.01), 0.42, 0.72));
  const top = remap(vw, 0.3, 0.58)
    .mul(remap(vw, 0.92, 0.6))
    .mul(foot)
    .mul(knots)
    .mul(edge)
    .mul(patches)
    .mul(wide.mul(0.6).add(0.4));
  const surge = float(1)
    .add(burst.mul(0.15))
    .add(burst.mul(0.7).mul(exp(u.sub(burstAt).pow(2).mul(-40))));
  const strength = mix(
    float(night.strength).mul(weights.x),
    float(midnight.strength * LATE_STRENGTH).mul(weights.y),
    bandAttr.w,
  );
  // Pulsating patches (reference book §5: soft patches that brighten and dim with periods of a few seconds to tens of
  // seconds, usually late in the night): three soft patch fields along the curtain, each breathing on its own clock.
  // They vary only along the curtain, so they are worked out per vertex.
  const breathe = (scale: number, off: number, period: number, phase: number): F =>
    remap(along(scale, 0, off, 2, 0.5, 0), 0.42, 0.72).mul(
      sin(clock.mul((2 * Math.PI) / period).add(seed.mul(phase)))
        .mul(0.5)
        .add(0.5),
    );
  const pulse = vs(
    breathe(2.2, 11.3, 6.5, 3.1)
      .add(breathe(1.4, 17.9, 11, 5.7))
      .add(breathe(3.1, 23.4, 17, 1.9))
      .mul(0.75)
      .add(0.45),
  );
  const pulsing = mix(float(1), pulse, late);

  const material = new MeshBasicNodeMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    // one pass, not three.js's back-then-front for transparent two-sided: additive light does not care about order,
    // and stage B's compile then builds the pipeline the flight uses (s12: a 0.73 s frame entering Night)
    forceSinglePass: true,
    fog: false,
  });
  material.name = 'aurora.material';
  material.colorNode = cored
    .mul(alpha)
    .add(vec3(...MAGENTA).mul(top.mul(TOP_GAIN)))
    .mul(strength)
    .mul(bandAttr.y)
    .mul(AURORA_GAIN)
    .mul(dim)
    .mul(surge)
    .mul(pulsing);

  const geometry = merged([auroraGeometry(data.night, night, 0), auroraGeometry(data.midnight, midnight, 1)]);
  const mesh = new Mesh(geometry, material);
  mesh.scale.setScalar(RADIUS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;

  const random = mulberry32(29);
  let nextBurst = 8;
  let flow = 0;
  /** at a by-hand place: the turn, set when the aurora comes in and kept until it has gone (a look-around moves nothing) */
  let turn: number | null = null;
  return {
    object: mesh,
    update(f) {
      const [n, m] = auroraWeights(f.when);
      // s50 (move 4: an empty navy sky between the aurora and the dawn): Midnight's own curtains all hang in the west,
      // behind move 4's crossing (it looks north-east), and Night's corona faded as Midnight's light came in. The display
      // goes on: Night's curtains stay lit through Midnight's light and go with it as Before dawn comes.
      const on = n > 0.001 || m > 0.001;
      if (!on) turn = null;
      else if (turn === null && f.state.resting && BY_HAND.has(f.state.a)) turn = handTurn(f.pose.yaw);
      if (turn === null) weights.value.set(Math.min(1, n + m * CORONA_LATE), m);
      else weights.value.set(0, Math.min(1, n + m));
      mesh.rotation.y = turn ?? 0;
      dim.value = auroraDim(f.hour.world.moonPhase);
      mesh.visible = on;
      if (active) {
        const t = f.timeS - nextBurst;
        if (t > BURST_S) nextBurst = f.timeS + 20 + 20 * random();
        const s = t > 0 && t < BURST_S ? Math.sin((Math.PI * t) / BURST_S) : 0;
        burst.value = s * s;
        burstAt.value = (t / BURST_S) * 1.4 - 0.2;
      }
      flow += f.dtS * (1 + 5 * burst.value);
      clock.value = active ? flow : f.timeS;
      mesh.position.set(...f.pose.position);
    },
    setTier() {},
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
