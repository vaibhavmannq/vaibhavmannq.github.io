import { describe, expect, it } from 'vitest';
import { FLIGHT_OVERRIDES, sampleFlight } from '../../src/journey/flights';
import {
  BOWL,
  bowlPrisms,
  FALLS_AZ,
  type FallsKind,
  fallsLayout,
  NF_SKIRT_PUFFS,
  NF_STUMP,
  nightFalls,
  SHOULDER,
  wallHeight,
  wallRadius,
} from '../../src/world/bowl';
import {
  FOAM_SEGMENTS,
  fallsGeometry,
  SHEET_COLS,
  SHEET_ROWS,
  SKIRT_RINGS,
  SKIRT_SEGMENTS,
  SPRAY_COUNT,
  SPRAY_SPLIT,
} from '../../src/world/waterfall';

const G = 9.8;
const rim = wallHeight(FALLS_AZ);

/** The wetted span across the main body at a drop fraction: merged [x - w, x + w] of the strands there. */
function spans(kind: FallsKind, frac: number, nf = false): [number, number][] {
  const f = fallsLayout(kind, nf);
  const z = rim * (1 - frac);
  const iv: [number, number][] = [];
  for (const s of f.strands) {
    const rows = s.rows;
    const top = rows[0]?.z ?? 0;
    const bot = rows[rows.length - 1]?.z ?? 0;
    if (z > top + 0.01 || z < bot - 0.01) continue;
    let k = 0;
    while (k < rows.length - 1 && (rows[k + 1]?.z ?? 0) > z) k++;
    const a = rows[k] as (typeof rows)[number];
    iv.push([a.x - a.w, a.x + a.w]);
  }
  iv.sort((p, q) => p[0] - q[0]);
  const out: [number, number][] = [];
  for (const [l, r] of iv) {
    const last = out[out.length - 1];
    if (last && l <= last[1] + 0.5) last[1] = Math.max(last[1], r);
    else out.push([l, r]);
  }
  return out;
}

for (const kind of ['plunge', 'shoulder'] as const) {
  describe(`the falls, ${kind} (M8.5 #9; research/m85-night-falls-and-walls.md §3; owner waterfall 5)`, () => {
    const f = fallsLayout(kind, false); // today's (`?nf=0`; the wide plunge has its own tests below)

    it('is one body from the rim to the lagoon: every strand starts at the lip or where another one struck', () => {
      for (const [i, s] of f.strands.entries()) {
        const first = s.rows[0] as (typeof s.rows)[number];
        const last = s.rows[s.rows.length - 1] as (typeof s.rows)[number];
        if (s.after === undefined) expect(first.z).toBeGreaterThan(rim - 0.3);
        else {
          const prev = f.strands[s.after]?.rows.at(-1);
          expect(prev, `strand ${i}`).toBeDefined();
          expect(Math.hypot(first.x - (prev?.x ?? 0), first.y - (prev?.y ?? 0), first.z - (prev?.z ?? 0))).toBeLessThan(
            1,
          );
        }
        const continued = f.strands.some((t) => t.after === i);
        if (!continued) expect(last.z).toBeLessThan(0.1);
        for (let k = 1; k < s.rows.length; k++) expect((s.rows[k - 1]?.z ?? 0) - (s.rows[k]?.z ?? 0)).toBeLessThan(1.2); // no break
      }
    });

    it('is 6.5-8.5 m wide at the lip and 9-12 m at the foot, with no dry gap in its upper 60 %', () => {
      const lip = spans(kind, 0.01);
      const widest = (s: [number, number][]) => Math.max(...s.map(([l, r]) => r - l));
      expect(widest(lip)).toBeGreaterThan(6.5);
      expect(widest(lip)).toBeLessThan(8.5);
      const foot = spans(kind, 0.98);
      const footSpan = (foot.at(-1)?.[1] ?? 0) - (foot[0]?.[0] ?? 0);
      expect(footSpan).toBeGreaterThan(9);
      expect(footSpan).toBeLessThan(12.5);
      for (let frac = 0.02; frac <= 0.6; frac += 0.04) expect(widest(spans(kind, frac))).toBeGreaterThan(6);
    });

    it('falls at the speed water falls: its seconds grow down every strand; free water arrives at 24-30 m/s', () => {
      for (const s of f.strands)
        for (let k = 1; k < s.rows.length; k++)
          expect(s.rows[k]?.fall ?? 0).toBeGreaterThanOrEqual(s.rows[k - 1]?.fall ?? 0);
      const free = f.strands.find((s) => s.after === undefined && (s.rows.at(-1)?.z ?? 1) < 0.1);
      const t = free?.rows.at(-1)?.fall ?? 0;
      expect(G * t).toBeGreaterThan(24);
      expect(G * t).toBeLessThan(30);
      // glassy at the lip, white within a few metres
      expect(free?.rows[0]?.white).toBe(0);
      expect(free?.rows[8]?.white).toBe(1);
    });

    it('wears a skirt of spray 24-32 m across and 6-10 m high at its foot', () => {
      expect(f.skirt).not.toBeNull();
      expect(2 * (f.skirt?.r1 ?? 0)).toBeGreaterThanOrEqual(24);
      expect(2 * (f.skirt?.r1 ?? 0)).toBeLessThanOrEqual(32);
      expect(f.skirt?.h).toBeGreaterThanOrEqual(6);
      expect(f.skirt?.h).toBeLessThanOrEqual(10);
    });

    it('keeps 1.5 m from the ride to Midnight, which passes its left edge', () => {
      const path = FLIGHT_OVERRIDES['night>midnight'] ?? [];
      const pts = Array.from({ length: 400 }, (_, i) => sampleFlight(path, i / 399).pos);
      for (const s of f.strands)
        for (const r of s.rows)
          for (const x of [r.x - r.w, r.x + r.w]) {
            const d = Math.min(...pts.map(([px, py, pz]) => Math.hypot(px - x, py - r.y, pz - r.z)));
            expect(d).toBeGreaterThan(1.5);
          }
    });

    it('is one mesh under 8 k triangles: strands, foam, spray and the skirt', () => {
      const g = fallsGeometry(f);
      const info = g.getAttribute('info');
      const count = [0, 0, 0, 0];
      for (let i = 0; i < info.count; i++) count[info.getX(i)] = (count[info.getX(i)] ?? 0) + 1;
      expect(SPRAY_SPLIT[0] + SPRAY_SPLIT[1]).toBe(SPRAY_COUNT);
      expect(count).toEqual([
        f.strands.length * (SHEET_ROWS + 1) * (SHEET_COLS + 1),
        1 + 2 * FOAM_SEGMENTS,
        SPRAY_COUNT * 4,
        (SKIRT_RINGS + 1) * (SKIRT_SEGMENTS + 1),
      ]);
      expect((g.index?.count ?? 0) / 3).toBeLessThan(8000);
    });
  });
}

describe('the shoulder (M8.5 #9)', () => {
  const f = fallsLayout('shoulder');
  it('takes the right third at 40-50 % of the drop, with spray at the strike', () => {
    expect(f.strike).not.toBeNull();
    const z = f.strike?.z ?? 0;
    expect(1 - z / rim).toBeGreaterThan(0.4);
    expect(1 - z / rim).toBeLessThan(0.6);
    const xs = f.strands.map((s) => s.rows[0]?.x ?? 0);
    expect(f.strike?.x ?? 0).toBeGreaterThan((Math.min(...xs) + 2 * Math.max(...xs)) / 3 - 2); // the right third
    expect(f.mists[1]?.z ?? 0).toBeGreaterThan(z - 1.5);
    expect(SHOULDER.tops[1]).toBeCloseTo(z, 0);
  });
  it('restarts the water slow below the strike, and it spills on wider', () => {
    const lower = f.strands.find((s) => s.after !== undefined);
    const upper = f.strands[lower?.after ?? 0];
    const atStrike = upper?.rows.at(-1);
    expect(lower?.rows[0]?.fall ?? 9).toBeLessThanOrEqual(0.5 * (atStrike?.fall ?? 0));
    expect(lower?.rows.at(-1)?.w ?? 0).toBeGreaterThan(atStrike?.w ?? 0);
  });
});

describe('the plunge (M8.5 #9)', () => {
  it('strikes nothing', () => {
    const f = fallsLayout('plunge', false);
    expect(f.strike).toBeNull();
    expect(f.strands.every((s) => s.after === undefined)).toBe(true);
  });
});

describe('the old falls stay for A/B (?falls=old)', () => {
  it('are M5 two tiers, no skirt', () => {
    const f = fallsLayout('old');
    expect(f.strands.length).toBe(6);
    expect(f.skirt).toBeNull();
    expect(Math.sqrt(2 * G * ((f.strands[2]?.rows[0]?.z ?? 0) - 0))).toBeGreaterThan(16);
  });
});

describe('`?nf`: the wide plunge, its skirt, rings and mist band (s37 Task 20d; owner waterfall 5, Abiqua)', () => {
  const f = fallsLayout('plunge', true);
  const today = fallsLayout('plunge', false);
  const span = (s: [number, number][]) => (s.at(-1)?.[1] ?? 0) - (s[0]?.[0] ?? 0);
  const edges = (st: (typeof f.strands)[number], r: (typeof st.rows)[number]) =>
    [r.x - r.w, r.x + r.w].map((x) => [x, r.y + (st.tilt ?? 0) * (x - r.x), r.z] as const);

  it('is only the plunge: `?falls=shoulder` and `?falls=old` ignore it, and `?nf=0` is today', () => {
    expect(f.wide).toBe(true);
    expect(today.wide).toBe(false);
    expect(fallsLayout('shoulder', true).wide).toBe(false);
    expect(fallsLayout('old', true)).toEqual(fallsLayout('old', false));
    expect(today.puffs).toEqual([]);
    expect(bowlPrisms([], 'old', true)).toEqual(bowlPrisms([], 'old', false));
  });

  it('is ~1.5x as wide as today at the lip and at the foot, with no dry gap in its upper 60 %', () => {
    const lip = span(spans('plunge', 0.01, true)) / span(spans('plunge', 0.01));
    const foot = span(spans('plunge', 0.98, true)) / span(spans('plunge', 0.98));
    expect(lip).toBeGreaterThan(1.4);
    expect(lip).toBeLessThan(1.65);
    expect(foot).toBeGreaterThan(1.4);
    expect(foot).toBeLessThan(1.65);
    for (let frac = 0.02; frac <= 0.6; frac += 0.04) expect(spans('plunge', frac, true).length).toBe(1);
  });

  it('keeps 1.5 m from the ride to Midnight, which passes its left edge', () => {
    const path = FLIGHT_OVERRIDES['night>midnight'] ?? [];
    const pts = Array.from({ length: 400 }, (_, i) => sampleFlight(path, i / 399).pos);
    let nearest = Number.POSITIVE_INFINITY;
    for (const s of f.strands)
      for (const r of s.rows)
        for (const [x, y, z] of edges(s, r))
          nearest = Math.min(nearest, ...pts.map(([px, py, pz]) => Math.hypot(px - x, py - y, pz - z)));
    expect(nearest).toBeGreaterThan(1.5);
  });

  it('falls in front of the wall: no standing column of the bowl stands between it and the lagoon', () => {
    const prisms = bowlPrisms([], 'plunge', true).filter((p) => p.kind === 0);
    let hidden = 0;
    for (const s of f.strands)
      for (const r of s.rows.filter((_, i) => i % 4 === 0))
        for (let j = 0; j <= 10; j++) {
          const x = r.x - r.w + (2 * r.w * j) / 10;
          const y = r.y + (s.tilt ?? 0) * (x - r.x);
          for (const p of prisms) {
            if (p.z + p.dz * p.length < r.z + 0.3) continue; // below the water here
            const k = (r.z - p.z) / p.dz;
            const ax = p.x + p.dx * k;
            const ay = p.y + p.dy * k;
            if (Math.abs(ax - x) < p.radius * 0.8 && ay < y && ay > y - 8) hidden++;
          }
        }
    expect(hidden).toBe(0);
  });

  const skirt = f.puffs.filter((p) => p.cls === 2);
  const band = f.puffs.filter((p) => p.cls === 3);
  const inside = (x: number, y: number) => {
    const az = (Math.atan2(x - BOWL.x, y - BOWL.y) * 180) / Math.PI;
    return { az, d: wallRadius(az) - Math.hypot(x - BOWL.x, y - BOWL.y) };
  };

  it('wears a skirt of soft puffs, not a curtain: ~3x its foot across, most low, reaching ~25 % of the drop', () => {
    expect(f.skirt).toBeNull(); // round 2: the curtain read as a flat diamond of light on the water
    expect(skirt.length).toBe(NF_SKIRT_PUFFS);
    const foot = span(spans('plunge', 0.98, true));
    const xs = skirt.map((p) => p.x);
    const across = Math.max(...xs) - Math.min(...xs) + 2 * 5; // plus a puff's half-width each side
    expect(across / foot).toBeGreaterThan(2.4);
    expect(across / foot).toBeLessThan(3.4);
    const zs = skirt.map((p) => p.z).sort((a, b) => a - b);
    expect(zs[Math.floor(zs.length / 2)] ?? 99).toBeLessThan(0.1 * rim); // brightest at the base: most puffs low
    expect(Math.max(...zs) + 5 * 0.72 + 1.8).toBeGreaterThan(0.18 * rim); // the middle ones up to ~a quarter
    expect(Math.max(...zs) + 5 * 0.72 + 1.8).toBeLessThan(0.32 * rim);
    const footY = Math.max(...f.strands.map((s) => s.rows.at(-1)?.y ?? 0));
    for (const p of skirt) {
      expect(inside(p.x, p.y).d).toBeGreaterThan(1.4); // off the wall's face
      expect(p.y).toBeLessThan(footY); // on the lagoon's side of the foot
    }
  });

  it('has no drum or stump standing out of the water under the skirt (round 2: black blobs at the foot)', () => {
    const xs = skirt.map((p) => p.x);
    const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
    for (const p of bowlPrisms([], 'plunge', true)) {
      const top = Math.max(p.z, p.z + p.dz * p.length);
      const tx = p.x + p.dx * p.length;
      const ty = p.y + p.dy * p.length;
      const { az, d } = inside(tx, ty);
      const where = `${p.kind} at ${tx.toFixed(1)}, ${ty.toFixed(1)}, top ${top.toFixed(2)}`;
      // the talus's drums across the skirt's width, and the alcove's three front rows (its stumps)
      if (p.kind === 2 && tx > lo && tx < hi && Math.abs(az) < 45) expect(top, where).toBeLessThan(0);
      if (p.kind === 0 && Math.abs(az) < NF_STUMP && d > -1.85) expect(top, where).toBeLessThan(0);
    }
  });

  it('spreads rings on the water from the foot, and lays low mist puffs past the talus round the walls foot', () => {
    expect(f.rings).toBeGreaterThan(2);
    expect(f.rings * f.pool.r).toBeLessThan(30);
    expect(band.length).toBeGreaterThan(50);
    for (const p of band) {
      const { az, d } = inside(p.x, p.y);
      expect(d).toBeGreaterThan(7.5); // past the talus: no drum in front of it
      expect(d).toBeLessThan(11);
      expect(p.z + 6.5 * 0.24 * 0.95 + 0.25).toBeLessThan(2.7); // low (its top): never a standing sheet
      expect(Math.abs(az)).toBeGreaterThan(15); // the skirt is over the falls
    }
  });

  it('stays one mesh under 9 k triangles, every puff a sprite of the spray kind', () => {
    const g = fallsGeometry(f);
    const info = g.getAttribute('info');
    const count = [0, 0, 0, 0];
    for (let i = 0; i < info.count; i++) count[info.getX(i)] = (count[info.getX(i)] ?? 0) + 1;
    expect(count).toEqual([
      f.strands.length * (SHEET_ROWS + 1) * (SHEET_COLS + 1),
      1 + 5 * FOAM_SEGMENTS,
      (SPRAY_COUNT + f.puffs.length) * 4,
      0,
    ]);
    const cls = new Set<number>();
    for (let i = 0; i < info.count; i++) if (info.getX(i) === 2) cls.add(Math.floor(info.getY(i)));
    expect([...cls].sort()).toEqual([0, 1, 2, 3]);
    expect((g.index?.count ?? 0) / 3).toBeLessThan(9000);
  });

  it('reads `?nf=` as on, skirt, rings, band (s36: on by default after round 2, `?nf=0` off)', () => {
    const g = globalThis as { location?: { search: string } };
    const keep = g.location;
    try {
      g.location = { search: '' };
      expect(nightFalls()).toEqual({ on: true, skirt: 1, rings: 1, band: 1 });
      g.location = { search: '?nf=0' };
      expect(nightFalls().on).toBe(false);
      g.location = { search: '?nf=1,1.3,0,0.5' };
      expect(nightFalls()).toEqual({ on: true, skirt: 1.3, rings: 0, band: 0.5 });
    } finally {
      g.location = keep;
    }
  });
});
