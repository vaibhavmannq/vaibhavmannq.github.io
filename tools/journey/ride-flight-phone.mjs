// One flight on the owner's phone over USB (plan F1 Task 5; localhost:4181 via adb reverse, a build served with
// vite preview --host 127.0.0.1 --port 4181): press Fly, record every frame interval until the end card, report fps
// per 3 s window and the long frames, three portrait shots. Usage: node tools/journey/ride-flight-phone.mjs outDir [query shots_s]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [out, q = '', sh = '20,60,110'] = process.argv.slice(2);
const SH = sh.split(',').map(Number);
mkdirSync(out, { recursive: true });
const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { timeout: 30000 });
const ctx = browser.contexts()[0];
const page = ctx.pages().find((p) => p.url().includes('localhost:4181')) ?? ctx.pages()[0];
const t0 = Date.now();
await page.goto(`http://localhost:4181/?${q}&run=${Date.now()}`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForSelector('.flight-go:not([hidden])', { timeout: 180000 });
console.log(`ready after ${Date.now() - t0} ms`);
const gpu = await page.evaluate(() => ('gpu' in navigator ? 'webgpu' : 'webgl2'));
await page.waitForTimeout(3000);
await page.evaluate(() => {
  window.__iv = [];
  let last = 0;
  const tick = (t) => {
    if (last) window.__iv.push([t, t - last]);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.click('.flight-go');
const start = Date.now();
let shot = 0;
while (Date.now() - start < 400000) {
  await page.waitForTimeout(500);
  const s = (Date.now() - start) / 1000;
  if ((shot === 0 && s > SH[0]) || (shot === 1 && s > SH[1]) || (shot === 2 && s > SH[2])) {
    await page.screenshot({ path: `${out}/phone-${shot}-${s.toFixed(0)}s.jpg`, quality: 75 });
    shot++;
  }
  if (await page.$('.flight-end:not([hidden])')) break;
}
const iv = await page.evaluate(() => window.__iv);
const t1 = iv[0]?.[0] ?? 0;
const win = [];
for (const [t, d] of iv) {
  const k = Math.floor((t - t1) / 3000);
  win[k] ??= [];
  win[k].push(d);
}
const fps = win.map((w) => (w.length / (w.reduce((a, b) => a + b, 0) / 1000)).toFixed(0));
const long = iv.filter(([, d]) => d > 50).length;
const worst = Math.round(Math.max(...iv.map(([, d]) => d)));
const all = (iv.length / (iv.reduce((a, [, d]) => a + d, 0) / 1000)).toFixed(1);
const line = `${gpu}; flight ${((Date.now() - start) / 1000).toFixed(1)} s; fps ${all} overall; per 3 s: ${fps.join(' ')}; frames >50 ms: ${long}; worst ${worst} ms`;
console.log(line);
writeFileSync(`${out}/phone.txt`, line);
await browser.close();
