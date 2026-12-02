import { defineConfig } from 'vite';

export default defineConfig({
  // The root by default; the live world (s44) is built with `BASE=/coast/` for vaibhavmannq.github.io/coast/
  base: process.env.BASE ?? '/',
  build: {
    target: 'es2023',
    // Sourcemaps are for local debugging only — shipping them added 5.3 MB to every production
    // deploy with nothing to catch it (I3, final review). `npm run dev` already gives full
    // source-mapped debugging without a production build.
    sourcemap: false,
    // Three.js with the WebGPU renderer is ~900 KB minified (~254 KB gzip). That's expected and budgeted in .size-limit.json.
    chunkSizeWarningLimit: 1400,
  },
});
