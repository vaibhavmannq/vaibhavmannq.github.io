import { describe, expect, it } from 'vitest';
import {
  BOW_STAMPS,
  createTrack,
  DECAY_S,
  footprint,
  LEAD_MAX,
  MAX_STAMPS,
  stampAt,
  stampsFor,
} from '../../src/journey/windTrack';

describe("the wind's footprints (one source for the GPU field and the CPU's parts)", () => {
  it('is strongest low and fast, nothing high or still', () => {
    expect(footprint(3, 30).s).toBeGreaterThan(0.9);
    expect(footprint(30, 30).s).toBe(0);
    expect(footprint(3, 0).s).toBe(0);
    expect(footprint(3, 30).r).toBeGreaterThan(footprint(3, 5).r);
  });

  it('a fast glide at its own cruise height still stamps, wider and lighter (T5: no wake over fast water before)', () => {
    // 200 m/s, ~25 m up: the wind's height rule there (wind.ts)
    const fast = footprint(25, 200);
    expect(fast.s).toBeGreaterThan(0.2);
    expect(fast.s).toBeLessThan(footprint(5, 30).s);
    expect(fast.r).toBeGreaterThan(footprint(5, 30).r * 2);
    // and the bow leads farther ahead, on the ground the frame shows
    const bow = (agl: number) => Math.min(...stampsFor(null, [0, 0], agl, 200, 0).map((st) => st.az));
    expect(bow(25)).toBeLessThan(bow(6) - 20);
  });

  it("stamps the path since the last frame and a bow ahead along the gaze, within the GPU pass's room", () => {
    const st = stampsFor([0, 10], [0, 0], 4, 30, 0);
    expect(st.length).toBe(1 + BOW_STAMPS);
    expect(st.length).toBeLessThanOrEqual(MAX_STAMPS);
    expect([st[0]?.ax, st[0]?.az, st[0]?.bx, st[0]?.bz]).toEqual([0, 10, 0, 0]);
    // yaw 0 looks north: three.js −z
    const far = st[st.length - 1];
    expect(far?.az).toBeLessThan(-8);
    expect(far?.az).toBeGreaterThanOrEqual(-LEAD_MAX - 1e-9);
    expect(stampsFor(null, [0, 0], 40, 30, 0)).toEqual([]);
  });

  it('a capsule is full on its line and fades to nothing at its radius', () => {
    const s = { ax: 0, az: 0, bx: 10, bz: 0, r: 4, s: 0.8 };
    expect(stampAt(s, 5, 0)).toBeCloseTo(0.8);
    expect(stampAt(s, 5, 2)).toBeCloseTo(0.8 * (1 - 0.25) ** 2);
    expect(stampAt(s, 5, 4)).toBe(0);
    expect(stampAt(s, -4, 0)).toBe(0);
  });

  it('the track decays as the GPU field does, and keeps ~6 s', () => {
    const t = createTrack();
    t.push([{ ax: 0, az: 0, bx: 0, bz: 0, r: 5, s: 1 }], 0);
    expect(t.strengthAt(0, 0, 0)).toBeCloseTo(1);
    expect(t.strengthAt(0, 0, DECAY_S)).toBeCloseTo(Math.exp(-1));
    for (let k = 1; k <= 70; k++) t.push([{ ax: 100, az: 0, bx: 100, bz: 0, r: 5, s: 1 }], k / 10);
    expect(t.strengthAt(0, 0, 7)).toBe(0);
  });
});
