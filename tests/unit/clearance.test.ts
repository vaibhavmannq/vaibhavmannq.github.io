import { describe, expect, it } from 'vitest';
import { clearanceHits, obstaclesFrom } from '../../src/journey/clearance';
import { buildTable, type Key } from '../../src/journey/flight';

const flat = () => 0;
const straight: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '' },
  { x: 0, y: 200, agl: 2, v: 20, at: '' },
];
const table = buildTable(straight, flat, () => 0);

describe('clearanceHits', () => {
  it('finds a rock in the way', () => {
    const hits = clearanceHits(table, obstaclesFrom([[0, 100, 2]]), flat);
    const mesh = hits.filter((h) => h.what === 'mesh');
    expect(mesh.length).toBeGreaterThan(0);
    expect(Math.min(...mesh.map((h) => h.distance))).toBeLessThan(1.5);
    expect(mesh.every((h) => Math.abs(h.s - 100) < 3)).toBe(true);
  });
  it('lets a rock 10 m to the side be', () => {
    expect(clearanceHits(table, obstaclesFrom([[10, 100, 2]]), flat)).toEqual([]);
  });
  it('passes a path flown at its height over the ground', () => {
    const bumpy = (x: number, y: number) => 2.2 + 0 * x * y;
    const raised = buildTable(straight, bumpy, () => 0);
    expect(clearanceHits(raised, obstaclesFrom([]), bumpy).filter((h) => h.what === 'ground')).toEqual([]);
  });
  it('flags a path that skims under 0.45 m', () => {
    const low = { ...table, pos: table.pos.map((p) => [p[0], p[1], 0.3] as [number, number, number]) };
    expect(clearanceHits(low, obstaclesFrom([]), flat).some((h) => h.what === 'ground')).toBe(true);
  });
});
