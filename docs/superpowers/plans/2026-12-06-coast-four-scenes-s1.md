# Coast, four scenes, session 1 (s47) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (owner's rule: inline, no subagents).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The flight becomes four scenes joined by three cloud passes: it opens at rest on Golden's view, and each
**Go on** flies one deliberate move to the next scene's rest, where it stops until the viewer asks again. **Back**
returns to the previous rest, **Pause** stops a move at once.

**Architecture:** The engine (`src/journey/flight.ts`) keeps its spline table, chase gaze, bank, steer and hold, and
gains *rests*: keys marked `rest` become stopping points on the table. The clock moves only between the current rest and
the next, braking at a fixed deceleration so it stops exactly on the rest; near a rest the gaze blends from the chase
direction to the rest's authored view (the stop's yaw, pitch, lens). Back and Fly again are a short fade to the cloud
veil, a jump, and a fade out. The route (`src/journey/flightPath.ts`) is rewritten as four moves; the crossings stay
the cloud passes (cloud fog, pass cards unchanged). The UI (`src/overlay/flightUi.ts`) shows Go on / Back / Pause.

**Tech Stack:** TypeScript, three.js r186 (WebGPU/WebGL2), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-coast-four-scenes-vision.md` (D79, D80). Engine and passes from
`2026-12-06-coast-one-flight-design.md`.

## Global Constraints

- Four scenes, in order: the cove (Golden → Sunset), the arch (Blue hour), the falls (Night), the inlet (First light →
  Sunrise). Three cloud passes, "about 6–8 s each", join scenes 1→2, 2→3, 3→4. Cut: the ridge, Midnight's place, the
  second beach, the long crossings; the cave stays removed.
- Rests: R0 Golden's camera (opening), R1 Sunset's camera, R2 Blue hour's camera (the arch framed, the camera before the
  opening), R3 Night's camera (falls ahead, aurora overhead), R4 the inlet at First light's camera with Sunrise's light.
- "A move takes 10–15 s; holding slows it." Whole route "about 60–70 s of motion" if pressed on at once.
- Go on: button, click, Space, Enter, →. Back: button, ←. Pause: button, P, Esc. "Nothing moves until they ask."
- At rest: look around a little (drag; tilt on the phone), the world keeps living.
- Captions, end card, share tags, reduced-motion fades, still fallback: session 2, not here.
- Commits carry no AI attribution (owner rule). Never push without asking.

## Review Focus

1. Go on pressed twice quickly, or during a move: the second press does nothing (no skipped scene).
2. Back pressed during a move or while paused: returns to the rest it left, never two rests back.
3. A hidden tab or a 10 fps phone near a rest: the camera stops on the rest, never overshoots or creeps for seconds.
4. Pause at full speed in a cloud pass: the camera stops there; Resume eases back up; the cloud stays drawn.
5. A drag at rest turns the head; a click without a drag goes on; a drag never also goes on.

---

### Task 1: Rests in the engine

**Files:** Modify `src/journey/flight.ts`; Test `tests/unit/flight.test.ts`.

**Interfaces — Produces:**
- `Key.rest?: { yaw: number; pitch: number; lens: number; blend?: number }` (blend: metres the gaze takes, default 30).
- `Table.rests: number[]` (s of each rest key, in order; `buildTable` fills it).
- `type Phase = 'resting' | 'moving' | 'paused' | 'fading' | 'done'`.
- `createFlight(table, profile?)` returns `{ phase, rest, goOn(): boolean, back(): boolean, pause(), resume(), togglePause(), restart(), jumpTo(i: number), step(dt, steer, holding, aspect, timeS): FlightFrame }`; `FlightFrame` gains `rest: number` (the rest it is at or left) and `veil` is the fade.
- `BRAKE = 3` m/s², `FADE_IN = 0.45`, `FADE_OUT = 0.6` s.

- [ ] Step 1: tests: starts resting at rest 0 with the rest's yaw/pitch; `goOn` moves and stops exactly on rest 1
  (|s − rests[1]| < 1e-6, phase `resting`, speed 0); a second `goOn` during the move returns false; `back` during a
  move fades and lands on the rest it left; `back` at rest 1 lands on rest 0; `back` at rest 0 returns false; `goOn` at
  the last rest gives `done`; pause stops within 0.5 s and holds; resume moves on; a 10 fps clock (dt 0.1) stops on the
  rest within 1e-6; the gaze at rest equals the rest's yaw within 0.5°; the lens at rest is the rest's lens.
- [ ] Step 2: run `npx vitest run tests/unit/flight.test.ts`: fails.
- [ ] Step 3: implement: speed `min(table v · launch ease · pace · run, sqrt(2·BRAKE·d))` with `d` the metres to the
  next rest; arrive when `d < 0.02` (snap); `run` eases to 0 in ~0.3 s on pause; gaze target = chase yaw blended to the
  rest yaw by `smootherstep` over `blend` metres before the next rest and after the one left; lens likewise; steer ×0.25
  at rest; the fade drives `veil` 0→1→0 and jumps at the top.
- [ ] Step 4: tests pass. Step 5: commit.

### Task 2: The four-scene route

**Files:** Modify `src/journey/flightPath.ts`, `tests/unit/flightPath.test.ts`, `tests/unit/cloudPass.test.ts`,
`tests/unit/passClouds.test.ts`, `tools/journey/*_report.test.ts`; delete the acts (`ACTS`, `SEGMENT_ACT`, `actAt`,
`PART_ACTS`, `shownParts`, `tests/unit/acts.test.ts`).

**Interfaces — Produces:** `SegmentName = 'cove' | 'headland' | 'pass1' | 'flats' | 'arch' | 'pass2' | 'lagoon' | 'falls'
| 'pass3' | 'inlet'`; five keys carry `rest` (Golden, Sunset, Blue hour, Night, inlet), taken from `SHOTS` (look,
lens), the inlet's from First light's.

- [ ] Step 1: tests: segment order; exactly five rests, at the five cameras (< 1 m; Night's < 1 m too); light forward
  only; three crossings; each move 8–26 s and the whole route 55–80 s, timed by simulating the engine (Go on at each
  rest, no hold); each pass 6–9 s; clearance: no hits.
- [ ] Step 2: fail. Step 3: write the keys (maps: `MAP=… npm run journey -- tools/journey/flight_map_report.test.ts`,
  `python tools/journey/flightMap.py`). Step 4: pass. Step 5: commit.

### Task 3: Go on, Back, Pause on screen; boot wiring

**Files:** Modify `src/overlay/flightUi.ts`, `src/app/boot.ts`, `src/styles/world.css`, `tests/e2e/flight.spec.ts`.

- [ ] UI: Go on (bottom centre, at rest), Back (left of it, from rest 1, and during a move), Pause/Resume (during a
  move), Fly again at `done`. Keys and click as in Global Constraints; a drag over 6 px is never a click; Space during a
  move holds (fresh keydown only). The head (look) is added to the pose at rest. `?rest=N` opens at rest N (shots).
  `?seek=` and the acts wiring removed.
- [ ] e2e: Go on waits for the ground; pressing it moves the camera (`__flight.s` grows). Commit.

### Task 4: Ride it, judge it, fix it

- [ ] `tools/journey/ride-flight.mjs`: press Go on at every rest (after a 3 s look), shots every 1.5 s, fps; laptop ride.
- [ ] Judge each rest at full size and each move's frames (likes, dislikes, a %, rounded down); fix what fails.
- [ ] Phone ride over USB (`ride-flight-phone.mjs`), fps per move.
- [ ] Gate: `npx vitest run` green, flight e2e, typecheck, lint.

### Task 5: Close

- [ ] Session log, HANDOVER §2, DECISIONS if the owner decides anything; commit; serve the build for the owner's ride on
  laptop and phone; ask before pushing.
