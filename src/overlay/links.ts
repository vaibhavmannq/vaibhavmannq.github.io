import { rideMs } from '../journey/pace';
import { stopIndex } from '../journey/stops';
import { isHeld, nearestStop, stopCentre, type Track } from '../journey/timeline';
import { STOP_IDS } from '../journey/types';
import type { ScrollController } from '../scroll/scroll';

/** The stop a URL asks for: `#night`, or the test flag `?stop=night`. -1 when it names no stop. */
export function targetFromLocation(hash: string, search: string): number {
  const fromHash = stopIndex(hash.replace(/^#/, ''));
  if (fromHash >= 0) return fromHash;
  return stopIndex(new URLSearchParams(search).get('stop') ?? '');
}

/** A neighbour is close enough to fly to; anything further fades straight there (spec §8.4). */
export const jumpPlan = (from: number, to: number): 'glide' | 'fade' => {
  // `?stops=4`: neighbours among the held places (the places passed through between them don't count)
  const [lo, hi] = from < to ? [from, to] : [to, from];
  const between = STOP_IDS.slice(lo + 1, hi).filter(isHeld).length;
  return between === 0 ? 'glide' : 'fade';
};

/** Touch snap points as scroll progress: the top, every stop's middle, the bottom. */
export function snapStops(track: Track): number[] {
  return STOP_IDS.flatMap((id, i) =>
    !isHeld(id) ? [] : [i === 0 ? 0 : i === STOP_IDS.length - 1 ? 1 : stopCentre(track, i) / track.total],
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms));

export interface Jumps {
  go(index: number): Promise<void>;
  /** Jump with no fade (a link opened on load). */
  goNow(index: number): void;
  /** Resolves when a stop is ready to show (its sky loaded); set once the world exists. */
  ready: (index: number) => Promise<void>;
}

/** `fadeMs` matches the veil's CSS transition (world.css). */
export function createJumps(
  scroll: ScrollController,
  track: Track,
  setVeil: (opacity: number) => void,
  fadeMs = 400,
): Jumps {
  const at = (index: number) => stopCentre(track, index) / track.total;
  const jumps: Jumps = {
    ready: () => Promise.resolve(),
    goNow(index) {
      scroll.scrollToProgress(at(index), true);
    },
    async go(index) {
      const from = nearestStop(track, scroll.progress() * track.total);
      if (jumpPlan(from, index) === 'glide') {
        // a neighbour is a ride, at the flight's designed length (Amendment 1 §7)
        const u = scroll.progress() * track.total;
        scroll.glideToProgress(at(index), true, rideMs(track, u, stopCentre(track, index)));
        return;
      }
      setVeil(1);
      try {
        await wait(fadeMs);
        scroll.scrollToProgress(at(index), true);
        // A place that fails to load must never leave the veil over the page (I1): its still shows instead.
        await Promise.race([jumps.ready(index).catch(() => undefined), wait(500)]);
      } finally {
        setVeil(0);
      }
    },
  };
  return jumps;
}
