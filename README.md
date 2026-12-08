# Coast

One evening on one coast, from golden hour to sunrise, drawn live in your browser. Five rests and four flights:
a still inlet at golden hour, a cove meadow at sunset, a sea arch across the water, a waterfall under the aurora,
and the coast again at sunrise.

**Live:** <https://vaibhavmannq.github.io/coast/>

![A sea arch at blue hour, mirrored in still water.](public/og.jpg)

By Vaibhav Mann. More of my work: <https://vaibhavmannq.github.io/>

## Run it

```sh
npm ci
npm run dev        # http://localhost:5173
```

`npm run build` makes the static site in `dist/`. Checks: `npx tsc --noEmit`, `npx vitest run`, `npm run check`
(Biome), `npx playwright test` (end-to-end).

## Stack

- [three.js](https://threejs.org/) r186 with TSL node materials: one set of shaders for WebGPU, with WebGL2 as the
  fallback when the browser has no WebGPU
- Vite, TypeScript
- Vitest for unit tests, Playwright for end-to-end tests
- Python and Blender for the baked world data (terrain, plant placement, light)

## Where the code lives

| Folder | What it holds |
|---|---|
| `src/world` | the parts of the world: terrain, sea and its mirror, sky and cloud cards, meadow, trees, falls, aurora |
| `src/journey` | the flight: the path between rests, its speed and braking, the captions and hours |
| `src/quality` | the tier governor (picture size, mirror, plant density chosen from measured frame times) and the rest boost |
| `src/render` | the render pipeline: the scene pass, the sea's mirror, shader pre-builds |
| `src/overlay` | the controls, captions and end card |
| `tools/world` | the Python and Blender pipeline that bakes the coast's terrain, plants and light |
| `tests` | unit and end-to-end tests |

How it was made, with numbers: [docs/case-study.md](docs/case-study.md).

## Licence

Code: MIT (see `LICENSE`). The world's art and data (terrain, textures, baked files, stills and images): all rights
reserved. Fonts and the CC0 sources (Poly Haven, Freesound; listed in `tools/world/sources.json`) keep their own licences.
