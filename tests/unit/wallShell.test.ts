import { describe, expect, it } from 'vitest';
import { FLIGHT_OVERRIDES, sampleFlight } from '../../src/journey/flights';

import { SHOTS } from '../../src/journey/shots';
import { BOWL, FALLS_AZ, fallsLayout, wallRadius } from '../../src/world/bowl';
import { SHELL, SHELL_ROWS, shellBlocks, shellFace, shellGeometry, shellTop, wallKind } from '../../src/world/wallShell';

const cam = { x: SHOTS.night.cam[0], y: SHOTS.night.cam[1] };
const azOf = (x: number, y: number) => (Math.atan2(x - BOWL.x, y - BOWL.y) * 180) / Math.PI;
const g = shellGeometry({ x: -320, y: -330.5 }, cam);

// s37 (finish plan §3 Night 1; R275: "a fence of vertical columns"): one cliff of layered stone
describe("Night's walls as layered stone (s37)", () => {
  it('is the same on every visit, and `?wall=columns` keeps the prisms', () => {
    expect(shellGeometry({ x: -320, y: -330.5 }, cam).position).toEqual(g.position);
    expect(wallKind('?wall=columns')).toBe('columns');
    expect(wallKind('?wall=shell')).toBe('shell');
  });

  it('is wide blocks, not columns: 6-17 m each, a few dozen round the bowl', () => {
    const b = shellBlocks();
    expect(b.length).toBeGreaterThan(15);
    expect(b.length).toBeLessThan(45);
    for (const k of b.slice(0, -1)) {
      expect(k.w).toBeGreaterThan(5.9);
      expect(k.w).toBeLessThan(17.5);
    }
  });

  it('shows no repeating vertical beat along the face the stop looks at (autocorrelation of its depth)', () => {
    for (const z of [6, 15, 24]) {
      const step = 0.25; // degrees
      const d: number[] = [];
      for (let az = -80; az <= 80; az += step) d.push(shellFace(az, z).r - wallRadius(az));
      const m = d.reduce((s, v) => s + v, 0) / d.length;
      const c = d.map((v) => v - m);
      const c0 = c.reduce((s, v) => s + v * v, 0);
      // a repeat is a correlation that rises again after it has fallen: past the first lag where it drops under 0.2,
      // no lag up to 25 m (on the mean line) may climb back over 0.45
      const perM = (step * Math.PI * BOWL.radius) / 180;
      let fell = false;
      for (let lag = 1; lag < 25 / perM; lag++) {
        let s = 0;
        for (let i = 0; i + lag < c.length; i++) s += (c[i] as number) * (c[i + lag] as number);
        const r = s / c0;
        if (r < 0.2) fell = true;
        else if (fell) expect(r, `z ${z}, lag ${(lag * perM).toFixed(1)} m`).toBeLessThan(0.45);
      }
    }
  });

  it('keeps the stop camera 3 m clear and inside the bowl', () => {
    let near = Number.POSITIVE_INFINITY;
    for (let i = 0; i < g.position.length; i += 3) {
      const z = g.position[i + 2] as number;
      if (z < -1 || z > 4) continue;
      near = Math.min(near, Math.hypot((g.position[i] as number) - cam.x, (g.position[i + 1] as number) - cam.y));
    }
    expect(near).toBeGreaterThan(3);
    expect(Math.hypot(cam.x - BOWL.x, cam.y - BOWL.y)).toBeLessThan(shellFace(azOf(cam.x, cam.y), 1).r - 2);
  });

  it('keeps 1.5 m from the ride to Midnight, which climbs beside the falls and over the lip', () => {
    const path = FLIGHT_OVERRIDES['night>midnight'] ?? [];
    for (let i = 0; i < 600; i++) {
      const [x, y, z] = sampleFlight(path, i / 599).pos;
      const az = azOf(x, y);
      const r = Math.hypot(x - BOWL.x, y - BOWL.y);
      if (r > wallRadius(az) + 16) continue; // past the top's back edge
      const top = shellTop(az);
      const inFront = r < shellFace(az, Math.min(z, top - 2)).r - 1.5;
      const over = z > top + 1.5 + 0.6; // the rim's lumps
      expect(inFront || over, `ride at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
    }
  });

  it('lets the falls fall in front of the rock: every strand stands off the face', () => {
    const f = fallsLayout('plunge', true);
    for (const s of f.strands)
      for (const row of s.rows.filter((_, i) => i % 4 === 0)) {
        for (const x of [row.x - row.w, row.x, row.x + row.w]) {
          const y = row.y + (s.tilt ?? 0) * (x - row.x);
          const az = azOf(x, y);
          expect(Math.abs(az - FALLS_AZ)).toBeLessThan(13);
          expect(shellFace(az, row.z).r - Math.hypot(x - BOWL.x, y - BOWL.y)).toBeGreaterThan(0.3);
        }
      }
  });

  it('faces the lagoon, stays under 200 k triangles and keeps its light above the floor', () => {
    expect(g.index.length / 3).toBeLessThan(200_000);
    let inward = 0;
    let face = 0;
    const R = SHELL_ROWS;
    for (let v = 0; v < g.position.length / 3; v++) {
      if (v % R > SHELL.faceRows) continue; // the face's rows
      face++;
      const tx = BOWL.x - (g.position[v * 3] as number);
      const ty = BOWL.y - (g.position[v * 3 + 1] as number);
      if ((g.normal[v * 3] as number) * tx + (g.normal[v * 3 + 1] as number) * ty > 0) inward++;
    }
    expect(inward / face).toBeGreaterThan(0.97);
    expect(Math.min(...g.light)).toBeGreaterThan(0.119);
  });
});
