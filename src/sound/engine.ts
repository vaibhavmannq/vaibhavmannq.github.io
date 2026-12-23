import { HOURS } from '../journey/hours';
import { SHOTS } from '../journey/shots';
import { STOP_IDS, type StopId, toThree, type Vec3 } from '../journey/types';
import { WORLD } from '../shared/base';
import { fallsPan, type Levels, LOOPS, type LoopId, mix } from './mixer';

/**
 * The sound engine (plan M8 Task 9; design 2026-11-20-sound-design.md). Silent and empty until the visitor turns it
 * on: the AudioContext is made inside that tap (browsers allow sound only after one), and the loops are fetched then,
 * the ones the current place plays first. Every loop runs all the time at its mixer level; levels glide (no clicks), the
 * whole fades in over 1.5 s and out over 0.4 s, and the context pauses while the tab is hidden.
 */

/** Overall level (design §3: a backdrop, about −20 dBFS on average with every loop normalised alike). */
export const MASTER = 0.55;
/**
 * Each file holds its 36 s loop plus the loop's own first LOOP_START seconds again at the end (make_loops, s22): AAC
 * starts with a few ms of encoder padding, so the player loops LOOP_START..end and that padding never reaches a join.
 */
export const LOOP_START = 0.1;
/** Each loop's trim against the others once normalised (the falls and wind are broadband: a little lower). */
export const TRIM: Levels = {
  'cove-lap': 1,
  'cove-evening': 0.8,
  'open-sea': 1,
  falls: 0.85,
  'night-air': 0.8,
  'ridge-wind': 0.8,
  'dawn-chorus': 0.9,
};

export interface FrameIn {
  a: number;
  b: number;
  hourWeight: number;
  /** s62: the hour shown (STOP_IDS indices), when the world draws one; absent: the place's own (a, b, hourWeight) */
  when?: { a: number; b: number; hourWeight: number };
}

export interface Sound {
  readonly on: boolean;
  /** Makes the audio context ahead of the first toggle (silent, suspended; no loop fetched). */
  prepare(): void;
  /** Turns sound on or off; must be called from the click itself the first time. */
  toggle(): Promise<boolean>;
  /** The places and the hour's turn, every frame (with or without a GPU). */
  frame(f: FrameIn): void;
  /** The eye's real position (three.js axes) and coast yaw, when the world is drawn. */
  eye(position: Vec3, yawDeg: number): void;
  /** Sunset's gust now, 0..1, weighted by Sunset's share of the frame (Task 16k); 0 when the world is not drawn. */
  gust(amp: number): void;
  /** One soft bell through the same output, made here (no file): the walk's found moment. Silent while sound is off. */
  bell(): void;
}

/** The bell (`bell()`): a singing bowl's few partials, [times the note, loudness, seconds to die away]. */
const BELL_HZ = 293.66; // D4
const BELL_PARTIALS = [
  [1, 1, 4.5],
  [2.01, 0.32, 3.2],
  [2.98, 0.14, 1.8],
] as const;
/** Its loudest, under the sea's loops, and the seconds it takes to swell (no strike, so it never startles). */
const BELL_LEVEL = 0.16;
const BELL_RISE_S = 0.09;

const stopEye = (id: StopId): Vec3 => toThree([SHOTS[id].cam[0], SHOTS[id].cam[1], SHOTS[id].eyeZ]);

export function createSound(base = `${WORLD}sound/`): Sound {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let pan: StereoPannerNode | null = null;
  const gains = new Map<LoopId, GainNode>();
  let on = false;
  /** the loops are fetched on the first toggle on */
  let started = false;
  let eyeAt: { position: Vec3; yaw: number } | null = null;
  let gustNow = 0;
  // s50: the eye's speed (m/s), eased over ~0.5 s; a jump (Back, Fly again) is not flight
  let speed = 0;
  let lastEye: { position: Vec3; t: number } | null = null;
  let last = 0;

  /** The context and its graph, silent. s51: making it opens the audio device, ~220 ms of a blocked page on the laptop;
   * inside the first Go on that froze move 1's first frame, so boot makes it behind the loading screen (`prepare`). */
  const makeContext = (): AudioContext => {
    const c = new AudioContext();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    master = c.createGain();
    master.gain.value = 0;
    master.connect(comp).connect(c.destination);
    pan = c.createStereoPanner();
    pan.connect(master);
    for (const id of LOOPS) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(id === 'falls' ? pan : master);
      gains.set(id, g);
    }
    document.addEventListener('visibilitychange', () => {
      if (!ctx || !on) return;
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
    ctx = c;
    return c;
  };

  const start = async (first: Levels) => {
    const c = ctx ?? makeContext();
    // the loops the visitor hears now come first, then the rest, one at a time (no burst on a slow line)
    const order = [...LOOPS].sort((x, y) => first[y] - first[x]);
    for (const id of order) {
      try {
        const res = await fetch(`${base}${id}.m4a`);
        if (!res.ok) continue;
        const buffer = await c.decodeAudioData(await res.arrayBuffer());
        const src = c.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.loopStart = LOOP_START;
        src.loopEnd = buffer.duration;
        src.connect(gains.get(id) as GainNode);
        src.start(0, LOOP_START + Math.random() * (buffer.duration - LOOP_START));
      } catch {
        // a loop that fails to load stays silent; the others play
      }
    }
  };

  let current: FrameIn = { a: 0, b: 0, hourWeight: 0 };
  const levels = (): Levels => {
    const a = STOP_IDS[current.a] ?? 'golden';
    const b = STOP_IDS[current.b] ?? a;
    const w = current.hourWeight;
    // the wind's force is the hour's (s62); the place's eye and bed stay the place's
    const when = current.when ?? current;
    const ha = STOP_IDS[when.a] ?? a;
    const hb = STOP_IDS[when.b] ?? ha;
    const hw = when.hourWeight;
    const beaufort = HOURS[ha].world.beaufort * (1 - hw) + HOURS[hb].world.beaufort * hw;
    const eye = eyeAt?.position ?? (w < 0.5 ? stopEye(a) : stopEye(b));
    return mix({ a, b, w, hour: { a: ha, b: hb, w: hw }, beaufort, eye, gust: gustNow, speed });
  };

  return {
    get on() {
      return on;
    },
    prepare() {
      if (ctx || typeof AudioContext === 'undefined') return;
      // made without a tap it starts suspended (autoplay rules); where it starts running, it is silent until the toggle
      try {
        void makeContext().suspend();
      } catch (error) {
        // no audio device, or too many contexts: the world goes on without sound
        console.warn('no sound', error);
      }
    },
    async toggle() {
      if (!ctx) {
        try {
          makeContext();
        } catch (error) {
          console.warn('no sound', error);
          return false;
        }
      }
      on = !on;
      if (on && !started) {
        started = true;
        void start(levels());
      }
      const c = ctx as AudioContext | null;
      if (!c || !master) return on;
      const now = c.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      if (on) {
        await c.resume();
        master.gain.linearRampToValueAtTime(MASTER, now + 1.5);
      } else {
        master.gain.linearRampToValueAtTime(0, now + 0.4);
        setTimeout(() => {
          if (!on) void c.suspend();
        }, 450);
      }
      return on;
    },
    frame(f) {
      current = f;
      if (!ctx || !on) return;
      // ten times a second is plenty for levels that glide over ~0.4 s
      const t = performance.now();
      if (t - last < 100) return;
      last = t;
      const l = levels();
      const now = ctx.currentTime;
      for (const id of LOOPS) gains.get(id)?.gain.setTargetAtTime(l[id] * TRIM[id], now, 0.4);
      if (pan && eyeAt) pan.pan.setTargetAtTime(fallsPan(eyeAt.position, eyeAt.yaw), now, 0.3);
    },
    eye(position, yaw) {
      eyeAt = { position, yaw };
      const t = performance.now() / 1000;
      if (lastEye) {
        const dt = t - lastEye.t;
        const d = Math.hypot(
          position[0] - lastEye.position[0],
          position[1] - lastEye.position[1],
          position[2] - lastEye.position[2],
        );
        if (dt > 0 && dt < 0.25 && d < 60) speed += (d / dt - speed) * (1 - Math.exp(-dt / 0.5));
        else if (d >= 60) speed = 0;
      }
      lastEye = { position: [position[0], position[1], position[2]], t };
    },
    gust(amp) {
      gustNow = amp;
    },
    bell() {
      if (!ctx || !master || !on) return;
      const now = ctx.currentTime;
      for (const [times, loud, dieS] of BELL_PARTIALS) {
        const tone = ctx.createOscillator();
        const level = ctx.createGain();
        tone.frequency.value = BELL_HZ * times;
        level.gain.setValueAtTime(0, now);
        level.gain.linearRampToValueAtTime(BELL_LEVEL * loud, now + BELL_RISE_S);
        level.gain.exponentialRampToValueAtTime(0.0001, now + BELL_RISE_S + dieS);
        tone.connect(level).connect(master);
        tone.start(now);
        tone.stop(now + BELL_RISE_S + dieS);
      }
    },
  };
}
