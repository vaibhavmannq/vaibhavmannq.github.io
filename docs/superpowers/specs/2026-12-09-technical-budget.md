# Coast: the technical budget, and how to work like a senior engineer (s56, 2026-12-09)

The owner asked (s56) whether the work is planned like a senior engineer's: a strong base taken from known practice,
not part after part invented and patched. Across the project, the honest answer was "partly". The pieces were measured
well, but there were no budgets, speed came after looks, most patterns were invented, not taken from prior art, and
the base was not paid down as it grew. Today's numbers come from that history: the load's ~20 s is mostly shader
compiles of 33 hand-made materials, and `boot.ts` is 2,126 lines. **This page is the bar from now on.** Every session
reads it after the ritual and updates its "now" column when it measures something.

## 1. The rule: assess first, then build on known practice

Before any task that changes code (not only big ones):

1. **Name the budget it touches** (table below) and its current number. If the number is unknown, measure it first.
2. **Look at the system, not only the symptom.** Check the whole machine (CPU, memory, disk, other processes:
   `typeperf`, `.superpowers/s56/pcfreeze.py`) and the whole pipeline before reading one part's code. s55 spent a
   session on a freeze that a 2-minute counter log showed was a starved 4-thread CPU.
3. **Find the known pattern, on the internet.** The owner (s56): use the web whenever it may help, as often as
   possible (web search and page fetches are allowed without asking; if a tool is missing, ask the owner to search).
   Search how shipped three.js/WebGPU work and games solve it: three.js docs, examples, GitHub issues and forum
   (discourse.threejs.org), the WebGPU spec and Chrome/Dawn docs and bugs, GDC/SIGGRAPH talks, well-known web 3D
   sites. Do it at the start of every problem, not after own tries fail. Write the pattern and its links in the
   session log *before* building. Invent only when nothing known fits, and say so.
4. **Prefer the fix that removes the cause for several symptoms.** Fewer shader variants fixes load, compile freezes
   and the GPU process's CPU together; a patch into a library's internals fixes one symptom and breaks at the next
   upgrade. If the root fix is bigger than the session, put it to the owner with both options and their costs.
5. **No reaching into library internals** (`_private` fields, monkey-patched methods) unless the cleaner option was
   tried or ruled out in writing. If it is still needed, isolate it in one small wrapped module with a test, and note
   the three.js version it was written for.
6. **Say what you have not checked.** No "done", "fixed" or "right" without the number that shows it, old and new back
   to back. If a result is within noise, say "no clear change".
7. **Pay down the base as you go.** When a task touches a file, leave it simpler (Phase C9's rule). A new part must fit
   the budget and the shared systems (one material family, one wind field, one shader cache), not add its own.

## 2. The budget (this laptop: Intel UHD, 4 threads, 7.8 GB; the phone: OnePlus over USB)

| budget | target | now (source) | known pattern to meet it |
|---|---|---|---|
| Go on after a fresh load (laptop) | ≤ 15 s (Q4) | **s61 (B4 + fixes): median 17.3 → 15.7 s, 5 pairs, within 0.5 s but one (no clear change)**; **s60 B3: median 20.9 → 16.2 s** (5 pairs, alternating, clean machine, new faster 5/5); s58 B1: `ui:ready` median 24.4 → 21.4 s (5 each, alternating, quieter machine; two B1 visits under 15.3 s) and 29.9 → 26.6 s (busy machine); s57: 20.8 s median (quiet). Not a wait in the app: a press reaches the handler in ≤ 40 ms (s57 `gowait.mjs`) | cheaper shaders (B3 done; B4 next); precompile only what the first view shows; a pipeline cache warm on repeat visits |
| World whole (`ld:whole`) | ≤ 11 s | **s60 B3: old median 16.7 s → new < 15 s in all 5** (trace prints after 15 s only: exact value not measured); s58 B1: 20.5 → 17.9 s median (quieter batch); s57: 17.4 s median (quiet), 26.5 s (busy) | Stage B (`2026-12-09-stage-b-shader-cost.md`): one text per graph (B1, done), the noise as a texture (B3) |
| GPU programs per visit | ≤ 70 (s58 proposal) | **s64: 71 at every rest, unchanged through every hour of the hour bar (`?hr=all`)**; s61 B4: 78 → 72 (the two lantern kinds share programs); 76 compiled in a visit (s58 B1: 78 → 76, the aurora and Golden's paper no longer twice); 78 resident after B2 (the output variants kept, not rebuilt). At a rest 26-58 drawn (s58 `progmap.mjs`); GPUs with live cascades add the shadow programs | one WGSL text per graph (B1); keep built variants (B2); same material, per-instance data (B4) |
| Cold compile, serial sum (laptop, fresh profile) | ≤ 15 s (s58 proposal) | **s61: 12.5 / 12.3 s vs s60 13.1 / 12.1 s (same)**; **s60 B3 done: 38.2 / 32.1 → 14.9 / 16.4 s** (2 runs each, alternating); 36-37 s (s58 `ctime.mjs SERIAL=1`) → ~31 s after B1; sea 6.6, aurora 4.4, lantern papers 2.8, rock 2.3, terrain 1.6 s; s59-s60 B3: every noisy shader now 0.1-1.6 s; slow = three's MaterialX noise inlined, not size | the noise as a baked texture (B3, spec §3) |
| Materials in source | as few families as the look allows | 29 `new …NodeMaterial(` in 20 files (s58 unchanged; land and rock are already one material each: terrain, rock for 8 parts, dressing) | one material per family where parts differ only by uniforms (B4: the lanterns) |
| GPU process CPU during load | no number yet | 49 s of CPU ~20 s into a fresh load (s56) | follows from the program count |
| Frames > 300 ms in moves (hurried visit) | 0 in 3 of 3 | **s61: 3 of 5 visits (2.1, 1.4, 0.4 s) vs s60 2 of 5 (1.1, 1.0 s), all in move 1**; s57, alternating with counters: visits with one 3/5 → 1/5 (quiet machine), 4/5 → 3/5 (busy machine), now mostly in move 2; move-1 frames > 100 ms median 9 → 0 and 11 → 1 (clearly better) | no compiles or uploads during a move; work at rests only; measure with the machine's other load noted |
| Frame rate in moves (laptop, low) | ≥ 40 fps | move 1 ~42, move 2 ~50 (s51); 30 fps over open water at speed (s54) | as above, plus the low tier's picture (Phase D) |
| Draws per frame at a rest (D13) | ≤ 60 draws, ≤ 14 materials, ≤ 2.5 M triangles | **s61, WebGPU tier low, resting (`__census`): no live shadows (Intel, WebGL2) 38 / 43 / 20 / 45 / 67 draws; live shadows (phones, discrete) 98 / 103 / 43 / 44 / 64, the cove 3.96 M triangles; materials 15 at Golden and the inlet** | the phone's fps decides whether the cascades' cost matters there; cheaper cascades (fewer, nearer, fewer casters) are the usual pattern |
| Phone | holds its tier | **s65, dragging the hour (OnePlus, Brave, WebGPU, its tier 0.59): median 59.5-59.9 fps at all five rests; after the no-layout-reads fix the falls averages 55-59 fps (was 46-53), p95 17 ms; 0-6 frames > 50 ms a 10 s sweep, at the press**; "everything felt good" (s55, owner) | measured over USB, never guessed |
| JS main chunk | ≤ 1 MB | **CI guard: ≤ 410 kB gz for the app's JS (owner s61: "Keep 410 for good"; 407.7 kB at s61, 411.5 at s63 = CI red; s64: 374.6 kB after `?aa=smaa` went, whose lookup textures were ~37 kB, 377.7 kB with the hour bar, 378.6 kB with s65's stay, 380.2 kB with s66's postcard; our own code is ~27 % of the minified JS, three.js the rest; `npm run size` belongs in every gate)**; 1,045 kB + a 224 kB shared chunk preloaded = 1,269 kB loaded (s57; 1,313 kB at s56) | dead code out (Phase C), `bench.ts` out of production (C6) |
| Download | ≤ 40 MB first visit | 51 MB `dist`, 49 MB `public/world` (s57; 60 / 58 MB at s56) | compressed textures (KTX2/Basis), fetch per scene |
| `boot.ts` | ≤ 600 lines, one job per module | 1,127 lines (s57: `world/build.ts`, `app/reveal.ts` out; the input handlers are next) | Phase C8's split: input, reveal, world build |
| Test noise | noted in every speed verdict | Defender scans the fresh profile's cache (up to 4 threads); Claude Code's status line starts PowerShell every ~30 s (s56) | counters logged beside every A/B (`s56/untraced.sh`); status line off during speed runs, on the owner's word; s57: the owner's browser and a torrent client during a batch doubled the load times and the run queue: log them |

Targets marked "to decide" go to the owner once, with the cost of each choice. A session that moves a number writes
the new value and its source here.

## 3. Open root-cause questions (put to the owner, not patched around)

- **Shader variants.** s58 measured it (`2026-12-09-stage-b-shader-cost.md`): the cost is the compile seconds of a
  few noise-heavy shaders, two graphs compiled twice (fixed, B1) and the post chain rebuilt (fixed, B2), not the
  number of materials; land and rock were already families. Next: the noise as a texture (B3), owner-judged per place.
- **Live cascaded shadows on low.** Decided (owner, s57): off on Intel GPUs, decided at load (`liveShadowsFor`); the
  lanterns on the sand keep a shadow decal. Material families: the owner's "B later", its own stage after Phase C.
