import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  // Headless browsers render WebGL on the CPU; compiling the Phase 1 sea alone can take ~20 s there
  timeout: 240_000,
  // s61: one at a time. Headless browsers draw WebGL2 in software (SwiftShader): one world load takes ~40-50 s on the
  // laptop, and two in parallel ran past every wait (and pushed the 10 Mbit/s first view from 2.4 s to 7.1 s).
  workers: 1,
  fullyParallel: true,
  // s61: `@gpu` tests drive the whole world (bench hooks, rests, touch, sound) and need a real GPU; CI has none. They
  // were written for the nine-stop scroll journey and are to be brought up to the flight (carried); run them on the
  // laptop with GPU_TESTS=1.
  grepInvert: process.env.GPU_TESTS ? undefined : /@gpu/,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  // Tests always run against the production build, never the dev server.
  // CI already builds in an earlier workflow step, so skip rebuilding here.
  webServer: {
    command: isCI ? 'npm run preview' : 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
