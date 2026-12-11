import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHOTS } from '../../src/journey/shots';
import { STOPS } from '../../src/journey/stops';
import { buildTrack, frameAt, stopCentre } from '../../src/journey/timeline';
import { STOP_IDS } from '../../src/journey/types';
import { type AuroraData, auroraGeometry, auroraWeights, ROWS } from '../../src/world/aurora';

const data = JSON.parse(readFileSync('public/world/base/aurora.json', 'utf8')) as AuroraData;
const night = SHOTS.night.aurora;
const midnight = SHOTS.midnight.aurora;
if (!night || !midnight) throw new Error('shots.json has no aurora');
const track = buildTrack(STOPS);
const at = (id: (typeof STOP_IDS)[number]) => frameAt(track, stopCentre(track, STOP_IDS.indexOf(id)), false);

describe('the aurora (spec §9.4, D4)', () => {
  it('hangs each curtain on the unit sphere, its foot at the baked elevation', () => {
    const g = auroraGeometry(data.night, night, 0);
    const p = g.getAttribute('position');
    expect(p.count).toBe(3 * data.samples * (ROWS + 1));
    for (let i = 0; i < p.count; i += 37) expect(Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).toBeCloseTo(1, 5);
    // first vertex: the first curtain's first sample, at its foot; three.js y is up
    const el = (data.night[0]?.[1] ?? 0) * (Math.PI / 180);
    expect(p.getY(0)).toBeCloseTo(Math.sin(el), 5);
    expect(g.index?.count).toBe(3 * (data.samples - 1) * ROWS * 6);
  });

  it('tells the two hours apart by the set flag, and carries each curtain its brightness', () => {
    const n = auroraGeometry(data.night, night, 0).getAttribute('band');
    const m = auroraGeometry(data.midnight, midnight, 1).getAttribute('band');
    expect(n.getW(0)).toBe(0);
    expect(m.getW(0)).toBe(1);
    expect(n.getY(0)).toBe(night.bands[0]?.[6]);
    expect(m.getY(m.count - 1)).toBeCloseTo(midnight.bands[2]?.[6] ?? 0, 6);
  });

  it("shows Night's curtains at Night, Midnight's at Midnight, none at Dusk", () => {
    expect(auroraWeights(at('night'))).toEqual([1, 0]);
    expect(auroraWeights(at('midnight'))).toEqual([0, 1]);
    expect(auroraWeights(at('dusk'))).toEqual([0, 0]);
  });

  it('cross-fades the two on the flight between, and fades in from Blue hour', () => {
    const flight = track.segments.find((s) => s.kind === 'flight' && s.from === STOP_IDS.indexOf('night'));
    const before = track.segments.find((s) => s.kind === 'flight' && s.to === STOP_IDS.indexOf('night'));
    if (!flight || !before) throw new Error('no flight');
    const [n, m] = auroraWeights(frameAt(track, (flight.start + flight.end) / 2, false));
    expect(n).toBeGreaterThan(0);
    expect(m).toBeGreaterThan(0);
    expect(n + m).toBeCloseTo(1, 6);
    // s47: Blue hour → Night's light turns within [0.05, 0.85] of the ride (timeline.ts LIGHT_SPAN; s43b's [0.03, 0.38]
    // brought the night on just past the arch); s50: the sky is night-dark early in the ride, so by half way the aurora
    // is (nearly) whole, and it has begun by a quarter
    const [n0, m0] = auroraWeights(frameAt(track, before.start + (before.end - before.start) * 0.5, false));
    expect(n0).toBeGreaterThan(0.9);
    expect(auroraWeights(frameAt(track, before.start + (before.end - before.start) * 0.25, false))[0]).toBeGreaterThan(
      0,
    );
    expect(m0).toBe(0);
  });

  // M8.5 #3b: the light turns through the whole flight now, so Night's curtains tinted a still-bright Blue hour sky at a
  // quarter of the way; an aurora from an hour without one waits for the dark, as the moon does.
  it('brings an aurora in from an hour without one only as the sky darkens', () => {
    const before = track.segments.find((s) => s.kind === 'flight' && s.to === STOP_IDS.indexOf('night'));
    const after = track.segments.find((s) => s.kind === 'flight' && s.from === STOP_IDS.indexOf('midnight'));
    if (!before || !after) throw new Error('no flight');
    const at = (seg: typeof before, t: number) => frameAt(track, seg.start + (seg.end - seg.start) * t, false);
    // s43b: that ride's light turns within [0.03, 0.38] (LIGHT_SPAN), so a third of its turn is ~0.15 of the ride
    expect(auroraWeights(at(before, 0.02))[0]).toBe(0);
    expect(auroraWeights(at(before, 0.9))[0]).toBeGreaterThan(0.9);
    expect(auroraWeights(at(after, 0.1))[1]).toBeGreaterThan(0.9);
    expect(auroraWeights(at(after, 0.75))[1]).toBe(0);
  });
});

// s63 (owner, from the live-vs-baked video pairs: "live for aurora, baked for the rest")
describe('the aurora on live noise', () => {
  const src = readFileSync('src/world/aurora.ts', 'utf8');
  it('draws its rays from the live MaterialX noise, not the baked picture', () => {
    expect(src).toMatch(/\bfbm2Live\(/);
    expect(src).not.toMatch(/\bfbm2\(/);
  });
  it('fbm2Live is three.js MaterialX Perlin, layered as before B3', () => {
    const noise = readFileSync('src/world/noise.ts', 'utf8');
    const live = noise.slice(noise.indexOf('export function fbm2Live'));
    expect(live.slice(0, live.indexOf('\n}'))).toMatch(/mx_noise_float\(p\.mul\(freq\)\.add\(i \* 17\.3\)\)/);
  });
});
