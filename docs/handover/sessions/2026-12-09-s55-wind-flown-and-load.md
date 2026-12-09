# s55: the owner flew the wind (laptop and phone), the load measured properly, the move-1 freeze

2026-12-09 ~09:00 to ~14:30, the owner present, one account (Opus 5.5). Branch `s55` in `.claude/worktrees/s55`, from
`world` = s54 (153386f). **Nothing pushed, nothing deployed.**

## Commits on `s55`

| commit | what |
|---|---|
| dd64805 | wind: the plankton answers the pointer again (the wake sparks out); move 2 ~26 s (cruise to 220 m/s); a gust never slows |
| 68c6ce9 | `?wk` and `?wf` out (the flown values are the source defaults) |
| cb923ff | B3: the sea's shader starts compiling beside stage A; stage B marks (`b:fetched` … `b:falls`) |
| 893fb17 | Go on shows and answers 0.9 s into the loader's exit (owner: "better") |
| 1a8109d / 5c3de77 | late parts held to rests: made it worse (A/B below), reverted |
| 01758c9 | mark `ld:open` |
| d2e1ab7 | the baked light maps decode in a worker (main-thread read-back froze frames 0.3-1.6 s; bytes identical, 11 maps) |
| f2f25a9 | B8: a `role=status` line for the loading screen, `<main>` for the controls, focus on Go on for keyboard visitors |

## a. The owner flew the wind (D92)

Laptop, `?wind&wm=1,2`, s53 on 5194 against s54 on 5193, after the stacked sheets of s54:
- "steering feels better, yes the slow drift somewhat works. distance from sunset to blue hour is too long."
- "regarding the plankton i prefer the idea of it's interaction with mouse, not it's just an aftereffect which isn't
  what i want" → the wake sparks removed (`plankton.ts` back to s53's); the pointer that steers stirs the plankton
  in the wind's moves (the stir's spacing grows with the speed, so the ring holds ~1.5 s of trail).
- The sea wake ("what do you mean by wake, if the view then yes it's beautiful"): kept as s54 made it.
- Move 2: the route's 1.8 km is the map; only speed shortens it. Timed with `vprobe.mjs` (no steer, no gust): today
  43 s (65 m/s), a 36 s (100), b 31 s (150), c 26 s (~205). The owner flew them: **"c feels right"** → `vOpen` 220,
  `vGust` 300, `kRail` 1. A gust is now never slower than the cruise (it was capped at 110 m/s: a bug at these speeds).
- The drift home: "nah it's alright".
- Phone over USB (preview on 127.0.0.1:4181, `adb reverse`): **"everything felt good"** (one finger steers, two
  gust, tilt, touch stirs the plankton). Touch steering is now tried on a real phone.

## b. Load (Phase B)

Old = s54's `dist-b0` (s53's load path with the marks), new = s55; fresh profiles, preview on 127.0.0.1:4196,
alternating, quiet laptop (`abloads.sh`):

| | 1 | 2 | 3 | median |
|---|---|---|---|---|
| old: Go on (ui:ready) | 26.1 | 29.9 | 27.6 | **27.6 s** |
| new (s54's B1/B2/B6 + context fix) | 16.5 | 23.4 | 24.2 | **23.4 s** |

- **B3 (the sea's compile beside stage A, `earlySea`):** `ld:whole` 1.6–2.9 s sooner in 3 of 3 pairs; Go on's median
  unchanged (the calm check 1.2 s and the exit 2.65 s come after "whole", so the floor after it is ~4 s). Kept.
- **Go on during the exit (owner's pick of a `?gx` prototype: "better"):** the bar shows and answers 0.9 s after the
  exit begins (`LD_OPEN_MS`), while the picture still dissolves: ~1.1 s sooner (I first told the owner 1.8 s: wrong).
- **15 s is not reachable this way on this laptop:** "whole" would need ≤ 11 s; it is 17–21 s, mostly shader
  compiles (sea 5–9 s, terrain ~3.5 s, lantern ~4 s). Cheaper shaders are the next lever (carried).
- Stage B's own CPU (marks): fetch 0.3 s, ground 0.2 s, ridge/peaks/bowl 0.7 s, cove scatter 0.7 s, meadow 0.4 s:
  ~2.4 s to `boot:built`. B4 (opening geometry first) would save at most ~1.5 s of it (not built).

## c. The move-1 freeze (owner: "fix the freeze now")

A visitor who presses Go on the moment it shows gets frames of 0.4–2.4 s in move 1 (also in s53: a 3.5 s frame in the
same test). Tools: `goatonce.mjs`, `goride.mjs` (Go on at once and again at Sunset; waits and long frames),
`freeze.mjs` (each freeze against the compiles and baked marks over it, GPU objects made in moves),
`coldride.mjs` (dev: pipelines made in moves).

What was found:
- The far wave's first four (`joinLate`: spots, Dusk's lanterns, project lanterns, shallows) start 1.5 s after the
  loader has gone, so a hurried visitor's move 1 runs over their compiles (0.3–1.2 s frames).
- Each later hour's baked maps decoded on the main thread (`pixels()`: canvas read-back waits for the GPU): a
  0.3–1.6 s frame ending as its `baked:<hour>` mark lands.
- Pipelines still made in moves (R38's "0" fails in both s53 and s55): shadow-pass materials at move 1's start and
  its end, Night's fireflies, the aurora in move 2, three output (RTT) pipelines at the governor's first tier drop.
- The governor drops a tier ~6 s into move 1 in every hurried run (it reads the post-load jank).

What was tried:
| try | result |
|---|---|
| late parts only at rests (1a8109d) | worse: a 7.6 s wait at the first Go on once; 1.9 s frames still → reverted |
| late parts beside the opening wave alone | no clear gain; Go on ~1 s later → dropped |
| baked maps held to rests (`?bk`) | a 2.4 s frame still → not the main cause |
| worker decode (`bakedDecode.worker.ts`, bytes identical for all 11 maps) + late parts beside the opening wave | freezes per visit (sum of frames > 300 ms): old 5.9 / 2.5 / 2.4 s, new 3.8 / 0 (but a 5.7 s wait at Go on) / 5.8 s; Go on median 22.5 → 23.9 s: no gain → the late-parts half dropped, the worker kept (it removes one known cause, measured byte-identical) |
| the governor's warm-up after the loader 3 → 9 s (no tier change while the far wave compiles) | the tier still dropped, ~11 s after the loader went; the freezes came before it (2.0 s, 1.6 s): freezes per visit old 2.2 / 5.3 / 0.4 s, new 6.1 / 4.2 / 1.7 s → reverted. The tier drop is not the freeze |
| Chrome trace of a hurried move 1 | no freeze happened in 3 traced runs (nothing to read) |

The 30 min lost: a background A/B stalled on a PowerShell CPU check inside the script; caught only when the owner
asked. Rule for tools: no `powershell` calls inside a background loop; write each run's result to its own file.

## d. Not done

- **Look proof (done):** `same.mjs` on s53 (5194) and s55 (5193) dev, `samecmp.py`: s55 against s54's dumps has the
  same 3 changed programs s54 had against s53 (none of s55's own) and value differences of run-to-run size (lantern
  sway, the meadow's wind, cloud counts by time). s54's 3 unmatched programs: still the same 3, not opened (carried).
- **D47:** `s50/all.mjs`, s53 dev against s55 dev, 9 rests + 4 × 4 move points (`.superpowers/s55/d47-old`, `d47-new`, `d47-worst.jpg`): the largest differences (r3, m4-1, m3-4, r1) are the aurora's curtains, the fireflies and the lanterns' sway at another moment; every part present in all 21, nothing changed in light or colour. Passed.
- B4, B9's cold ride at 0 builds, s54's 3 unmatched programs; Phase C; Phase D.

## Gate

`npx tsc --noEmit` clean; `npx vitest run`: 670 / 670; `npm run check`: 7 errors (the old 7; two are `index.html`'s letter script).

## Carried to s56

1. **The move-1 freeze (owner asked for it fixed).** In clean runs most 1-2 s frames have no compile and no tier change
   over them: the cost is in Chrome's GPU process (its own shader builds or texture uploads), which the page's marks
   cannot see. First a Chrome trace with the `gpu` and `disabled-by-default-gpu.service` categories that catches a
   freeze (s55's 3 traced runs caught none), then the fix. Not again: late parts at rests, late parts beside the
   opening wave, baked maps held to rests, a longer governor warm-up. Judge with `goride-ab.sh 3 old new`.
2. s54's 3 unmatched programs (open them: what changed and why).
3. B4 (opening geometry first, ≤ 1.5 s), B9 (cold ride 0 builds in moves: same work as 1).
4. 15 s load: cheaper sea / terrain / lantern shaders (the compiles are the pole).
5. Phase C (dead code; keep clearance.ts, look.ts, pointer and tilt input; decide the spots' glints), then Phase D.
6. Merge `s55` into `world`, push, redeploy: only on the owner's word.

## Tools (`.superpowers/s55/`)

`abloads.sh` (fresh loads, two builds alternating), `abq.sh` (one build, two queries), `goatonce.mjs`, `goride.mjs`
+ `goride-ab.sh` (hurried visits), `freeze.mjs` (freeze attribution), `coldride.mjs` (pipelines in moves, dev),
`bytes.mjs` (worker vs main-thread decode), `NOTES.md`.
