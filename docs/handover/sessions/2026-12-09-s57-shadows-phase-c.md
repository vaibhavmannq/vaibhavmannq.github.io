# s57: live shadows where there is room, the Go on wait explained, Phase C finished

2026-12-09, the owner present at the start (two decisions), then "continue and finish all 12 and i will be present
of D, phone check at the end too". Branch `s57` in `.claude/worktrees/s57`, on `s56` (on `s55`, on `world` = s54).
**Pushed at the close (owner: "update docs and push"): `world` = s57 (s54-s57 fast-forwarded); /coast/ not
redeployed (that is `main`).** Running notes and prior-art links: `.superpowers/s57/NOTES.md`.

## Commits on `s57`

| commit | what |
|---|---|
| b1d9cf0 | revert 26aac46 (the shadow pre-build; owner: yes) |
| 60d215a | live shadow cascades only where the GPU has room: off on Intel GPUs, decided once at load (`liveShadowsFor`) |
| 40bf18b, b899050 | the lanterns on the sand get a shadow decal where the cascades are off, laid away from the hour's key light |
| 9e0b67e | C2: the cave set, the set streamer, Before dawn's walk, the near rocks; `cave.bin`; the terrain's cave cut |
| aa4ce40 | C4: the volumetric low cloud layer; `clouds/shape.bin`, `detail.bin` (8.4 MB) |
| 953838f | C5: `wallKind`, `blacksMode`, the sky mode, `sunriseTurn` inlined |
| 08c95a0 | C3: the scroll journey (Lenis, gsap, rail, ride, stage, jumps, pace, touch snap), the spots and glints (owner), the pointer parallax, the nine stops' stills, dead DOM and CSS |
| 617d2b0 | C6: `bench.ts` and the HUD on demand (`?hud`, `?gpu`, dev); `__benchFlight` |
| 55785a4, 09b2d8d | C8 (part): `world/build.ts` (`loadBase` and the compile-then-join step), `app/reveal.ts` |

88 files, +895 / −6,085 lines over s56.

## a. The owner's two calls (asked first, with prior art; links in NOTES.md)

- **Revert 26aac46:** yes. Reverted, gated.
- **The root lever (budget §3):** "A now, B later": A = live cascades only on tiers with room; B = material families,
  its own stage after Phase C, starting with a count of programs per family.
- A must be decided at load (switching later rebuilds every lit material), when only the GPU is known, so the rule
  is **off on Intel GPUs** (phones, discrete, Apple and unknown GPUs keep them; a side note made me state that plainly).
  The owner saw its cost (Golden's lantern contact shadow, Sunset's grass-tuft shadows) and chose "Intel off +
  lantern blob". The decal: a multiply decal drawn with the opaque parts after the sand (drawn transparent, the sea's
  swash sheet washed it out), `polygonOffset` because the beach rises toward the camera, laid away from the hour's key
  light (a side note: toward the camera it would swing as move 1 leaves). Golden's patch under the lantern (mean RGB):
  live shadow 105/65/29, none 168/116/63, decal 111/66/24.
- **Numbers (hurried visits, fresh profiles, alternating, counters beside; two batches):**

  | | old (b1d9cf0) | new |
  |---|---|---|
  | move-1 frames > 100 ms, median per visit | 9 (batch 1), 11 (batch 2) | 0 (A), 1 (final) |
  | visits with a frame > 300 ms in moves | 3/5, 4/5 | 1/5, 3/5 |
  | `ld:whole` median | 17.5 s, 33.4 s | 17.4 s, 26.5 s |

  Batch 2 ran on a busier machine (CPU mean 73-94 % vs ~50 %, run queue median 26-50 vs 0; the owner's Brave and
  qBittorrent were open). Verdict: **move-1 stutter clearly better; freezes and load likely better, not proven**; the
  freezes that remain land mostly in move 2. Programs at the look proof's rest: 114 (s56) → 82 (no live cascades
  here) → 77 (after C3).

## b. The hurried visitor's 6-10 s after Go on: explained, no app change

`gowait.mjs` splits click → moving with in-page timestamps and Long Animation Frames: the browser hands the press to
the app's handler in ≤ 40 ms every time, the move starts on the next frame (≤ 40 ms in 16 of 18 presses), and the
app's capped wait (`go:waited`) never fired in 9 visits. The long "wait" is before the page receives the press: the
test driver's commands queued on a saturated CPU (also with a direct mouse press). s56's `trace.mjs` "wait" includes
that time. Not checked: a hand press on this laptop (owner, during D).

## c. Phase C

Each task its own commit with the gate and the look proof (`same.mjs` + `samecmp.py`, one dev server at a time from
a separate checkout `.claude/worktrees/proof`):
- **s55 vs s56 (asked once):** the same programs but 26aac46's 4 shadow programs (now reverted) and the known
  `NodeBuffer_<id>` renaming; values differ only by clocks (the lantern's rocking, the meadow's stir state).
- **C2:** 82 = 82 programs, identical. **C4+C5:** one program differs: the sky's unused `jitter` (and the
  `fragCoord` input only it read) is gone; otherwise identical after renaming. **C3:** the glints' programs gone, the
  rest identical; values: the glints gone, the rest clocks. **C6, C8:** identical.
- **C3 found the glints live** (a group visible at rests 0, 1, 2, 4; on screen at Golden and Blue hour, not visible at
  full size; a click started a camera walk). Owner: remove. The spot walk and the pointer parallax were overwritten
  every frame by the flight's pose (dead in practice). e2e: links, load (its Golden sky file was stale since s32),
  smoke, stills rewritten for the flight; the 5 pass on Chromium.
- **C6:** main chunk 1,313 → 1,045 kB; Rollup put 224 kB shared with the bench in a chunk the page preloads, so the
  JS a visitor loads is 1,269 kB (−44 kB). `dist` 60 → 51 MB; `public/world` 58 → 49 MB.
- **C8 (part):** `boot.ts` 2,126 (s56) → 1,127 lines: `world/build.ts` (555), `app/reveal.ts`. Not done: `app/input.ts`
  (the input handlers are woven through the flight's steering and wind state; the riskiest piece).
- Unit: 649 → 568 (the deleted modules' tests out, 4 new for the shadow rule). Biome 0 errors.

## d. Phase D (with the owner): the low tier's picture, first round

Measured on the final build, `?tier=low`, two rides each, and stills at the 21 D47 points (`.superpowers/s57/d1-*`,
crops `cmp/D-*.jpg`, top to bottom a/b/c):

| fps in moves (mean of 2) | move 1 | move 2 | move 3 | move 4 |
|---|---|---|---|---|
| a. today (canvas 0.5, stretched) | 33.5 | 45.5 | 48.9 | 48.5 |
| b. `?up=1` (full canvas, sharpened upscale) | 31.6 | 43.0 | 43.0 | 37.2 |
| c. `?up=1&aa=off` | 34.0 | 43.7 | 47.7 | 44.3 |

(b) and (c) are clearly sharper (the night wall's stones, the cliff's rock); (c) shows stair-stepped edges (Golden's
foam line, the lanterns' rims). None meets the plan's bar (≤ 2 fps in every move against a). **Owner: "Keep (a), FSR1
in s58"**: three's FSR1 (EASU + RCAS) needs the grade at the scene's size before the upscale, a pipeline change.

## e. The phone (OnePlus over USB, Brave, final build vs b1d9cf0, one ride each)

New 54-58 fps in every move and rest (worst frame 67 ms, at the Sunset rest); old 56-59 fps (worst 50 ms): the same
within one ride's noise. Brave reports a blank GPU vendor, so the phone keeps its live shadows (as meant). **Found:
Brave blanks the vendor on every device, so an Intel laptop in Brave (the owner's) keeps the live cascades and misses
the move-1 fix.** Owner: "second signal in s58" (when the name is blank, read another hint such as the adapter's
limits, measured on his Brave first).

## Not checked

- The live-shadow rule in Brave on this laptop (blank vendor: it keeps the cascades; not measured).
- A hand press of Go on (b's verdict rests on the test driver's timestamps).
- The live-shadow rule on GPUs other than this Intel UHD (unit-tested only).
- A whole-world D47 of the final build: the look proof covers C2-C8 (identical); A and the decal were shown at
  Golden, early move 1 and the 21 D47 shots (five rests, four points per move) at s57's start.

## Carried to s58

1. **The blank-vendor case (owner: second signal):** Brave hides the GPU vendor; read another hint when it is blank
   (adapter limits, e.g. this Intel's `maxSampledTexturesPerShaderStage` 48), measured in the owner's Brave on this
   laptop and on the phone before writing the rule. Keep the decision at load.
2. **Phase D, FSR1:** three's `FSR1Node` as the low tier's upscaler (grade at the scene's size, then EASU + RCAS),
   measured like D1 (two rides, the 21 stills, ≤ 2 fps per move against today); the owner picks by eye.
3. **C8's rest:** `app/input.ts` (keys, pointer, tilt, wind steering) out of `boot.ts` (1,127 lines; budget ≤ 600).
4. **Stage B (owner: "B later"):** material families. Start with a count of programs per family at each rest.
5. **The remaining freezes** land mostly in move 2 now (busy machine); measure on a quiet machine before any fix.
6. Redeploy /coast/ (`main`, memory `coast-live-deploy`): only on the owner's word. `world` is pushed (s57). The main
   checkout's local `world` still points at s54: fast-forward it (`git merge --ff-only origin/world` there) before work.
7. Small: the heavy geometry unit tests (arch, scatter, slice, grove) time out now and then on a busy CPU (they pass
   alone): give them a longer timeout; `ledgePlants` in `bowl.ts` has no caller left (only its tests).

## Tools (`.superpowers/s57/`)

`ab.sh`, `gowait.mjs` + `goloop.sh` (Go on split; `MOUSE=1`), `sameloop.sh` (look proof, one server at a time from
`.claude/worktrees/proof`), `d1.sh` (Phase D candidates), `phone.mjs` (`PORT`; Brave over adb: GPU vendor, Golden, a
whole flight's fps), `rshot.mjs`, `mshot.mjs`, `probe-blob.mjs`, `probe-glints.mjs`, `NOTES.md`.
