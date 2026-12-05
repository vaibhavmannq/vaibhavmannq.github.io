/**
 * The loading screen (plan looks-then-speed L13; owner s44: "update the loading screen too - it's really bad"). Plain
 * HTML and CSS over the canvas, so it costs the GPU nothing while the world compiles behind it, and it is on screen
 * from the first paint (index.html), before any script runs. It stays until the opening stop is whole (every part it
 * shows has joined), then leaves with its own exit and the world is already there underneath: no half-built land.
 * Versions, `?ld=`: lantern (a paper lantern whose light is the progress, rising away at the end), horizon (a line of
 * light that grows into a dawn glow, then opens like an eyelid), still (the opening view itself, coming into focus,
 * crossing into the live world). Without `?ld=` the old path runs (poster, hairline, the lantern room).
 */
export type LoadingVersion = 'lantern' | 'horizon' | 'still';

const VERSIONS: readonly LoadingVersion[] = ['lantern', 'horizon', 'still'];

/** Pure: the version a page address asks for, or null for the old path. */
export function loadingVersion(search: string): LoadingVersion | null {
  const v = new URLSearchParams(search).get('ld');
  return VERSIONS.find((x) => x === v) ?? null;
}

/** Never shown for less than this from the page's start, so a cached visit still gets a beat, not a flash. */
export const LD_MIN_MS = 1800;
/** Never held longer than this from the page's start: only a safety net (s45: a slowed load had no land at 20 s). */
export const LD_CAP_MS = 45000;
/** Each version's exit, in ms (matches world.css). */
export const LD_EXIT_MS: Record<LoadingVersion, number> = { lantern: 2600, horizon: 2100, still: 2900 };
/** At 100 the screen holds this long before it leaves (s45: a jump from the creep's 94 straight into the exit read as cheap). */
export const LD_HOLD_MS = 650;

/**
 * Pure: the share to show at `elapsedMs` when `real` (0..1) is loaded. The opening stop's parts compile side by side and
 * join within a second of each other (s45: 30 % for 7 s, then done), so the shown share also creeps on its own toward
 * 0.9 (0.57 at 5 s, 0.78 at 10 s); never above 0.97 until really done.
 */
export function shownShare(elapsedMs: number, real: number): number {
  const creep = 0.9 * (1 - Math.exp(-elapsedMs / 5000));
  if (real >= 1) return 1;
  return Math.min(0.97, Math.max(creep, real));
}

/** Frames this long (ms) count as a stall: the world is still settling. */
export const LD_STALL_MS = 200;
/** Once whole, the world must run this long without a stall before the screen leaves (s45: a 2.6-3 s freeze came
 * ~1 s after the last part joined, right inside the hand-off). */
export const LD_CALM_MS = 1200;
/** ...but the screen never waits for calm longer than this after the world is whole. */
export const LD_CALM_CAP_MS = 8000;

/** Pure: whether the world has settled: no stall for LD_CALM_MS, or LD_CALM_CAP_MS since it was whole. */
export function settled(nowMs: number, lastStallMs: number, wholeAtMs: number): boolean {
  return nowMs - lastStallMs >= LD_CALM_MS || nowMs - wholeAtMs >= LD_CALM_CAP_MS;
}

/** Pure: whether the screen may leave now. */
export function mayLeave(elapsedMs: number, real: number): boolean {
  return elapsedMs >= LD_CAP_MS || (real >= 1 && elapsedMs >= LD_MIN_MS);
}

export interface LoadingScreen {
  readonly version: LoadingVersion;
  /** The real share loaded, 0..1. */
  progress(real: number): void;
  /** Plays the exit; resolves once the screen is gone. */
  leave(): Promise<void>;
}

export function installLoadingScreen(version: LoadingVersion): LoadingScreen | null {
  const el = document.getElementById('loader');
  if (!el) return null;
  const html = document.documentElement;
  let real = 0;
  let lastSet = -1;
  let gone = false;
  const paint = () => {
    if (gone) return;
    const p = shownShare(performance.now(), real);
    // only real steps reach the style (the CSS eases between them): a style change a frame would repaint the still's blur
    if (Math.abs(p - lastSet) >= 0.01) {
      el.style.setProperty('--p', p.toFixed(3));
      const pct = el.querySelector<HTMLElement>('[data-ld-pct]');
      if (pct) pct.textContent = `${Math.round(p * 100)}`;
      lastSet = p;
    }
  };
  const timer = window.setInterval(paint, 120);
  paint();
  return {
    version,
    progress(share) {
      real = Math.max(real, share);
    },
    leave() {
      real = 1;
      paint();
      window.clearInterval(timer);
      gone = true;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // `?ldx=fade` (s45 A/B): the plain cross-fade of the first round, 1.5 s
      const fade = html.dataset.ldx === 'fade';
      return new Promise((resolve) => {
        window.setTimeout(
          () => {
            html.classList.add('is-ld-out');
            window.setTimeout(
              () => {
                el.hidden = true;
                html.classList.add('is-ld-gone');
                resolve();
              },
              reduced ? 700 : fade ? 1500 : LD_EXIT_MS[version],
            );
          },
          reduced ? 0 : LD_HOLD_MS,
        );
      });
    },
  };
}
