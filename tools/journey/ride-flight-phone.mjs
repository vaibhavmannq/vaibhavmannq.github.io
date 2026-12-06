// The four scenes on the owner's phone over USB (localhost:4181 via adb reverse, a build served with
// vite preview --host 127.0.0.1 --port 4181): Go on at each rest after LOOK ms, record every frame interval with the
// flight's phase, report fps and long frames per move, a portrait shot at each rest.
// Usage: node tools/journey/ride-flight-phone.mjs outDir [query look_ms]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [out, q = '', LOOK = '3000'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { timeout: 30000 });
const ctx = browser.contexts()[0];
const page = ctx.pages().find((p) => p.url().includes('localhost:4181')) ?? ctx.pages()[0];
const t0 = Date.now();
await page.goto(`http://localhost:4181/?${q}&run=${Date.now()}`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForSelector('.flight-go:not([hidden])', { timeout: 180000 });
console.log(`ready after ${Date.now() - t0} ms`);
const gpu = await page.evaluate(() => ('gpu' in navigator ? 'webgpu' : 'webgl2'));
await page.evaluate(() => {
  window.__iv = [];
  let last = 0;
  const tick = (t) => {
    if (last) window.__iv.push([t, t - last, window.__flight?.phase ?? '', window.__flight?.rest ?? -1]);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const flight = () => page.evaluate(() => ({ phase: window.__flight?.phase, rest: window.__flight?.rest }));
const start = Date.now();
const lines = [gpu];
for (let rest = 0; ; rest++) {
  await page.waitForTimeout(+LOOK);
  await page.screenshot({ path: `${out}/phone-rest${rest}.jpg`, quality: 75 });
  // the last rest: its button flies again (s47), so the ride ends here
  if (await page.locator('.flight-go.is-again').isVisible()) break;
  await page.locator('.flight-go').click({ timeout: 60000 });
  await page.waitForTimeout(300);
  for (let i = 0; i < 600; i++) {
    const f = await flight();
    if (f.phase === 'resting' || f.phase === 'done') break;
    await page.waitForTimeout(500);
  }
}
const iv = await page.evaluate(() => window.__iv);
const moves = new Map();
for (const [, d, phase, rest] of iv) {
  if (phase !== 'moving') continue;
  moves.set(rest, [...(moves.get(rest) ?? []), d]);
}
for (const [rest, ds] of moves) {
  const secs = ds.reduce((a, b) => a + b, 0) / 1000;
  lines.push(
    `move ${rest + 1}: ${secs.toFixed(1)} s, ${(ds.length / secs).toFixed(1)} fps, ${ds.filter((d) => d > 50).length} frames > 50 ms, worst ${Math.round(Math.max(...ds))} ms`,
  );
}
lines.push(`whole ride ${((Date.now() - start) / 1000).toFixed(0)} s`);
console.log(lines.join(String.fromCharCode(10)));
writeFileSync(`${out}/phone.txt`, lines.join(String.fromCharCode(10)));
await browser.close();
