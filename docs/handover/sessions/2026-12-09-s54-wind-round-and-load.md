# s54: the owner's changes to the wind (D90), and the first part of Phase B (load)

2026-12-08 23:05 to 2026-12-09 ~09:10, alone on this laptop, one account (Opus 5.5). The owner went to sleep at ~23:20
and asked for ten hours of autonomous work ("if you want to make a decision - do that yourself"). The laptop restarted
at 04:10 (Windows); the session survived, a preview server did not. Branch `s54` in `.claude/worktrees/s54`, from
`world` = s53 (36316cd). **Nothing pushed, nothing deployed.**

## Commits on `s54`

| commit | what |
|---|---|
| 1d39f51 | the wind round (D90): gentler steering, no snap back, move 2 ~41 s, wake far lighter, plankton lights the wake at Blue hour, grass decision |
| 28840fc | `?gl` removed (the calm glints stay, D90) |
| 7dc415a | Phase B (part): shaders built in the render context they are drawn in; far parts after the loader; Go on waits for its next place; load marks |

## a. The wind round (all behind `?wind`, `&wm=1,2` for move 2)

What changed (`src/journey/wind.ts` defaults, `boot.ts` input, `sea.ts`, `plankton.ts`):
- **Steering gentler:** spring settle 0.6 → 1.8 s; the pointer at the screen's edge asks for 0.7 of the corridor (was
  1.0); the sideways slide is capped at 7 m/s. Arrow keys drift at 0.8/s (was 1.6).
- **No snap back:** when the pointer leaves the window or a finger lifts, the steer is kept and eases home with a 5 s
  time constant (~15 s); a still pointer keeps its offset (position steering: where it rests is where the wind goes).
  The ease into and out of a rest is 180 m (was 60), at most 40 % of a move at each end (move 1 is only 178 m).
  A phone's tilt steers by how far it turns from where it was held at the move's start (5° dead zone); one finger
  steers, **two fingers gust** (one finger used to steer AND gust).
- **Move 2 shorter:** the cruise follows the route's own pace: 0.6 × the rails' speed, 15–65 m/s; a little higher when
  fast (0.1 m per m/s over 15); a gust is 1.7 × the cruise (35–110 m/s). Move 2: **~41 s** (was ~107 s at 15 m/s;
  25 s on rails). The route was not shortened (he was to be asked first).
- **Sea wake:** rings 2.2 → 0.7, foam 0.55 → 0.14, and none at Blue hour (`wakeWater` = 1 − plankton/0.25).
- **Plankton lights the wake:** 3000 extra sparks (only with `?wind`) on a 36 m tile round the eye, dark except where
  the wake field is; flickering, cyan, the band follows the wind ahead and behind. The pointer does not stir the
  plankton while it steers. (First try, stirs at the bow, read as footprints: dropped.)
- **The grass: does not read.** A paler streak on flattened blades was tried at 0.9 and 5×: at 3–9 m over Sunset's
  dark grass on the low tier the blades are a few pixels; nothing readable. Removed; the bend stays (cheap). Stage 2's
  corridor (taller grass, petals) is the real answer.

Measured:
- Sideways speed (pointer script, move 2, 0.25 s windows): s53 **104 m/s** (a jerk); s54 **8.2 m/s**. Pointer leaving
  the window: s53 snapped the target to the path; s54 holds and eases.
- Frame rate, move 2, `tier=low`, two rides each: s53 wind p50 59.5 fps (p95 33.8 ms); s54 wind **30 fps** (p95 34–50);
  s54 at s53's speed (`?wk=0,0,0,0,0,0,0,0,15`) 59.5 fps (p95 33.7). **The cost is the speed, not the code:** the rails
  at speed also run 30 fps here. Fast flight over open water tips each frame just over 16.7 ms (vsync halves it).
  For the owner: if 30 fps over the water does not feel smooth, choose a slower cruise or a shorter route.
- Off (no `?wind`): 115 programs identical (node ids aside), geometry the same, values differ only by time.
- Images: `.superpowers/s54/m2-old-sheet.jpg` (s53, move 2, every 5th of 123 frames) and `m2-new-sheet.jpg` /
  `m2-new2-sheet.jpg` (s54); the plankton wake: `wl2-cmp.jpg` (bottom: `?wl=6`, brighter than the default 4.5).

**Not done:** the owner's flight (asleep); **the phone** (no phone on USB at 23:45: touch steering still never tried on a
real phone). Mesh clearance (cliff, arch, stacks, trees) not started; the field still on the CPU (0.5–0.7 ms here).

## b. Hooks

`?gl` removed. The wind's new values are the source defaults; `?wk` (now `width,hMin,hMax,vMin,vMax,settle,ease,gain,
vOpen,kRail,latMax`), `?wf`, `?wl` (wake plankton brightness), `?wm`, `?wind`, `?hour` stay until he has flown it.

## c. Phase B (load), first part

Baseline (fresh profile, preview build, this laptop, before any change): Go on at **35.3 / 38.6 / 42.9 s**.
New marks (kept): `ld:calm`, `ld:leave`, `ld:gone`, `ui:ready` (Go on pressable), `warm:scene`, `eye:depth:N`.
The split (baseline): built ~12 s → whole ~23 s → calm/leave at once → the exit 3.5 s → **2.7 s more until Go on**
(the far wave's aurora compiling in the exit).

**The main finding: shaders were pre-built in the wrong render context.** three.js r186 keys a material's build by the
render call's nesting depth. The scene pass draws at depth **2** and the sea's mirror at **3**; the pre-builds
(`pipeline.compile`, R38) aimed at 1 and 2. So every part's eye build went to a context never drawn; most parts were
saved by luck (their "mirror" build at depth 2 matched the eye's real one and the code was identical), but the sea
(compiled without a mirror) compiled **again** at its first draw: ~8 s on a cold cache, right as the world became
whole, which held the loader for "calm" up to its 8 s cap. Fixed: the depth is read from the first frame drawn
(default 2); the warm-up builds the scene there (a bare `compileAsync` built it for the canvas: 4.2 s → 0.7 s);
parts already in the scene are built for the mirror when it is set. Evidence: the sea now builds once
(`__pipes` log in the session, removed); the only off-frame builds left at load are shadow-pass materials.

Also: B1 (stage A waits for Golden's lantern only; Dusk's and Night's lanterns, the shallows and the spots' glints
compile after the loader), B2 (far wave 1.5 s after the loader has gone), B6 (300 ms between far parts), Go on
waits ≤ 6 s for parts the next place needs (the arrow breathes; `missingOnTheWay`, unit-tested).

Loads after the changes (quiet laptop, before 04:10): Go on at **24.4 s and 17.9 s** (whole → calm 0.2 / 1.5 s; Go on
the moment the loader has gone). After the restart the laptop was busy (CPU 76–97 % from other programs, Brave open):
39.7 / 32.7 s, everything 2× slower from the first second, so **no clean speed verdict yet**: s55 measures old vs new
back to back on a quiet laptop. Still the long pole: the sea's shader compile (6–7 s alone on a cold cache).

Tried and dropped: B5 as planned (warm fewer outputs: they cost 0.6 s); B3 for the sea (make it and start its compile
when the heights arrive): the one measurement was in the noisy period and looked worse; reverted, unproven either way.

Look proof (wind off; s53 dev vs s54 dev): geometry the same; values the same but time-driven; programs 110 vs 115:
5 builds of the old code no longer made (2 matched by body to programs still built; 3 not matched by a quick check,
most likely the never-drawn context's builds, **not proven**). Stills of rest 0 and rest 3 old/new: the same but for
motion (`.superpowers/s54/lk-cmp.jpg`). **D47 (all rests, every move) not run.**

## Gate

tsc clean; vitest 669/669 (100 files); Biome 7 errors (the old ones, unchanged). e2e not run this session.

## Carried to s55

1. **The owner flies `?wind&wm=1,2`** on the laptop, then on the phone over USB (touch: one finger steers, two gust;
   tilt). Ask: steering feel, the hold-and-ease-home, move 2's ~41 s and its 30 fps over the water, the plankton wake
   (`?wl=` 4.5 default), the wake at Sunset. Record his words. If he is happy: write `?wk`/`?wf`/`?wl` out of source.
2. **Load, measured properly:** old (s53 build) vs s54 back to back, 3 fresh loads each, quiet laptop; then continue B
   (B3 fetch early, B4 geometry first, B8 loader accessibility, B9 done-when incl. cold ride `early.mjs`: 0 new builds
   in moves, now likely better since the mirror builds land where drawn). Check the 3 unmatched programs.
3. Go on pressed at once after the loader: see the wait (≤ 6 s) and judge it; e2e for it.
4. D47 for the s54 changes (wind off must be unchanged; the context fix touches every part's build).
5. Phase C, then D (not started). Mesh clearance; the field on the GPU (carried from s53).
6. The speed at speed: fast flight over open water runs 30 fps here (rails and wind alike).

## Tools (`.superpowers/s54/`)

`vprobe.mjs` (s and v through a move), `windride2.mjs` (pointer script + per-frame trace; `lat.py` sideways offset
against a rails trace), `windfps2.mjs` (REST env), `shotat.mjs` (shots at given s per query), `restshot.mjs` (a rest per
query, `q@url` for old/new), `load2.mjs` + `loads.sh tag N` (fresh-profile loads until `ui:ready`), `NOTES.md`.
