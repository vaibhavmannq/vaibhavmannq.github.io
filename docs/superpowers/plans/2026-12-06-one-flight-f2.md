# One flight F2: cloud passes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The four crossings become cloud passes: the camera climbs into thickening fog with cloud cards rushing past, holds
near-white for 3–6 s, and breaks out at the next place; no stretch of the flight goes 5 s with nothing near.

**Architecture:** A pure cloud profile along the flight table (amount 0..1 per metre) is computed once from the crossing
segments and carried in every `FlightFrame`. The world reads it twice: a fog term (scene fog plus a shell around the
camera that covers the sky) and a tunnel of camera-facing cards placed along each pass. Parts far from the current act
are hidden, and the swaps happen only while the cloud is thick.

**Tech Stack:** TypeScript, three.js r186 WebGPU/TSL, Vitest, Playwright via `.superpowers/quiet-browser.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-06-coast-one-flight-design.md` (§2 rows 5, 7, 9, 10; §4; §9; §10 F2)

## Global Constraints

- Cloud cards are our own (D58): a procedural puff texture, no photo clouds, no new downloads.
- Never the CSS white veil inside a pass (spec §4); the end's veil stays until F5.
- Whole flight about 2 min 40 s at full speed (spec §2); `tests/unit/flightPath.test.ts` keeps 140–180 s as flown.
- Each pass: thick (amount ≥ 0.9) for 3–6 s at full speed (spec §4).
- No more than ~5 s without something passing near the camera (spec rule, D77).
- Speed is judged on the whole flight, old vs new back to back (D76 memory: speed verdicts need the whole sweep).
- No subagents; owner rides only builds called ready.

## Review Focus

1. Holding (pace 0.25) inside a pass stretches the white to ~4×: the cloud must stay a cloud, never pop or flash.
2. "Fly again" restarts at s = 0: the cloud amount, the shell and hidden parts must reset with it (no white start).
3. The sea's mirror pass renders the scene: the shell must not leave a white disc on the water outside passes.
4. Portrait phone (narrow fov, aspect < 1): cards and shell must cover the frame there too.
5. A part hidden by act must never be missing in view: the arch and stacks seen far from the cove, the ridge's deck.

---

### Task 1: The cloud profile along the flight

**Files:**
- Modify: `src/journey/flight.ts` (Table gains `keyS`; FlightFrame gains `cloud`; `createFlight` takes the profile)
- Create: `src/journey/cloudPass.ts`
- Test: `tests/unit/cloudPass.test.ts`, `tests/unit/flight.test.ts`

**Interfaces:**
- Produces: `Table.keyS: number[]` (s of each key); `PassRange {name: SegmentName; s0: number; s1: number}`;
  `passRanges(path: readonly Segment[], table: Table): PassRange[]`;
  `cloudProfile(table: Table, ranges: readonly PassRange[], rampS = 2.5): Float32Array` (one amount per table sample);
  `cloudAt(table: Table, profile: Float32Array, s: number): number`;
  `thickSeconds(table: Table, profile: Float32Array, r: PassRange): number` (time with amount ≥ 0.9 at full speed);
  `FlightFrame.cloud: number`; `createFlight(table, veil?, profile?)`.

Profile: 0 outside; a smootherstep ramp up over the `rampS` seconds of flight before s0 (seconds measured with the
table's own speeds), 1 between s0 and s1, a ramp down over `rampS` s after s1. s0/s1 are the s of the crossing's first
and last key.

- [ ] Step 1: tests — `keyS` has one entry per key, increasing, first 0, last = length; `passRanges(FLIGHT_PATH)` gives
  pass1..pass4 in order; profile is 0 at s = 0 and at the end, 1 at each range's middle, never decreasing over the
  ramp in, never increasing over the ramp out; `thickSeconds` of each real pass is within 3–6; a frame's `cloud` equals
  `cloudAt` at its `s`; restart gives cloud 0.
- [ ] Step 2: run `npx vitest run tests/unit/cloudPass.test.ts tests/unit/flight.test.ts` — FAIL (no module / no keyS).
- [ ] Step 3: implement; re-time the crossings in `src/journey/flightPath.ts` (their cores are speed-free in cloud) until
  each pass is 3–6 s thick and the route stays 140–180 s as flown.
- [ ] Step 4: run the two tests and `tests/unit/flightPath.test.ts` — PASS.
- [ ] Step 5: commit "one flight F2.1: the cloud profile along the flight".

### Task 2: The fog of a pass

**Files:**
- Create: `src/world/cloudFog.ts`
- Modify: `src/app/boot.ts` (fog node, shell part, amount per frame from `flightFrame.cloud`)
- Test: `tests/unit/cloudFog.test.ts`

**Interfaces:**
- Consumes: `FlightFrame.cloud`.
- Produces: `cloudDensity(amount: number): number` (exp² fog density: 0 at 0, 0.043 at 1 — 95 % at 40 m — monotone,
  `0.043 * amount ** 2`); `shellOpacity(amount: number): number` (0 below 0.15, 0.97 at 1, monotone);
  `createCloudFog(light: LightUniforms, sky: Sky): {amount: UniformNode<number>; factor(dist: Node): Node; colour(dir: Node): Node; shell: WorldPart}`.

Fog factor combined into the scene's: `1 − (1−haze)(1−mist)(1−far)(1−cloud)`; colour `mix(horizonAt, cloudColour, cloud)`.
Cloud colour: the sky overhead's colour lifted toward white, brighter toward the key light (spec §4: it brightens toward
the sun). Shell: a back-faced sphere of radius 600 m on the camera, depth-tested, not depth-writing, `fog: false`,
drawn after opaque, opacity `shellOpacity(amount)`, colour as the fog's; hidden (visible = false) at amount 0, so it
costs nothing and never reaches the mirror outside passes (Review Focus 3).

- [ ] Step 1: tests for `cloudDensity` and `shellOpacity` (ends, monotone, 95 % at 40 m at amount 1).
- [ ] Step 2: run — FAIL.
- [ ] Step 3: implement and wire in boot.
- [ ] Step 4: run — PASS; `npx tsc --noEmit -p .`.
- [ ] Step 5: stop shots at the middle of pass1 and 1 s before and after it (laptop, quiet browser): white in the core,
  the next place readable after; commit "one flight F2.2: the fog of a pass".

### Task 3: The tunnel of cards

**Files:**
- Create: `src/world/passClouds.ts`
- Modify: `src/app/boot.ts`
- Test: `tests/unit/passClouds.test.ts`

**Interfaces:**
- Consumes: `Table`, `PassRange[]`, the world's `heightAt`.
- Produces: `PassCard {x: number; y: number; z: number; size: number; seed: number}` (coast axes);
  `placePassCards(table: Table, ranges: readonly PassRange[], heightAt: HeightAt, seed = 7): PassCard[]`;
  `puffTexture(n: number, seed: number): Uint8Array` (RGBA, alpha 0 on the border, peak in the middle);
  `createPassClouds(light: LightUniforms, sky: Sky, cards: readonly PassCard[], amount: UniformNode<number>): WorldPart`.

Placement: 40–80 cards per pass, spread along [s0 − ramp, s1 + ramp], each offset across the path 8–70 m to either
side and −15…+25 m up; size 20–80 m; centre never lower than ground + 0.35 × size; none closer than 6 m to the path.
Material: camera-facing quads, puff alpha, the fog's cloud colour on the lit side and the sky overhead's on the shade,
faded out within 8 m of the eye (no card ever cuts the lens) and beyond 500 m.

- [ ] Step 1: tests — counts per pass 40–80; sizes 20–80; every card ≥ 6 m from every path sample; every centre above
  ground + 0.35 × size; `puffTexture` border alpha 0, centre alpha > 200; deterministic for a seed.
- [ ] Step 2: run — FAIL.
- [ ] Step 3: implement and wire in boot.
- [ ] Step 4: run — PASS; tsc; Biome.
- [ ] Step 5: shots entering and leaving pass1 and pass3 (break-out above the deck); commit
  "one flight F2.3: cards rushing past in each pass".

### Task 4: Acts, swapped inside cloud

**Files:**
- Modify: `src/journey/flightPath.ts` (an `act` per segment), `src/world/partOrder.ts` (`PART_ACTS`), `src/app/boot.ts`
- Test: `tests/unit/acts.test.ts`

**Interfaces:**
- Produces: `Act = 'cove' | 'arch' | 'lagoon' | 'ridge'` (beach, meadow, headland, dive, beach2, rise → cove);
  `actAt(table: Table, path: readonly Segment[], s: number): Act`; `PART_ACTS: Record<string, ReadonlySet<Act> | 'all'>`;
  `shownParts(act: Act, names: readonly string[]): Set<string>`.

Boot hides parts not wanted by the act the camera is in, changing the set only while `cloud ≥ 0.6` (and at Fly and at
restart). A part not in `PART_ACTS` is shown everywhere. Measure: the whole flight's fps per act, old (all shown) vs new,
back to back on the laptop. If the new run is not faster anywhere, keep the acts table (it is what F6 builds on) but
leave every part shown, and ledger the numbers.

- [ ] Step 1: tests — every segment has an act; `actAt` changes only inside a pass range; terrain, sea, sky and
  dressing are 'all'; the arch and stacks are shown in 'cove' and 'arch' (seen far from the cove: Review Focus 5).
- [ ] Step 2: run — FAIL.
- [ ] Step 3: implement and wire.
- [ ] Step 4: run — PASS; fps sweep old vs new; commit "one flight F2.4: acts, swapped inside cloud".

### Task 5: The dead-stretch check, then ride

**Files:**
- Create: `tools/journey/deadStretch.mjs` (reads a ride's frames), `tools/journey/frameDiff.ts` (pure)
- Modify: `tools/journey/ride-flight.mjs` (a frame every second)
- Test: `tests/unit/frameDiff.test.ts`

**Interfaces:**
- Produces: `frameChange(a: Uint8Array, b: Uint8Array): number` (mean absolute difference of two equal-size greyscale
  frames, 0..255); `deadWindows(changes: readonly number[], seconds = 5, floor = 6): {from: number; to: number}[]`
  (runs longer than `seconds` where every 1 s change is under `floor`).

The spec's check (§8), not a geometry proxy: low ground or a near tree counts as "near" in geometry, yet bare dark
grass at night reads as empty (s46 side note). The ride records a frame each second at 160×90 greyscale; consecutive
frames' change below the floor for more than 5 s is a dead stretch. The floor is set from the s46 rides: pass1's
open water (dead) against the arch approach (alive).

- [ ] Step 1: tests — identical frames change 0; a frame against its inverse 255; a run of 7 low changes inside 20 high
  ones gives one window of 7; runs of 5 or fewer give none.
- [ ] Step 2: run — FAIL.
- [ ] Step 3: implement; set the floor from the s46 frames (`full1` pass1 vs arch), ledger it.
- [ ] Step 4: run — PASS; full `npm test`.
- [ ] Step 5: laptop ride, dead windows listed; re-author keys or move cards where a window shows; phone ride if
  connected; contact sheets, fps; commit "one flight F2.5: no dead stretch"; session log and HANDOVER.
