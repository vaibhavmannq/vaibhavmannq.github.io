# After the audit: implementation plan (written s52, 2026-12-07, for the sessions that follow)

Source: `docs/handover/research/2026-12-07-s52-audit.md` (read it first: every "why" is there with its evidence).
State at writing: `world` = ee0584b (pushed, live at /coast/ from coast-deploy f744f59). Branch `s52` holds only docs.

**Read `docs/superpowers/specs/2026-12-07-coast-north-star.md` first (D89).** It sets the direction to the end
("you are the wind"), the stages and the finish line. This file is the repair work that the north star cites by
letter; its own session table at the bottom is replaced by the north star's §5. Where the two differ, the north star
wins. Changes that follow from it: in Phase C keep `src/journey/clearance.ts`, `look.ts`, and the pointer and tilt
input (the wind's steering needs them); Phase E is aimed by the north star's §4.1 and §4.3 (a low, slow, steered
corridor), so do E0 (the route plot and references) but not E1's high-camera reroutes; the "rules that hold" below
about the owner's earlier design decisions (D26, D47/D48, D84, D86 and the like) no longer bind: D89 lifted them.

**Nothing here is approved by the owner yet.** He asked for the audit and for this preparation. Section 0 lists what
he must answer; every question has a default ("my call") so work is never blocked. Tell him the calls you took.

## How to work (rules that hold; do not re-derive)

- **First, the engineering bar (s56):** `docs/superpowers/specs/2026-12-09-technical-budget.md` §1 for every task
  (budget and number, whole system first, known pattern searched on the web and cited before building, root fix over patch, no
  library internals without a written reason, say what was not checked); update its table when you measure.

- Work in a worktree on a branch `sNN` under `.claude/worktrees/`, never in the main checkout. A new worktree needs
  `node_modules`: link it to the main checkout's (`.claude/worktrees/s51/node_modules` is such a link). Never delete a
  linked `node_modules` recursively. `s52` already exists with the link made.
- Measure before fixing, and after. A speed verdict needs old and new back to back, two runs each, the owner's own
  browser tabs closed, one test Chrome at a time (`.superpowers/browser.lock`; `.superpowers/quiet-browser.mjs`, no
  window in front). This laptop has 7.7 GB: stop the test Chrome after every run.
- Before starting any server: check ports 5193 (dev), 5194 (old code from `../wt-head`), 4196 (preview) are free.
  A second Vite on a busy port breaks the others ("504 Outdated Optimize Dep"): restart all.
- Rides and loads need a production build: `npx vite build --outDir <dir>` then
  `npx vite preview --outDir <dir> --port 4196`. `window.__app` needs a dev server.
- Fresh-profile loads: `QUIET_FRESH=<new empty dir> RIDE_URL=http://localhost:4196/ node .superpowers/s51/load.mjs`.
  The normal test profile caches shaders and hides the problem.
- Gate before every commit that changes code: `npx tsc --noEmit`, `npx vitest run --maxWorkers=2` (662 pass at
  ee0584b), `npm run check` (Biome: 2 old errors in `light.test.ts`, `trimCrown.test.ts`; fix them in Task C7).
- Any change that shows: D47. All five rests and every move at 1920×1080, all parts joined
  (`RIDE_URL=… node .superpowers/s50/all.mjs <outDir> 5`), compared per image with `.superpowers/s51/d47/`. A change
  that must NOT show (Phases B, C, G): also run the look proof (`.superpowers/s51/same.mjs` + `samecmp.py`).
- Owner review: stacked old-top / new-bottom JPGs. Score only against real reference at full size, round down.
- No subagents for building or judging (owner rule since s36; he allowed them in s52 for the audit only).
- Commits: no AI author, trailer or footer. Push and redeploy only on the owner's word. Redeploy steps: memory
  `coast-live-deploy`.
- Close each session with the session log, HANDOVER, DECISIONS; give the next prompt.
- A session ends at an account or model switch.

## 0. Owner questions (ask all in ONE message at the start; defaults apply if he says "your call")

| # | Question | My call |
|---|---|---|
| Q1 | Order of work | A → B → G1 → C → D → E → F; ideas (H) only after E |
| Q2 | Publish the source? It sits on branch `world` of the public Pages repo already, under session logs | Yes: a README and a case study on `world`; licence MIT for code, "all rights reserved" for the world's art and data |
| Q3 | Show the name on Coast from the first frame, or only on the end card | A small "Coast · by Vaibhav Mann" link at a corner at rest 0, fading in moves like the controls |
| Q4 | Load target | Go on usable ≤ 15 s on this laptop, fresh profile (stretch: 10 s); the far scenes compile while the visitor rests at Golden |
| Q5 | The low tier's picture | Draw at 0.6–0.67 with FSR1 if it costs ≤ 2 fps in every move; else keep 0.5 and only swap the stretch |
| Q6 | The moves: reroute, dress the corridor, or add subjects | Reroute + corridor dressing for moves 3 and 4 first; one subject per move later |
| Q7 | Which idea (audit §8), if any | "How it's made" (press X) first: cheapest, and it shows the engineering |
| Q8 | Delete the nine-stop world's dead parts (cave, scroll journey) for good | Yes. Git keeps them; a tag `nine-stops` on ee0584b marks the last commit that has them |

---

## Phase A. Truth and trust (no art; half a session)

Why: the cheapest fixes with the largest effect on a reviewer (audit §6).

### A1. Wording that says "unfinished"
- `../wt-main/index.html:6` (branch `main`): description → "Vaibhav Mann. Real-time graphics for the web: Coast, a
  live 3D coastline in the browser, and more." (owner may reword). Remove "in progress".
- GitHub repo `vaibhavmannq/coast` description: remove "Work in progress." (API with git's stored credential, as the
  repo was made; no `gh` here. Ask first: it is outward-facing.)
- `index.html` (world) description says "Four scenes". Keep (opening + four scenes is the design, D79); do not change
  without the owner.

### A2. The portfolio's share card and crawler text (`../wt-main`, branch `main`)
- Add `og:type, og:title, og:description, og:url, og:image (absolute), og:image:width/height/alt`,
  `twitter:card=summary_large_image` as Coast's `index.html:7-20` does. Image: the Coast cover already used by the
  card (find it via `../wt-main/src/content/projects.ts`), 1200×630.
- `<ul id="project-list">` is filled by JS: render the project entries into the HTML at build time, or write them
  statically in `index.html` and let the JS enhance them. Read `../wt-main/src` first; follow its existing pattern.
- That repo's CI runs `npm run check` first: run it before every push there.
- Acceptance: `curl -s https://vaibhavmannq.github.io/ | grep -c 'og:'` ≥ 6 after deploy; the Coast entry's text is in
  the raw HTML.

### A3. Name and a way out on Coast (Q3)
- `index.html` (world): the inline script adds `no-masthead` unless `?name=on` (comment: "back in M9"). The masthead
  text is the old tagline. Do NOT just un-hide it.
- Build: in `src/overlay/flightUi.ts`, a small credit link (`<a class="fc-credit" href="https://vaibhavmannq.github.io/">Coast · by Vaibhav Mann</a>`),
  placed opposite the sound toggle, visible at rests, fading with the bar in moves (the same class toggles as the bar;
  see `bar.hidden` at `flightUi.ts:186`). Style in `src/styles/world.css` beside the capsule's.
- Add `<noscript>` to `index.html`: one sentence, the og image, a link to the portfolio.
- Acceptance: D47 shots show the credit at R0–R4, not in moves after 2.5 s; axe e2e passes; keyboard reaches it.

### A4. README, case study, licence (Q2), on `world`
- `README.md` at the root: what Coast is, the live link, one image (`public/og.jpg`), how to run (`npm ci`,
  `npm run dev`), the stack (three.js r186, TSL, WebGPU with a WebGL2 fallback, Vite, Vitest, Playwright), where the
  code lives (`src/world` parts, `src/journey` the flight, `src/quality` the governor, `tools/world` the Python and
  Blender pipeline), and a pointer to the case study.
- `docs/case-study.md`: 600–900 words, numbers only from the logs:
  - the tier governor and rest boost (`src/quality/governor.ts`, `restBoost.ts`);
  - move 1 ~32 → ~42 fps by indexed plants and cell culling (s51 log table);
  - the proof that 130 removed switches changed no look (shader, uniform and geometry dumps compared; s51 log);
  - the mirror pre-build bug in three.js r186 and its fix (`pipeline.ts:471-478` comment, R38);
  - the load pipeline and what Phase B changed (fill in after B);
  - what failed: volumetric clouds dropped, new waves rejected, the upscaler's cost.
- `LICENSE`: per Q2.
- Link the case study from the end card (`END_CARD` in `src/journey/scenes.ts:24-29`: add a second link "How it was
  made" → the GitHub file URL) and from the portfolio's Coast card.
- Do not move or delete the handover files in this task (HANDOVER.md stays the start file for sessions).

### A6. The GitHub profile (Stage 5; ask first, it is his account)
- 12 of 13 repos have no description. For each: a one-line description, or archive, or private: his choice per repo.
- The source repo tracks `.claude/settings.json`: keep only if it holds no machine paths or private names.

### A5. Done when
Gate green; D47 (only the credit differs); owner sees old/new of R0 and the end card; push `world` and `main` and
redeploy on his word.

---

## Phase B. Load: Go on in ≤ 15 s (one session)

Baseline (audit §4): `ld:whole` 29.5 s, READY 45.8 s, fresh profile, this laptop. Every step: measure 2 fresh loads
before and after (`load.mjs`), keep the timelines in `.superpowers/sNN/`.

### B0. Baseline and the unexplained 5.6 s
1. Build `world` ee0584b to a preview; 3 fresh-profile loads; save.
2. Add marks (they stay): `ld:calm` when `calm` first turns true, `ld:leave` when `loadingScreen.leave()` is called,
   `ld:gone` when `is-ld-gone` is set (`src/loading/screen.ts:102`), `ui:ready` when `.flight-go` first shows
   (`flightUi.ts:186-187`, `isReady`). Reload ×2. Now the gap 29.5 → 45.8 is split into named pieces.
3. Write the split into the session log before changing anything.

### B1. Stage A waits only for what Golden shows
- `boot.ts:1142-1149` `joinNear` compiles `lantern, spots, lanterns, projectLanterns, shallows`; `boot.ts:1693`
  awaits it (2.0 → 7.7 s in the timeline).
- Decide per part by reading where it shows on the five-rest route (`REST_STOPS`, `scenes.ts:32-38`, and each part's
  `stops`):
  - `lantern` (Golden's hero): stays in stage A.
  - `lanterns` (Dusk's 80): shows in move 2 (D85). Move to the far wave; it must be compiled before move 2 starts.
  - `projectLanterns`: at Night (R3). Far wave.
  - `shallows`: First light's lantern, R4. Far wave.
  - `spots` (glints for walks): the walks are dead on the flight (audit §5). Remove in Phase C; here, stop compiling it.
- Keep the reason for the original design: a part compiled with no scene is a no-op, and a part first shown mid-move
  builds its shaders then (comment at `boot.ts:1140-1141`). So "far wave" means `compileThenAdd` later, never "lazy".
- Test: a unit test on the list of parts stage A awaits (extract it as a pure function next to `openingParts` in
  `src/world/partOrder.ts`). Check with `early.mjs`/`ride.mjs`: 0 frames > 50 ms entering moves 2, 3, 4 on a cold ride.

### B2. The loader leaves when Golden is whole; the far wave waits for it
- Problem: `boot.ts:796-799` starts the far wave as soon as the opening wave ends; `boot.ts:1862` then keeps
  `lastStall = now` while builds are pending, so `settled()` passes only by `LD_CALM_CAP_MS` (8 s).
- Change: the far wave starts only after `is-scene-ready` (the loader has left). Pass a promise into `loadBase`
  (as `opening` is passed) that resolves in the `leave().then(...)` at `boot.ts:1867-1875`, and await it before the
  second `staggered(...)`. With no loader (`?ld=off`, stills) resolve it at once.
- Keep `pendingBuilds()` in the calm test: with the far wave held, pending builds are only the opening wave's, which
  is what "calm" was meant to wait for (nothing pops in after the exit).
- The far parts then compile one by one while the visitor rests at Golden, as S1 (s45) intended. Known cost, already
  accepted in s51: ~4 s at ~20 fps at rest 0 while the cloud sea and falls compile. Soften it in B6.
- **Risk: the visitor presses Go on before the far wave ends.** Move 1 needs Sunset's parts (meadow strip, lone tree,
  poppies: check `PART_STOPS` for `sunset`). Order the far wave by the route: parts for rest 1 and move 1 first, then
  rest 2 / move 2, and so on (`partOrder` takes a stop: extend it to take the rest order golden → sunset → dusk →
  bluehour → night → midnight → firstlight → sunrise). `HOLD_FAR_MS` already delays a far compile while flying.
  A fade to a rest already "waits for its parts" (`scenes.ts:4`: "a fade to it waits for them"); find that wait
  (`flight`/`boot`, search `REST_STOPS`) and make Go on's move wait the same way, showing the bar's Go on as busy
  (a thin ring on the icon) instead of starting a move into an unbuilt scene. Cap the wait at 6 s, then go anyway.
- Test: unit test for the new order function; e2e: Go on pressed at once after the loader leaves reaches rest 1 with
  every `sunset` part in `__app.joined`. Measure: `ui:ready` ≤ `ld:whole` + 3.5 s.

### B3. Start the base when the manifest arrives, not after stage A
- Today `loadBase` is first called at `boot.ts:1836`, after `createPipeline`, the skies, the near parts and `warmUp`
  (11.2 s). Its fetches (heights, patches, cove pack, baked maps, headland pack) and its CPU work (geometry, scatter)
  do not need the pipeline.
- Change in two steps, measuring after each:
  1. Fetch early: right after `loadManifest` (`boot.ts:902`), start every stage-B fetch and keep the promises
     (`fetchBinary` for heights, `coveFiles()`, the headland pack requested at `boot.ts:728-731`, `loadBakedMaps`).
     `loadBase` then awaits these instead of fetching. The headland pack is in Golden's wanted list and is requested
     last today.
  2. Build early: split `loadBase` into `prepareBase` (no GPU: decode, geometry, scatter; may run while the pipeline
     and stage A work) and `joinBase` (materials, `compileThenAdd`). Start `prepareBase` at manifest time. It already
     yields in slices (`runSliced`, `SLICE_MS`), so the loader's animation stays smooth.
- Risk: `loadBase` reads `app.pipeline` in places (`gpuHints(app.pipeline)` at `boot.ts:408`,
  `renderer.initTexture` at `boot.ts:640`). Those belong to `joinBase`.
- Test: the marks `boot:built` and the first `compile:terrain` move from ~16 s toward ~8 s.

### B4. Build the opening parts' geometry first
- `boot:built` (`boot.ts:788`) comes after every part's geometry, far ones included (bowl shell, ridge, peaks,
  nightlife, cloud deck, falls, outcrops: 4.4 s on the laptop, 11.6 → 16.1).
- Change: `parts.push([...])` entries for far parts become thunks built when their turn comes in the far wave
  (`join(n)` builds then compiles). Opening parts are built eagerly.
- Order of work inside `loadBase`: opening geometry → opening compiles → (loader leaves) → far geometry and compiles.
- Watch: parts that share data (the rock material `rock`; `drawn` heights; `grove` for rim trees and caps at
  `boot.ts:707-721`). Shared inputs stay eager; only the per-part build is deferred.

### B5. Warm up only what this visit starts with
- `pipeline.ts:452-467` draws every AA mode × bloom on/off, hidden (3.5 s on the laptop, 7.7 → 11.2).
- Change: warm up the start tier's mode and bloom state only; warm each other combination in idle time after
  `is-scene-ready`, one per second, before the governor may switch to it (the governor's first judgement is 3 s after
  its reset, `boot.ts:952`; a tier change that meets an unwarmed output must not happen: gate `applyTier` on a
  `warmed` set, falling back to warming it right then).
- Measure the saving alone; if < 1 s, drop this task (it adds a risk of a hitch at a tier change).

### B6. Soften the far wave at rest 0
- With B2 the far compiles land on the first rest. `staggered(..., true)` already runs them one by one.
- Add a pause of 300 ms between far parts, and do not start a far compile within 1.5 s of the loader leaving (the
  exit animation and the first caption fade deserve smooth frames).
- Measure with `early.mjs`: frames > 50 ms in the first 10 s after the loader, old vs new.

### B7. Strong GPUs: surface scans after the first view (cannot be measured here)
- `boot.ts:407-409`: on NVIDIA/AMD, `loadSurfaces` (14 webp, ~37 MB, packed through a 2D canvas on the main thread)
  runs before `createTerrain`.
- No such machine here. Do not guess: add the marks `surfaces:start/end`, and ask the owner's friend (RTX 5060, memory
  `look-target-machine`) for one fresh load's timeline (`?hud` or a console snippet that prints the marks).
- If it costs more than 5 s there: load the scans after `is-scene-ready` and swap the materials in at the next move's
  start (a pop at rest would show). The terrain material must then be built for both states: read `surface.ts` and
  `terrain.ts` before promising this. Also honour `navigator.connection.saveData` (skip the scans).

### B8. Loader accessibility
- `index.html`: `#loader` is `aria-hidden="true"`. Add a visually hidden `role="status"` line outside it: "Coast is
  loading", then "Coast is ready. Press Enter to go on." when the bar shows. Wrap the experience in `<main>`.
- Move focus to Go on when the bar first shows; return focus to it at each rest (`flightUi.ts:186-187`).

### B9. Done when
- Two fresh loads: `ui:ready` ≤ 15 s (Q4). Report the old/new table per mark.
- `ride.mjs` old vs new, two rides each: no move slower by more than 1 fps; frames > 50 ms not higher.
- Cold ride (`early.mjs`): 0 new shader builds in moves (the R38 guarantee holds).
- D47 + the look proof: no look changed.
- Phone over USB (memory `phone-usb-measuring`): one fresh load and one ride.

---

## Phase G1. The Enter bug (10 minutes; do it with Phase A or B)

- `boot.ts:1436`: `isButton` → `isControl`: `e.target.closest('button, a[href], input, select, textarea, [role="button"]')`.
  Use it at `:1438` and `:1455`.
- Test first (e2e, `tests/e2e/`): hold the flight at the last rest, focus `.fc-link`, press Enter, expect navigation
  to the portfolio URL (intercept the request) and the flight NOT restarted.

---

## Phase C. Remove what is dead (one session; no look may change)

Tag first: `git tag nine-stops ee0584b` (Q8). Each task is its own commit; after each: gate + the look proof.

**Status (s57):** C1-C7 done (s56-s57); C8 part done (`world/build.ts`, `app/reveal.ts`; `app/input.ts` carried); C9
ongoing. Phase D: first round measured, the owner kept (a); FSR1 next (s58).

- **C1. Unimported modules:** `journey/clearance.ts, motion.ts, ridePlay.ts, sightline.ts`, `loading/progress.ts`,
  `scroll/activity.ts`, `shared/dispose.ts`, `app/frameRate.ts` and their tests. Verify each with a grep for its
  import before deleting (`tools/` and `tests/` may import them: `tools/journey` uses some).
- **C2. The cave set:** `boot.ts:385` (`caveShot = undefined`) and everything gated on it; `cave.ts, caveFloor.ts,
  passage.ts, vines.ts, skylight.ts, caveLight.ts`; the set streamer (`createSetStreamer`, `app.setBuilders`,
  `setsRegistered`, `updateSets`, `journey/passages.ts`) if nothing else registers a set; `nearRocks.ts` and
  `NEAR_ROCKS_ON`; `journey/walk.ts` (the cave's walk-in). Manifest entries `cave`, and `tools/world` exporters for
  them: leave the Python tools, remove the manifest entries and files from `public/world`.
- **C3. The scroll journey:** Lenis (`src/scroll/*`), `overlay/rail.ts, ride.ts, stage.ts`, `journey/spots.ts`,
  `spots.json`, `parallax.ts` if only the stops use it, the spot walk (`startWalk`, `boot.ts:1153-1160`), glints
  (`spots` part), `overlayTick` (`boot.ts:897`), the per-frame `poseAt` path (`boot.ts:1537-1538`) when a flight
  exists. **Careful:** the stills walk and reduced motion paths may use `track`/`frameAt` (`boot.ts:1691`); read
  before cutting. Then remove the dead DOM from `index.html` (`.spots`, `#rail`, `#ride`, `#place`, `#track`, the
  masthead once A3's credit exists) and their CSS (`world.css:707-712` and the 59 dead `data-ui` selectors).
  Dependencies: remove `lenis` and `gsap` from `package.json`, `npm install`, commit the lock file.
- **C4. Dead files in `public/world`:** `clouds/shape.bin`, `detail.bin` (and `volClouds.ts`' unused half: keep the
  high sheet, `loadVolHigh`, which IS used at `boot.ts:1037`), `stacks-old.bin`, `arch-old.bin`, `cave.bin`,
  `sound/cave.m4a`, nine-stop stills not used by `REST_STILLS`. Update `tools/world/manifest.ts` so `world:report`
  stays green.
- **C5. Constants posing as switches:** `wallKind()`, `volCloudsOn()`, `blacksMode(null)`, `const mode = 'cards'`
  (`boot.ts:1033`), `sunriseTurn()`; inline the live branch, delete the other.
- **C6. `bench.ts` out of production:** install only when `?hud`, `?gpu`, or `import.meta.env.DEV`; dynamic
  `import()` so it leaves the main chunk. **Careful:** the capture tools use `__flightHold`, `__rests`, `__app` on a
  dev server and `ride.mjs` on a preview build: keep those hooks behind `?hud` and pass `?hud` in the tools.
  Fix `window.__flight` being both a function and an object (`bench.ts:336`, `boot.ts:1529`): rename one.
- **C7. Hygiene:** Biome's 2 errors; `?rest=` double meaning (`boot.ts:813, 1364`): rename the boost switch to
  `?boost=off`; skipped e2e tests for the dead journey: delete; CI: add `world` to the workflow's branches (check
  first that the deploy job is limited to `main`).
- **C8. `boot.ts` split (only if time remains; it is the riskiest):** extract, without changing behaviour,
  `app/input.ts` (keys, pointer, tilt), `app/reveal.ts` (the loader watch), `world/build.ts` (`loadBase`). No
  rewrite of comments in the same commit.
- **C9. Comments for a reader, not a diary** (ongoing, Stages 1–4): in each file a task touches, rewrite its comments
  to say what the code does and why; session numbers, owner quotes and history go to the logs. No mass rewrite in one
  commit (the look proof must stay readable). Replace `as unknown as` casts with typed helpers where a file is open.
- Done when: gate green; the look proof identical; `ride.mjs` not slower; JS chunk size reported (was 1.30 MB);
  `dist-coast` size reported (was 62 MB).

---

## Phase D. The low tier's picture (half a session; it shows, so D47 and the owner)

Fact: at low the canvas is 0.5 × DPR and the browser stretches it (`pipeline.ts:355-360`). `?up=1` (full canvas,
scene at the tier's scale, CAS sharpen) is clearly sharper at night but cost 4–9 fps per move in s51, with FXAA still
running before it.

1. **D1 Measure three candidates** on a preview build, two rides each (`ride.mjs`), plus stills of R0, R3, m3-3:
   - a. today (0.5, stretch);
   - b. full canvas, scene at 0.5, FXAA off, one upscale pass: three's `FSR1Node` (EASU + RCAS;
     `node_modules/three/examples/jsm/tsl/display/FSR1Node.js`, read its header for the API in r186);
   - c. as b at 0.6 and at 0.67.
   Add temporary `?` hooks (memory `prototype-with-url-params`): `?up=fsr`, `?ls=0.6`. Remove them when the winner is
   written into the source.
2. **D2 Pick** by Q5: the sharpest that costs ≤ 2 fps in every move against (a). If none qualifies, try (b) with the
   scene at 0.45 (FSR1 is meant for up to 2×).
3. **D3 The mirror:** `boot.ts:957-960` already scales `reflect` by the tier's scale when the canvas is full size;
   keep that branch true for the new mode.
4. **D4 Rest boost** (`restBoost.ts`): at a rest the low tier borrows mid's size. With a full canvas the boost only
   changes `sceneScale`; check no blink at the hand-over.
5. **D5 Grain and dither** against banding at Blue hour and Night: a 1-LSB blue-noise dither in the last pass (cheap;
   `FilmNode.js` exists but a hash dither in the output node is enough). Judge at R2 and R3 full size; drop it if
   it reads as noise.
- Done when: old-top/new-bottom of R0, R2, R3, m3-3 at this laptop's tier; rides not slower by > 2 fps; phone ride
  (the phone runs high/ultra: it must be unchanged, look proof at high).

---

## Phase E. The land between the rests (two sessions; the largest look gain)

Read audit §3 first. Rule for all of E: every item is judged in motion (`.superpowers/s50/moving.mjs`), at this
laptop's tier, old vs new, and at the five rests too (D47): corridor content must not enter a rest's approved frame.

### E0. Research phase (D20; one hour)
- From `.superpowers/refs/` (128 owner photos/clips; view by contact sheet, memory `owner-refs-viewable`) and the web:
  three references per move for what real ground looks like from 20–60 m up at that hour (moor at night under aurora:
  Iceland; open sea at blue hour with stacks; cliff-top heath at dawn). Write `docs/handover/research/sNN-moves.md`:
  per move, what gives scale, what is near the lens, what breaks the horizon.
- Dump where the camera is and what it sees: for each move, 25 samples of position, height above ground, yaw, pitch
  from `sampleTable` (`src/journey/flight.ts:269`) into a top-down plot over the height map (`tools/world/shore_map.py`
  draws the map). This plot is the base for E1–E3.

### E1. Reroute (camera only; cheapest)
- Keys are in `src/journey/flightPath.ts:63-198` (`FLIGHT_PATH`: segments `cove, ribbon, pass1, flats, arch, pass2,
  lagoon, falls, pass3, inlet`; each key: `x, y, agl, v, at`, optional `rest`). Limits are unit-tested (accel ≤ 40 m/s²,
  smoothness, clearance): run `npm run journey` and the flight unit tests after every edit.
- Move 1 (`ribbon`, `pass1`): the dead frame is `m1-2` (hill fills the lower half). Lower the pitch's look-down or
  raise `agl` by ~6–10 m over the crest so the sea and sun stay in the upper two thirds; or swing 15° seaward.
- Move 2 (`flats`, `arch`): 25 s over empty water. Options: fly lower (2–3 m over the water so the mirror streaks),
  pass close to one stack on the way (E3), shorten the straight by starting the arc earlier. Do not exceed the
  owner's "smooth, unhurried" (D26); move durations were settled in D84 for move 3 (25.5 s: do not shorten move 3
  without asking).
- Move 3 (`pass2`, `lagoon`): keep the duration; lower the camera over the plain where outcrops stand (they need
  parallax to read), keep the aurora in the upper half.
- Move 4 (`pass3`, `inlet`): never look at the world's outer arc. Turn the gaze 20–30° toward the land's interior or
  the sun's side during the high part; descend earlier.
- Prototype with a temporary `?fp=` hook that loads alternative keys; pick; write into `flightPath.ts`; remove the hook.

### E2. Dress the corridor
- The precedent: `ROUTE_STRIP` and `ROUTE_HALF = 55` in `src/world/scatter.ts:26-38` (move 1's meadow strip, owner
  `ROUTE_OWNER = 6`). Read how it feeds `scatterCoveSteps` and `meadow.ts`; the cell culler (`plantCells.ts`,
  `CELL_M = 20`) already draws only cells in view, so more plants along a route cost little off-route.
- Generalise: a corridor = the route's ground track from E0, ± 40–60 m, minus every rest's protected view (`PROTECT`
  in `tools/world/coast.py` protects cameras; mirror the idea in TS: a keep-out wedge per rest from its camera, yaw
  and lens).
- What goes in, by move (all from parts that exist):
  - Move 1: grass and flower drifts down the hill's seaward face (not only the crest), 6–10 shrubs
    (`createGroveProps` with `edgeScrub`, `boot.ts:700-702`), 3 boulders (`crags.ts`).
  - Move 3: heather and tussock clumps (the moor recipe of `ridge.ts`, s38) over the plain near the track; outcrops
    regrouped into 4–5 clusters with one large mass each (they read as cubes because they are small, uniform and
    isolated: `plateauOutcrops`, `boot.ts:513-514`); a wet shore band where plain meets water (the tide-band shader
    used at the cove).
  - Move 4: scrub and tree groups along the cliff top (`rimTrees`-style placement), heath colour variation by slope.
- Budget (D13/R214): per set ≤ 3 ms GPU at low, 0.4 M triangles, 150 draws. Run `.superpowers/m85/census.mjs` and
  `gpu-sweep.mjs` old vs new.

### E3. One subject per move
- Move 2: one sea stack passed within 30–40 m on the seaward side (reuse a stack mesh from the headland pack with a
  different rotation and scale; plankton sparks at its waterline come free from `waterline(...)`, `boot.ts:742-756`),
  and the existing birds (`life.ts`) crossing low once.
- Move 3: a stream across the plain that mirrors the aurora (a thin strip of the sea's mirror material at the plain's
  low line; check `heights` for a natural low line near the track before inventing one).
- Move 4: a broken headland with surf below the cliff the camera crosses (foam follows the wind force already, R54).
- Each is a design decision: sketch first (a top-down plot and one mock frame), show the owner, then build.

### E4. The edge of the world (move 4)
- The outer coast reads as a compass arc. Either E1 keeps it out of frame, or break it: add 2–3 capes and a bay to the
  outer shore in `tools/world/coast.py` outside every protected view, re-bake (`npm run world`, `world:test`), or lay
  a low sea-fog bank over the far shore (the scene's one fog, `mist.ts`: a layer by distance and height costs no draw).
  Fog first: it is cheaper and reversible.

### E5. Night light and the aurora in moves 3 and 4
- Curtain ends are hard cuts (`m3-3`): `aurora.ts` (s50 softened "curtain ends": check the fade applies along the
  curtain's length and at this camera angle). A cloud card shows through a curtain as a dark cut-out: draw order or
  blend (cards after aurora, or aurora additive over cards with the card's alpha as mask). The crescent draws in
  front of the curtain as a ring: the moon's halo ring vs the curtain; lower the halo when the aurora covers it.
- The plain has no rim light: at Night and Midnight add a low moon-side specular lift on wet ground and a faint
  aurora-green ambient by `aurora strength` (R3's rim trees already take the aurora: `?rimt`, now default; reuse that
  uniform for the plain and outcrops).

### E6. Done when
- Every move, sampled at 8 points: no frame where more than half the picture is one unbroken dark surface
  (measure: share of pixels within ±6 levels of the frame's median in the lower half; report old/new).
- Owner review per move, old-top/new-bottom at 4 points, plus a ride. Looks win over the metric (memory
  `looks-over-metrics`).
- Rides not slower by > 2 fps; phone ride.

---

## Phase F. The rests' own defects (after E; each small; owner-approved frames, so ask before each change shows)

| Rest | Fix | Where to start |
|---|---|---|
| R0 | Foam line blocky → Phase D first, then re-judge. Violet blobs in the reflection: cloud shade mirrored flat; check the mirror's cloud sample at low (`mirrorSample.ts`, `reflect` 0.25). White speckle top right: the high sheet at low resolution; fade the sheet's contrast by `sceneScale`. | `sea.ts`, `volClouds.ts` (high sheet), `cloudCards.ts` |
| R1 | High sheet reads as dither: same as R0. Motes read as dead pixels: smaller, softer, fewer at low; the largest sprite bottom right is too close to the lens. | `life.ts` |
| R2 | A slow swell on the mirror (D48's swell exists: check it is on and visible); a faint rim on the arch from the bright gap behind it; the scrub cap reads as noise at low: fewer, larger cards. | `sea.ts`, `rock.ts`, `caps.ts` |
| R3 | Falls: a blurred strip at low → Phase D first; spray as soft volumes, not cotton sprites (the owner kept the pre-s50 spray in D86: ask before changing). Aurora reflection does not match the sky: the lagoon mirrors the corona (`?lr`, D64 approved the look): compare shapes at high first. | `waterfall.ts`, `corona.ts` |
| R4 | Sun blown out top right: cap the sun core's brightness; lift the land's sky fill (0.35 at Sunrise, s40) a little; lantern too small to read: nothing, it is the visitor's far lantern. | `sky.ts`, `light.ts` |
| All | The lanterns read as paper bags: the model's top edge and inner light (s16 gave it a crown and a lit inside; judge at ultra first, the low tier may be the cause). | `lantern.ts`, `lanterns.ts` |

Do Phase D before judging any of these: half of them may be the resolution.

---

## Phase P. Found on the strong GPU (evidence: `docs/handover/research/2026-12-07-s52-strong-gpu-ride.md`)

Each needs a reproduction here first (`?tier=ultra` holds, 2560×1080 viewport for the ultrawide items).

- **P1. The dark blade at the world's edge** (moves 1 and 4; ride §3A). Find which geometry ends there (base outer
  ring, sea disc) and where the fog's far value sits; fade both to the sky's horizon colour before their edge at
  every camera height. Check at 8 points of each move, banked. The worst look bug in the moves: do it in Stage 1.
- **P2. The bay water's flicker in move 4 = the sun glitter strobing** (ride §3B; seen frame by frame in the
  friend's video). `src/world/sea.ts:366-405`: fine facet glints (`facetGlint(4.0, 0)`) light a different set of
  facets every frame when the eye moves fast and low toward the sun. Fix, in order: fade the fine facets by the
  eye's speed; widen the lobe (`glitterPow`) while moving; glint against a low-passed eye position. Test: 30
  consecutive frames over the bay in move 4 at ultra, count pixels bright in frame n and dark in n+1 (old vs new,
  an order of magnitude less); rests R0, R1, R4 unchanged in D47. Check moves 1 and 2 for the same strobe on the
  sun's road. The depth-range guess (`boot.ts:904`) is demoted: check only if a flicker remains.
- **P3. Strength by measurement, and a climb at rest** (ride §2). An RTX 5060 stayed on mid for 115 s and never
  got the scans (`strongGpu()` saw an empty vendor). (a) the governor may step up at a rest when p95 < 50 % of the
  target for 2 s (unit test in `governor.test.ts`; today it climbs only in flight); (b) the scans load after the
  first view when the device has reached high or ultra, not by vendor string (this replaces B7's question);
  first ask the friend for his adapter info from a normal window.
- **P4. Ultrawide framing** (ride §3C): above ~2:1 keep the 16:9 horizontal field of view (or blend toward it) so
  the lantern, the sun and the fall's lip stay in frame; check every rest at 21:9 and 32:9; e2e screenshot test.
- **P5. The shore foam's fish-scale tiling** (ride §3D): an irregular, broken lace; judge at ultra and at low.
- **P6. Move 4's start** (ride §3G): the night-to-dawn light must not jump in under a second; the aurora fades
  out over the climb; the curtains get soft ends and thickness when seen side-on; raise the path over the fall's lip.
- **P7. Look-around limits per rest** (ride §3I): clamp yaw and pitch to what is built (the arch's left, the
  falls' zenith), with a soft stop.
- **P8.** No draw when a plant mesh has zero cells in view (the console warning); move 3's path must not pass
  through the tree at the crater (ride §3F); the ground's softness at ultra (ride §3E) is re-judged once P3 loads
  the scans.

---

## Phase G. Resilience (half a session; G1 is above)

- **G2 Device lost:** `boot.ts:930` adds `is-stills`, but `stillsWalk` is decided once (`boot.ts:1394`). Make the
  stills walk creatable after boot (a function, not a const) and call it on loss; e2e `gpuLoss.spec.ts` must assert a
  visible still (`.rest-stills img` has a `src`) and working Go on.
- **G3 Boot failure:** `src/main.ts` catch: show the stills walk if the stills exist, else a short message with a
  link to the portfolio. A manifest 404 must not leave a silent poster.
- **G4 Background tab:** in the reveal watch (`boot.ts:1845-1880`), measure elapsed time with frames seen, not wall
  time: if `document.hidden` at any point, restart the cap's clock on `visibilitychange`.
- **G5 Tilt:** `boot.ts:1477, 1495`: use tilt only while the last `deviceorientation` event is < 500 ms old AND no
  pointer moved since; take the first reading as the baseline; on iOS call `DeviceOrientationEvent.requestPermission()`
  from the first Go on tap, and treat a denial as no tilt.
- **G6 DPR:** re-read on `matchMedia('(resolution: …dppx)')` change and call `applyTier(tier)`.
- **G7 A part that never joins** holds the loader to 45 s: `wanted` should drop names that have no builder
  (`crags-golden` is pushed only when prisms exist), and a failed pack should mark its parts as "will not join".
- Each with a failing test first.

---

## Phase H. Ideas (only on the owner's pick, Q7; each needs brainstorming and a spec first)

- **H1 "How it's made" (press X or a corner button):** layers, cycled: wireframe; the mirror's texture in a corner;
  the baked light map; tier, scene scale, draw calls, triangles, frame ms (from `?hud`, `overlay/hud.ts`, and
  `renderer.info`); a line per layer naming the technique. Must cost nothing when off. Wireframe in TSL: a second
  material per part is too costly; use a full-screen edge pass on depth (`SobelOperatorNode.js`) as "structure view".
- **H2 Postcard:** at a rest or paused: free look (look-around exists), a shutter button, `canvas.toBlob` JPEG with a
  caption strip; URL `?t=<s>&yaw=&pitch=` opening held at that frame (`__flightHold` seeks today: promote it to a
  real API in `journey/flight.ts`).
- **H3 Stay here:** a toggle at a rest: controls hide, the scene loops with its sound; `?stay=3` opens straight into
  it; optional start at the rest matching the local clock.
- **H4 Shared sky:** NOAA planetary K index JSON (public, CORS to verify) → aurora strength, cached per hour; fallback
  to today's fixed strength. A caption "Aurora tonight: Kp 5, live from NOAA".
- **H5 Visitor lanterns:** needs a backend and moderation; do last or never.
- **H6 A loader that is the flight:** a 6–8 s pre-rendered loop of Golden (captured from the live build at ultra,
  AV1/WebM + MP4, < 1.5 MB) behind the title, cross-fading into the live frame at the same camera. Only worth it if
  Phase B ends above 10 s.

---

## Suggested sessions

| Session | Scope | Ends with |
|---|---|---|
| s53 | Q1–Q8, Phase A, G1, Phase B (B0–B6, B8) | Owner review of the load (a fresh-profile video or his own phone), push + redeploy on his word |
| s54 | Phase C, Phase D | Look proof (C), old/new (D), push + redeploy on his word |
| s55 | Phase E0–E2 for moves 3 and 4, E4, E5 | Owner review per move |
| s56 | Phase E for moves 1 and 2, E3 subjects, Phase F | Owner review |
| s57 | Phase G, B7 (if a strong machine's timeline exists), case study filled in, one idea from H | Ship |

Each session: at most what is listed; close below the bar honestly with a carry list (memory `closed-with-carry-list`).
