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
| Go on after a fresh load (laptop) | ≤ 15 s (Q4) | 23.4 s median (s55, 3 alternating loads) | fewer/cheaper shader variants; precompile only what the first view shows; a pipeline cache warm on repeat visits |
| World whole (`ld:whole`) | ≤ 11 s | 17-21 s (s55), mostly compiles: sea 5-9 s, terrain ~3.5 s, lantern ~4 s | an uber-material per family (land, rock, plants) with features as uniforms, not new programs |
| Distinct GPU programs at a rest | ≤ 60 (to decide with the owner) | ~110-115 (s55 look proof) + ~13 shadow-pass programs | three.js material reuse: same material, per-instance data; `castShadowPositionNode` shared |
| Materials in source | as few families as the look allows | 33 `new …NodeMaterial(` in 24 files (s56 count) | one material per family, parts differ by attributes and uniforms |
| GPU process CPU during load | no number yet | 49 s of CPU ~20 s into a fresh load (s56) | follows from the program count |
| Frames > 300 ms in moves (hurried visit) | 0 in 3 of 3 | 0-5.5 s per visit, worst frame 4.0 s (s56, 5 runs at c4aea62's parent); CPU at 100 %, 17 threads waiting (s56 counters) | no compiles or uploads during a move; work at rests only; measure with the machine's other load noted |
| Frame rate in moves (laptop, low) | ≥ 40 fps | move 1 ~42, move 2 ~50 (s51); 30 fps over open water at speed (s54) | as above, plus the low tier's picture (Phase D) |
| Phone | holds its tier | "everything felt good" (s55, owner) | measured over USB, never guessed |
| JS main chunk | ≤ 1 MB | 1.31 MB (s56 build) | dead code out (Phase C), `bench.ts` out of production (C6) |
| Download | ≤ 40 MB first visit | ~62 MB `dist` (s55); 58 MB `public/world` (s56, C4 part) | compressed textures (KTX2/Basis), fetch per scene |
| `boot.ts` | ≤ 600 lines, one job per module | 2,126 lines (s56) | Phase C8's split: input, reveal, world build |
| Test noise | noted in every speed verdict | Defender scans the fresh profile's cache (up to 4 threads); Claude Code's status line starts PowerShell every ~30 s (s56) | counters logged beside every A/B (`s56/untraced.sh`); status line off during speed runs, on the owner's word |

Targets marked "to decide" go to the owner once, with the cost of each choice. A session that moves a number writes
the new value and its source here.

## 3. Open root-cause questions (put to the owner, not patched around)

- **Shader variants.** The load's floor, the compile freezes and the GPU process's CPU all come from the number of
  programs. A material-family rework (land, rock, plants, water, lights) is the root fix. It touches the look, so it
  needs D47 and the owner.
- **Live cascaded shadows on low.** The shadows are baked for every hour. The live cascades add ~13 programs, 4-13 ms
  a frame on this laptop (s45), and compile in moves. Option: live shadows only on tiers that have room.
