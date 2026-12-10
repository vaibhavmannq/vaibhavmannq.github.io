import { float, time } from 'three/tsl';
import {
  Float32BufferAttribute,
  Group,
  InstancedBufferGeometry as IBG,
  InstancedBufferAttribute,
  type InstancedBufferGeometry,
  Mesh,
  Vector3,
} from 'three/webgpu';
import { SHOTS } from '../journey/shots';
import { type StopId, toThree } from '../journey/types';
import { relativeHour } from '../journey/when';
import { createLanternFamily, FLOAT_IN, LIFT, PROJECT_SCALE, waterQuads } from './lanternFamily';
import { DUSK_LANTERNS, lanternShape } from './lanterns';
import { EYE_ONLY_LAYER } from './meadow';
import { nightWeight } from './nightlife';
import type { WorldPart } from './part';

/**
 * The project lanterns on Night's lagoon (plan M5 Task 5; spec §10; Amendment 1 §5 "Interaction"; reference book §7;
 * research/m5-night-references.md "Project lanterns"): one per project (content/projects.ts) and, when the visitor
 * took Golden's lantern, theirs among them (the thread). Warm on the aurora's green. They drift a little and turn,
 * never keep station; a warm streak and pool lie under each. Hover lifts one and brightens it; click opens its card.
 * Two draws (paper, the light on the water), eye only (R38: nothing new in the mirror's first build).
 *
 * s37, Task 20e: the s36 shot showed square boxes each on a flat lit orange plate (the pool was cut square by its
 * quad's edge, and the float stood out under the paper). Now, as Dusk's (18a) and Golden's (D61): warm cream paper with
 * the candle low, the float hidden under it, a soft camera-facing halo, a soft round pool that fades to nothing, and one
 * narrow broken streak under each toward the eye. The halo, pool and streak are one draw (one quad each per lantern).
 * B4 (s61): both materials are the lantern family's (lanternFamily.ts), the same GPU programs as Dusk's lanterns.
 */
export const MAX_LANTERNS = 6;
/** Paper scale against Dusk's (0.42 × 0.45 m): project lanterns are larger, made to be found up close. */
export const SCALE = PROJECT_SCALE;
const GLOW = 1.05;

export interface ProjectLanternAt {
  /** coast axes, on the water */
  x: number;
  y: number;
  /** a slow turn's start, and a bob's phase */
  yaw: number;
  phase: number;
}

/**
 * Pure: where the lanterns float, in a loose line across the lagoon in front of the stop, 9-20 m out (bearings from
 * the gaze, degrees). Never on the falls' bearing (+10…+24°: the falls and their pool stay clear), never among the
 * drums on the left (beyond −40°). The visitor's lantern, when there is one, takes the next place.
 */
export function projectLanternField(n: number): ProjectLanternAt[] {
  const [cx, cy] = SHOTS.night.cam;
  const yaw = SHOTS.night.look[0];
  // a loose line that bends away from the eye, not a grid (book §7)
  const slots: [number, number][] = [
    [-19, 9.5],
    [-5, 12.5],
    [6, 10],
    [-13, 17],
    [32, 14],
    [-1, 20],
  ];
  return slots.slice(0, n).map(([b, d], k) => {
    const a = ((yaw + b) * Math.PI) / 180;
    return { x: cx + Math.sin(a) * d, y: cy + Math.cos(a) * d, yaw: k * 1.3, phase: k * 2.1 };
  });
}

/**
 * s62 (Stage 3 spec §4.6): how lit the project lanterns are at each hour, relative to Night's: soft paper by day, lit
 * in the dark. A first guess for hour sheet v2 (only off Night's own hour does it show).
 */
export const PROJECT_GLOW: Partial<Record<StopId, number>> = {
  golden: 0.3,
  sunset: 0.4,
  dusk: 0.6,
  bluehour: 0.8,
  night: 1,
  midnight: 1,
  beforedawn: 0.8,
  firstlight: 0.45,
  sunrise: 0.3,
};
/** Pure: how far a lantern has wandered from its place at time t (coast metres): a slow loop, about a width a minute. */
export function wander(t: number, phase: number): [number, number] {
  return [0.45 * Math.sin(t * 0.05 + phase), 0.35 * Math.sin(t * 0.037 + phase * 1.7)];
}

export interface ProjectLanterns extends WorldPart {
  /** how many lanterns float: the projects, plus the visitor's when claimed */
  setCount(projects: number, mine: boolean): void;
  /** which lantern the pointer is over, or −1 */
  setHover(index: number): void;
  /** the paper's centre of each floating lantern now (three.js), for picking */
  centres(): Vector3[];
}

export function createProjectLanterns(reduced: boolean): ProjectLanterns {
  const t = reduced ? float(0) : time;
  const field = projectLanternField(MAX_LANTERNS);
  const g = lanternShape() as InstancedBufferGeometry;
  const i0 = new Float32Array(MAX_LANTERNS * 4);
  const i1 = new Float32Array(MAX_LANTERNS * 4);
  field.forEach((l, k) => {
    const [x, , z] = toThree([l.x, l.y, 0]);
    i0.set([x, z, l.yaw, k], k * 4);
    i1.set([SCALE, l.phase, 0, 0], k * 4);
  });
  g.setAttribute('inst0', new InstancedBufferAttribute(i0, 4));
  g.setAttribute('inst1', new InstancedBufferAttribute(i1, 4));
  g.instanceCount = 0;
  // B4 (s61): the lantern family's materials (lanternFamily.ts), shared with Dusk's lanterns; these are its numbers.
  // A slow turn and bob, a wander of about a width a minute, never keeping station; the float tucked under the paper
  // (Task 20e); deep orange through warm cream paper (about 1 900 K, book §7), steady at force 0; brighter and lifted
  // when hovered; theirs warmer. Lit by the night's weight, never by a lighting clock.
  const { paper, float: fh } = DUSK_LANTERNS;
  const family = createLanternFamily(t, { paper, fh }, 'projectLanterns');
  const u = family.u;
  u.style.value = 1;
  u.turn.value.set(0.03, 0.5);
  u.bob.value.set(2 * Math.PI * 0.18, 0.02);
  u.wander.value.set(0.45, -0.35);
  u.tuck.value = 1;
  u.mineGain.value = 0.3;
  u.glow.value = GLOW;
  u.warm.value.set(1.0, 0.82, 0.62);
  u.warmMine.value.set(1.05, 0.74, 0.5);
  u.floatBase.value.set(0.03, 0.022, 0.016);
  const { weight, hover, hoverW, mine } = u;
  const body = new Mesh(g, family.body);
  body.frustumCulled = false;

  // the warm streak toward the eye, a pool round each and a halo, on the still lagoon: three quads per lantern, one draw
  const sg = new IBG();
  sg.setAttribute('position', new Float32BufferAttribute(waterQuads('project'), 3));
  sg.setAttribute('inst0', g.getAttribute('inst0'));
  sg.setAttribute('inst1', g.getAttribute('inst1'));
  sg.instanceCount = 0;
  const streak = new Mesh(sg, family.water);
  streak.frustumCulled = false;
  streak.renderOrder = 2;
  body.layers.set(EYE_ONLY_LAYER);
  streak.layers.set(EYE_ONLY_LAYER);
  const group = new Group();
  group.add(body, streak);
  group.visible = false;

  let count = 0;
  let want = -1;
  let nowS = 0;
  let lastS = 0;
  const paperMid = DUSK_LANTERNS.float * FLOAT_IN.y + DUSK_LANTERNS.paper.h / 2;
  return {
    object: group,
    setCount(projects, isMine) {
      count = Math.min(MAX_LANTERNS, projects + (isMine ? 1 : 0));
      g.instanceCount = count;
      sg.instanceCount = count;
      mine.value = isMine ? count - 1 : -1;
    },
    setHover(index) {
      want = index;
      if (index >= 0) hover.value = index;
    },
    centres() {
      return field.slice(0, count).map((l, k) => {
        const [dx, dy] = reduced ? [0, 0] : wander(nowS, l.phase);
        const lift = k === hover.value ? hoverW.value * LIFT : 0;
        return new Vector3(l.x + dx, paperMid * SCALE + lift, -(l.y + dy));
      });
    },
    update(f) {
      nowS = f.timeS;
      // s62 (Stage 3 spec §4.6): drawn by the place (the falls), so the projects can be opened at any hour; their
      // glow follows the hour's dark (exactly today's with the hour at home)
      const place = nightWeight(f.state);
      weight.value = place > 0 ? place * relativeHour(PROJECT_GLOW, f.state, f.when) : 0;
      group.visible = place > 0.001 && count > 0;
      const dt = Math.min(0.1, Math.max(0, f.timeS - lastS));
      lastS = f.timeS;
      // the lift eases in and out over about a third of a second (reduced motion: at once)
      const target = want >= 0 ? 1 : 0;
      hoverW.value = reduced ? target : hoverW.value + (target - hoverW.value) * (1 - Math.exp(-dt / 0.12));
      if (hoverW.value < 0.01 && want < 0) hover.value = -1;
    },
    setTier() {},
    dispose() {
      g.dispose();
      sg.dispose();
      family.body.dispose();
      family.water.dispose();
    },
  };
}
