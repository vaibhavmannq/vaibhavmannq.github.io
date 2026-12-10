import { float, time } from 'three/tsl';
import {
  BoxGeometry,
  type BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Vector3,
} from 'three/webgpu';
import { SHOTS } from '../journey/shots';
import type { FrameState } from '../journey/timeline';
import { STOP_IDS, toThree, type Vec3 } from '../journey/types';
import { hourPos, type When } from '../journey/when';
import { smoothstep as smoothstepJS } from '../shared/math';
import { mulberry32 } from '../shared/random';
import { paperShape } from './lantern';
import { createLanternFamily, waterQuads } from './lanternFamily';
import { EYE_ONLY_LAYER } from './meadow';
import type { WorldPart } from './part';

/**
 * Dusk's lanterns (plan M3 Task 5; Amendment 1 §4 III): coast.py SHOTS["dusk"]["lanterns"], 44 paper lanterns drifting
 * out of the cove toward the arch: path (−12, 52) → (−150, 190), bunched toward the start (t = u^1.5), spreading
 * 3 m + 16 m·t to either side. Paper 0.42 × 0.45 m (coast.py r = 0.32 m, h 0.40 m), scale 0.8–1.2.
 */
export const DUSK_LANTERNS = {
  path: [
    [-12, 52],
    [-150, 190],
  ] as const,
  // s35b, Task 18a (the Dusk render: a loose ribbon of lights running out to the arch; ours stopped halfway in a T-shaped
  // row): 80 lanterns, spread evenly along the path (bunch 0.8), a wider band (?lf=44,1.5,3,16 was the s14 field)
  n: 80,
  bunch: 0.8,
  w0: 4,
  w1: 24,
  paper: { w: 0.42, h: 0.45 },
  float: 0.06,
};

/** s36: the near string at Dusk (see createDuskLanterns): how many, from where (coast axes), how wide (m). */
export const DUSK_NEAR = { n: 7, start: [7, 43] as const, w: 1.5 };

/** Where the visitor's lantern rests at First light (VIII) and Sunrise (IX): 0.5 m of water, 22 m ahead of First
 * light's lens, just inside Sunrise's left edge (s14 scan of the height grid). Coast axes; z is the sea's surface. */
export const SHALLOWS_AT: Vec3 = [-47.4, 4.0, 0.0];

/** Reference book §7 / owner video 4: a lantern drifts about one lantern width in 9 s, at most 0.03 m/s. */
export const DRIFT_MAX = 0.03;
/** They light one by one over this many seconds as the visitor arrives, each taking LIGHT_EACH s to come up. */
export const LIGHT_SPAN = 3.5;
const LIGHT_EACH = 0.5;
const DUSK_GLOW = 2.4;

export interface FieldLantern {
  x: number;
  y: number;
  /** radians */
  yaw: number;
  scale: number;
  phase: number;
}

/**
 * Pure, seeded: the 44 lanterns, ordered from the cove outward (the order they light in). About half follow the one
 * before as a loose string (1.2–2.6 m on, the line bending slowly); the rest start anywhere on coast.py's band.
 */
export function lanternField(
  seed = 61,
  o: Partial<Pick<typeof DUSK_LANTERNS, 'n' | 'bunch' | 'w0' | 'w1'>> & {
    start?: readonly [number, number];
    end?: readonly [number, number];
  } = {},
): FieldLantern[] {
  const { path, n, bunch, w0, w1 } = { ...DUSK_LANTERNS, ...o };
  const [[x0, y0], [x1, y1]] = [o.start ?? path[0], o.end ?? path[1]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  const r = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const out: (FieldLantern & { t: number; dir: number })[] = [];
  let prev: (typeof out)[number] | null = null;
  for (let guard = 0; out.length < n && guard < 5000; guard++) {
    let x: number;
    let y: number;
    let dir: number;
    if (prev && r() < 0.55) {
      dir = prev.dir + (r() - 0.5) * 0.8;
      const d = 1.2 + 1.4 * r();
      x = prev.x + Math.sin(dir) * d;
      y = prev.y + Math.cos(dir) * d;
    } else {
      const t = r() ** bunch;
      const side = gauss() * (w0 + w1 * t);
      x = x0 + dx * t - uy * side;
      y = y0 + dy * t + ux * side;
      dir = r() * 2 * Math.PI;
    }
    const yaw = r() * 2 * Math.PI;
    const scale = 0.8 + 0.4 * r();
    const phase = r() * 2 * Math.PI;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 0.8)) continue; // never touching
    const t = ((x - x0) * ux + (y - y0) * uy) / len;
    const l = { x, y, yaw, scale, phase, t, dir };
    out.push(l);
    prev = l;
  }
  return out.sort((a, b) => a.t - b.t).map(({ x, y, yaw, scale, phase }) => ({ x, y, yaw, scale, phase }));
}

/** Pure: how far (m) the lanterns have drifted downwind at time t (s): a slow swing of ±9 m, never faster than DRIFT_MAX. */
export function driftOffset(timeS: number): number {
  const A = 9;
  return A * Math.sin((timeS * DRIFT_MAX) / A);
}

/** Pure: how lit lantern k of n is (0..1), `sinceS` seconds after the lighting began; the first lights first. */
export function litLevel(k: number, n: number, sinceS: number): number {
  const start = (k / Math.max(1, n - 1)) * LIGHT_SPAN;
  return smoothstepJS(start, start + LIGHT_EACH, sinceS);
}

/**
 * Pure: Dusk's lanterns are drawn at Dusk, at Sunset (unlit, out of its view) and all the way in from it, and the
 * first two thirds out (s49, owner: "lanterns should be visible before the water is in view": from 0.3 in they popped
 * up once move 2's gaze kept the inlet in view off the cliff).
 */
export function duskLanternsInPlay(s: Pick<FrameState, 'kind' | 'a' | 'b' | 't'>): boolean {
  const dusk = STOP_IDS.indexOf('dusk');
  if (s.kind === 'stop') return s.a === dusk || s.a === STOP_IDS.indexOf('sunset');
  if (s.b === dusk) return true;
  if (s.a === dusk) return s.t <= 2 / 3;
  return false;
}

/**
 * Pure: the lighting clock (s) for a frame. At Dusk they are all lit, at Sunset none; on the flight in (s47 four-scene
 * ride: no Dusk rest, the move from Sunset passes through) they light one by one from 0.05 and are all lit at 0.55
 * (s49: lit before the drop off the cliff shows the inlet, ~0.25; s47 lit them from 0.35, the owner saw them "pop up").
 */
export function duskLitSince(s: Pick<FrameState, 'kind' | 'a' | 'b' | 't'>): number {
  const dusk = STOP_IDS.indexOf('dusk');
  if (s.kind === 'stop') return s.a === STOP_IDS.indexOf('sunset') ? 0 : 999;
  if (s.b !== dusk) return 999;
  return Math.max(0, Math.min(1, (s.t - 0.05) / 0.5)) * (LIGHT_SPAN + LIGHT_EACH);
}

/**
 * Pure (s62, Stage 3 spec §4.1, the scrubbable-timeline rule): the lighting clock while the hour is in the visitor's
 * hand, from the hour alone: none lit up to Sunset, lighting one by one through the turn to Dusk, all lit from Dusk on.
 * Dragging back and forth never leaves them half-lit by an old clock.
 */
export function duskLitByHour(when: Pick<When, 'a' | 'b' | 'hourWeight'>): number {
  const h = hourPos(when) - STOP_IDS.indexOf('sunset');
  return h <= 0 ? 0 : h >= 1 ? 999 : h * (LIGHT_SPAN + LIGHT_EACH);
}

/**
 * Pure: which of the field is the visitor's lantern at Dusk (the thread): the one nearest the middle of the view
 * (yaw in degrees, coast convention) at a readable distance, 25 m or more.
 */
export function threadPick(field: readonly FieldLantern[], cam: readonly number[], yawDeg: number): number {
  let best = 0;
  let score = Number.POSITIVE_INFINITY;
  field.forEach((l, k) => {
    const d = Math.hypot(l.x - (cam[0] ?? 0), l.y - (cam[1] ?? 0));
    if (d < 25) return;
    const yaw = (Math.atan2(l.x - (cam[0] ?? 0), l.y - (cam[1] ?? 0)) * 180) / Math.PI;
    const s = Math.abs(yaw - yawDeg) + Math.abs(d - 60) / 10;
    if (s < score) {
      score = s;
      best = k;
    }
  });
  return best;
}

/** One lantern's shape: the paper box on a thin float, with `part` 1 on the paper and 0 on the float. */
export function lanternShape(): BufferGeometry {
  const { paper, float: fh } = DUSK_LANTERNS;
  const p = paperShape(paper.w, paper.h).translate(0, fh + paper.h / 2, 0);
  const f = new BoxGeometry(paper.w * 1.25, fh, paper.w * 1.25).translate(0, fh / 2, 0).toNonIndexed();
  const pos = [
    ...(p.getAttribute('position').array as Float32Array),
    ...(f.getAttribute('position').array as Float32Array),
  ];
  const nor = [
    ...(p.getAttribute('normal').array as Float32Array),
    ...(f.getAttribute('normal').array as Float32Array),
  ];
  const part = [
    ...new Array(p.getAttribute('position').count).fill(1),
    ...new Array(f.getAttribute('position').count).fill(0),
  ];
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('part', new Float32BufferAttribute(part, 1));
  p.dispose();
  f.dispose();
  return g;
}

export interface DuskLanterns extends WorldPart {
  /** the visitor's lantern among them (thread), or none */
  setMine(on: boolean): void;
}

/**
 * Dusk's 44 lanterns as one instanced draw, one material (the shared paper look). They light one by one over ~4 s
 * as the visitor arrives, drift with the hour's wind (≤ 0.03 m/s), turn and bob slowly, and shiver from force 2
 * (reference book §7). A second instanced draw lays each one's streak on the water. The visitor's lantern (the
 * thread) is a little warmer and brighter than the rest.
 */
/** The flight (D78) arrives at the ribbon from the side, fast: every lantern is already lit. */
const LIT_AT_ONCE = true;

export function createDuskLanterns(reducedMotion = false): DuskLanterns {
  // reduced motion (M3 final review): the lanterns hold still and their streaks stop shimmering; they still light up
  const t = reducedMotion ? float(0) : time;
  const field: FieldLantern[] = lanternField(61, {
    n: DUSK_LANTERNS.n,
    bunch: DUSK_LANTERNS.bunch,
    w0: DUSK_LANTERNS.w0,
    w1: DUSK_LANTERNS.w1,
  });
  // s36 (the Dusk render: the stream reaches the bottom of the frame, its nearest lights big and close): a short string
  // of its own under the right cliff, drifting out to the field's start; the field itself unchanged.
  const nearN = DUSK_NEAR.n;
  if (nearN > 0) {
    const near = lanternField(62, {
      n: nearN,
      bunch: 1,
      w0: DUSK_NEAR.w,
      w1: 0,
      start: [DUSK_NEAR.start[0], DUSK_NEAR.start[1]],
      end: DUSK_LANTERNS.path[0],
    }).filter((a) => field.every((b) => Math.hypot(a.x - b.x, a.y - b.y) >= 0.8));
    field.unshift(...near);
  }
  const n = field.length;
  const g = lanternShape() as InstancedBufferGeometry;
  const i0 = new Float32Array(n * 4);
  const i1 = new Float32Array(n * 4);
  field.forEach((l, k) => {
    const [x, , z] = toThree([l.x, l.y, 0]);
    i0.set([x, z, l.yaw, k], k * 4);
    i1.set([l.scale, l.phase, 0, 0], k * 4);
  });
  g.setAttribute('inst0', new InstancedBufferAttribute(i0, 4));
  g.setAttribute('inst1', new InstancedBufferAttribute(i1, 4));
  g.instanceCount = n;

  // B4 (s61): the paper, its streak, pool and halo are the lantern family's (lanternFamily.ts), shared with the project
  // lanterns; Dusk's own numbers are its uniforms. A slow turn, a bob, the drift with the hour's wind; they light one
  // by one (LIGHT_SPAN), shiver from force 2, and the visitor's (the thread) is a little warmer and brighter.
  const { paper, float: fh } = DUSK_LANTERNS;
  const family = createLanternFamily(t, { paper, fh }, 'lanterns');
  const u = family.u;
  u.style.value = 0;
  u.turn.value.set(0.02, 0.4);
  u.bob.value.set(2 * Math.PI * 0.22, 0.025);
  u.litDiv.value = Math.max(1, n - 1);
  u.lightSpan.value = LIGHT_SPAN;
  u.since.value = 0;
  u.mineGain.value = 0.35;
  // seen from 40–150 m a lantern is a few pixels: its paper glows above white so the bloom gives it a halo (video 4:
  // the lanterns are the brightest things on the dusk water)
  u.glow.value = DUSK_GLOW;
  // far off, through the dusk air, the paper's cream reads amber (and stays under the grade's white point)
  u.warm.value.set(1.0, 0.78, 0.55);
  u.warmMine.value.set(1.08, 0.72, 0.42);
  // unlit paper at dusk: a pale cream in the sky's last light (s47: a darker grey read as black specks on the sun's
  // path, where the flight from Sunset first sees them)
  u.unlit.value.set(0.3, 0.26, 0.22);
  u.floatBase.value.set(0.05, 0.035, 0.025);
  const body = new Mesh(g, family.body);
  body.frustumCulled = false; // instances span 200 m; the shader places them

  // Each lantern's warm streak on the water, pointing at the eye and broken into bars by the ripples (owner video 4),
  // a soft warm pool round it (s16), and a halo about twice its size facing the eye (s36), one draw: the mirror alone
  // cannot (its ripple offset scatters a light a few pixels wide, s14).
  const wg = new InstancedBufferGeometry();
  wg.setAttribute('position', new Float32BufferAttribute(waterQuads('dusk'), 3));
  wg.setAttribute('inst0', g.getAttribute('inst0'));
  wg.setAttribute('inst1', g.getAttribute('inst1'));
  wg.instanceCount = n;
  const streak = new Mesh(wg, family.water);
  streak.frustumCulled = false;
  // after the sea (renderOrder 1, transparent): it would cover a streak that writes no depth; 3 = the halo's own order
  // before B4 (all additive: the streak's move from 2 to 3 changes no blend)
  streak.renderOrder = 3;
  // Out of the water's mirror (s16): the streak is the reflection, and a mirrored lantern first built its shaders
  // mid-flight into Dusk (150 ms here; R38's kind). Side by side the stop and the edge look the same without it.
  body.layers.set(EYE_ONLY_LAYER);
  streak.layers.set(EYE_ONLY_LAYER);
  const mesh = new Group();
  mesh.add(body, streak);
  mesh.visible = false;
  const since = u.since;
  const drift = u.drift;
  const flick = u.flick;
  const mine = u.mine;

  let started: number | null = null;
  const windTo = new Vector3();
  return {
    object: mesh,
    setMine(on) {
      mine.value = on ? threadPick(field, SHOTS.dusk.cam, SHOTS.dusk.look[0]) : -1;
    },
    update(f) {
      const st = f.state;
      mesh.visible = duskLanternsInPlay(st);
      if (!mesh.visible) {
        started = null; // they light again on the next arrival
        return;
      }
      const dusk = STOP_IDS.indexOf('dusk');
      const arriving = st.kind === 'stop' || (st.b === dusk && st.t > 0.85) || st.a === dusk;
      if (arriving && started === null) started = f.timeS;
      // lit at once at a stop (LIT_AT_ONCE), and on the way in by the flight's progress, not the clock (duskLitSince)
      since.value = f.when.held
        ? duskLitByHour(f.when)
        : st.kind === 'flight' || st.a !== dusk
          ? duskLitSince(st)
          : LIT_AT_ONCE
            ? 999
            : started === null
              ? 0
              : f.timeS - started;
      const w = f.hour.world;
      const az = (w.windAz * Math.PI) / 180;
      windTo.set(-Math.sin(az), 0, Math.cos(az));
      const d = reducedMotion ? 0 : driftOffset(f.timeS);
      drift.value.set(windTo.x * d, windTo.z * d);
      flick.value = w.beaufort < 2 ? 0 : 0.05 * Math.min(1, w.beaufort - 1);
    },
    setTier() {},
    dispose() {
      g.dispose();
      wg.dispose();
      family.water.dispose();
      family.body.dispose();
    },
  };
}
