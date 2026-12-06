# One flight, F1: the whole route as one carried flight — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **This project:** inline execution only (owner: no subagents); superpowers:executing-plans.

**Goal:** Coast's page becomes one carried flight from Golden to Sunrise through every place (no cloud yet: plain low
crossings stand in for the four cloud passes), with the old scroll journey's UI hidden, a clearance check against every
mesh, and the owner riding the full route on laptop and phone.

**Architecture:** The test flight's engine (src/journey/testFlight.ts) becomes `src/journey/flight.ts` (pure, unit
tested). The whole route's keys live in `src/journey/flightPath.ts`, in named segments. Boot builds the table once the
ground loads and drives the world through `app.override` (journey position → light, sky, sets, sound unchanged) and a
pose override with roll, exactly as the test flights did. A node-side clearance test samples the table against the
heights and every mesh's points.

**Tech Stack:** TypeScript (strict), three.js r186 WebGPU/TSL, Vite, Vitest (`npm test`, tests in `tests/unit/`), Biome,
Playwright via `.superpowers/quiet-browser.mjs`, Python (numpy, PIL) for maps.

**Spec:** `docs/superpowers/specs/2026-12-06-coast-one-flight-design.md` (D78). F1 is its §10 row F1.

## Global Constraints

- Coast axes: x east, y north, z up (metres); three.js = `toThree([x, y, z]) = [x, z, -y]`. Yaw: 0 = north, + east.
- The rule: never more than ~5 s without something passing near the camera (F2 enforces it; F1 must not make it worse
  than the test flights where they overlap).
- Camera limits: roll ±15°, pitch −28°..+32°, steer ≤3 m sideways and ≤1.2 m vertical, never closer than 0.45 m to
  open ground, ≥1.5 m from any mesh (spec §8).
- Near-plant heights: ≥2 m over flower beds, ≥1 m over grass (spec §7).
- Total ride 2:20–3:00 at nominal speeds; F1's placeholder crossings may run long (F2 replaces them).
- Commits: no Claude author, trailer or footer (owner rule). Never `git stash`. Push only when the owner says.
- Browser checks only through `.superpowers/quiet-browser.mjs`, one test Chrome at a time, `--stop` after each.
- Python edits: `encoding='utf-8', newline=''`.

## Review Focus

1. **Tab hidden mid-flight** (dt of seconds on return): the camera must not jump ahead or through anything — dt is
   clamped to 0.1 s per step. Test in Task 1.
2. **Phone rotated mid-flight** (aspect changes): the field of view follows the new aspect on the next frame. Test in
   Task 1.
3. **Fly pressed twice / Fly again while flying**: restart resets distance, roll, gaze and launch ease. Test in Task 1.
4. **A slow device (10 fps, dt 0.1 every frame)**: the pose never drops below the path's own height by more than
   0.4 m and the bank stays within ±15°. Test in Task 1.
5. **Fly pressed before the ground has loaded**: Fly is not shown until the table exists. Test in Task 4 (e2e smoke).

---

### Task 1: The flight engine (`src/journey/flight.ts`)

**Files:**
- Create: `src/journey/flight.ts` (moved from `src/journey/testFlight.ts`: `Key`, `HeightAt`, `buildTable`,
  `sampleTable`, `createFlight`; keys move out in Task 3)
- Test: `tests/unit/flight.test.ts`

**Interfaces:**
- Produces:
  - `interface Key { x: number; y: number; agl: number; minZ?: number; v: number; at: string }`
  - `type HeightAt = (x: number, y: number) => number`
  - `interface Table { step: number; pos: Vec3[]; v: number[]; u: number[]; length: number }`
  - `buildTable(keys: readonly Key[], heightAt: HeightAt, uOf: (at: string) => number, step = 0.5): Table`
  - `sampleTable(t: Table, s: number): { pos: Vec3; v: number; u: number }`
  - `type Phase = 'ready' | 'flying' | 'paused' | 'done'`
  - `interface FlightFrame { u: number; pose: Pose; veil: number; phase: Phase; s: number }`
  - `createFlight(table: Table, veil?: { from: number; full: number }): { phase: Phase; start(): void; restart(): void;
    pause(): void; resume(): void; step(dtS: number, steer: [number, number], holding: boolean, aspect: number, timeS:
    number): FlightFrame }`

- [ ] **Step 1: Write the failing tests** in `tests/unit/flight.test.ts`, with a flat ground (`() => 0`), a straight
  key set (0,0)→(0,200) at agl 2, v 20, and an L-shaped set (0,0)→(0,100)→(100,100):
  - `buildTable`: `length` within 1 % of 200; samples 0.5 m apart; every `pos[i][2] >= 0.45`; with ground 5 m under
    one key, `pos` there `>= 5.45`; `minZ: 10` keeps z ≥ 10.
  - `sampleTable` clamps: `s = -5` → first point, `s = 1e6` → last point.
  - clock: after `start()` and 60 steps of 1/60 s, `s > 0`; with `holding` the same 60 steps cover < 0.5× the distance;
    `pause()` then 60 steps → `s` unchanged and `phase === 'paused'`; `resume()` moves again; stepping past the end →
    `phase === 'done'`.
  - Review Focus 1: one `step(5, …)` advances `s` by at most `v × 0.1 + 0.01`.
  - Review Focus 2: `fov` from a step at aspect 16/9 differs from one at 9/19.5 and equals `fovFor(lens, aspect)` for
    each.
  - Review Focus 3: `restart()` after 100 steps → next frame `s < 0.5` and `|roll| < 1e-6`.
  - Review Focus 4: on the L-shaped path at dt 0.1 every step, every frame has `|roll| <= 15` and pose height ≥ path
    height − 0.4; through the right-hand turn (north → east) the roll lowers the inside wing (positive yaw rate →
    negative `roll`, as `aimCamera`'s `rotateZ` reads it).
- [ ] **Step 2: Run `npx vitest run tests/unit/flight.test.ts`** — FAIL (module not found).
- [ ] **Step 3: Implement** by moving the engine out of testFlight.ts; add `pause`/`resume` (phase `'paused'`, `s`
  frozen, gaze and roll smoothing continue so a paused frame settles level), add `s` to `FlightFrame`, take the veil
  distances as an optional argument (default `{ from: 62, full: 10 }`). Keep testFlight.ts importing from flight.ts
  until Task 4 deletes it.
- [ ] **Step 4: Run the test** — PASS. Run `npm test` — all pass. `npx tsc --noEmit -p .` clean, Biome clean.
- [ ] **Step 5: Commit** `git commit -m "one flight F1.1: flight engine with pause, unit tested"`

### Task 2: Clearance check

**Files:**
- Create: `src/journey/clearance.ts`
- Create: `tools/journey/obstacles.ts` (node-only: decodes public/world binaries into obstacle points)
- Test: `tests/unit/clearance.test.ts`

**Interfaces:**
- Produces:
  - `interface Obstacles { cell: number; points: Map<string, Vec3[]> }` (a spatial hash of coast-coordinate points)
  - `obstaclesFrom(points: readonly Vec3[], cell = 8): Obstacles`
  - `interface Hit { s: number; at: Vec3; distance: number; what: 'ground' | 'mesh' }`
  - `clearanceHits(t: Table, obs: Obstacles, heightAt: HeightAt, opts?: { mesh: number; ground: number; every: number }):
    Hit[]` — defaults `mesh 1.5`, `ground 0.45`, `every 0.5`
  - `loadWorldObstacles(root = 'public/world'): Vec3[]` in `tools/journey/obstacles.ts`: the arch and stacks
    (`decodeArch`, offset by the manifest's x/y), cliffs, grove instances (each tree as points on a vertical
    capsule: radius 0.9 × the instance's x scale, height 3.2 × its z scale — measured from island_tree_02's wood in
    grove.bin in Step 3), bowl rim trees and prisms (`rimTrees`, `bowlPrisms`), crags (`cragPrisms`), ridge rocks.
  - `loadWorldHeights(root = 'public/world'): HeightAt` (base grid + cove patch, as boot's `withPatch`)
- [ ] **Step 1: Write the failing tests:** one point obstacle at (0,100,2) and the straight table from Task 1 → one or
  more hits with `what: 'mesh'` and `distance < 1.5` near `s ≈ 100`; moved to (10,100,2) → no hits; ground 2.2 under a
  table at agl 2 smoothed to 2.2+0.45 → no ground hit; a table forced to z 0.3 over flat ground → ground hits.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `clearance.ts` (pure); then `obstacles.ts`. Measure the tree capsule from grove.bin's
  island_tree_02 wood vertices (max radius and height at scale 1) and write those two numbers as constants with the
  measurement in a comment.
- [ ] **Step 4: Run** — PASS; then a one-off check that `loadWorldObstacles()` returns points around the arch at
  (−1171.4, 1218.9) and around the grove at (−27.1, 144.4).
- [ ] **Step 5: Commit** `git commit -m "one flight F1.2: clearance check against heights and meshes"`

### Task 3: The whole route (`src/journey/flightPath.ts`)

**Files:**
- Create: `src/journey/flightPath.ts`
- Create: `tools/journey/flightMap.py` (from the session's covemap.py: a height map of a window with contours, the
  keys, the stop cameras and obstacle points; args `x0 x1 y0 y1 px_per_m out.png`)
- Test: `tests/unit/flightPath.test.ts`

**Interfaces:**
- Consumes: `Key`, `buildTable` (Task 1); `clearanceHits`, `loadWorldObstacles`, `loadWorldHeights` (Task 2)
- Produces:
  - `interface Segment { name: SegmentName; keys: Key[]; crossing?: boolean }`
  - `type SegmentName = 'beach' | 'meadow' | 'headland' | 'dive' | 'pass1' | 'arch' | 'pass2' | 'lagoon' | 'pass3' |
    'ridge' | 'pass4' | 'beach2' | 'rise'`
  - `FLIGHT_PATH: readonly Segment[]` and `flightKeys(): Key[]` (the segments joined, no duplicate joints)
  - `uOfAt(track: Track, at: string): number` — `'sunset'` → stop centre; `'a>b@t'` → that ride's start + t × its
    length (moved from boot's `flightU`)

The segments, in order (the `crossing` ones are F1's straight low stand-ins for the cloud passes, flown at 3 m and
up to 60 m/s):

| Segment | From → to | Light (`at`) | Notes |
|---|---|---|---|
| beach | Golden cam (9.5,−4) → the slope's foot | golden>sunset 0.01–0.3 | 1 m over sand/surf, into the sun |
| meadow | → Sunset (86,96) → (45,132) | golden>sunset 0.3 → sunset>dusk 0.03 | ≥2 m over the flower beds (test flight run 6 keys) |
| headland | → north edge (28,149)…(−42,155) | sunset>dusk 0.12–0.8 | treetop height, minZ 17.5–18.5 (run 6) |
| dive | → (−60,154) → lantern ribbon (−82,151)…(−158,198) | sunset>dusk 0.92 → dusk>bluehour 0.3 | run 6 keys |
| pass1 | → 300 m short of the arch, on the opening's line | dusk>bluehour 0.3–0.87 | crossing |
| arch | (−1048,1065.7) → through (−1177.4,1218.9) → (−1241.7,1295.5) | dusk>bluehour 0.87–0.97 | open-water test keys |
| pass2 | → the lagoon's rim | bluehour>night 0–0.9 | crossing; climbs to clear the crater rim |
| lagoon | over the rim trees, along the falls, low over the lagoon past Night's cam (−316.8,−416.9) | bluehour>night 0.9 → night>midnight 0.1 | authored from flightMap.py of the bowl |
| pass3 | → up to the ridge crest above the deck | night>midnight 0.1–0.9 | crossing; ends ≥30 m over the crest |
| ridge | along the crest past Midnight's cam (600,−950,285.9) | night>midnight 0.9 → midnight>beforedawn 0.1 | above the deck |
| pass4 | → down to the sea off the far beach | midnight>beforedawn 0.1 → beforedawn>firstlight 0.9 | crossing; passes the cave's light, not the cave |
| beach2 | → First light's cam (−60,−14) at 1 m | beforedawn>firstlight 0.9 → firstlight>sunrise 0.3 | |
| rise | → up the rise past Sunrise's cam (30,−40,36) → climb into the light | firstlight>sunrise 0.3–1.0 | slow, ends ≥60 m up |

- [ ] **Step 1: Write the failing tests:** every key's `at` parses and `uOfAt` is non-decreasing along `flightKeys()`;
  segment names appear once each in the order above; the first key is within 1 m of Golden's cam and the path passes
  within 6 m of Sunset's, the arch's opening centre, Night's, Midnight's, First light's and Sunrise's cams; the nominal
  duration (∑ segment length / mean v) is 140–240 s (F1 crossings allowed long); `clearanceHits` on the real world
  (`loadWorldHeights`, `loadWorldObstacles`) returns no hits.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Author** the cove segments from the test flights (run 6 keys, already ridden); for lagoon, ridge,
  beach2 and rise make maps with `python tools/journey/flightMap.py …`, view them, place keys, iterate until the
  clearance test passes. Every segment's keys carry a one-line comment of what passes near.
- [ ] **Step 4: Run** — PASS, `npm test` all pass.
- [ ] **Step 5: Commit** `git commit -m "one flight F1.3: the whole route, clearance clean"`

### Task 4: The flight is the page

**Files:**
- Modify: `src/app/boot.ts` (flight setup and per-frame override; the `?flight=` switches go)
- Modify: `src/overlay/flightUi.ts` (end text "End of the flight" → "Fly again" only; F5 designs the real end card)
- Modify: `src/styles/world.css` (`html.is-flight` hides rail, place labels, Next, spots, masthead, stills)
- Modify: `src/world/lanterns.ts` (lit at once always)
- Delete: `src/journey/testFlight.ts`
- Test: `tests/e2e/flight.spec.ts`

**Interfaces:**
- Consumes: `createFlight`, `buildTable` (Task 1), `flightKeys`, `uOfAt` (Task 3), `app.heightAt` (exists)

- [ ] **Step 1: Write the failing e2e test** (`tests/e2e/flight.spec.ts`, Playwright as the other e2e specs): load `/`;
  the Fly button is not visible before `html.is-scene-ready` and the ground (Review Focus 5); then visible; click; after
  3 s `window.__flight.s > 10`; `.rail` and `.ride` are not visible; Space held for 2 s covers less than a quarter
  of the unheld distance in the next 2 s.
- [ ] **Step 2: Run `npx playwright test tests/e2e/flight.spec.ts`** — FAIL.
- [ ] **Step 3: Implement:** the page always opens at `#golden` (its parts load first), `html.is-flight` always on,
  scroll locked, the flight built from `flightKeys()` once `app.heightAt` exists, `window.__flight` kept as the test
  hook. Remove `FLIGHTS`, `?flight=` and the sea/meadow test keys.
- [ ] **Step 4: Run** — PASS; `npm test` and the existing e2e smoke pass (update any spec that drove the rail or Next
  to skip with a note "old journey, removed in F6").
- [ ] **Step 5: Commit** `git commit -m "one flight F1.4: the flight is the page"`

### Task 5: Ride it (laptop, phone) and hand to the owner

**Files:**
- Create: `tools/journey/ride-flight.mjs` (from the session's fly.mjs: off-screen ride, frame every 1.5 s, position
  log, fps per window; args `outDir W H [query]`)
- Create: `tools/journey/ride-flight-phone.mjs` (from phone-flight-tmp.mjs)
- Delete: `.superpowers/fly-tmp.mjs`, `.superpowers/phone-flight-tmp.mjs`

- [ ] **Step 1:** `node tools/journey/ride-flight.mjs <out> 1600 900` — the flight reaches the end card; contact
  sheet made; every frame judged at full size against the run 6 and open-water frames. List likes/dislikes with a %.
- [ ] **Step 2:** fix what fails (keys only; engine changes go back through Task 1's tests).
- [ ] **Step 3:** build, serve on 127.0.0.1:4181, `adb reverse`, `node tools/journey/ride-flight-phone.mjs <out>` —
  record fps per 3 s and frames over 50 ms; three portrait shots.
- [ ] **Step 4: Commit** `git commit -m "one flight F1.5: ride tools, laptop and phone numbers"` and hand the owner the
  laptop and phone URLs with the numbers and the honest %.
