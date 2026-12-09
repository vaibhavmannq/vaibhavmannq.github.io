// The four scenes (vision D79/D80): ride every move off-screen in the quiet Chrome. Opens on rest 0, waits LOOK ms at each
// rest (screenshot `restN`), presses Go on, screenshots every STEP ms during the move with the camera's state, and logs
// fps and slow frames (> 50 ms) per move from an in-page frame log. Ends at the last rest (its button flies again).
// Usage: node tools/journey/ride-flight.mjs outDir [W H query step_ms look_ms]
// Needs the dev server (npm run dev, port 5173), or RIDE_URL=<a built copy>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { quietChromium } from '../../.superpowers/quiet-browser.mjs';

const [out, W = '1600', H = '900', q = '', STEP = '1500', LOOK = '3000'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await quietChromium();
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(`${process.env.RIDE_URL ?? 'http://localhost:5173/'}?${q}`, { timeout: 180000, waitUntil: 'commit' });
const t0 = Date.now();
await page.waitForSelector('.flight-go:not([hidden])', { timeout: 180000 });
logs.push(`ready after ${Date.now() - t0} ms`);
// the frame log: every frame's time, from now on
await page.evaluate(() => {
  const w = window;
  w.__frames = [];
  let last = performance.now();
  const tick = (now) => {
    w.__frames.push([now, now - last, w.__flight?.phase ?? '', w.__flight?.rest ?? -1]);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const state = () =>
  page.evaluate(() => {
    const f = window.__flight;
    if (!f) return null;
    const [x, z, y] = f.pose.position;
    return {
      phase: f.phase,
      rest: f.rest,
      s: f.s,
      v: f.v,
      at: `${x.toFixed(1)},${(-y).toFixed(1)},${z.toFixed(1)} yaw ${f.pose.yaw.toFixed(0)} pitch ${f.pose.pitch.toFixed(0)}`,
    };
  });
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, quality: 82 });
const moves = [];
let i = 0;
for (let rest = 0; ; rest++) {
  await page.waitForTimeout(+LOOK);
  const restNow = await page.evaluate(() => performance.now());
  await shot(`rest${rest}`);
  const st = await state();
  logs.push(`rest ${rest}: ${st?.at}`);
  // s49: the rest's own fps over the wait before Go on (its first 0.5 s and the shot left out)
  const restFps = await page.evaluate(
    ([to, look]) => {
      const dts = window.__frames
        .filter((x) => x[0] > to - look + 500 && x[0] <= to && x[2] === 'resting')
        .map((x) => x[1]);
      const sum = dts.reduce((a, b) => a + b, 0);
      return dts.length / Math.max(1e-3, sum / 1000);
    },
    [restNow, +LOOK],
  );
  logs.push(`rest ${rest} fps: ${restFps.toFixed(1)}`);
  // the last rest: its button flies again (s47), so the ride ends here
  if (await page.locator('.flight-go.is-again').isVisible()) break;
  const startMs = await page.evaluate(() => performance.now());
  await page.locator('.flight-go').click({ timeout: 60000 });
  const wall = Date.now();
  // the move: until it rests again, or the end card
  for (;;) {
    await page.waitForTimeout(+STEP);
    const f = await state();
    const t = ((Date.now() - wall) / 1000).toFixed(1);
    await shot(`m${rest + 1}-${String(++i).padStart(3, '0')}-${t}s`);
    logs.push(`  ${t}s ${f?.phase} s ${f?.s.toFixed(0)} v ${f?.v.toFixed(1)} pos ${f?.at}`);
    if (!f || f.phase === 'resting' || f.phase === 'done') break;
    if (Date.now() - wall > 300000) {
      logs.push('  timeout');
      break;
    }
  }
  const stats = await page.evaluate((from) => {
    const fr = window.__frames.filter((x) => x[0] >= from && (x[2] === 'moving' || x[2] === 'paused'));
    const dts = fr.map((x) => x[1]);
    const sum = dts.reduce((a, b) => a + b, 0);
    return {
      n: dts.length,
      secs: sum / 1000,
      fps: dts.length / Math.max(1e-3, sum / 1000),
      slow: dts.filter((d) => d > 50).length,
      worst: Math.max(0, ...dts),
    };
  }, startMs);
  moves.push(stats);
  logs.push(
    `move ${rest + 1}: ${stats.secs.toFixed(1)} s, ${stats.fps.toFixed(1)} fps, ${stats.slow} frames > 50 ms (worst ${stats.worst.toFixed(0)} ms)`,
  );
}
writeFileSync(`${out}/log.txt`, logs.join('\n'));
await page.close();
await browser.close();
console.log(logs.filter((l) => !l.startsWith('  ')).join('\n'));
