import { clampTier, MAX_TIER, type Tier } from './tiers';

export interface GovernorOptions {
  windowMs: number;
  /**
   * Step down when the 95th-percentile interval between rendered frames is above this many target intervals.
   * The target is what the pacer renders at (app/refresh.ts): 16.7 ms on a 60 Hz screen, 22.2 ms on a 90 Hz
   * screen that renders every second vsync. At 60 Hz, 1.2 × 16.7 = 20 ms: S16's threshold, unchanged.
   */
  downRatio: number;
  /** Count a window as fast below this many target intervals: 1.05 × 16.7 = 17.5 ms at 60 Hz, as S16. */
  upRatio: number;
  upWindowsRequired: number;
  /**
   * Slow windows in a row before a step down (s24: one notification or background app on the owner's phone, a 234 ms
   * frame, cost a tier for the whole visit, as a step down also lowers the ceiling).
   */
  downWindowsRequired: number;
  cooldownMs: number;
  /**
   * Step ups are only allowed this long after the journey starts. Since D49 (s24) a step up happens only while the
   * camera moves, where the motion hides it, so it needs no time limit: the owner's phone, reading at Golden for the
   * first 20 s, never climbed past mid. Kept as an option for the tests.
   */
  settleMs: number;
  /**
   * Frames in this first stretch after the start (or a reset) are not judged: loading, shader builds and texture uploads
   * say nothing about the device. Without it the owner's phone fell to low in its first second and stayed there (s04).
   */
  warmupMs: number;
}

/** How long a tier that proved too slow stays shut before its one second chance, ms (past the heavy ride itself). */
export const REOPEN_MS = 8000;
/** Fast windows (about seconds) a tier must have held before a drop to earn its second chance. */
export const REOPEN_EARNED = 8;
/** After a step up, the frames this long (ms) are the change's own hitch and are not judged. */
export const PROBE_SETTLE_MS = 300;

export const DEFAULT_GOVERNOR: GovernorOptions = {
  windowMs: 1000,
  // A healthy device renders exactly on its target interval, so the down ratio sits above it (frames are only
  // "slow" once a vsync is actually being missed) and the up ratio just above it, with slack for jitter.
  downRatio: 1.2,
  upRatio: 1.05,
  upWindowsRequired: 3,
  downWindowsRequired: 2,
  cooldownMs: 2000,
  settleMs: Number.POSITIVE_INFINITY,
  warmupMs: 0,
};

/** Nearest-rank percentile, e.g. p = 0.95 gives the value 95% of samples are at or below. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[rank] as number;
}

export class Governor {
  private tier: Tier;
  private readonly options: GovernorOptions;
  private samples: number[] = [];
  private windowStart: number | null = null;
  private fastWindows = 0;
  private slowWindows = 0;
  private lastChange = Number.NEGATIVE_INFINITY;
  /** A slow window closed while the visitor was scrolling: step down as soon as a change is allowed. */
  private pendingDown = false;
  /** Enough fast moving windows closed while scrolling: step up as soon as a change is allowed. */
  private pendingUp = false;
  /** Frames in the open window rendered while the camera moved. */
  private moving = 0;
  /**
   * The highest tier still allowed. A tier that has proved too slow is never returned to: without this the
   * governor flapped between two tiers forever, because scrolling frames are slower than standing-still
   * ones, so every stop stepped down and every few quiet seconds stepped back up — which the visitor sees
   * as the scene blinking each time they settle on a page (owner, 2026-09-25; journey-flow review M10).
   */
  private ceiling: Tier;
  /**
   * One second chance (s31, R233): a tier that proved too slow may open once more, REOPEN_MS later, through the normal
   * step-up (three fast windows, only while the camera moves, D49: never at rest, so no blink). A heavy ride used to cost
   * the rest of the night its tier (the phone fell to mid on Midnight → Before dawn and stayed there). A second slow
   * verdict at that tier shuts it for the visit.
   */
  private reopenTier: Tier | null = null;
  private reopenAt = Number.POSITIVE_INFINITY;
  private readonly droppedFrom = new Set<Tier>();
  /** Fast windows closed at the current tier: a tier earns its second chance only after proving itself (REOPEN_EARNED). */
  private fastHere = 0;
  /**
   * s51: a step up is on probation until the cooldown ends: one slow window takes it back. With the cooldown and two
   * slow windows a failed climb ran ~3 s of slow frames (move 2 on the laptop, every visit, after the world's last
   * part joined and the governor was reset).
   */
  private probing = false;
  /** When the journey started, for the settle window. Set from the first sample. */
  private startedAt: number | null = null;
  /** The interval between rendered frames on a healthy device (app/refresh.ts). */
  private targetMs = 1000 / 60;

  constructor(tier: Tier, options: GovernorOptions = DEFAULT_GOVERNOR) {
    this.tier = tier;
    this.options = options;
    this.ceiling = MAX_TIER;
  }

  // Not read in production (boot.ts tracks its own `tier`); kept for the unit tests, which
  // read it directly to assert the governor's internal state (M1).
  get current(): Tier {
    return this.tier;
  }

  /**
   * Take a tier chosen by hand (the HUD, the benchmark, `?tier=`) or a fresh start (the world base just arrived) as the
   * governor's own: the ceiling opens again and the warm-up starts over.
   */
  reset(tier: Tier, nowMs: number, ceiling: Tier = MAX_TIER): void {
    this.tier = tier;
    // the tier test behind the poster (D49) sets the ceiling: it only steps down from there
    this.ceiling = Math.max(tier, ceiling) as Tier;
    this.reopenTier = null;
    this.reopenAt = Number.POSITIVE_INFINITY;
    this.droppedFrom.clear();
    this.fastHere = 0;
    this.probing = false;
    this.samples = [];
    this.windowStart = null;
    this.fastWindows = 0;
    this.slowWindows = 0;
    this.pendingDown = false;
    this.pendingUp = false;
    this.moving = 0;
    this.startedAt = nowMs;
    this.lastChange = Number.NEGATIVE_INFINITY;
  }

  /** Tell the governor what "on time" is: the pacer's target interval. Called every frame; cheap. */
  setTargetInterval(ms: number): void {
    if (Math.abs(ms - this.targetMs) < 0.01) return;
    this.targetMs = ms;
    // Frames measured against the old target say nothing about the new one: judging a window that spans a 60 → 144 Hz
    // change against the 144 Hz budget stepped a fast device down (final review I4). Start afresh.
    this.samples = [];
    this.windowStart = null;
    this.fastWindows = 0;
    this.pendingDown = false;
    this.pendingUp = false;
    this.moving = 0;
  }

  /**
   * Record one rendered frame. Returns the new tier when it changes, otherwise null.
   * While `canChange` is false (the visitor is scrolling) the tier never changes. Windows are still
   * measured, and a slow window that closes mid-scroll is remembered: its step-down is applied on the
   * first sample after scrolling stops (spec §5.6, never mid-scroll). Fast windows keep counting
   * toward a step up.
   * `moving` says the camera moved for this frame. A fast window counts toward a step up only when most of its frames
   * moved: frames at rest are cheap and say nothing about flights (s05: the owner's phone stepped up to high at rest,
   * then fell to low in the first flights). Slow windows count however they were rendered.
   */
  sample(frameMs: number, nowMs: number, canChange = true, moving = true): Tier | null {
    this.startedAt ??= nowMs;
    if (nowMs - this.startedAt < this.options.warmupMs) return null;
    // A window left open across the idle 30 fps mode or a hidden tab is stale, and this frame's
    // interval spans the gap. Start again rather than judge it (journey-flow review I4).
    if (this.windowStart !== null && nowMs - this.windowStart > 2 * this.options.windowMs) {
      this.samples = [];
      this.moving = 0;
      this.windowStart = null;
      return null;
    }
    // A step up waits for a moving frame (D49): never while the visitor reads, as a sharper picture popping in at a stop
    // read as the page blinking (owner, 2026-09-25); in flight the motion hides it.
    if (this.pendingUp && !this.pendingDown && moving && nowMs - this.lastChange >= this.options.cooldownMs) {
      this.pendingUp = false;
      this.fastWindows = 0;
      if (this.mayStepUp(nowMs)) {
        this.samples = [];
        this.moving = 0;
        this.windowStart = nowMs + PROBE_SETTLE_MS;
        return this.changeTo(this.tier + 1, nowMs);
      }
    }
    if (this.pendingDown && canChange && nowMs - this.lastChange >= this.options.cooldownMs) {
      this.pendingDown = false;
      this.fastWindows = 0;
      this.samples = [];
      this.windowStart = nowMs;
      return this.changeTo(this.tier - 1, nowMs);
    }
    if (this.windowStart === null) this.windowStart = nowMs;
    if (nowMs < this.windowStart) return null;
    this.samples.push(frameMs);
    if (moving) this.moving += 1;
    if (nowMs - this.windowStart < this.options.windowMs) return null;

    const slowFrames = percentile(this.samples, 0.95);
    const mostlyMoving = this.moving * 2 > this.samples.length;
    this.samples = [];
    this.moving = 0;
    this.windowStart = nowMs;

    if (nowMs - this.lastChange < this.options.cooldownMs) {
      this.fastWindows = 0;
      if (this.probing && slowFrames > this.options.downRatio * this.targetMs) {
        this.probing = false;
        this.pendingUp = false;
        if (canChange) return this.changeTo(this.tier - 1, nowMs);
        this.pendingDown = true;
      }
      return null;
    }
    this.probing = false;
    if (slowFrames > this.options.downRatio * this.targetMs) {
      this.fastWindows = 0;
      this.pendingUp = false;
      this.slowWindows += 1;
      if (this.slowWindows < this.options.downWindowsRequired) return null;
      this.slowWindows = 0;
      if (canChange) return this.changeTo(this.tier - 1, nowMs);
      this.pendingDown = true;
      return null;
    }
    this.slowWindows = 0;
    // s51: only a fast window in motion earns the second chance: at rest frames are cheap and say nothing about rides
    // (this laptop held mid only while resting at Golden, earned it, and stuttered ~3 s on mid at the end of move 1)
    if (slowFrames < this.options.upRatio * this.targetMs && mostlyMoving) this.fastHere += 1;
    if (slowFrames < this.options.upRatio * this.targetMs) {
      // A fast window at rest neither vouches for a higher tier nor breaks a run of fast moving ones.
      if (!mostlyMoving) return null;
      this.fastWindows += 1;
      if (this.fastWindows >= this.options.upWindowsRequired) {
        if (moving && !this.pendingDown && this.mayStepUp(nowMs)) {
          this.fastWindows = 0;
          this.windowStart = nowMs + PROBE_SETTLE_MS;
          return this.changeTo(this.tier + 1, nowMs);
        }
        if (!moving && !this.pendingDown) this.pendingUp = true;
      }
      return null;
    }
    this.fastWindows = 0;
    this.pendingUp = false;
    return null;
  }

  /** Ups are for settling on the right tier early, not for changing the picture while someone reads. */
  private mayStepUp(nowMs: number): boolean {
    return this.tier < this.capAt(nowMs) && nowMs - (this.startedAt ?? nowMs) < this.options.settleMs;
  }

  /** The highest tier allowed now: the ceiling, or the tier given its second chance once REOPEN_MS have passed. */
  private capAt(nowMs: number): Tier {
    return this.reopenTier !== null && nowMs >= this.reopenAt
      ? (Math.max(this.ceiling, this.reopenTier) as Tier)
      : this.ceiling;
  }

  private changeTo(target: number, nowMs: number): Tier | null {
    const wanted = clampTier(target);
    const next = wanted > this.tier ? (Math.min(wanted, this.capAt(nowMs)) as Tier) : wanted;
    if (next === this.tier) return null;
    if (next < this.tier) {
      // Stepping down means this tier could not hold the frame rate: shut the door on it, once for a while, then for good
      const from = this.tier;
      this.ceiling = next;
      if (this.droppedFrom.has(from)) {
        if (this.reopenTier === from) this.reopenTier = null;
      } else {
        this.droppedFrom.add(from);
        // only a tier that held for a while (a heavy ride, not a device that never could): else shut for good
        this.reopenTier = this.fastHere >= REOPEN_EARNED ? from : null;
        this.reopenAt = nowMs + REOPEN_MS;
      }
    } else if (this.reopenTier !== null && next >= this.reopenTier) {
      this.ceiling = Math.max(this.ceiling, next) as Tier;
      this.reopenTier = null;
    }
    this.probing = next > this.tier;
    this.tier = next;
    this.fastHere = 0;
    this.lastChange = nowMs;
    return next;
  }
}
