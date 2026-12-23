import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { worldVersions } from './tools/world/versions.ts';

const versions = worldVersions(fileURLToPath(new URL('./public/world/', import.meta.url)));

/** The page's preload of the manifest asks for the address the script asks for (worldUrl.ts), or it comes twice. */
const manifestPreload: Plugin = {
  name: 'coast-manifest-preload',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const out = html.replace('world/manifest.json"', `world/manifest.json?v=${versions['manifest.json']}"`);
      if (out === html) throw new Error('index.html no longer preloads world/manifest.json');
      return out;
    },
  },
};

export default defineConfig({
  // The root by default; the live world (s44) is built with `BASE=/coast/` for vaibhavmannq.github.io/coast/
  base: process.env.BASE ?? '/',
  define: { __WORLD_VERSIONS__: JSON.stringify(versions) },
  plugins: [manifestPreload],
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
