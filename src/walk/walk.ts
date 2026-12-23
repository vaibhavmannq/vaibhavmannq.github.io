/**
 * `?walk`, a prototype: one place (the arch), one hour (Sunset), one thing to find. The visitor walks the shore until
 * the sun comes through the rock.
 *
 * Which way things go. Everything here points the same way: drag from right to left, hold ←, push the wheel's content
 * left, move the slider left, and the visitor walks LEFT. The rock is near and the sun is far, so walking left slides
 * the sun left, behind the stacks and into the opening: the hand seems to take hold of the sky and pull the sun along
 * with it, one pixel for one pixel (path.ts `metresPerPixel`).
 *
 * The maths is in path.ts. This file is the hands (pointer, wheel, keys, slider), the words, and what the light does.
 * boot.ts loads it only when the address asks (its own chunk) and calls `look` and `light` once a frame.
 */
import './walk.css';
import type { Pose } from '../journey/camera';
import { SHOTS } from '../journey/shots';
import { type HourPreset, type RGB, STOP_IDS, toThree, type Vec3 } from '../journey/types';
import { lerp, smoothstep } from '../shared/math';
import type { Sound } from '../sound/engine';
import { createLantern } from '../world/lantern';
import type { WorldPart } from '../world/part';
import { aimAt, asideAt, bendFrom, gazeAt, lensAt } from './join';
import {
  alignmentAt,
  alongFor,
  askFor,
  bearingAt,
  bobAt,
  clampAsk,
  eyeAt,
  follow,
  fovAt,
  type Glide,
  leanAt,
  lingerAt,
  metresPerPixel,
  OPENING_SQUARE_DEG,
  pitchAt,
  SHORE_M,
  START_M,
  type SunPlace,
  softEnd,
  sunPlaceAt,
  sunShownAt,
  turn,
  yawAt,
} from './path';

/** The rest (scenes.ts: 2 is the arch) and the hour (STOP_IDS: Sunset) the walk is set in. */
export const WALK_REST = 2;
export const WALK_HOUR = STOP_IDS.indexOf('sunset');
const SUN_AZIMUTH = SHOTS.sunset.sun_az;

/** Seconds the walk runs behind the hand; with reduced motion it stays close to it and does not coast. */
const LAG_S = 0.3;
const LAG_REDUCED_S = 0.1;
/** After a flick the walk goes on for this many seconds' worth of the hand's last speed. */
const COAST_S = 0.45;
/** The fastest a flick counts for, metres a second. */
const FLICK_MAX = 90;
/** A held arrow key: metres a second, and the seconds it takes to reach that. */
const KEY_SPEED = 13;
const KEY_RAMP_S = 0.5;
/** A single tap on a key is a step this long, metres (a tap is too short for the held speed to build). */
const KEY_STEP_M = 1;
/** Metres for each pixel of sideways wheel. */
const WHEEL_M = 0.09;
/** Walked this far from the start (metres), the visitor has understood: the word goes. */
const UNDERSTOOD_M = 1.2;

/** The lantern waits this far in front of the place where the sun stands in the arch, in the middle of its road. */
const LANTERN_AHEAD_M = 4.6;
/** Its glow unlit (dusk on paper) and lit (over 1: the flame is brighter than the sky's light on the paper). */
const LANTERN_DARK = 0.1;
const LANTERN_LIT = 2.6;
/** Deeper amber than on the sand at Golden: here the paper stands against the sun's own white road. */
const LANTERN_AMBER: RGB = [1, 0.72, 0.42];
/** Seconds the flame takes to catch, and to die down. */
const CATCH_S = 0.5;
const DIE_S = 1.1;
/** With the sun behind rock, this much of its road is left on the water (the glow around the rock still shows). */
const ROAD_HIDDEN = 0.15;

/** The alignment that counts as found, how long it must hold (seconds), and the alignment that counts as lost again. */
const FOUND = 0.93;
const FOUND_HOLD_S = 0.35;
const LOST = 0.05;
/** The one line, and how long it stays (ms). */
const LINE = 'The rock never moved. Only you did.';
const LINE_MS = 6500;

/** The way out: past this (join.ts, 1 = under the span) nothing of the walk is left in the camera. */
const LEFT_BEHIND = 2.7;
const OVER_LANTERN_M = 0.25;

const SUN_WORDS: Record<SunPlace, string> = {
  stacks: 'The sun is behind the stacks',
  arch: 'The sun is in the arch',
  pillar: 'The sun is behind the arch’s left pillar',
  open: 'The sun is over the open sea',
};

export interface Walk {
  /** The lantern on the water, for boot to compile and add. */
  readonly lantern: WorldPart;
  /**
   * Once a frame: moves the visitor and writes where they stand and look into `pose`. `weight` (join.ts): how much of the
   * camera is the walk's, over the ride's pose already in `pose`; under 1 only on the way in and out.
   */
  look(pose: Pose, dtS: number, timeS: number, aspect: number, weight?: number): void;
  /** Once a frame, after `look`: the hour's light, with the sun's road on the water dimmed while rock hides the sun. */
  light(hour: HourPreset): HourPreset;
  /** `?walk=ride`, the way out (join.ts): `f` of the way from the rest to the opening, over the ride's pose in `pose`. */
  leave(pose: Pose, f: number, aspect: number): void;
  /** `?walk=ride`: the visitor has arrived (the hands and words come on), or leaves. Alone it is always awake. */
  wake(on: boolean): void;
  readonly awake: boolean;
  /** Back to where the walk begins (a new ride in). */
  restart(): void;
}

/**
 * `root`: the journey's layer of words and controls (it stays hidden until the loading screen has gone). `joined`: the
 * walk is one place of the whole Coast (join.ts), so it sleeps until the ride has arrived and Back and Go on stay.
 */
export function createWalk(
  root: HTMLElement,
  sound: Pick<Sound, 'bell'>,
  reducedMotion: boolean,
  joined = false,
): Walk {
  const html = document.documentElement;
  html.classList.toggle('is-walk', !joined);
  html.classList.toggle('is-walk-joined', joined);
  let awake = !joined;
  /** where the visitor stood, and where the ride's own camera waited, on the last frame before leaving (three.js axes) */
  let from: Vec3 = [0, 0, 0];
  let rode: Vec3 = [0, 0, 0];
  /** how much of the camera was the walk's this frame */
  let share = joined ? 0 : 1;

  const word = document.createElement('p');
  word.className = joined ? 'walk-word' : 'walk-word is-on';
  word.textContent = 'Walk';
  // a live region has to be on the page, empty, before its words come, or a screen reader says nothing
  const line = document.createElement('p');
  line.className = 'walk-line';
  line.setAttribute('role', 'status');
  // a real range input: arrows, Home, End, a finger and a screen reader's own gestures all work on it as it is.
  // Its left is the shore's left, so its value runs against `along`, which grows to the left
  const shore = document.createElement('input');
  shore.type = 'range';
  shore.className = 'walk-shore';
  shore.min = '0';
  shore.max = SHORE_M.toFixed(1);
  shore.step = '0.1';
  shore.setAttribute('aria-label', 'Where you stand on the shore');
  shore.hidden = joined;
  root.append(word, line, shore);

  /** what the hands ask for (metres along the shore, may run a little past the ends), and where the visitor is */
  let ask = START_M;
  let me: Glide = { at: START_M, speed: 0 };
  let keySpeed = 0;
  let alignment = 0;
  let heldFor = 0;
  /** found and not lost since: the tone sounds once each time the sun is found */
  let found = false;
  let lineSaid = false;
  let flame = 0;
  let sunPlace: SunPlace | null = null;
  let readySaid = false;
  let viewH = window.innerHeight;
  window.addEventListener('resize', () => (viewH = window.innerHeight), { passive: true });
  const aspectNow = window.innerWidth / Math.max(1, viewH);
  let pxToM = metresPerPixel(viewH, fovAt(aspectNow), leanAt(aspectNow));

  const loading = () =>
    html.dataset.ld !== undefined && !html.classList.contains('is-ld-open') && !html.classList.contains('is-ld-gone');
  const push = (metres: number) => {
    if (awake && !loading()) ask = clampAsk(ask + metres * lingerAt(alignment));
  };

  // --- a drag: mouse, pen or one finger on the world ---
  const world = document.getElementById('world');
  let hand: { id: number; x: number; t: number; speed: number } | null = null;
  window.addEventListener('pointerdown', (e) => {
    if (!awake || hand || !world?.contains(e.target as Node) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    hand = { id: e.pointerId, x: e.clientX, t: e.timeStamp, speed: 0 };
    // a hand on the world stops a walk that was still coasting, as it stops a spun globe
    if (!loading()) ask = askFor(me.at);
    html.classList.add('is-walk-held');
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!hand || e.pointerId !== hand.id) return;
      const metres = (hand.x - e.clientX) * pxToM; // the hand goes left, the visitor goes left (`along` grows)
      const dt = Math.max(1, e.timeStamp - hand.t) / 1000;
      hand.speed = lerp(hand.speed, metres / dt, Math.min(1, dt / 0.06));
      hand.x = e.clientX;
      hand.t = e.timeStamp;
      push(metres);
    },
    { passive: true },
  );
  const letGo = (e: PointerEvent) => {
    if (!hand || e.pointerId !== hand.id) return;
    // a hand that had stopped before it let go throws nothing
    const thrown = e.type === 'pointerup' && e.timeStamp - hand.t < 80 && !reducedMotion ? hand.speed : 0;
    push(Math.max(-FLICK_MAX, Math.min(FLICK_MAX, thrown)) * COAST_S);
    hand = null;
    html.classList.remove('is-walk-held');
  };
  window.addEventListener('pointerup', letGo);
  window.addEventListener('pointercancel', letGo);

  // --- a sideways wheel or a two-finger swipe: the picture follows the fingers, as a page would ---
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.deltaX === 0 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
      push(e.deltaX * (e.deltaMode === 1 ? 16 : 1) * WHEEL_M);
    },
    { passive: true },
  );

  // --- the arrow keys, held: anywhere on the page, and the same on the focused slider ---
  const keys = { left: false, right: false };
  const onKey = (e: KeyboardEvent, down: boolean) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (down && !awake) return;
    if (down && (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)) return;
    if (down) e.preventDefault();
    const left = e.key === 'ArrowLeft';
    keys[left ? 'left' : 'right'] = down;
    if (down && !e.repeat) push(left ? KEY_STEP_M : -KEY_STEP_M);
  };
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
  });

  // --- the slider: it sets a place, and the visitor walks there ---
  let sliding = false;
  shore.addEventListener('input', () => {
    sliding = true;
    if (awake && !loading()) ask = askFor(SHORE_M - Number(shore.value));
  });
  shore.addEventListener('change', () => (sliding = false));

  // --- the lantern: the journey's own, on the water where the sun's road runs to your feet ---
  const spot = eyeAt(alongFor(SUN_AZIMUTH));
  const sun = [Math.sin((SUN_AZIMUTH * Math.PI) / 180), Math.cos((SUN_AZIMUTH * Math.PI) / 180)] as const;
  const lanternAt: Vec3 = [spot[0] + sun[0] * LANTERN_AHEAD_M, spot[1] + sun[1] * LANTERN_AHEAD_M, 0];
  const lantern = createLantern({
    at: lanternAt,
    inPlay: () => share > 0,
    tint: LANTERN_AMBER,
    level: () => lerp(LANTERN_DARK, LANTERN_LIT, flame),
  });

  // tools only (screenshots, checks): stand somewhere at once; where the visitor is, and how far the sun is in
  (window as unknown as { __walk?: unknown }).__walk = {
    to: (along: number) => {
      ask = askFor(along);
      me = { at: softEnd(ask), speed: 0 };
    },
    now: () => ({ at: me.at, ask, alignment, flame, place: sunPlace }),
  };

  /** the words, the slider and the tone, from where the visitor now is */
  const tell = (dtS: number) => {
    if (word.classList.contains('is-on') && Math.abs(me.at - START_M) > UNDERSTOOD_M) word.classList.remove('is-on');
    if (!sliding) {
      const value = (SHORE_M - me.at).toFixed(1);
      if (shore.value !== value) shore.value = value;
    }
    const place = sunPlaceAt(me.at, SUN_AZIMUTH);
    if (place !== sunPlace) {
      sunPlace = place;
      shore.setAttribute('aria-valuetext', SUN_WORDS[place]);
    }
    if (!readySaid && !loading()) {
      readySaid = true;
      const status = document.getElementById('ld-status');
      if (status) status.textContent = 'Coast is ready. Hold the left or right arrow key to walk the shore.';
    }
    if (alignment < LOST) found = false;
    heldFor = alignment >= FOUND ? heldFor + dtS : 0;
    if (found || heldFor < FOUND_HOLD_S) return;
    found = true;
    sound.bell();
    if (lineSaid) return;
    lineSaid = true;
    line.textContent = LINE;
    line.classList.add('is-on');
    window.setTimeout(() => line.classList.remove('is-on'), LINE_MS);
  };

  return {
    lantern,
    get awake() {
      return awake;
    },
    wake(on) {
      if (on === awake) return;
      awake = on;
      html.classList.toggle('is-walk', on);
      shore.hidden = !on;
      word.classList.toggle('is-on', on && Math.abs(me.at - START_M) <= UNDERSTOOD_M);
      if (on) {
        readySaid = false;
        return;
      }
      // the hands let go, and the visitor stands where they stood
      hand = null;
      html.classList.remove('is-walk-held');
      keys.left = false;
      keys.right = false;
      keySpeed = 0;
      ask = askFor(me.at);
      me = { at: softEnd(ask), speed: 0 };
      line.classList.remove('is-on');
    },
    leave(pose, f, aspect) {
      share = Math.max(0, 1 - f);
      if (f >= LEFT_BEHIND) return;
      const bend = bendFrom(me.at);
      const aside = asideAt(f, bend);
      pose.position = pose.position.map((v, i) => v + ((from[i] as number) - (rode[i] as number)) * aside) as Vec3;
      // a hand's height more over the lantern, which lies right in the way
      pose.position[1] += OVER_LANTERN_M * smoothstep(0, 0.02, f) * share;
      const lean = leanAt(aspect);
      const through = lerp(0, turn(bearingAt(me.at), OPENING_SQUARE_DEG), bend) + bearingAt(me.at);
      const seen = yawAt(me.at, SUN_AZIMUTH, lean);
      const yaw = seen + turn(seen, through) * aimAt(f);
      pose.yaw = yaw - turn(pose.yaw, yaw) * (1 - gazeAt(f));
      pose.pitch = lerp(pose.pitch, pitchAt(aspect), lensAt(f));
      pose.fov = lerp(pose.fov, fovAt(aspect), lensAt(f));
    },
    restart() {
      ask = START_M;
      me = { at: START_M, speed: 0 };
      flame = 0;
      found = false;
    },
    look(pose, dtS, timeS, aspect, weight = 1) {
      share = weight;
      if (weight <= 0) return;
      const want = (keys.left ? KEY_SPEED : 0) - (keys.right ? KEY_SPEED : 0);
      keySpeed += (want - keySpeed) * (1 - Math.exp((-3 * dtS) / KEY_RAMP_S));
      if (Math.abs(keySpeed) > 0.01) push(keySpeed * dtS);
      me = follow(me, softEnd(ask), reducedMotion ? LAG_REDUCED_S : LAG_S, dtS);

      const eye = eyeAt(me.at);
      if (!reducedMotion) eye[2] += bobAt(timeS, me.speed);
      const at = toThree(eye);
      if (awake) {
        rode = [...pose.position];
        from = at;
      }
      const lean = leanAt(aspect);
      const yaw = yawAt(me.at, SUN_AZIMUTH, lean);
      const fov = fovAt(aspect);
      pose.position = pose.position.map((v, i) => lerp(v, at[i] as number, weight)) as Vec3;
      pose.yaw = yaw - turn(pose.yaw, yaw) * (1 - weight);
      pose.pitch = lerp(pose.pitch, pitchAt(aspect), weight);
      pose.fov = lerp(pose.fov, fov, weight);
      pose.roll = lerp(pose.roll ?? 0, 0, weight);
      pxToM = metresPerPixel(viewH, fov, lean);

      alignment = alignmentAt(me.at, SUN_AZIMUTH);
      // on the way in and out the lantern keeps its flame, and nothing is said
      if (!awake) return;
      const lit = smoothstep(0.25, 0.95, alignment);
      flame += (lit - flame) * (1 - Math.exp(-dtS / (lit > flame ? CATCH_S : DIE_S)));
      tell(dtS);
    },
    // a copy: `hour` is the journey's own table of Sunset, not ours to change
    light: (hour) =>
      share <= 0
        ? hour
        : { ...hour, road: hour.road * lerp(1, lerp(ROAD_HIDDEN, 1, sunShownAt(me.at, SUN_AZIMUTH)), share) },
  };
}
