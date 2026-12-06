import { describe, expect, it } from 'vitest';
import { loadWorldHeights, loadWorldObstacles } from '../../tools/journey/obstacles';

describe('the world as obstacles (node)', () => {
  const pts = loadWorldObstacles();
  const near = (x: number, y: number, r: number) => pts.filter((p) => Math.hypot(p[0] - x, p[1] - y) < r).length;
  it('has the arch, the grove and the bowl', () => {
    expect(near(-1171.4, 1218.9, 40)).toBeGreaterThan(1000);
    expect(near(-27.1, 144.4, 8)).toBeGreaterThan(100);
    expect(near(-316.8, -416.9, 200)).toBeGreaterThan(1000);
  });
  it('reads the ground as boot does at the stop cameras', () => {
    const h = loadWorldHeights();
    expect(h(86, 96)).toBeCloseTo(18.67, 0);
    expect(h(32, 30)).toBeCloseTo(26.89, 0);
  });
});
