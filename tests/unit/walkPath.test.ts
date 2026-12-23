import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHOTS } from '../../src/journey/shots';
import {
  alignmentAt,
  alongFor,
  askFor,
  BOB_M,
  bearingAt,
  bobAt,
  clampAsk,
  EYE_M,
  eyeAt,
  follow,
  fovAt,
  GLINT,
  type Glide,
  leanAt,
  metresPerPixel,
  OPENING,
  openingHalfDeg,
  SHORE_M,
  SHORE_RADIUS_M,
  SOFT_END_M,
  START_M,
  softEnd,
  sunPlaceAt,
  sunShownAt,
  turn,
  yawAt,
} from '../../src/walk/path';
import { decodeArch } from '../../src/world/arch';
import { loadWorldHeights } from '../../tools/journey/obstacles';

const SUN = SHOTS.sunset.sun_az;
const BEST = alongFor(SUN);
/** every metre of the walk */
const shore = Array.from({ length: Math.floor(SHORE_M) + 1 }, (_, i) => i);

/** The rock's vertices in coast metres, from the file the site draws. */
function rock(name: 'arch' | 'stacks'): [number, number, number][] {
  const meta = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).base[name];
  const b = readFileSync(`public/world/${meta.file}`);
  const { position: p } = decodeArch(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), meta);
  const out: [number, number, number][] = [];
  for (let i = 0; i < p.length; i += 3)
    out.push([(p[i] as number) + meta.x, (p[i + 1] as number) + meta.y, p[i + 2] as number]);
  return out;
}

/** Degrees right of the sun of every vertex at the sun's own height (0.6..2.2° up), seen from `along`. */
function besideSun(points: [number, number, number][], along: number): number[] {
  const [ex, ey, ez] = eyeAt(along);
  const out: number[] = [];
  for (const [x, y, z] of points) {
    const up = (Math.atan2(z - ez, Math.hypot(x - ex, y - ey)) * 180) / Math.PI;
    if (up > 0.6 && up < 2.2) out.push(turn(SUN, (Math.atan2(x - ex, y - ey) * 180) / Math.PI));
  }
  return out;
}

describe('the shore', () => {
  it('keeps the rock at one distance and the eye over the water everywhere', () => {
    const ground = loadWorldHeights();
    for (const m of shore) {
      const [x, y, z] = eyeAt(m);
      expect(Math.hypot(x - OPENING.x, y - OPENING.y)).toBeCloseTo(SHORE_RADIUS_M, 6);
      expect(z).toBe(EYE_M);
      expect(z - Math.max(0, ground(x, y))).toBeGreaterThan(0.45);
    }
  });

  it('starts with the sun outside the arch, and passes the best place well before the end', () => {
    expect(alignmentAt(START_M, SUN)).toBe(0);
    expect(sunPlaceAt(START_M, SUN)).toBe('stacks');
    expect(BEST - START_M).toBeGreaterThan(70);
    expect(SHORE_M - BEST).toBeGreaterThan(40);
  });
});

describe('the alignment', () => {
  const arch = rock('arch');
  const all = [...arch, ...rock('stacks')];

  it('is where the real rock leaves the sun free, with rock close on both sides', () => {
    const beside = besideSun(all, BEST);
    expect(Math.min(...beside.map(Math.abs))).toBeGreaterThan(3);
    expect(beside.some((d) => d > 3 && d < 5.5)).toBe(true);
    expect(beside.some((d) => d < -3 && d > -5.5)).toBe(true);
  });

  it('measures the opening as the mesh has it, all along the walk', () => {
    for (let m = 0; m <= SHORE_M; m += 10) {
      const middle = turn(SUN, bearingAt(m));
      const sides = besideSun(arch, m).map((d) => d - middle);
      const right = Math.min(...sides.filter((d) => d > 0));
      const left = Math.max(...sides.filter((d) => d < 0));
      expect(Math.abs((right - left) / 2 - openingHalfDeg(bearingAt(m)))).toBeLessThan(0.35);
      expect(Math.abs((right + left) / 2)).toBeLessThan(0.5);
    }
  });

  it('rises once and falls once, without a jump', () => {
    const a = shore.map((m) => alignmentAt(m, SUN));
    expect(alignmentAt(BEST, SUN)).toBe(1);
    const top = a.indexOf(Math.max(...a));
    for (let i = 1; i < a.length; i++) {
      const step = (a[i] as number) - (a[i - 1] as number);
      expect(Math.abs(step)).toBeLessThan(0.16);
      if (i <= top) expect(step).toBeGreaterThanOrEqual(0);
      else if ((a[i - 1] as number) < 1) expect(step).toBeLessThanOrEqual(0);
    }
    expect(a[0]).toBe(0);
    expect(a[a.length - 1]).toBe(0);
  });

  it('names the sun’s place in the order you walk through them', () => {
    const seen = shore.map((m) => sunPlaceAt(m, SUN)).filter((p, i, all) => p !== all[i - 1]);
    expect(seen).toEqual(['stacks', 'arch', 'pillar', 'open']);
  });
});

describe('the sun’s road', () => {
  it('is there in the arch and past the last pillar, not behind rock', () => {
    expect(sunShownAt(START_M, SUN)).toBeCloseTo(GLINT, 6); // the glint between the stacks
    expect(sunShownAt(START_M + 15, SUN)).toBe(0);
    expect(sunShownAt(BEST, SUN)).toBe(1);
    expect(sunShownAt(BEST + 35, SUN)).toBe(0);
    expect(sunShownAt(SHORE_M, SUN)).toBeGreaterThan(0.8);
  });
});

describe('the gaze', () => {
  it('turns one way only, never fast, and looks straight at both when they meet', () => {
    for (const m of shore.slice(1)) {
      const step = turn(yawAt(m - 1, SUN), yawAt(m, SUN));
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.5);
    }
    expect(yawAt(BEST, SUN)).toBeCloseTo(SUN, 6);
  });

  it('keeps the opening in the picture, upright phone too', () => {
    for (const aspect of [16 / 9, 390 / 844]) {
      const halfWide = (Math.atan(Math.tan((fovAt(aspect) * Math.PI) / 360) * aspect) * 180) / Math.PI;
      // its middle; the upright phone leans further toward the sun, so at the far right end (behind the start) it is
      // nearer the edge than on a wide screen
      const reach = halfWide * (aspect < 1 ? 0.85 : 0.75);
      for (const m of shore) expect(Math.abs(turn(yawAt(m, SUN, leanAt(aspect)), bearingAt(m)))).toBeLessThan(reach);
    }
  });

  it('opens with both the sun and the whole opening in the picture, on every shape of screen', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [390, 664],
      [360, 800],
    ] as const) {
      const aspect = w / h;
      const halfWide = (Math.atan(Math.tan((fovAt(aspect) * Math.PI) / 360) * aspect) * 180) / Math.PI;
      const yaw = yawAt(START_M, SUN, leanAt(aspect));
      const bearing = bearingAt(START_M);
      expect(turn(yaw, SUN), `the sun at ${w} × ${h}`).toBeLessThan(halfWide * 0.9);
      expect(turn(bearing, yaw) + openingHalfDeg(bearing), `the opening at ${w} × ${h}`).toBeLessThan(halfWide);
    }
  });

  it('carries the sun about one pixel for each pixel dragged, right where it enters the arch', () => {
    const fov = fovAt(16 / 9);
    const focal = 360 / Math.tan((fov * Math.PI) / 360);
    const px = (m: number) => focal * Math.tan((turn(yawAt(m, SUN), SUN) * Math.PI) / 180);
    const m = metresPerPixel(720, fov) * 100; // a 100 px drag
    expect(px(START_M + 10) - px(START_M + 10 + m)).toBeGreaterThan(80);
    expect(px(START_M + 10) - px(START_M + 10 + m)).toBeLessThan(170);
  });
});

describe('the movement', () => {
  it('softens into both ends and never passes them', () => {
    expect(softEnd(50)).toBe(50);
    let before = Number.NEGATIVE_INFINITY;
    for (let ask = -30; ask <= SHORE_M + 30; ask += 0.5) {
      const at = softEnd(clampAsk(ask));
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThanOrEqual(SHORE_M);
      expect(at).toBeGreaterThanOrEqual(before);
      expect(at - before === Number.POSITIVE_INFINITY || at - before <= 0.5 + 1e-9).toBe(true);
      before = at;
    }
    expect(SHORE_M - before).toBeLessThan(SOFT_END_M * 0.06);
  });

  it('asks for the place the slider names', () => {
    for (const m of [1, 5, 40, BEST, SHORE_M - 5, SHORE_M - 1]) expect(softEnd(askFor(m))).toBeCloseTo(m, 6);
  });

  it('follows without overshooting, the same at any frame rate', () => {
    const run = (hz: number) => {
      let g: Glide = { at: 0, speed: 0 };
      let most = 0;
      for (let i = 0; i < hz; i++) {
        g = follow(g, 10, 0.3, 1 / hz);
        most = Math.max(most, g.at);
      }
      return { at: g.at, most };
    };
    expect(run(60).most).toBeLessThanOrEqual(10);
    expect(run(60).at).toBeCloseTo(run(20).at, 6);
    expect(run(60).at).toBeGreaterThan(9.8);
  });

  it('bobs only while walking, and only upward', () => {
    expect(bobAt(0.4, 0)).toBe(0);
    for (let t = 0; t < 3; t += 0.05) {
      expect(bobAt(t, 13)).toBeGreaterThanOrEqual(0);
      expect(bobAt(t, 13)).toBeLessThanOrEqual(BOB_M);
    }
  });
});
