# Coast: how it was made

Coast is one evening on one coast, flown through in the browser: five rests from golden hour to sunrise, joined by
four flights. It is drawn live with three.js r186 and its node shading language (TSL), on WebGPU where the browser
has it and WebGL2 where it does not. Everything below was measured on one mid-range laptop with an integrated Intel GPU,
in production builds, unless it says otherwise.

## Holding the frame rate on unknown hardware

The browser does not reliably say what the machine is: on a desktop with an RTX card, the WebGPU adapter reported an
empty vendor and architecture. So quality is chosen by measurement.

The **tier governor** (`src/quality/governor.ts`) watches the interval between rendered frames in one-second windows.
When the 95th percentile is above 1.2 target intervals (20 ms at 60 Hz) for enough windows in a row, it steps down a
tier: smaller picture, smaller and less frequent sea mirror, fewer plants. Three rules came from real failures:

- The first stretch after loading is not judged. Shader builds and texture uploads said nothing about the device, and
  without this rule the owner's phone fell to the lowest tier in its first second and stayed there.
- One slow window is not enough. A single 234 ms frame from a notification on the phone once cost a tier for the
  whole visit, so a step down needs slow windows in a row.
- Steps up happen only while the camera moves, where the motion hides the change.

The **rest boost** (`src/quality/restBoost.ts`) does the opposite at the rests: while the camera is still slowing into
a rest, the picture draws at the next tier's size and mirror. Only sizes change, so nothing rebuilds or pops in, and
the change lands inside the motion (arriving after the camera stopped, it read as the page blinking). A boost that
cannot hold the frame rate backs off once, and its frames never reach the governor.

## Move 1: from about 32 to about 42 fps

The first flight crosses a meadow: tens of thousands of grass blades and flowers. Two changes made the difference:
plants drawn from an index of only the cells in view, instead of every plant every frame, and culling those cells
against the camera. Two rides each, old build against new:

| | before | after |
|---|---|---|
| Move 1 | 31.6 / 31.5 fps | 41.3 / 42.5 fps |
| Move 2 | 42.9 / 44.4 fps | 50.1 / 49.5 fps |
| Move 4 | 47.0 / 48.7 fps | 49.5 / 51.2 fps |
| Frames over 50 ms after the loader leaves | 159 / 99 | 104 / 65 |

## Proving that 130 switches changed nothing

About 130 URL switches (`?srsun`, `?ccv`, …) let each look choice be compared in the browser. Once every choice
was made, the approved values went into the source and the switches came out. That touches nearly every material, so
screenshots were not proof enough. A script dumped, for the old build and the new one:

- every compiled WGSL program;
- every material's uniform values and render flags, at the five rests and the middle of each flight, twice 400 ms apart
  so that time-driven values could be set aside;
- every object's geometry checksum, transform and visibility.

Result: all 115 shader programs identical once automatic buffer names and one removed `* 1.0` were set aside; every
uniform identical except the time-driven ones; geometry identical except the meadow (indexed by design) and the cloud
cards (rewritten each frame). The same script now guards every prototype that hides behind a switch: with the switch
off, the dumps must match.

## A three.js r186 pre-build bug

Shaders are built before a part is shown, so a new part never stalls a flight. In r186, `compileAsync` picks its render
context before its first `await`, at nesting depth 0. The scene pass draws at depth 1, and the sea's mirror inside it at
depth 2. Shaders built for depth 0 are keyed apart from the ones actually drawn, so every part was built a second time
on first use: a hitch exactly when it came into view. The fix (`src/render/pipeline.ts`, `compile`) sets the render
target and the depth only around each build call, once for the scene pass and once for the mirror. If a future three.js
changes those internals, it falls back to the plain build: a first-use hitch, never a missing part.

## Loading

The first visit on this laptop shows Go on after about 33–44 seconds with a fresh browser profile: the world is ready
at about 27 s, and the far scenes' shaders compile after that. That is too long. Cutting it to 15 seconds is the next
piece of work, and this section will be updated with what changed.

## What did not work

- **Volumetric clouds.** A ray-marched cloud layer was built (`?sky=vol`). At golden hour it read as real cumulus with
  light through the gaps; at the other hours it was never tuned, and the aurora drew over it. It stays opt-in. The sky uses cloud cards instead: real cumulus shapes cut from CC0 daylight skies, standing in
  the world and lit by this world's sun and moon.
- **An upscaler for the lowest tier.** Sharper at night (stars and aurora edges survive), but it cost 4–9 fps in every
  flight. Left off.
- **A short-wave wind sea** on the swell (`?sea=waves`) was tried in a steering test. It is not on by default.

## What comes next

The flights are watched, not flown. A prototype behind `?wind` lets the visitor steer as the wind: the grass bends
away from the camera and the sea ripples under it.
