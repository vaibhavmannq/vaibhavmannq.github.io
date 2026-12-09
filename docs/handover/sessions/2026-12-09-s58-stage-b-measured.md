# s58: Stage B measured; the cost is the noise, not land and rock; B1 and B2 done

2026-12-09, the owner reachable for decisions. Branch `s58` in `.claude\worktrees\s58`, on `s57` (= origin/world +
D95's docs commit). **Not pushed (owner: "Not yet"); /coast/ not redeployed.** Running notes and tools:
`.superpowers/s58/` (`NOTES.md`). Spec: `docs/superpowers/specs/2026-12-09-stage-b-shader-cost.md`.

## Commits on `s58`

| commit | what |
|---|---|
| 3c36a05 | Stage B spec (proposal) and B1's prototype behind `?fp` |
| 4047199 | B1: one WGSL text per shader graph (`render/prime.ts`) |
| dcf3ba2 | B2: one RenderPipeline per post output, kept |
| (close) | the spec's results, the budget page, this log, D96, HANDOVER, PROMPT-s59 |

## a. Measured before designing (the plan's premise did not hold)

- `progmap.mjs` labels every GPU program by the part and material that draws it, at the 5 rests and 23 points through
  each move: **78 programs (37 vertex, 41 fragment), 47 pipelines**; drawn at one place 26-58 (every rest already
  under the budget's "≤ 60 at a rest"; the 77-78 is the visit's total).
- **Land and rock are already one material each** (D13): terrain (+ the ridge), one rock material for arch, stacks,
  cliffs, crags ×2, bowl, outcrops, pebbles, and the dressing: 6 programs, 4.6 s of cold compile.
- `ctime.mjs` (`SERIAL=1`: each pipeline built alone on a fresh profile): **36-37 s of builds in a cold load**; sea
  6.6 s, aurora 4.4 + 3.1 s, Golden's lantern paper 2.8 + 3.5 s, rock 2.3, terrain 1.6, Dusk lanterns 1.7, project
  lanterns 1.7, cloud cards 7 pipelines ~2.9, sky 1.0. **The slow ones are full of three's MaterialX noise** (the sky,
  44 kB with no noise, 1.0 s; the paper, 19 kB with 44 noise calls, 2.8 s): the D3D compiler inlines it.
- Two graphs compiled twice: three r186's `NodeBuilder.buildFunctionNode` caches each library function on first use,
  and the first build writes its helpers in another order than every later one (aurora eye/mirror, Golden's
  lantern/its shallows copy). Proven by sorting the functions; no other pair.
- The post chain: one `RenderPipeline` with its `outputNode` swapped; each tier change released and rebuilt the
  output, its RTT passes and bloom passes in the frame.
- Prior art searched and cited in the spec §2 (Unity variants and branching, MJP, Godot, Unreal PSO, three forum
  18683/56572/86524, FXC slow inlining: Unity's DXC page and Mozilla's webgpu-fxc bug, Chrome 121 DXC, noise textures:
  NVIDIA GDC 2003, GPU Gems 2 ch. 26, arXiv 1903.12270). The function-order duplicate: not found reported.

## b. The owner's calls

- Stage B order (shown the measurements, asked once): **"Yes, this order"**: B1 one text per graph → B2 the post
  chain kept → B3 the noise as a baked texture, file by file, sea first, he judges each place → B4 the lanterns
  family; **the land+rock merge dropped** (D96).
- After B1: **"Continue with B2"**; push: **"Not yet"**.

## c. B1 (4047199): one WGSL text per graph

A throwaway material builds the three noise functions first (public `compileAsync`), so every real build takes the
cached path. v1 awaited `compileAsync` and with it the throwaway's own GPU compile (1.1-1.7 s cold): the loader's
lantern came 1.2-1.9 s later. v2 (written in): a small `Node` in the throwaway's output signals when its code is
written; boot waits for that only (stage A +0.1-0.4 s; Golden's paper ready 6.7 s vs 6.3-6.6 s, and not built again
at 16.2 s). Look proof: after sorting helpers and renaming `NodeBuffer_<id>`, the same 74 shaders; values only clocks.
Programs 78 → 76 (program map), 77 → 75 (look proof). Serial compile 36-37 → ~31 s.

| hurried visits (fresh profiles, alternating, counters) | base | B1 |
|---|---|---|
| batch 1 (v1; CPU 57-89 %, run queue up to 39) `ui:ready` median | 29.9 s | 26.6 s (faster in 4 of 5 slots) |
| batch 2 (v2; CPU 38-52 %, queue ~0) `ui:ready` median | 24.4 s | 21.4 s (4 of 5; two under 15.3 s) |
| `ld:whole` median (batch 2) | 20.5 s | 17.9 s |
| visits with a frame > 300 ms in moves | 4/5, 2/5 | 3/5, 0/5 |

**Go on about 3 s earlier (median, both batches); freezes fewer in both batches, not proven.** Machine: System,
Cloudflare WARP, qBittorrent, Zoom running throughout (~20 % CPU idle load).

## d. B2 (dcf3ba2): the post chain kept

Timed first (`postsync.mjs`): a tier change in a move cost one frame of ~35-50 ms; no freeze > 300 ms came from it
(smaller than the spec hoped: said so). One `RenderPipeline` per output (edge smoothing × bloom), built at warm-up
and kept, the visit's own output last: no synchronous build after warm-up but one bloom composite while the loader
rests. Look proof vs B1: values only clocks; resident programs 75 → 78 (variants kept). Load not measured.

## Not checked

- The phone (B1 and B2): not on USB this session.
- B2's effect on the load (not its aim) and a 5-run A/B for it.
- Whether Midnight's parts (ridge, peaks, cloud sea, lone tree) show on today's route (the s52 audit says during move
  4; my sweep never drew them).
- Which D3D compiler Chrome uses on this laptop (FXC or DXC).
- The warm-up's ~1 s frame in the load (17 synchronous post builds): not changed.

## Carried to s59

1. **B3, the noise family** (spec §3): a CPU port of three's MaterialX Perlin (`mx_noise_float`/`vec3`, worley) to
   bake small periodic textures (2D 256², 3D 64³, R16F), `noise.ts` with mx's range; a unit test of the texture
   against the port (range, mean, spread, smoothness; values will not match point for point: the patterns move, only their character can be kept; tell the owner
   so before he judges);
   then the sea behind `?nz`, its compile time (`ctime.mjs`), the look proof (only the sea's values differ), D47 at
   every rest and move at full size, old over new, and the owner. Then aurora, lanterns, falls, rock, terrain.
2. Two duplicate pairs left from a uniform array's buffer name (`NodeBuffer_<id>`: FXAA, the bloom composite).
3. B4 (the lanterns family) after B3.
4. The warm-up's ~1 s frame in the load (17 synchronous post builds, TAAU's three among them).
5. File the function-order duplicate with three.js (minimal repro), with Stage 5's issue.
6. `trace.mjs` prints marks after 15 s only: Go on before that shows as missing (bound it by `ld:gone`).
7. Small tasks wait (D95): FSR1, the Brave GPU rule, `input.ts`, plan G, Stage 4, Stage 5.

## Tools (`.superpowers/s58/`)

`progmap.mjs` + `pmloop.sh` + `pmtable.py` (programs by part, material, place; `QUICK=1` rests 0 and 3),
`ctime.mjs` + `ctloop.sh` (pipeline build times, `SERIAL=1`), `postsync.mjs` + `psloop.sh` (synchronous builds and
the frames around them), `ab.sh` (s57's, this session's paths), `sameloop.sh` (look proof), `NOTES.md`.
