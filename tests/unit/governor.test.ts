import { describe, expect, it } from 'vitest';
import { DEFAULT_GOVERNOR, Governor, percentile, REOPEN_EARNED, REOPEN_MS } from '../../src/quality/governor';
import { MAX_TIER, type Tier } from '../../src/quality/tiers';

/** Feed ~1 s of frames (62 samples at 60 Hz). Returns the tier change reported during that window, if any. */
// The tests below were written when one slow window stepped down; they test the cooldown, waiting changes, the ceiling
// and the warm-up, so they keep a one-window step. The two-window default (s24) is tested at the end.
const ONE_SLOW = { ...DEFAULT_GOVERNOR, downWindowsRequired: 1 };

function runWindow(
  governor: Governor,
  frameMs: number,
  startMs: number,
  canChange = true,
  moving = true,
): { change: Tier | null; endMs: number } {
  let change: Tier | null = null;
  let t = startMs;
  for (let i = 0; i < 62; i++) {
    t = startMs + i * (1000 / 60);
    const result = governor.sample(frameMs, t, canChange, moving);
    if (result !== null) change = result;
  }
  return { change, endMs: t + 1000 / 60 };
}

describe('percentile', () => {
  it('returns the value below which the given share of samples fall', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(values, 0.95)).toBe(95);
    expect(percentile(values, 0.5)).toBe(50);
    expect(percentile([7], 0.95)).toBe(7);
  });

  it('does not reorder the caller array', () => {
    const values = [3, 1, 2];
    percentile(values, 0.5);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe('Governor', () => {
  // The owner, 2026-09-25: the scene blinked a few seconds after coming to rest on every page. A tier
  // change is visible, and scrolling frames are slower than standing-still ones, so the governor stepped
  // down at each stop and back up during each quiet spell, forever.
  it('never returns to a tier that has proved too slow twice (s31: one second chance)', () => {
    const governor = new Governor(3, ONE_SLOW);
    let t = 0;
    // ultra held for a while (a ride or two), then one heavy ride
    for (let i = 0; i < REOPEN_EARNED; i++) ({ endMs: t } = runWindow(governor, 16, t + 2100));
    expect(governor.current).toBe(3);
    ({ endMs: t } = runWindow(governor, 40, t));
    expect(governor.current).toBe(2);
    // shut at first: fast windows soon after the drop (inside REOPEN_MS) climb nothing
    for (let i = 0; i < 2; i++) ({ endMs: t } = runWindow(governor, 16, t + 2100));
    expect(governor.current).toBe(2);
    // its second chance, later, on fast moving frames
    t += REOPEN_MS;
    for (let i = 0; i < 4; i++) ({ endMs: t } = runWindow(governor, 16, t + 2100));
    expect(governor.current).toBe(3);
    // slow again: shut for the visit, however fast and however long after
    ({ endMs: t } = runWindow(governor, 40, t + 2100));
    expect(governor.current).toBe(2);
    t += 3 * REOPEN_MS;
    for (let i = 0; i < 8; i++) ({ endMs: t } = runWindow(governor, 16, t + 2100));
    expect(governor.current).toBe(2);
  });

  it('gives the second chance only while the camera moves (D49: never at rest, no blink)', () => {
    const governor = new Governor(3, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < REOPEN_EARNED; i++) t = runWindow(governor, 16, t + 2100).endMs;
    t = runWindow(governor, 40, t).endMs;
    t += REOPEN_MS;
    for (let i = 0; i < 6; i++) t = runWindow(governor, 16, t + 2100, true, false).endMs;
    expect(governor.current).toBe(2);
  });

  it('gives no second chance to a tier that held only at rest (s51: rest frames say nothing about rides)', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < REOPEN_EARNED + 2; i++) t = runWindow(governor, 16, t + 2100, true, false).endMs;
    t = runWindow(governor, 40, t).endMs;
    expect(governor.current).toBe(0);
    t += 3 * REOPEN_MS;
    for (let i = 0; i < 8; i++) t = runWindow(governor, 16, t + 2100).endMs;
    expect(governor.current).toBe(0);
  });

  it('takes back a step up that proves slow within about a second and a half (s51: a failed climb cost 3 s of a ride)', () => {
    const governor = new Governor(0);
    let t = 0;
    let upAt = -1;
    for (let i = 0; i < 4 && upAt < 0; i++) {
      const r = runWindow(governor, 16, t);
      if (r.change === 1) upAt = r.endMs;
      t = r.endMs;
    }
    expect(governor.current).toBe(1);
    // the higher tier is too slow: 30 ms frames, a hitch of 120 ms at the change
    let downAt = -1;
    governor.sample(120, t);
    for (let k = 0; k < 120 && downAt < 0; k++) {
      t += 30;
      if (governor.sample(30, t) === 0) downAt = t;
    }
    expect(downAt - upAt).toBeGreaterThan(0);
    expect(downAt - upAt).toBeLessThan(1600);
    // and a step up that holds is kept, its own hitch not counted
    const g2 = new Governor(0);
    t = 0;
    for (let i = 0; i < 4 && g2.current === 0; i++) t = runWindow(g2, 16, t).endMs;
    expect(g2.current).toBe(1);
    g2.sample(120, t);
    g2.sample(90, t + 120);
    for (let i = 0; i < 4; i++) t = runWindow(g2, 16, t + 200).endMs;
    expect(g2.current).toBeGreaterThanOrEqual(1);
  });

  it('gives no second chance to a tier that never held (a device that cannot)', () => {
    const governor = new Governor(2, ONE_SLOW);
    let t = runWindow(governor, 40, 0).endMs;
    expect(governor.current).toBe(1);
    t += 3 * REOPEN_MS;
    for (let i = 0; i < 8; i++) t = runWindow(governor, 16, t + 2100).endMs;
    expect(governor.current).toBe(1);
  });

  it('keeps stepping up in later flights (D49: no settle window), and still steps down', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;

    ({ endMs: t } = runWindow(governor, 16, t));
    ({ endMs: t } = runWindow(governor, 16, t));
    ({ endMs: t } = runWindow(governor, 16, t));
    expect(governor.current).toBe(2);

    // Well past the old 20 s settle window: a fast flight still earns the next tier (s24: the owner's phone read at
    // Golden for 20 s and never climbed past mid).
    t = 30_000;
    for (let i = 0; i < 4; i++) ({ endMs: t } = runWindow(governor, 16, t));
    expect(governor.current).toBe(3);

    // A device that starts struggling is still helped, whenever that happens.
    ({ endMs: t } = runWindow(governor, 40, t + 2100));
    expect(governor.current).toBe(2);
  });

  it('waits for a full window before deciding', () => {
    const governor = new Governor(2, ONE_SLOW);
    expect(governor.sample(40, 0)).toBeNull();
    expect(governor.sample(40, 500)).toBeNull();
  });

  // Real caller: boot.ts feeds the interval between rendered frames, capped at 60 fps by
  // loop.ts, so a device that is missing vsyncs sits around 33 ms (one dropped frame), not
  // some arbitrary "slow" number below the frame cap.
  it('steps down when the frame interval exceeds 20 ms (a missed vsync)', () => {
    const governor = new Governor(2, ONE_SLOW);
    const { change } = runWindow(governor, 33, 0);
    expect(change).toBe(1);
    expect(governor.current).toBe(1);
  });

  it('holds during the cooldown after a change, then steps again', () => {
    const governor = new Governor(2, ONE_SLOW);
    const first = runWindow(governor, 33, 0);
    expect(first.change).toBe(1);
    const second = runWindow(governor, 33, first.endMs);
    expect(second.change).toBeNull();
    const third = runWindow(governor, 33, second.endMs);
    expect(third.change).toBe(0);
  });

  // 16.7 ms is what a perfectly healthy 60 fps device produces (this is the C1 signal, not an
  // arbitrary fast number) — it must read as "fast" and, after 3 windows, step up.
  it('steps up only after three consecutive fast windows', () => {
    const governor = new Governor(1, ONE_SLOW);
    const a = runWindow(governor, 16.7, 0);
    const b = runWindow(governor, 16.7, a.endMs);
    const c = runWindow(governor, 16.7, b.endMs);
    expect(a.change).toBeNull();
    expect(b.change).toBeNull();
    expect(c.change).toBe(2);
  });

  it('climbs from high to ultra the same way, and a slow ultra shuts the door on it (s24)', () => {
    const governor = new Governor(2, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 3; i++) t = runWindow(governor, 16.7, t).endMs;
    expect(governor.current).toBe(3);
    // Night too heavy for ultra: one slow window steps back to high, and fast windows do not climb again soon after
    t = runWindow(governor, 30, t + 2100).endMs;
    expect(governor.current).toBe(2);
    for (let i = 0; i < 4; i++) t = runWindow(governor, 16.7, t + 2100).endMs;
    expect(governor.current).toBe(2);
  });

  it('resets the fast-window count after an in-between window', () => {
    const governor = new Governor(1, ONE_SLOW);
    const a = runWindow(governor, 16.7, 0);
    const b = runWindow(governor, 16.7, a.endMs);
    const c = runWindow(governor, 18.5, b.endMs); // between the two thresholds: neither fast nor slow
    const d = runWindow(governor, 16.7, c.endMs);
    expect(d.change).toBeNull();
  });

  it('never goes above the top tier (ultra) or below tier 0 (low), on either backend', () => {
    const top = new Governor(MAX_TIER, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 3; i++) t = runWindow(top, 16.7, t).endMs;
    expect(top.current).toBe(MAX_TIER);

    const floor = new Governor(0, ONE_SLOW);
    expect(runWindow(floor, 40, 0).change).toBeNull();
    expect(floor.current).toBe(0);
  });

  // Regression test for C1: boot.ts feeds the vsync-capped frame interval, which is pinned at
  // ~16.7 ms on a flawless 60 Hz device. Under the old thresholds (down > 15 ms) that value was
  // itself "slow", so every healthy device ratcheted down to tier 0 within a few seconds and
  // could never recover (upThresholdMs: 11 was unreachable under the 60 fps cap). Starting at
  // the ceiling makes the assertion exact: repeated "fast" windows have nowhere to climb
  // to, so if the tier moves AT ALL over 10 simulated seconds of steady 16.7 ms samples, the
  // thresholds are wrong again.
  it('a steady 60 fps machine stays at its starting tier for 10 simulated seconds', () => {
    const governor = new Governor(MAX_TIER, ONE_SLOW); // the top tier is the ceiling
    let t = 0;
    for (let i = 0; i < 10; i++) {
      t = runWindow(governor, 16.7, t).endMs;
    }
    expect(governor.current).toBe(MAX_TIER);
  });

  it('never changes tier while the visitor is scrolling, however slow the frames', () => {
    const governor = new Governor(2, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 5; i++) {
      const window = runWindow(governor, 33, t, false);
      expect(window.change).toBeNull();
      t = window.endMs;
    }
    expect(governor.current).toBe(2);
  });

  it('applies a slow verdict on the first window after scrolling stops', () => {
    const governor = new Governor(2, ONE_SLOW);
    const scrolling = runWindow(governor, 33, 0, false);
    const settled = runWindow(governor, 33, scrolling.endMs, true);
    expect(settled.change).toBe(1);
  });

  it('steps up while the visitor is scrolling (D49: the motion hides it)', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 3; i++) t = runWindow(governor, 16.7, t, false).endMs;
    expect(governor.current).toBe(2);
  });

  it('ignores a stale window left over from idle, so resuming never steps down on its own (review I4)', () => {
    const governor = new Governor(2, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 18; i++) {
      t = i * (1000 / 60);
      expect(governor.sample(16.7, t)).toBeNull();
    }
    // Idle for 9 s (the loop stops feeding the governor); the first frame back spans the gap.
    expect(governor.sample(33, t + 9000)).toBeNull();
    expect(governor.current).toBe(2);
  });

  it('remembers a slow window closed while scrolling and steps down as soon as it may (review M10)', () => {
    const governor = new Governor(2, ONE_SLOW);
    const scrolling = runWindow(governor, 33, 0, false);
    expect(scrolling.change).toBeNull();
    // Scrolling has stopped and frames are smooth at rest: the verdict from the scroll still applies.
    expect(governor.sample(16.7, scrolling.endMs, true)).toBe(1);
  });

  // Spec 2026-09-25 §4.1: on a 90 Hz screen the pacer renders every second vsync, 22.2 ms apart. That is
  // healthy, not slow.
  it('judges frames against the target interval it is given', () => {
    const governor = new Governor(MAX_TIER, ONE_SLOW);
    governor.setTargetInterval(2000 / 90);
    let t = 0;
    for (let i = 0; i < 10; i++) t = runWindow(governor, 2000 / 90, t).endMs;
    expect(governor.current).toBe(MAX_TIER);
    expect(runWindow(governor, 30, t + 2100).change).toBe(MAX_TIER - 1);
  });

  // Final review I4: a window open across a change of target judged 60 Hz frames against the 144 Hz budget.
  it('starts a fresh window when the target interval changes', () => {
    const governor = new Governor(2, ONE_SLOW);
    for (let i = 1; i <= 40; i++) governor.sample(1000 / 60, (i * 1000) / 60, true);
    governor.setTargetInterval(1000 / 144);
    for (let i = 1; i <= 300; i++) expect(governor.sample(1000 / 144, 40_000 / 60 + (i * 1000) / 144, true)).toBeNull();
    expect(governor.current).toBe(2);
  });

  it('keeps S16 exactly at 60 Hz: slow above 20 ms, fast below 17.5 ms', () => {
    const governor = new Governor(2, ONE_SLOW);
    expect(runWindow(governor, 19.9, 0).change).toBeNull();
    expect(runWindow(governor, 20.1, 2100).change).toBe(1);
  });

  it('keeps a remembered step-down waiting while the visitor is still scrolling', () => {
    const governor = new Governor(2, ONE_SLOW);
    const first = runWindow(governor, 33, 0, false);
    const stillScrolling = runWindow(governor, 16.7, first.endMs, false);
    expect(stillScrolling.change).toBeNull();
    expect(governor.current).toBe(2);
    expect(governor.sample(16.7, stillScrolling.endMs, true)).toBe(1);
  });
});

describe('Governor start-up and hand-picked tiers (review I3)', () => {
  it('ignores the first seconds, so loading hitches never cost a tier', () => {
    const governor = new Governor(1, { ...ONE_SLOW, warmupMs: 3000 });
    let t = 0;
    for (let i = 0; i < 2; i++) t = runWindow(governor, 66, t).endMs;
    expect(governor.current).toBe(1);
    t = runWindow(governor, 66, t + 1500).endMs;
    expect(governor.current).toBe(0);
  });

  it('takes a hand-picked tier as its own, with the door to it open again', () => {
    const governor = new Governor(MAX_TIER, { ...ONE_SLOW, warmupMs: 0 });
    let t = runWindow(governor, 40, 0).endMs;
    expect(governor.current).toBe(MAX_TIER - 1);
    governor.reset(MAX_TIER, t);
    expect(governor.current).toBe(MAX_TIER);
    for (let i = 0; i < 3; i++) t = runWindow(governor, 16.7, t + 2100).endMs;
    expect(governor.current).toBe(MAX_TIER);
  });
});

// s05: the owner's phone opened on mid, stepped up to high within seconds because frames at rest are cheap, then fell
// to mid and low in the first flights and stayed there. Only frames rendered while the camera moves may vouch for a
// higher tier.
describe('Governor step-ups judged on moving frames', () => {
  it('never steps up on frames rendered at rest, however fast', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 6; i++) t = runWindow(governor, 16.7, t, true, false).endMs;
    expect(governor.current).toBe(1);
  });

  it('steps up after three fast moving windows, in the flight, not on arriving (D49)', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;
    for (let i = 0; i < 3; i++) t = runWindow(governor, 16.7, t, false, true).endMs;
    expect(governor.current).toBe(2);
    expect(governor.sample(16.7, t, true, false)).toBeNull();
  });

  it('lets resting windows between flights neither count nor break the run of fast moving ones', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = 0;
    t = runWindow(governor, 16.7, t, false, true).endMs;
    t = runWindow(governor, 16.7, t, false, true).endMs;
    t = runWindow(governor, 16.7, t, true, false).endMs; // resting at a place
    expect(governor.current).toBe(1);
    t = runWindow(governor, 16.7, t, false, true).endMs;
    expect(governor.current).toBe(2);
  });

  it('lets a waiting step-down win over a later waiting step-up', () => {
    const governor = new Governor(1, ONE_SLOW);
    let t = runWindow(governor, 33, 0, false, true).endMs;
    for (let i = 0; i < 3; i++) t = runWindow(governor, 16.7, t, false, true).endMs;
    expect(governor.sample(16.7, t, true, false)).toBe(0);
  });

  it('a run of fast moving windows that closes at rest waits for the next moving frame (D49)', () => {
    const governor = new Governor(1, ONE_SLOW);
    // three windows of a flight with exact edges; the third is closed by the first frame at the place it arrives at
    governor.sample(16.7, 0, false, true);
    for (let w = 0; w < 3; w++) {
      const base = w * 1000;
      for (let i = 1; i < 60; i++) governor.sample(16.7, base + (i * 1000) / 60, false, true);
      if (w < 2) expect(governor.sample(16.7, base + 1000, false, true)).toBeNull();
    }
    expect(governor.sample(16.7, 3000, true, false)).toBeNull(); // arrived: nothing changes while they read
    expect(governor.current).toBe(1);
    expect(governor.sample(16.7, 3017, false, true)).toBe(2); // the next flight
  });
});

// s24 (D49): the tier test behind the poster sets the ceiling, and one hiccup is not a slow device.
describe('Governor after the tier test', () => {
  it('never climbs above the ceiling the test set', () => {
    const governor = new Governor(1);
    governor.reset(1, 0, 1);
    let t = 0;
    for (let i = 0; i < 6; i++) t = runWindow(governor, 16.7, t).endMs;
    expect(governor.current).toBe(1);
  });

  it('keeps its tier through one slow second (a notification, a background app)', () => {
    const governor = new Governor(3);
    let t = runWindow(governor, 16.7, 0).endMs;
    t = runWindow(governor, 30, t).endMs;
    t = runWindow(governor, 16.7, t).endMs;
    expect(governor.current).toBe(3);
  });

  it('steps down after two slow seconds in a row', () => {
    const governor = new Governor(3);
    let t = runWindow(governor, 30, 0).endMs;
    expect(governor.current).toBe(3);
    t = runWindow(governor, 30, t).endMs;
    expect(governor.current).toBe(2);
  });
});
