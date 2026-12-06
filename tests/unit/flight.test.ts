import { describe, expect, it } from 'vitest';
import { fovFor } from '../../src/journey/camera';
import { buildTable, createFlight, type Key, sampleTable, type Table } from '../../src/journey/flight';

const flat = () => 0;
const uOf = () => 0;
const straight: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '' },
  { x: 0, y: 200, agl: 2, v: 20, at: '' },
];
const ell: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '' },
  { x: 0, y: 100, agl: 2, v: 20, at: '' },
  { x: 100, y: 100, agl: 2, v: 20, at: '' },
];
/** the pose's height (three.js y) */
const poseZ = (p: { position: [number, number, number] }) => p.position[1];

function fly(table: Table, steps: number, dt: number, holding = false, aspect = 16 / 9) {
  const f = createFlight(table);
  f.start();
  let last = f.step(0, [0, 0], holding, aspect, 0);
  for (let i = 0; i < steps; i++) last = f.step(dt, [0, 0], holding, aspect, i * dt);
  return { f, last };
}

describe('buildTable', () => {
  it('lays an even table along the path', () => {
    const t = buildTable(straight, flat, uOf);
    expect(t.length).toBeGreaterThan(198);
    expect(t.length).toBeLessThan(202);
    expect(t.step).toBe(0.5);
    const a = t.pos[10] as number[];
    const b = t.pos[11] as number[];
    expect(Math.hypot((b[0] ?? 0) - (a[0] ?? 0), (b[1] ?? 0) - (a[1] ?? 0))).toBeCloseTo(0.5, 2);
  });
  it('never comes closer than 0.45 m to the ground', () => {
    const t = buildTable(
      straight.map((k) => ({ ...k, agl: 0.1 })),
      flat,
      uOf,
    );
    for (const p of t.pos) expect(p[2]).toBeGreaterThanOrEqual(0.45);
  });
  it('rises over a bump in the ground', () => {
    const bump = (x: number, y: number) => (Math.abs(y - 100) < 6 && Math.abs(x) < 6 ? 5 : 0);
    const t = buildTable(straight, bump, uOf);
    expect((sampleTable(t, 100).pos[2] as number) >= 5.45).toBe(true);
  });
  it('keeps a key floor above sea level', () => {
    const t = buildTable(
      straight.map((k) => ({ ...k, minZ: 10 })),
      flat,
      uOf,
    );
    for (const p of t.pos) expect(p[2]).toBeGreaterThanOrEqual(10 - 1e-9);
  });
});

describe('sampleTable', () => {
  it('clamps before the start and past the end', () => {
    const t = buildTable(straight, flat, uOf);
    expect(sampleTable(t, -5).pos).toEqual(t.pos[0]);
    expect(sampleTable(t, 1e6).pos).toEqual(t.pos[t.pos.length - 1]);
  });
});

describe('the flight clock', () => {
  const t = buildTable(straight, flat, uOf);
  it('moves once started', () => {
    expect(fly(t, 60, 1 / 60).last.s).toBeGreaterThan(0);
  });
  it('covers under half the distance while held', () => {
    const free = fly(t, 240, 1 / 60).last.s;
    const held = fly(t, 240, 1 / 60, true).last.s;
    expect(held).toBeLessThan(free * 0.5);
  });
  it('stands still while paused and goes on when resumed', () => {
    const { f, last } = fly(t, 120, 1 / 60);
    f.pause();
    let p = last;
    for (let i = 0; i < 60; i++) p = f.step(1 / 60, [0, 0], false, 16 / 9, i);
    expect(p.s).toBeCloseTo(last.s, 9);
    expect(p.phase).toBe('paused');
    f.resume();
    for (let i = 0; i < 60; i++) p = f.step(1 / 60, [0, 0], false, 16 / 9, i);
    expect(p.s).toBeGreaterThan(last.s);
  });
  it('ends at the end of the path', () => {
    expect(fly(t, 60 * 60, 1 / 60).last.phase).toBe('done');
  });
});

describe('Review Focus', () => {
  const t = buildTable(straight, flat, uOf);
  it('1: a tab hidden for seconds moves at most one clamped step', () => {
    const { f, last } = fly(t, 300, 1 / 60);
    const next = f.step(5, [0, 0], false, 16 / 9, 10);
    expect(next.s - last.s).toBeLessThanOrEqual(20 * 0.1 + 0.01);
  });
  it('2: the field of view follows a rotated phone', () => {
    // before Fly the speed is 0, so the lens is 18 mm
    const f = createFlight(t);
    const wide = f.step(1 / 60, [0, 0], false, 16 / 9, 0).pose.fov;
    const tall = f.step(1 / 60, [0, 0], false, 9 / 19.5, 0).pose.fov;
    expect(tall).not.toBeCloseTo(wide, 3);
    expect(wide).toBeCloseTo(fovFor(18, 16 / 9), 6);
    expect(tall).toBeCloseTo(fovFor(18, 9 / 19.5), 6);
  });
  it('3: Fly again resets the flight', () => {
    const turn = buildTable(ell, flat, uOf);
    const { f } = fly(turn, 300, 1 / 60);
    f.restart();
    const p = f.step(1 / 60, [0, 0], false, 16 / 9, 0);
    expect(p.s).toBeLessThan(0.5);
    expect(Math.abs(p.pose.roll ?? 0)).toBeLessThan(1e-6);
  });
  it('4: a 10 fps device keeps the bank and height in bounds, banking into the turn', () => {
    const turn = buildTable(ell, flat, uOf);
    const f = createFlight(turn);
    f.start();
    let minRoll = 0;
    for (let i = 0; i < 400; i++) {
      const p = f.step(0.1, [0, 0], false, 16 / 9, i * 0.1);
      const r = p.pose.roll ?? 0;
      expect(Math.abs(r)).toBeLessThanOrEqual(15 + 1e-9);
      expect(poseZ(p.pose)).toBeGreaterThanOrEqual((sampleTable(turn, p.s).pos[2] as number) - 0.4);
      minRoll = Math.min(minRoll, r);
    }
    // north → east is a right turn (yaw rising): the right wing goes down, a negative roll
    expect(minRoll).toBeLessThan(-1);
  });
});

describe('seek', () => {
  it('moves the flight to a distance along the path and flies on from there', () => {
    const table = buildTable(straight, flat, uOf);
    const f = createFlight(table);
    f.start();
    f.seek(120);
    const a = f.step(0, [0, 0], false, 16 / 9, 0);
    expect(a.s).toBeCloseTo(120, 6);
    expect(a.phase).toBe('flying');
    expect(f.step(0.05, [0, 0], false, 16 / 9, 0.05).s).toBeGreaterThan(120);
    f.seek(1e9);
    expect(f.step(0, [0, 0], false, 16 / 9, 0).s).toBeCloseTo(table.length, 6);
  });
});
