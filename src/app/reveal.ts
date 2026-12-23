import { LD_STALL_MS, type LoadingScreen, mayLeave, settled } from '../loading/screen';
import { joinedShare } from '../world/partOrder';

/** What the first view's watcher reads and calls (boot.ts owns them). */
export interface RevealDeps {
  /** the parts joined so far, by name */
  joined: ReadonlyMap<string, number>;
  /** the parts that failed and will never join: they count as settled, or one lost file would hold the loading screen to its
   * cap */
  failed: ReadonlySet<string>;
  /** the parts the opening place shows */
  wanted: readonly string[];
  showProgress(share: number): void;
  loadingScreen: LoadingScreen | null;
  /** builds still compiling off the frame (0 with no pipeline) */
  pendingBuilds(): number;
  /** the whole opening place has joined: the audio device may open now, behind the screen */
  onWhole(): void;
  /** the loading screen has gone (or, without one, the scene is shown) */
  onShown(): void;
  /** without a loading screen, the latest the first view waits (performance.now ms) */
  revealBy: number;
}

/**
 * Watches the first view arrive, once per frame. With a loading screen: it waits for the whole opening place (capped),
 * then for the world to run calm (no stall lately, nothing building off the frame, so nothing pops in after the exit),
 * then plays the screen's exit over the world. Without one: the scene shows once its place has joined or at `revealBy`.
 * Moved out of boot.ts (C8).
 */
export function watchReveal(d: RevealDeps): void {
  let lastWatch = performance.now();
  let lastStall = lastWatch;
  let wholeAt = -1;
  let calmMarked = false;
  const tick = () => {
    const share = joinedShare(new Set([...d.joined.keys(), ...d.failed]), d.wanted);
    d.showProgress(0.3 + 0.7 * share);
    const screen = d.loadingScreen;
    if (screen) {
      const now = performance.now();
      if (now - lastWatch > LD_STALL_MS) lastStall = now;
      lastWatch = now;
      if (share >= 1 && wholeAt < 0) {
        wholeAt = now;
        performance.mark('ld:whole');
        d.onWhole();
      }
      if (d.pendingBuilds() > 0) lastStall = now;
      const calm = wholeAt >= 0 && settled(now, lastStall, wholeAt);
      if (calm && !calmMarked) {
        calmMarked = true;
        performance.mark('ld:calm');
      }
      if (mayLeave(now, share) && (calm || share < 1)) {
        performance.mark('ld:leave');
        // the work that waits for the first view (the other hours' light maps) starts once the screen has gone, so
        // its uploads do not stall the hand-off (s45: a 2.6 s freeze as the exit began)
        void screen.leave().then(d.onShown);
      } else requestAnimationFrame(tick);
      return;
    }
    if (share >= 1 || performance.now() >= d.revealBy) d.onShown();
    else requestAnimationFrame(tick);
  };
  tick();
}
