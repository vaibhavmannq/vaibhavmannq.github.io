# s63 Back to the Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task
> (owner: no subagents; inline). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Coast looks and rides like the friend's RTX 5060 video of s51, keeps every fix since, then gets the owner's
six fixes (move 3's land, fireflies, moon, inlet stones, inlet shore and green, Blue hour's arch top).

**Architecture:** Start from `s61` (branch `s63`, worktree `.claude/worktrees/s63`). Remove the wind whole (flight
offset, wake field, steering input, corridor data, clear.bin); the flight then falls back to its own path speeds
(`here.v * pace`), which are s51's. Put the aurora back on three's MaterialX noise. Replace the brand rule for live
shadows with a timed check at load. Then the look fixes, each proven with stacked pairs on the owner's phone.

**Tech Stack:** TypeScript, three.js r186 WebGPU/TSL, Vite 8, Vitest, Playwright (quiet Chrome), ffmpeg.

**Spec:** `docs/superpowers/specs/2026-12-11-s63-back-to-the-video-design.md`

## Global Constraints

- three stays 0.186.0 (r187 crashes the load).
- No steering of any kind; no brand (vendor) keyed quality rules.
- Aurora on live MaterialX noise; every other noise stays on the baked picture.
- Inlet stones stay removed (`c6c1636`); swash fix stays (`af1ecdb`); squash fix stays (`0ba92f1`).
- F1: looks first everywhere (same dressing on phones); D13 census reported, not a veto.
- Look A/Bs pinned to `?tier=low&boost=off`; noise and motion judged from `vclip.mjs` clips (≥ 20 s), not stills.
- One test Chrome: a line in `.superpowers/browser.lock` before starting, removed after; `quiet-browser.mjs` only.
- Gate after every task: `npx tsc --noEmit`, `npx vitest run --maxWorkers=2`, `npx biome check src tests` (0 errors).
- Commits: no co-author or "Generated with" trailer (owner rule); no push until the owner says so.
- Owner reviews: stacked old-top / new-bottom JPG or MP4 (< 30 MB) to the phone with SendUserFile, per task.

## Review Focus

1. **A visitor who touches or moves the pointer during a move** (the wind used to answer): the ride must not
   change course, slow or stall; the pointer still lights the lantern and stirs the plankton. Test in Task 1.
2. **A resize or phone rotation mid-ride**: the picture keeps the window's shape (the squash's cousin). Test in Task 0.
3. **The shadow check on a machine with no timer queries** (WebGL2, Safari): it must still decide (baked on WebGL2,
   as today) and never block Go on. Test in Task 3.
4. **The moon while the viewer turns the hour at a rest (Stage 3)**: it moves smoothly, never jumps across the sky.
   Test in Task 4.
5. **Reduced motion visitors**: fireflies' blink and the moon's drift respect `prefers-reduced-motion` like the rest
   of the world (no fast pulsing). Test in Task 5.

---

### Task 0: The squash can never return

**Files:**
- Modify: `src/app/boot.ts` (beside `window.__look`, ~line 501): `window.__aspect = () => camera.aspect`
- Create: `tests/e2e/aspect.spec.ts`

**Interfaces:** Produces `window.__aspect(): number` (production too; like `__look`).

- [ ] **Step 1: Write the failing test** `'the picture keeps the window shape after load and after a resize'`:
  load `/?tier=low` (WebGPU path where TAAU runs; tag `@gpu` if the CI `?webgl` path does not use TAAU), wait for
  `is-scene-ready`, wait 2 s, expect `|__aspect() - innerWidth/innerHeight| < 0.01`; `setViewportSize(800, 800)`, wait
  1 s, expect the same with 1.0; back to 1280×720, same.
- [ ] **Step 2: Prove it bites**: in a scratch worktree at `0ba92f1^` with the hook added, run it → FAIL (aspect 1).
- [ ] **Step 3: Run on `s63`** (`GPU_TESTS=1 npx playwright test aspect --project=chromium`) → PASS.
- [ ] **Step 4: Gate, commit** `s63 T0: the squash test (canvas aspect = window aspect after load and resize)`.

### Task 1: The wind out, the ride as in the video

**Files:**
- Delete: `src/journey/wind.ts`, `src/journey/windTrack.ts`, `src/journey/clear.ts`, `src/world/windField.ts`,
  `public/world/journey/clear.bin` (and its bake script/manifest line), their unit tests.
- Modify: `src/journey/flight.ts` (drop `FlightOpts.wind`, `ws`, `pin`'s wind offset, `windLean/Pitch/Roll`, `w` and
  `width`/`widthAhead`; `holdAt(to)` back to one argument), `src/journey/flightPath.ts` (drop every `w`),
  `src/app/input.ts` (drop `steer`, gust, tilt and `askTilt`; keep pointer, touch-on-water, keys, `isControl`),
  `src/app/boot.ts` (no `WIND_DEFAULTS`, no field attach/update, no clear.bin fetch, `flight.step` without steer,
  `__wind` gone), `src/world/sea.ts` + `src/world/meadow.ts` (wake nodes out: back to 6aac80b's lines there),
  `src/world/scatter.ts` (the route strip's 3× meadow out, as 6aac80b), `src/app/bench.ts` (`__flightPose` without
  the offset), TEMP `?wf`, `?wk2` out.
- Create: `.superpowers/s63/ride.mjs` (whole ride on the virtual clock from Go on, 30 fps frames) and
  `.superpowers/s63/match.sh` (the friend's video top / new ride bottom, aligned per move start).

**Interfaces:** `createFlight(table: Table)`; `flight.step(dt: number, holding: boolean, aspect: number,
elapsedS: number)`; `holdAt(to: number)`. Later tasks use `__flightHold(s)` and `ride.mjs`.

- [ ] **Step 1: Failing unit test** in `tests/unit/flight.test.ts`: `'a held pointer never changes the path or the
  timing'`: step a flight over move 2 with `holding` true vs false: same `pos` at every step and the same arrival time.
- [ ] **Step 2: Run** `npx vitest run tests/unit/flight.test.ts` → FAIL (signature still takes steer).
- [ ] **Step 3: Remove the wind** as in Files; where a file's pre-wind form is wanted, read it from `6aac80b`.
- [ ] **Step 4: Run the gate** → PASS; programs count and draws at move 3 (`__census`) logged (expect < 82 / 75).
- [ ] **Step 5: Timing proof**: each move's duration with `ride.mjs` vs the friend's video's move cuts (read off the
  video at Go on and each arrival): within ±1 s per move.
- [ ] **Step 6: Look proof**: `match.sh` → one stacked MP4 per move (video top, new bottom), and D47's 21 shots with 0
  page errors. Send the four MP4s to the owner.
- [ ] **Step 7: Commit** `s63 T1: the wind out; the ride plays itself at the video's pace`.

### Task 2: The aurora on live noise

**Files:** Modify `src/world/aurora.ts` (its `noise2`/`fbm2` calls take three's `mx_noise_float`), `src/world/noise.ts`
(export `fbm2With(noise, p, octaves, rough)` or an `mx` flavour so aurora's fbm uses mx), `src/render/prime.ts`
(prime `mx_noise_float` for 2D and 3D again: the aurora is drawn twice, eye and mirror).
Test: `tests/unit/aurora.test.ts`.

- [ ] **Step 1: Failing test** `'the aurora uses the live MaterialX noise'`: the aurora material's WGSL (built with a
  test renderer as in `aurora.test.ts`) contains `mx_perlin_noise_float` and no `texture_3d` read.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; gate.
- [ ] **Step 5: Proof**: Night clip pair (`vclip.mjs`, rest 3, `s63-nz ?nz=mx` top vs `s63` bottom) must match;
  programs count; serial cold compile ×2 (`.superpowers/s61/ctloop` tool) to report the added seconds.
- [ ] **Step 6: Commit** `s63 T2: the aurora back on live noise (owner, s63 pairs)`.

### Task 3: Live shadows by measurement

**Files:** Modify `src/quality/gpu.ts` (`liveShadowsFor` loses the vendor rule; becomes
`liveShadowsFor(gpu, measuredMs: number | null): boolean`), `src/render/pipeline.ts:157` (decide after the check),
Create `src/quality/shadowCheck.ts`: `measureShadowCost(renderer, scene, camera, frames = 30): Promise<number | null>`
(GPU ms with cascades minus without, three's timestamp queries; `null` where unsupported). Test:
`tests/unit/gpu.test.ts`.

- [ ] **Step 1: Read** how the cascades are built and switched in `pipeline.ts`/`light.ts`; write in the commit what
  switching costs (both shader variants compiled? at which moment?). The check runs while the loader rests, never in
  a move.
- [ ] **Step 2: Failing tests**: `liveShadowsFor({backend:'webgl2'}, null) === false`;
  `liveShadowsFor({backend:'webgpu', vendor:'intel'}, 2) === true`; `liveShadowsFor({backend:'webgpu'}, 7) === false`;
  `liveShadowsFor({backend:'webgpu'}, null) === true` only when not mobile-low (keep today's phone behaviour: phones
  had live shadows).
- [ ] **Step 3: Implement** with the threshold = 25 % of the tier's frame budget (16.7 ms at 60 fps → 4.2 ms); the
  check never delays Go on (a timeout of 1.5 s → `null`).
- [ ] **Step 4: Run** → PASS; gate. **Step 5: Proof**: this laptop → baked (log the measured ms); `?gpu` HUD shows
  the decision; Go on timing ×3 vs before (no slower than +0.3 s median).
- [ ] **Step 6: Commit** `s63 T3: live shadows where the machine has room, measured at load, not by brand`.

### Task 4: F3 the moon

**Files:** `src/world/light.ts` (`MOON_SHOWN = true` again; disc, halo, roads back), `src/journey/hours.ts`
(`blendMoon`), the moon's place per hour in the hour table. Test: `tests/unit/light.test.ts`, `hours.test.ts`.

- [ ] **Step 1: Confirm the cause**: trace the moon's screen position over move 3 and move 4 (`ride.mjs` +
  `__look`/projected moonDir per frame); record why it hides behind the aurora and why it swings.
- [ ] **Step 2: Failing tests**: `'the moon moves at most 2° of sky per second of ride'` (blend over move 4 at its
  real speed) and `'the moon is never inside the aurora curtains' bearing at Night'` (angular gap ≥ 10° from the
  curtains' azimuth span), and `'turning the hour at a rest moves the moon smoothly'` (Review Focus 4).
- [ ] **Step 3: Implement**: one moon track for the night (Night → Before dawn) placed clear of the curtains, moving
  slowly; roads follow it. **Step 4: Run** → PASS; gate.
- [ ] **Step 5: Proof**: Night → Sunrise ride clip (moon path visible) vs the video's; owner's phone.
- [ ] **Step 6: Commit** `s63 T4: the moon back, on a slow path clear of the aurora`.

### Task 5: F2 the fireflies

**Files:** `src/world/nightlife.ts` (fireflies), `tests/unit/nightlife.test.ts`.

- [ ] **Step 1: Research**: 3+ real long-exposure and video references of fireflies by water (sizes, blink 0.5-1 s
  on, several seconds off, green-yellow ~560 nm), noted in NOTES.
- [ ] **Step 2: Failing tests**: positions spread over banks, trees and pool (no 5 m cell holds > 25 %); each has
  its own phase; blink duty ≤ 30 %; reduced motion → slow fade, no pulse (Review Focus 5).
- [ ] **Step 3: Implement**: point core ≤ 2 px at 1080p + small halo; colour greener-yellow; dimmer.
- [ ] **Step 4: Run** → PASS; gate. **Step 5: Proof**: falls clip pair (now top / new bottom), full size.
- [ ] **Step 6: Commit** `s63 T5: fireflies small, spread, blinking`.

### Task 6: F1 move 3's land

**Files:** identify with `__census` at move 3 poses which parts draw the box/cylinder clumps (likely `dressing.ts`
far bushes or `outcrops-night`); `src/world/scatter.ts`, `grove.ts`, `dressing.ts`, `meadow.ts`; a stream (new part
`src/world/stream.ts` if none fits). Tests in the matching unit files.

- [ ] **Step 1: References**: real coastal heath → wooded valley → waterfall (3+ photos/videos), in NOTES.
- [ ] **Step 2: Find the clumps' part**; failing test that it no longer places the box/cylinder geometry there.
- [ ] **Step 3: Dress** the corridor seen from the move-3 path: meadow (tall grass + wildflowers) on the plain, heather
  and boulders on the slopes, trees thickening toward the bowl, a stream from the bowl's lip down the plain.
  Density by what the eye sees from the path (as `tussocks.ts`).
- [ ] **Step 4: Gate.** **Step 5: Proof**: move 3 MP4 (video top / new bottom), census + laptop fps over move 3 and
  the phone if plugged. **Step 6: Commit** `s63 T6: move 3's land dressed`.

### Task 7: F5 the inlet's shore and green

**Files:** the inlet's beach/terrain material (`terrain.ts` / `cove.ts` / `pebbles.ts`; identify at R4), the inlet's
cliff-top grass (`meadow.ts`/`tussocks.ts` placement).

- [ ] **Step 1: References**: real sand coves under cliffs at sunrise (wet band, foam lace, pebbles, rock at the cliff
  foot). **Step 2: Implement** sharp sand, wet band, pebbles, rocky toe; clifftop tufts. **Step 3: Gate.**
- [ ] **Step 4: Proof**: R4 + move 4's last 10 s stills (video top / new bottom, full size). **Step 5: Commit.**

### Task 8: F6 Blue hour's arch top

- [ ] **Step 1**: build 2-3 options behind TEMP `?archtop=a|b|c` (sea-thrift cushions + grass tufts; roosting
  seabirds; a lone wind-bent shrub). **Step 2**: R2 + move 2's end stills per option to the owner.
- [ ] **Step 3**: write his pick into source, remove the switch, gate, commit `s63 T8: Blue hour's arch top`.

### Task 9: Stage 3 and Stage 1, the end batch, the ship question

- [ ] Stage 3 sessions per `2026-12-10-stage3-hour-in-hand.md` (the moon from Task 4 included); Stage 1's speed
  checks after Tasks 1, 2, 6 (whole sweep, old vs new back to back).
- [ ] The owner's end batch: one ride on his laptop and phone (list in `.superpowers/coord/END-TESTS-s63.md`).
- [ ] Docs: session log, DECISIONS (the reversal of D89's direction, D99's Stage 2), HANDOVER, PROMPT for the next.
- [ ] Ask: push `world` and redeploy /coast/.
