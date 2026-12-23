# Coast: how it was made

Coast is one evening on one coast, flown through in the browser from golden hour to sunrise: four scenes and an opening
(five rests), joined by four flights. It is drawn live with three.js r186 and its node shading language (TSL), on WebGPU where the browser
has it and WebGL2 where it does not. Everything below was measured on one mid-range laptop with an integrated Intel GPU,
in production builds, unless it says otherwise. The dates are
December 2026, and the session logs behind the numbers are in `docs/handover/sessions/`.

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
against the camera. Two rides each, old build against new, 7 December:

| | before | after |
|---|---|---|
| Move 1 | 31.6 / 31.5 fps | 41.3 / 42.5 fps |
| Move 2 | 42.9 / 44.4 fps | 50.1 / 49.5 fps |
| Move 3 | 52.1 / 52.2 fps | 52.2 / 52.6 fps |
| Move 4 | 47.0 / 48.7 fps | 49.5 / 51.2 fps |
| Frames over 50 ms after the loader leaves | 159 / 99 | 104 / 65 |

These were measured with input active. It matters: after eight seconds with no pointer, key, wheel or touch, the build of
that day drew every other frame, about 30 a second on a 60 Hz screen. With hands off the
controls, a flight runs slower than this table.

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
cards (rewritten each frame). The same script was then used on the work that followed: with a prototype's switch off, the
dumps had to match.

The count is lower now. A visit had 78 programs by 9 December, and 72 the next day, when the two kinds of lantern began
to share theirs. The last count was 71 at every rest, through every hour of the hour bar (11 December).

## A three.js r186 pre-build bug

Shaders are built before a part is shown, so a new part never stalls a flight. In r186, `compileAsync` picks its render
context before its first `await`, at nesting depth 0. The scene pass draws deeper than that, and the sea's mirror inside
it one deeper still. Shaders built for depth 0 are keyed apart from the ones actually drawn, so every part was built a
second time on first use: a hitch exactly when it came into view. The fix (`src/render/pipeline.ts`, `compile`) sets the
render target and the depth only around each build call, once for the scene pass and once for the mirror.

The first version of the fix assumed the depths were 1 and 2. They were 2 and 3, so the sea still compiled twice, about
8 seconds on a cold cache. Since 9 December the depth is read from the first frame drawn, not assumed. If a
future three.js changes those internals, it falls back to the plain build: a first-use hitch, never a missing part.

## Loading

The first visit, with a fresh browser profile on this laptop, used to show Go on after about 33–44 seconds (7 and 8
December). Most of that was shaders compiling. What shortened it, each measured old against new, taking turns:

| Date | What changed | Go on, old → new (median) |
|---|---|---|
| 9 December | shaders built for the depth they are drawn at; parts the first view does not show wait until the loader has gone | 27.6 → 23.4 s, 3 visits each |
| 9 December | two shaders were compiled twice; now once each | 24.4 → 21.4 s, 5 visits each |
| 10 December | noise read from a baked picture, not computed in every shader | 20.9 → 16.2 s, 5 visits each, faster in all 5 |

The laptop's other work moves these numbers as much as the code does, which is why the rows do not join up. In the last
check (13 December), Go on took about 14 to 18 seconds when the laptop was quiet and 23 to 32 when it was busy. The
target is 15.

Two notes from the same week. The aurora went back to noise computed live, because the owner preferred it in
side-by-side videos. And a link that opened at a later scene sat on the loading screen for 47 seconds on the phone,
because the page was preparing the opening beach instead; it now takes about 15.

## What did not work

- **Volumetric clouds.** A ray-marched layer of low clouds was built. At golden hour it read as real cumulus with light
  through the gaps; at the other hours it was never tuned, and the aurora drew over it. It was 8.4 MB of data that no
  visitor saw by default, so it was removed on 9 December. The sky uses cloud cards instead: real cumulus shapes cut from
  CC0 daylight skies, standing in the world and lit by this world's sun and moon.
- **An upscaler for the lowest tier.** Sharper at night (stars and aurora edges survive), but it cost 4–9 fps in every
  flight. Left off.
- **Flying as the wind.** A prototype behind a switch let the visitor steer the first two flights. It was flown on the
  laptop and the phone, and then taken out on 11 December: the owner preferred the piece as it had been before. The
  flights are watched, not flown. A sea of short waves, tried in an earlier steering test, is not used either.

## Added since

At every rest the visitor can now turn the hour and watch the light change, stay while it drifts by itself, and save a
picture as a postcard (11 to 13 December). On the phone each newly opened hour held about 60 fps when it was still.
The first drag at a rest can still drop a few frames.

## What comes next

- Ten minutes with the phone in hand: the screen reader, and sharing a postcard for real.
- The last land added on the way into the inlet has not been measured on the phone, or on WebGL2.
- The woods on the third flight are still drawn at full detail, about 924,000 triangles. The far version made for the
  inlet's trees should fit them too.
