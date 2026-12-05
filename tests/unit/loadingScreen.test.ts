import { describe, expect, it } from 'vitest';
import { LD_CAP_MS, LD_MIN_MS, loadingVersion, mayLeave, shownShare } from '../../src/loading/screen';

describe('loading screen (L13)', () => {
  it('reads the version from ?ld=, null for anything else', () => {
    expect(loadingVersion('?ld=lantern')).toBe('lantern');
    expect(loadingVersion('?stop=golden&ld=horizon')).toBe('horizon');
    expect(loadingVersion('?ld=still')).toBe('still');
    expect(loadingVersion('?ld=room')).toBeNull();
    expect(loadingVersion('')).toBeNull();
  });

  it('creeps on its own but never claims done before the world is whole', () => {
    expect(shownShare(0, 0)).toBe(0);
    expect(shownShare(5000, 0)).toBeCloseTo(0.569, 2);
    expect(shownShare(60000, 0.5)).toBeLessThanOrEqual(0.97);
    expect(shownShare(1000, 0.8)).toBe(0.8);
    expect(shownShare(100, 1)).toBe(1);
  });

  it('leaves once whole and past the minimum beat, or at the cap', () => {
    expect(mayLeave(LD_MIN_MS - 1, 1)).toBe(false);
    expect(mayLeave(LD_MIN_MS, 1)).toBe(true);
    expect(mayLeave(LD_CAP_MS - 1, 0.99)).toBe(false);
    expect(mayLeave(LD_CAP_MS, 0)).toBe(true);
  });
});

describe('loading screen calm (L13 round 2)', () => {
  it('waits for the world to run without a stall, capped', async () => {
    const { settled, LD_CALM_MS, LD_CALM_CAP_MS } = await import('../../src/loading/screen');
    expect(settled(1000, 500, 0)).toBe(false);
    expect(settled(500 + LD_CALM_MS, 500, 0)).toBe(true);
    expect(settled(LD_CALM_CAP_MS, LD_CALM_CAP_MS - 10, 0)).toBe(true);
  });
});
