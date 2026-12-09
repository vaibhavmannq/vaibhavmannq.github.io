# s56: the freeze measured to its floor, the engineering bar, Phase C begun

2026-12-09, the owner present, one session over two accounts (the owner switched with `/login` mid-session and said
"just continue"). Branch `s56` in `.claude/worktrees/s56`, on `s55` (on `world` = s54). **Nothing pushed, nothing
deployed.** Tag `nine-stops` = ee0584b (local, plan Q8).

## Commits on `s56`

| commit | what |
|---|---|
| 9a96040, 1e38626 | docs: the engineering bar and the technical budget (`docs/superpowers/specs/2026-12-09-technical-budget.md`); web search for the known pattern at the start of every problem |
| 26aac46 | the live shadow pass pre-built when a casting part joins. **Did not help (below); the owner decides whether to revert it** |
| 0e6a530 | C1: unimported modules out (dispose, activity, frameRate; the nine-stop journey's motion, ridePlay, sightline and its report) |
| 1dd7609 | C4 (part): `arch-old.bin`, `stacks-old.bin`, `sound/cave.m4a` out; manifest regenerated; `public/world` 60 → 58 MB |
| e663591 | C7: Biome's 7 old errors fixed: **0 errors** |
| c4aea62 | C7: `?rest=off` → `?boost=off`; 5 skipped e2e tests of the dead journey out; CI checks `world` pushes (deploy stays main-only) |

## a. The owner's question and the bar (docs)

The owner asked whether the work is planned like a senior engineer's, on a strong base from known practice. My answer:
partly. Measuring was good. But there were no budgets, speed came after looks, most patterns were invented, and the
base was not paid down; the ~20 s load and the 2,126-line `boot.ts` come from that. The owner: "update your working in
docs so you always act in this pattern and don't just say you are right and all, assess and do it", then "you can access
the internet when you feel like it or ask me to search and do as often as possible". Written: the technical-budget page
(§1 the rule list, §2 the budget table with today's numbers, §3 the root questions for the owner), pointed to from
HANDOVER's ritual, the north star §8 and the repair plan's "How to work"; memory `senior-engineer-bar`.

## b. The move-1 freeze (not fixed; the cause is the machine's saturation)

- **Traces** (3 traced hurried visits, light categories; all froze): 9 freezes of 0.6-2.4 s, none GPU-process work.
  The threads stall on small jobs: a V8 mark of a 40 MB heap taking 1.6-1.9 s, a raster task taking 2.4 s, a GPU-channel
  flush taking 1.4 s with the GPU main thread idle.
- **System counters** (typeperf beside untraced visits, `s56/untraced.sh`, `s56/pcfreeze.py`): CPU 100 %, a processor
  queue median of 17 threads on 4 (up to 120). Defender (`MsMpEng`) uses up to all 4 threads, scanning the fresh profile's
  cache writes. Claude Code's status line (`statusline.ps1`) starts PowerShell about every 30 s, at 0.5-2 threads each.
  Chrome's priorities are normal (renderer Normal, GPU AboveNormal). The GPU process had used 49 s of CPU ~20 s into a load.
- **The shadow-pass try (26aac46):** untraced visits froze at s1 and s177 of move 1, where three builds the live shadow
  pass's programs (async through `buildsOffFrame`). `compileShadow` pre-builds them when a casting part joins (hidden
  children shown, culling off: the three.js forum's known warm-up). First A/B (old 2 good runs + 1 failed, new 3): new
  better in every run (worst frame 2.0/1.85 s → 0.83/0.5/0.95 s; Go on not later). **The owner kept it on that data.**
  Then 5 more runs on the committed build: 0.45 / 5.5 / 0 / 2.2 / 5.5 s in frames > 300 ms per visit (worst 4.0 s).
  Same as old. And **the four in-move shadow programs were still built in every run**: the pre-build sees Dusk's
  instanced lanterns and the meadow's culled cells in another state than their first real draw. My earlier "4 → 0" came
  from a probe run that printed nothing, which I read as clean. Wrong, and told the owner. The s177 freezes did not
  recur in those 5 runs although the programs were built there: the shadow builds are not a reliable cause.
- **Move 2:** one freeze at move 2's start came after `nightlife` compiled at the brief Sunset rest. A "draw 3 frames
  at the rest before moving" change was written and reverted untested: `nightWeight` is 0 at Sunset, so those parts are
  not drawn there (my assumption, checked before measuring).
- **Verdict:** in 5 sessions of data the long frames land at different points per run, mostly where nothing of ours
  compiles or loads, while a 4-thread laptop is saturated. Another patch will not meet "3 of 3 with no frame > 300 ms"
  here. The root lever is the budget page's §3: far fewer shader variants (less CPU for the whole visit), a design
  choice for the owner. The prompt's rule: "If one session cannot find it, say so to the owner": said.
- Also found: a hurried visitor waits 6-10 s after the first Go on (old and new; the B2 wait for the next place's
  parts, said to be capped at 6 s, measured 10.45 s once). Not looked into.

## c. s54's 3 unmatched programs (B4 of the prompt's list): explained

`samecmp.py s54/same-old s54/same-new`: the same shaders. Only a `uniformArray`'s generated name differs (`NodeBuffer_<node
id>`; the id counts nodes made before it, and s54 makes more). They are three's bloom composite (two outputs) and the
plankton's stir ring (vertex). No look change.

## d. Phase C, begun

C1, C4 (part) and C7 done and gated (tsc clean, 649/649 unit, Biome 0 errors, `world:report` within budgets, the
journey tools' 2 tests). The loader title script changed in C7: checked in a browser (5 letter spans, `--i` set, no
page errors). Carried: C2 (the cave set), C3 (the scroll journey), C4's rest (`clouds/shape.bin`, `detail.bin` and
`cave.bin` need C2/C5 first), C5, C6, C8, C9.

## Not checked

- The look proof (`same.mjs` + `samecmp.py`) for 26aac46 (it adds ~27 programs at load, none should differ at the
  rests) and D47: not run. C1/C4/C7 change no shader or loaded file except the loader title script (checked).
- Phase D: not started.

## Gate

`npx tsc --noEmit` clean; `npx vitest run`: 649/649 (670 minus the 21 tests of the deleted modules); `npm run check`:
0 errors (was 7).

## Carried to s57

1. **Owner: revert 26aac46 or not** (my recommendation: revert; no proven gain, extra load work, three internals).
2. **Owner: the root question (budget page §3):** fewer shader variants (material families) and/or no live cascades
   on low. Until then, the freeze stays as measured.
3. The 6-10 s wait after the first Go on for a hurried visitor (measure first: what is missing on the way).
4. Phase C's rest (C2, C3, C4's rest, C5, C6, C8), each with the gate and the look proof; then Phase D (needs the owner).
5. Merge `s56` into `world`, push, redeploy: only on the owner's word.

## Tools (`.superpowers/s56/`)

`trace.mjs` (hurried visit, light trace categories, `LF:` marks; `NOTRACE=1`, `WAIT_BASE=1`), `trloop.sh`,
`trfreeze.py` / `trdrill.py` (what ran in each long frame), `untraced.sh` + `pcfreeze.py` (system counters beside a
visit), `ab.sh` (A/B with counters), `sync-ab.sh` (s55's `freeze.mjs` attribution with counters), `shprobe.mjs` /
`labprobe.mjs` (which programs are built when, by label), `ldname.mjs`, `NOTES.md` (with the prior-art links).
