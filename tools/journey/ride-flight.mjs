// One flight (plan F1 Task 5): ride the flight off-screen in the quiet Chrome, press Fly, screenshot every STEP ms with
// the camera's position, until the end card; fps per window. Usage: node tools/journey/ride-flight.mjs outDir [W H query step_ms]
// Needs the dev server (npm run dev, port 5173), or RIDE_URL=<a built copy>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { quietChromium } from '../../.superpowers/quiet-browser.mjs';

const [out, W = '1600', H = '900', q = '', STEP = '3000', MAXMS = '400000'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await quietChromium();
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(`${process.env.RIDE_URL ?? "http://localhost:5173/"}?${q}`, { timeout: 180000, waitUntil: 'commit' });
const t0 = Date.now();
await page.waitForSelector('.flight-go:not([hidden])', { timeout: 180000 });
logs.push(`ready after ${Date.now() - t0} ms`);
await page.waitForTimeout(4000);
await page.screenshot({ path: `${out}/00-ready.jpg`, quality: 80 });
await page.click('.flight-go');
const start = Date.now();
let i = 1;
const fps = [];
while (Date.now() - start < +MAXMS) {
  await page.waitForTimeout(+STEP);
  const t = ((Date.now() - start) / 1000).toFixed(1);
  await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}-${t}s.jpg`, quality: 80 });
  fps.push(
    await page.evaluate(
      () =>
        new Promise((r) => {
          let n = 0;
          const s = performance.now();
          const f = () =>
            ++n < 20 ? requestAnimationFrame(f) : r(Math.round((20000 / (performance.now() - s)) * 10) / 10);
          requestAnimationFrame(f);
        }),
    ),
  );
  const fp = await page.evaluate(() => {
    const f = window.__flight;
    if (!f) return '';
    const [x, z, y] = f.pose.position;
    return `${x.toFixed(1)},${(-y).toFixed(1)},${z.toFixed(1)} yaw ${f.pose.yaw.toFixed(0)}`;
  });
  logs.push(`${t}s pos ${fp}`);
  i++;
  if (await page.$('.flight-end:not([hidden])')) break;
}
logs.push(`flight took ${((Date.now() - start) / 1000).toFixed(1)} s; fps ${fps.join(' ')}`);
writeFileSync(`${out}/log.txt`, logs.join('\n'));
await page.close();
await browser.close();
console.log(
  logs
    .filter((l) => !l.startsWith('debug'))
    .slice(-15)
    .join('\n'),
);
