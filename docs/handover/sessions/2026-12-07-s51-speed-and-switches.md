# s51 part 1: speed, the tuning switches removed (Coast session 5 of 5)

Branch `s51` in `.claude/worktrees/s51`, from `world` 280cb80. Three commits, nothing pushed, `world` not moved.
Part 1 ended at an account switch (owner rule: a switch ends the session). Part 2 (s51b) finishes the checks and ships.

## Done

| Commit | What |
|---|---|
| 28a3b87 | **Plants drawn by index, only the cells in view** (`src/world/plantCells.ts`, `meadow.ts`). Each shape is indexed (fewer vertices through the per-vertex lighting) and its instances grouped in 20 m cells; each frame only cells in view and within reach are copied to the front of the buffer. Same plants, same places (`tests/unit/plantCells.test.ts`; `.superpowers/s51/cullcheck.mjs` showed no plant on screen culled). Move 1 GPU at low 23 → ~16 ms. |
| ed35aa0 | **~130 tuning switches removed**, approved defaults written into source (s50 `?srsun ?srcg ?rimt ?bcn`, s49 `?hs ?ssr ?ccv ?ldcap`, every older one). `flightPaths-s43.json` deleted. Kept: `tier p stop rest hud stills webgl nogl aurora gpu up sharp aa ld`. Also: **sound** — the AudioContext is made and suspended at `ld:whole` (it cost a 150–233 ms frame on the first Go on); **far parts** wait to join while the camera flies (≤ 20 s, `HOLD_FAR_MS`). |
| 5e49754 | **Governor**: a step up is on probation through its cooldown; one slow window (after a 300 ms hitch) takes it back. Cause found: the reset when the world's last part joins (`gov:reset:base` mark) let it retry mid in move 2 every visit (old builds too); the retry cost 3.1 s of slow frames, now 1.3 s. Test in `governor.test.ts`. Marks `gov:reset:whole`, `gov:reset:base` added. |

## The proof that no look changed (owner asked to see it before shipping)

`.superpowers/s51/same.mjs` (dump) + `samecmp.py` / `sameleft.py` (compare); base 280cb80 on a dev server vs s51, tiers
high and low, 5 rests + the middle of 4 moves:
- **Shaders**: all 115 (116 at low) WGSL programs identical once auto buffer names and one removed `* 1.0` (sky) are set aside.
- **Values**: every uniform and render flag identical, except time-driven ones (lantern drift frozen when last seen, plankton event time, the hero lantern's sway).
- **Geometry**: identical except the meadow (indexed, cells in view — by design) and the cloud cards (rewritten each frame with the wind).
Shown to the owner in chat; no switch had to go back.

## Measured (production builds, quiet laptop, old 280cb80 vs s51, two rides each)

| | old | new |
|---|---|---|
| Move 1 | 31.6 / 31.5 fps | 41.3 / 42.5 |
| Move 2 | 42.9 / 44.4 (28/27 frames > 50 ms) | 50.1 / 49.5 (2/2) |
| Move 3 | 52.1 / 52.2 | 52.2 / 52.6 |
| Move 4 | 47.0 / 48.7 | 49.5 / 51.2 |
| After the loader leaves: frames > 50 ms | 159 / 99, worst 250 / 267 ms | 104 / 65, worst 100 / 183 ms |
| Load, 4 fresh profiles each (ld:whole / Go on shown) | 28.6 s / 43.9 s | 26.7 s / 44.8 s — no change past the ±6 s noise |

The test Chrome's normal profile caches the old build's shaders; compare loads only with `QUIET_FRESH=<new dir>` (and
`--stop` it after each run).

## Tried and not taken

- **The upscaler at low (`?up=1`)** for move 3's smear: at night clearly sharper (stars survive, aurora and cloud edges
  crisp), but it costs 4–9 fps in every move (move 1 38/40 → 36/33, move 4 48/51 → 42/42). Off. A cheaper form (no FXAA
  pass when sharpening) is a later idea, not for the last session.

## Carried / open for part 2

1. **First-visit load ~44 s** on this laptop (fresh profile, localhost) before Go on shows; world at ~27 s. Not made
   worse, not made better. Owner may want a fresh-profile load of live /coast/ on his phone before deciding to ship.
   Idea if too slow: show Go on before the far parts finish (they already join during the ride).
2. **Move 3's smear** stays: the low tier's price on this GPU (high tier keeps the plain sharp, s50 shots).
3. After loading, ~4 s at ~20 fps at rest 0 while the cloud sea and falls compile (moved off the moves on purpose).
4. Still to do: grep docs for the removed switch names (HANDOVER lists them as live); D47 full-size check of all rests
   and moves (`.superpowers/s50/all.mjs`, `shots.mjs`, `moving.mjs`; set RIDE_URL; `__app` needs a dev server);
   owner review (old top / new bottom); ship on his word; HANDOVER close (the D79/D80 plan ends with s51).

## State at the end of part 1

- Unit tests 663/663 and `tsc --noEmit` clean at 5e49754; Biome's 2 errors (light.test.ts, trimCrown.test.ts forEach
  returns) were already in 280cb80.
- Every server and the test Chrome stopped; start fresh (dev 5193; old-code dev 5194 from `../wt-head`, which stays
  detached at 280cb80 for A/B; its node_modules is a junction, never delete it recursively).
- Small leftovers from the switch removal, harmless: `skyMode()` in `skyClouds.ts` is no longer called (delete it);
  `npx tsc --noEmit` reports nothing else unused.
- The old-build production bundle for A/B was in the scratchpad (gone); rebuild it from `../wt-head` if needed.

## Tools (`.superpowers/s51/`, not in git)

`ride.mjs` (prod ride: fps per move, tier and gov marks), `load.mjs` (load timeline), `early.mjs` (long frames after
the loader), `same.mjs` + `samecmp.py` + `sameleft.py` (the look proof), `parts.mjs`, `count.mjs`, `inview.mjs`,
`cullcheck.mjs`, `prof.mjs`, `peek.mjs`. Rides need a production build: `npx vite build --outDir <dir>` then
`npx vite preview --outDir <dir> --port 4196`.

Gotcha: starting a second Vite on a busy port still re-optimises the shared dependency cache (`node_modules/.vite`) and
breaks the servers already running ("504 Outdated Optimize Dep"): restart them all.
