import { describe, expect, it } from 'vitest';
import { passRanges } from '../../src/journey/cloudPass';
import { buildTable } from '../../src/journey/flight';
import { FLIGHT_PATH, flightKeys, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { placePassCards, puffTexture } from '../../src/world/passClouds';
import { loadWorldHeights } from '../../tools/journey/obstacles';

const heightAt = loadWorldHeights();
const track = buildTrack(STOPS);
const table = buildTable(flightKeys(), heightAt, (at) => uOfAt(track, at));
const ranges = passRanges(FLIGHT_PATH, table);
const cards = placePassCards(table, ranges, heightAt);

describe('the tunnel of cards', () => {
  it('puts 40–80 cards of 20–80 m along each pass', () => {
    for (const r of ranges) {
      const mine = cards.filter((c) => c.pass === r.name);
      expect(mine.length, r.name).toBeGreaterThanOrEqual(40);
      expect(mine.length, r.name).toBeLessThanOrEqual(80);
    }
    for (const c of cards) {
      expect(c.size).toBeGreaterThanOrEqual(20);
      expect(c.size).toBeLessThanOrEqual(80);
    }
  });
  it('never puts a card within 6 m of the path, nor sunk in the ground', () => {
    for (const c of cards) {
      const ground = Math.max(0, heightAt(c.x, c.y));
      expect(c.z, `${c.x},${c.y}`).toBeGreaterThanOrEqual(ground + 0.35 * c.size - 1e-6);
      let near = Number.POSITIVE_INFINITY;
      for (const p of table.pos) near = Math.min(near, Math.hypot(p[0] - c.x, p[1] - c.y, p[2] - c.z));
      expect(near, `${c.x},${c.y},${c.z}`).toBeGreaterThanOrEqual(6);
    }
  });
  it('fades its cards toward each end of a pass, so none linger by the next place', () => {
    for (const c of cards) {
      expect(c.alpha).toBeGreaterThanOrEqual(0);
      expect(c.alpha).toBeLessThanOrEqual(1);
    }
    for (const r of ranges) {
      const mine = cards.filter((c) => c.pass === r.name);
      const ends = mine.filter((c) => c.at < 0.08 || c.at > 0.92);
      const middle = mine.filter((c) => c.at > 0.3 && c.at < 0.7);
      for (const c of ends) expect(c.alpha, r.name).toBeLessThan(0.5);
      for (const c of middle) expect(c.alpha, r.name).toBe(1);
    }
  });
  it('is the same for the same seed', () => {
    expect(placePassCards(table, ranges, heightAt)).toEqual(cards);
    expect(placePassCards(table, ranges, heightAt, 8)).not.toEqual(cards);
  });
});

describe('the puff', () => {
  it('is clear on its border and dense in its middle, the same for a seed', () => {
    const n = 64;
    const px = puffTexture(n, 3);
    expect(px).toHaveLength(n * n * 4);
    const alpha = (x: number, y: number) => px[(y * n + x) * 4 + 3] as number;
    for (let i = 0; i < n; i++) {
      expect(alpha(i, 0)).toBe(0);
      expect(alpha(i, n - 1)).toBe(0);
      expect(alpha(0, i)).toBe(0);
      expect(alpha(n - 1, i)).toBe(0);
    }
    expect(alpha(n / 2, n / 2)).toBeGreaterThan(200);
    expect(puffTexture(n, 3)).toEqual(px);
  });
});
