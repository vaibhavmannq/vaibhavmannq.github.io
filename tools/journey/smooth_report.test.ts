// s47: how smooth each move is, flown by the engine at 60 fps with Go on pressed at once (owner: "sudden stops or
// bumps that aren't smooth"). Per move, the worst moments of each quantity: the speed's change (m/s²) and how fast that
// changes (jerk, m/s³), the height's speed and acceleration, the gaze's turn (yaw, pitch: deg/s and deg/s²), the lens
// (fov deg/s) and the bank (deg/s). Run: npm run journey -- tools/journey/smooth_report.test.ts
import { it } from 'vitest';
import { buildTable, createFlight } from '../../src/journey/flight';
import { flightKeys, lightFlow, uOfAt } from '../../src/journey/flightPath';
import { STOPS } from '../../src/journey/stops';
import { buildTrack } from '../../src/journey/timeline';
import { loadWorldHeights } from './obstacles';

const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

it('smoothness', () => {
  const track = buildTrack(STOPS);
  const table = buildTable(flightKeys(), loadWorldHeights(), (at) => uOfAt(track, at), 0.5, lightFlow(track));
  const f = createFlight(table);
  const dt = 1 / 60;
  const lines: string[] = [];
  for (let m = 0; m < table.rests.length - 1; m++) {
    f.goOn();
    const fr: { t: number; s: number; v: number; z: number; yaw: number; pitch: number; fov: number; roll: number }[] =
      [];
    let t = 0;
    let p = f.step(0, [0, 0], false, 16 / 9, 0);
    while (p.phase !== 'resting' && t < 120) {
      p = f.step(dt, [0, 0], false, 16 / 9, t);
      t += dt;
      fr.push({
        t,
        s: p.s,
        v: p.v,
        z: p.pose.position[1],
        yaw: p.pose.yaw,
        pitch: p.pose.pitch,
        fov: p.pose.fov,
        roll: p.pose.roll ?? 0,
      });
    }
    // derivatives over 2-frame steps, smoothed a little (a 60 fps sim has no noise of its own)
    const d1 = (g: (i: number) => number) =>
      fr.map((_, i) => (i > 0 && i < fr.length - 1 ? (g(i + 1) - g(i - 1)) / (2 * dt) : 0));
    const acc = d1((i) => fr[i]!.v);
    const jerk = d1((i) => acc[i]!);
    const vz = d1((i) => fr[i]!.z);
    const az = d1((i) => vz[i]!);
    const yr = d1((i) => fr[0]!.yaw + fr.slice(1, i + 1).reduce((a, x, k) => a + wrap(x.yaw - fr[k]!.yaw), 0));
    const ya = d1((i) => yr[i]!);
    const pr = d1((i) => fr[i]!.pitch);
    const pa = d1((i) => pr[i]!);
    const fv = d1((i) => fr[i]!.fov);
    const rr = d1((i) => fr[i]!.roll);
    const worst = (name: string, xs: number[], n = 3) => {
      const idx = xs
        .map((x, i) => [Math.abs(x), i] as const)
        .filter(([, i]) => i > 2 && i < fr.length - 3)
        .sort((a, b) => b[0] - a[0]);
      const picked: number[] = [];
      for (const [, i] of idx) {
        if (picked.length >= n) break;
        if (picked.every((j) => Math.abs(fr[j]!.t - fr[i]!.t) > 0.5)) picked.push(i);
      }
      return `${name.padEnd(6)} ${picked.map((i) => `${xs[i]!.toFixed(1)}@${fr[i]!.t.toFixed(1)}s(s${(fr[i]!.s - (table.rests[m] as number)).toFixed(0)},v${fr[i]!.v.toFixed(0)})`).join('  ')}`;
    };
    lines.push(`move ${m + 1}: ${t.toFixed(1)} s`);
    for (const [n, xs] of [
      ['acc', acc],
      ['jerk', jerk],
      ['vz', vz],
      ['az', az],
      ['yaw/s', yr],
      ['yaw/s2', ya],
      ['pit/s', pr],
      ['pit/s2', pa],
      ['fov/s', fv],
      ['roll/s', rr],
    ] as const)
      lines.push(`  ${worst(n, xs as number[])}`);
  }
  console.log(lines.join('\n'));
});
