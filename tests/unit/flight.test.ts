import { describe, expect, it } from 'vitest';
import { fovFor } from '../../src/journey/camera';
import {
  ACCEL,
  BRAKE,
  buildTable,
  CROSS_IN,
  CROSS_OUT,
  createFlight,
  FADE_IN,
  FADE_OUT,
  type Key,
  type RestView,
  SETTLE,
  sampleTable,
  type Table,
} from '../../src/journey/flight';

const flat = () => 0;
const uOf = () => 0;
const view = (yaw: number): RestView => ({ yaw, pitch: 2, lens: 24 });
const straight: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '' },
  { x: 0, y: 200, agl: 2, v: 20, at: '' },
];
const ell: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '' },
  { x: 0, y: 100, agl: 2, v: 20, at: '' },
  { x: 100, y: 100, agl: 2, v: 20, at: '' },
];
/** three rests along a straight line, 100 m apart */
const three: Key[] = [
  { x: 0, y: 0, agl: 2, v: 20, at: '', rest: view(10) },
  { x: 0, y: 100, agl: 2, v: 20, at: '', rest: view(-30) },
  { x: 0, y: 200, agl: 2, v: 20, at: '', rest: view(5) },
];
/** the pose's height (three.js y) */
const poseZ = (p: { position: [number, number, number] }) => p.position[1];

type Flight = ReturnType<typeof createFlight>;
function run(f: Flight, seconds: number, dt = 1 / 60, holding = false) {
  let last = f.step(0, [0, 0], holding, 16 / 9, 0);
  for (let i = 0; i < Math.round(seconds / dt); i++) last = f.step(dt, [0, 0], holding, 16 / 9, i * dt);
  return last;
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
  it('marks the rests where their keys lie', () => {
    const t = buildTable(three, flat, uOf);
    expect(t.rests).toHaveLength(3);
    expect(t.rests[0]).toBe(0);
    expect(t.rests[1]).toBeCloseTo(100, 0);
    expect(t.rests[2]).toBeCloseTo(t.length, 6);
    expect(t.views[1]?.yaw).toBe(-30);
  });
  it('without rest keys, rests at both ends', () => {
    const t = buildTable(straight, flat, uOf);
    expect(t.rests).toEqual([0, t.length]);
  });
});

describe('sampleTable', () => {
  it('clamps before the start and past the end', () => {
    const t = buildTable(straight, flat, uOf);
    expect(sampleTable(t, -5).pos).toEqual(t.pos[0]);
    expect(sampleTable(t, 1e6).pos).toEqual(t.pos[t.pos.length - 1]);
  });
});

describe('rests', () => {
  const t = buildTable(three, flat, uOf);
  it('opens at rest on the first rest, looking along its view', () => {
    const f = createFlight(t);
    const p = run(f, 2);
    expect(p.phase).toBe('resting');
    expect(p.rest).toBe(0);
    expect(p.s).toBe(0);
    expect(p.pose.yaw).toBeCloseTo(10, 1);
    expect(p.pose.fov).toBeCloseTo(fovFor(24, 16 / 9), 6);
  });
  it('Go on flies to the next rest and stops exactly on it, turned to its view', () => {
    const f = createFlight(t);
    expect(f.goOn()).toBe(true);
    const p = run(f, 30);
    expect(p.phase).toBe('resting');
    expect(p.rest).toBe(1);
    expect(Math.abs(p.s - (t.rests[1] as number))).toBeLessThan(1e-6);
    expect(p.v).toBe(0);
    expect(p.pose.yaw).toBeCloseTo(-30, 0);
  });
  it('Review Focus 1: a second Go on during the move does nothing', () => {
    const f = createFlight(t);
    f.goOn();
    run(f, 1);
    expect(f.goOn()).toBe(false);
    expect(run(f, 30).rest).toBe(1);
  });
  // s47: the brake eases in from ACCEL far out to BRAKE over the last SETTLE/3 m, so the stop has no abrupt edge
  it('brakes no harder than BRAKE on the last stretch, nor than ACCEL anywhere', () => {
    const f = createFlight(t);
    f.goOn();
    let last = run(f, 0);
    let near = 0;
    let far = 0;
    for (let i = 0; i < 1800; i++) {
      const p = f.step(1 / 60, [0, 0], false, 16 / 9, i / 60);
      // the arrival frame snaps the last few millimetres (≤ 0.2 m/s): not braking
      if (p.phase === 'moving') {
        const d = (last.v - p.v) * 60;
        if (100 - (p.s % 100) < SETTLE / 3) near = Math.max(near, d);
        far = Math.max(far, d);
      }
      last = p;
    }
    expect(near).toBeLessThanOrEqual(BRAKE * 1.15);
    expect(far).toBeLessThanOrEqual(ACCEL + 1);
  });
  it('Review Focus 3: at 10 fps it still stops on the rest, without overshooting', () => {
    const f = createFlight(t);
    f.goOn();
    let max = 0;
    let p = run(f, 0);
    for (let i = 0; i < 400; i++) {
      p = f.step(0.1, [0, 0], false, 16 / 9, i * 0.1);
      max = Math.max(max, p.s);
    }
    expect(p.phase).toBe('resting');
    expect(max).toBeLessThanOrEqual((t.rests[1] as number) + 1e-9);
  });
  it('Go on at the last rest ends the flight', () => {
    const f = createFlight(t);
    f.jumpTo(2);
    expect(f.goOn()).toBe(true);
    expect(run(f, 1).phase).toBe('done');
  });
});

describe('Back', () => {
  const t = buildTable(three, flat, uOf);
  it('at the first rest does nothing', () => {
    expect(createFlight(t).back()).toBe(false);
  });
  it('at a rest fades through the veil to the rest before', () => {
    const f = createFlight(t);
    f.jumpTo(2);
    expect(f.back()).toBe(true);
    const mid = run(f, FADE_IN * 0.9);
    expect(mid.phase).toBe('fading');
    expect(mid.veil).toBeGreaterThan(0.8);
    const p = run(f, FADE_IN + FADE_OUT + 0.1);
    expect(p.phase).toBe('resting');
    expect(p.rest).toBe(1);
    expect(p.veil).toBe(0);
    expect(p.s).toBeCloseTo(t.rests[1] as number, 6);
  });
  it('Review Focus 2: during a move or paused, returns to the rest it left', () => {
    for (const paused of [false, true]) {
      const f = createFlight(t);
      f.jumpTo(1);
      f.goOn();
      run(f, 2);
      if (paused) f.pause();
      expect(f.back()).toBe(true);
      const p = run(f, 2);
      expect(p.rest, `paused ${paused}`).toBe(1);
      expect(p.s).toBeCloseTo(t.rests[1] as number, 6);
      expect(p.phase).toBe('resting');
    }
  });
  it('Fly again fades back to the first rest', () => {
    const f = createFlight(t);
    f.jumpTo(2);
    f.goOn();
    run(f, 0.5);
    f.restart();
    const p = run(f, 2);
    expect(p.rest).toBe(0);
    expect(p.s).toBe(0);
    expect(p.phase).toBe('resting');
  });
});

describe('Pause', () => {
  const t = buildTable(three, flat, uOf);
  it('Review Focus 4: stops within half a second, holds, and goes on when resumed', () => {
    const f = createFlight(t);
    f.goOn();
    run(f, 2.5);
    f.pause();
    const a = run(f, 0.5);
    expect(a.phase).toBe('paused');
    const b = run(f, 3);
    expect(b.s - a.s).toBeLessThan(0.05);
    f.togglePause();
    const c = run(f, 2);
    expect(c.s).toBeGreaterThan(b.s + 1);
    expect(c.phase).toBe('moving');
  });
  it('does nothing at rest', () => {
    const f = createFlight(t);
    f.pause();
    expect(run(f, 0.1).phase).toBe('resting');
  });
});

describe('the flight clock', () => {
  const t = buildTable(straight, flat, uOf);
  it('covers under half the distance while held', () => {
    const a = createFlight(t);
    a.goOn();
    const b = createFlight(t);
    b.goOn();
    const free = run(a, 4).s;
    const held = run(b, 4, 1 / 60, true).s;
    expect(held).toBeLessThan(free * 0.5);
  });
});

describe('Review Focus (engine)', () => {
  const t = buildTable(straight, flat, uOf);
  it('a tab hidden for seconds moves at most one clamped step', () => {
    const f = createFlight(t);
    f.goOn();
    const last = run(f, 5);
    const next = f.step(5, [0, 0], false, 16 / 9, 10);
    expect(next.s - last.s).toBeLessThanOrEqual(20 * 0.1 + 0.01);
  });
  it('the field of view follows a rotated phone', () => {
    const f = createFlight(t);
    const wide = f.step(1 / 60, [0, 0], false, 16 / 9, 0).pose.fov;
    const tall = f.step(1 / 60, [0, 0], false, 9 / 19.5, 0).pose.fov;
    expect(tall).not.toBeCloseTo(wide, 3);
  });
  it('a 10 fps device keeps the bank and height in bounds, banking into the turn', () => {
    const turn: Table = buildTable(ell, flat, uOf);
    const f = createFlight(turn);
    f.goOn();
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

describe('reduced motion and held fades (s48)', () => {
  const t = buildTable(three, flat, uOf);
  it('crossOn fades through the veil to the next rest, slower than Back', () => {
    const f = createFlight(t);
    expect(f.crossOn()).toBe(true);
    const mid = run(f, CROSS_IN * 0.95);
    expect(mid.phase).toBe('fading');
    expect(mid.rest).toBe(0);
    expect(mid.veil).toBeGreaterThan(0.9);
    const p = run(f, CROSS_IN + CROSS_OUT + 0.1);
    expect(p.phase).toBe('resting');
    expect(p.rest).toBe(1);
    expect(p.veil).toBe(0);
    expect(p.s).toBeCloseTo(t.rests[1] as number, 6);
    expect(CROSS_IN + CROSS_OUT).toBeGreaterThan(FADE_IN + FADE_OUT);
  });
  it('crossOn at the last rest does nothing; during a move or a fade it does nothing', () => {
    const f = createFlight(t);
    f.jumpTo(2);
    expect(f.crossOn()).toBe(false);
    const g = createFlight(t);
    g.goOn();
    run(g, 0.5);
    expect(g.crossOn()).toBe(false);
    g.back();
    expect(g.crossOn()).toBe(false);
  });
  it('a held fade keeps the veil closed on the new rest until released', () => {
    const f = createFlight(t);
    f.crossOn();
    const id = f.fadeId;
    f.hold();
    const a = run(f, 5);
    expect(a.phase).toBe('fading');
    expect(a.rest).toBe(1);
    expect(a.veil).toBe(1);
    f.release();
    expect(f.fadeId).toBe(id);
    const b = run(f, CROSS_OUT + 0.1);
    expect(b.phase).toBe('resting');
    expect(b.veil).toBe(0);
  });
  it('each fade has its own id and names where it goes', () => {
    const f = createFlight(t);
    expect(f.fadeTarget).toBe(null);
    f.jumpTo(2);
    f.back();
    expect(f.fadeTarget).toBe(1);
    const first = f.fadeId;
    run(f, 2);
    expect(f.fadeTarget).toBe(null);
    f.restart();
    expect(f.fadeId).toBe(first + 1);
    expect(f.fadeTarget).toBe(0);
  });
});
