import type { WebGPURenderer } from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoop } from '../../src/app/loop';

const HZ = 60;

describe('the idle half rate', () => {
  let tick: ((now: number) => void) | null = null;
  let now = 0;
  const renderer = {
    setAnimationLoop: (fn: typeof tick) => {
      tick = fn;
    },
  } as unknown as WebGPURenderer;

  beforeEach(() => {
    now = 0;
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Runs `seconds` of a 60 Hz screen; returns the frames drawn a second, over the last second. */
  const run = (seconds: number, drawn: { n: number }) => {
    let before = 0;
    for (let i = 0; i < seconds * HZ; i++) {
      if (i === (seconds - 1) * HZ) before = drawn.n;
      now += 1000 / HZ;
      tick?.(now);
    }
    return drawn.n - before;
  };

  it('never comes during a flight, and starts counting again on arrival', () => {
    const drawn = { n: 0 };
    let flying = true;
    const loop = createLoop({ busy: () => flying }, () => {
      drawn.n++;
    });
    loop.start(renderer);
    expect(run(30, drawn)).toBe(HZ);
    flying = false;
    expect(run(7, drawn)).toBe(HZ); // the visitor has just arrived: a full wait before the half rate
    expect(run(3, drawn)).toBeCloseTo(HZ / 2, -1);
  });

  it('stays stopped when the tab comes back', () => {
    const loop = createLoop({}, () => undefined);
    loop.start(renderer);
    loop.stop();
    expect(tick).toBeNull();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(tick).toBeNull();
  });
});
