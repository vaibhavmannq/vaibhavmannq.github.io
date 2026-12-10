# Stage B: where the shader cost really is, and the order to cut it (s58, 2026-12-09)

**Status: approved by the owner (s58, D96: "Yes, this order"); B1 and B2 done (§4a, §4b); B3 begun, the sea measured (§4c).** D95 put Stage B (material families) first among the heavy work,
starting with land and rock. s58 measured before designing (technical budget §1). The measurement changes the plan:
**land and rock are already one material each and cost little; the load's compile time sits in the procedural noise,
in two duplicated shaders, and in the post chain being rebuilt.** This page gives the numbers, the known patterns, and
a new order. Nothing here is built yet except a measured prototype of B1 (behind `?fp`, no look change).

Budgets touched (technical budget §2): Go on after a fresh load (`ui:ready`, 20.8 s median at s57; target ≤ 15 s),
world whole (`ld:whole`, 17.4 s; ≤ 11 s), distinct GPU programs (77 at s57), materials in source (29 in 20 files).

## 1. What was measured (this laptop: Intel UHD, Chrome, s58 tree = s57)

Tools: `.superpowers/s58/progmap.mjs` (labels every program by the part and material drawing it, at each of the 5
rests and 23 points through each move), `ctime.mjs` (times every pipeline build on a fresh profile, one at a time:
`SERIAL=1`), `pmtable.py`.

### 1a. Programs: 78 (37 vertex, 41 fragment), 47 pipelines

Drawn at one place: r0 58, m1 47, r1 44, m2 52, r2 26, m3 37, r3 35, m4 45, r4 36 programs. **Every rest is already
under the "≤ 60 at a rest" line**; the 77-78 is what one visit compiles in all. The useful budget is the visit's
total, and better still its compile seconds (§1b).

| family | parts | materials | programs | notes |
|---|---|---|---|---|
| land and rock | terrain (+ ridge), rock: arch, stacks, cliffs, crags ×2, bowl, outcrops, pebbles; dressing | 3 | 6 | **already families** (D13): the rock is one program pair for 8 parts |
| plants | meadow; grove (+ caps, scrub, rim trees, edges ×2); life; reeds | 4 | 8 | grove already shared by 6 parts |
| water | sea, falls, plankton | 3 | 6 | |
| lights | Golden's lantern (+ its copy in the shallows), Dusk's lanterns, the project lanterns, fireflies | 10 | 21 | three modules each build their own paper/streak; Golden's paper compiled twice (§1c) |
| sky | sky, cloud cards, aurora, far stacks; peaks, cloud sea (compiled, never drawn in the sweep) | 6 | 13 | aurora's vertex compiled twice (§1c) |
| post | grade/output, RTT, bloom (high pass, 5 blur levels, composite), TAAU | (three's) | ~24 resident, more rebuilt | bloom's 5 blur levels are 5 fragments; TAAU/its RTT compiled on this laptop, never drawn here |

Which parts differ only by uniforms/attributes: the rock's 8 parts (already one), the grove's 6 (already one),
Dusk's lanterns vs the project lanterns (paper fragment 27 of ~480 lines differ after renaming: one material is
realistic), the bloom's 5 blur levels (a kernel size each). Which differ by real features: terrain vs rock (texture
splat + ribs vs basalt columns + moss), sea, sky, aurora, clouds: merging those is an uber-shader with both feature
sets per pixel.

### 1b. Compile seconds: 37 s of pipeline builds in one cold load (serial sum), most of it in six shaders

| shader | build (serial, cold) | noise calls in its WGSL |
|---|---|---|
| sea | 6.6 s | 97 (16 Perlin) |
| aurora (eye + mirror) | 4.4 + 3.1 s | 72 (17 Perlin, vertex) |
| Golden's lantern paper (twice, §1c) | 2.8 + 3.5 s | 44 |
| rock | 2.3 s | 79 |
| Dusk lanterns + project lanterns | 1.7 + 1.7 s | 41 each |
| terrain | 1.6 s | 38 |
| cloud cards (7 pipelines) | ~2.9 s | 0 |
| sky | 1.0 s | 0 (44 kB, 38 texture reads) |
| everything else (17 pipelines) | ~8 s | mostly 0 |

**Land and rock in all: 4.6 s (terrain 1.6, rock 2.3, dressing 0.7).** Merging them would save at most a pipeline's
overhead and would make every land pixel carry both feature sets.

The pattern is the noise, not the size: the sky is 44 kB of WGSL without noise and builds in 1.0 s; the lantern paper
is 19 kB with 44 noise calls and builds in 2.8 s. three's MaterialX noise (`mx_noise_float`, `mx_noise_vec3`,
`mx_worley_noise_vec2`) is integer-hash Perlin; the D3D compiler inlines every call in full. Used in 8 files: sea,
aurora, lantern, waterfall, arch (rock), terrain, cloud sea, peaks (+ `noise.ts`'s `fbm2`).

Also measured: the post chain's output pass is created 7 times and its RTT 4 times in one load (synchronous builds in
the frame), and when the governor turns the bloom off mid-flight the output and RTT programs are released and built
again in the move (`pipeline.ts` `select()` swaps `outputNode`; three releases a program whose use count reaches 0,
so warm-up's builds do not survive). Their cost is not yet timed (synchronous builds cannot be timed from the page).

### 1c. Two shaders compiled twice for one graph (a three r186 behaviour)

`NodeBuilder.buildFunctionNode` caches each TSL library function once per backend. The first material to build a
noise function writes its helpers (`mx_floor`, `mx_fade`, `mx_hash_int_2`, …) in one order; every later build writes
them in another. So when that first material is drawn in two passes, it gets two WGSL texts for one graph and the GPU
compiles both: the aurora (eye and mirror, vertex 61/63) and Golden's lantern paper (the lantern and its copy in the
shallows, fragment 1/50). Proven by sorting the functions: the pairs become identical, and no other pair does.
~6.6 s of cold compile on this laptop, 2 programs.

## 2. Known patterns (searched before designing)

- **Shader permutations vs uber-shaders.** Unity: variants (static branches) cost build and load time; uniform
  branches cost little per pixel when both sides are similar, but a shader is allocated for its worst path (register
  pressure). Practice: a few grouped uber-shaders, not one for everything. https://docs.unity3d.com/Manual/shader-variants.html ,
  https://docs.unity3d.com/Manual/shader-branching-introduction.html , https://gamedev.net/forums/topic/715362-why-shader-permutation/5460704/ ,
  MJP https://therealmjp.github.io/posts/shader-permutations-part2 , Godot
  https://docs.godotengine.org/en/stable/tutorials/performance/pipeline_compilations.html , Unreal PSO
  https://www.unrealengine.com/tech-blog/game-engines-and-shader-stuttering-unreal-engines-solution-to-the-problem
- **three.js.** Programs are shared when the generated code is identical; same material, per-instance data
  (https://discourse.threejs.org/t/cost-of-not-reusing-materials/18683 ; consolidating materials cut the worst compile
  to ~0.85 s: https://discourse.threejs.org/t/reducing-shader-compile-time-on-scene-initialization/56572?page=2 ;
  TSL compile time: https://discourse.threejs.org/t/tsl-how-can-i-ensure-a-tsl-node-materials-shader-only-gets-compiled-once/86524 ).
  The function-order duplicate (§1c) is not reported that I could find: our own reading of r186's source.
- **The compiler.** FXC is slow at inlining (Unity's DXC page,
  https://docs.unity3d.com/Manual/shader-dxc-compiler.html ); Mozilla's WebGPU tracker: FXC "easily exceeding 10 s for
  relatively simple shaders" (https://bugzilla.mozilla.org/show_bug.cgi?id=webgpu-fxc ). Chrome moved D3D12 to DXC on
  SM6 hardware (https://developer.chrome.com/blog/new-in-webgpu-121 ); either way inlined noise is the cost.
- **Noise as a texture.** The standard game trade: precomputed noise textures are cheaper per pixel and trivially cheap
  to compile; procedural noise saves memory and is resolution-free (NVIDIA GDC 2003
  https://www.nvidia.com/docs/IO/8230/GDC2003_OGL_ProceduralNoise.pdf ; GPU Gems 2 ch. 26
  https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter26.html ; hash noise vs texture Perlin
  https://arxiv.org/pdf/1903.12270 ; Unreal's noise node vs texture
  https://forums.unrealengine.com/t/help-me-understand-noise-node-vs-imported-noise-texture/1591350 ).

## 3. The proposal: four steps, by seconds saved per unit of look risk

| step | what | look risk | programs | cold compile (serial) | per pixel |
|---|---|---|---|---|---|
| **B1** one text per graph | build the three noise functions once in a throwaway material at boot (public `compileAsync`), so every real build takes the cached path. `render/prime.ts`, prototype `?fp` | **none** (same graph, same values; the look proof must show it) | −2 | −6.6 s expected; measured: see §4 | none |
| **B2** the post chain stays built | keep every output variant's programs alive (no 7× rebuild in a load, no rebuild in a move when the bloom toggles); build TAAU only where the visit can reach the high tier | **none** | −2 to −6 here | to be timed (sync builds) | none |
| **B3** the noise family | one shared noise source: Perlin baked into small periodic textures (2D 256², 3D 64³, R16F; < 1 MB), `noise.ts` gives `noise2`/`noise3` with mx's range; the 8 files switch one by one behind `?nz`, in order of seconds: sea, aurora, lanterns, falls, rock, terrain, cloud sea, peaks | **per place: the patterns move** (a baked, repeating noise cannot reproduce today's exact blotches and ripples; only their character, scale and contrast can be kept) | 0 | −15 to −20 s expected (the noisy shaders should build like the noise-free ones, 0.3-1 s each); measured per file | cheaper (a texture read for ~50-100 ALU ops per call) |
| **B4** the lanterns family | Dusk's lanterns and the project lanterns: one paper/float material and one streak, the differences (hover lift, bob, colours) as uniforms/attributes | none to tiny | −4 | −1.7 s | same |
| *not proposed* | land and rock merged into an uber-material | per pixel on all land | −2 to −4 | ≤ −1 s | worse |

Expected after B1-B4 on this laptop: **~70 programs** (78), **~12-16 s of serial compile** (37 s); `ld:whole` and
`ui:ready` move by an amount that must be measured, not promised (compiles run partly in parallel; s56 measured 49 s
of GPU-process CPU in a load). The budget line "programs at a rest ≤ 60" is already met; I propose replacing it with
**"cold compile, serial sum ≤ 15 s"** and "programs per visit ≤ 70".

### Where a change could show (B3; the owner judges by feel)

| file | places | what to look at |
|---|---|---|
| sea | every rest and move | the swell's fine ripples, foam lace, Sunset's sun road, Blue hour's plankton wake |
| aurora | move 3, Night (r3), move 4 | the curtains' folds and their drift |
| lantern(s) | Golden (r0), Dusk lanterns (m1-r1-m2), Night's project lanterns (r3) | the paper's fibres and glow mottling |
| waterfall | Night (r3) | the falling sheets' streaks |
| rock | Golden's cove, Sunset's stacks, the arch (Blue hour), the bowl (Night), Sunrise's crags | mottle, lichen and moss patches |
| terrain | everywhere | broad tone and sand ribs (2 calls; least risk) |
| cloud sea, peaks | Midnight (not on today's route) | none on the route |

Each file: the look proof (programs and values: values will differ only in that file's noise), then D47 at full size
at its places, old over new, then the owner. **Expect different patterns, not near-identical frames** (the ripples,
mottle, moss patches, paper fibres, folds and streaks sit in other places): the question per place is whether the
same feel is enough. A place where it is not (the owner names it, e.g. Golden's rock) keeps mx noise in that file.

## 4. Order of work and gates

1. **B1** (s58): prototype measured (§4a), then written in without a switch; gate: look proof identical (programs −2,
   values the same), `ld:whole`/`ui:ready` and the hurried visit (`s57/ab.sh`, ≥ 5 runs, counters beside).
2. **B2** (s58-s59): time the synchronous post builds first (trace), then keep them alive; same gate.
3. **B3** (s59-s60): the noise texture and `noise.ts` first, with a unit test comparing it to mx noise on a grid (max
   and mean error); then one file at a time, the sea first (largest), each with the look proof and D47.
4. **B4** (s60): the lanterns family; look proof values the same.
5. Re-measure everything (programs, serial compile, loads, hurried visit); then decide whether cloud cards' 7
   pipelines and the sky are worth a step. Then Stage 2 (D95).

Also to file (Stage 5's three.js issue, or its own): the function-order duplicate (§1c) with a minimal repro.

### 4a. B1 prototype, measured

`render/prime.ts` (public `compileAsync` on a throwaway one-triangle material with `frustumCulled = false`: the first
try was culled and built nothing). Program map (`QUICK=1`, rests 0 and 3): **76 programs (78), no duplicate pair
left** (functions sorted, every program distinct); the throwaway's own programs are released after it is disposed.
Serial cold builds, fresh profile, alternating, the same 15 s window after `ld:whole`:

| | base (ser3, ser4) | `?fp` (fpser1, fpser2) |
|---|---|---|
| serial compile sum | 37.1, 36.0 s | 31.5, 30.9 s |
| Golden's paper builds | 2 (2.8 + 3.5 s; 2.8 + 4.4 s) | 1 |
| aurora builds | 2 (4.4 + 3.1 s) | 1 |

About −5.4 s of cold compile work. But awaiting `compileAsync` also waited for the throwaway's own GPU compile
(1.1-1.7 s), so the loader's lantern came 1.2-1.9 s later. **Written in (4047199) as v2:** a small `Node` in the
throwaway's output signals when its code is written; boot waits for that only, and the throwaway's pipeline builds
beside the loader's (stage A +0.1-0.4 s, Golden's paper ready at 6.7 s vs 6.3-6.6 s, and built once instead of again
at 16.2 s). Public API only.

Gate (v2): tsc clean, 568/568 unit, Biome 0 errors. **Look proof:** after sorting helper functions and renaming
`NodeBuffer_<id>`, base and B1 have the same 74 shaders; base built three of them twice, B1 one (the bloom composite's
uniform-array buffer name: B2); values differ only by clocks (Dusk lanterns' drift, plankton, the clouds' card sort,
the lantern's rocking), as between two identical s57 builds (c6 vs c8). Programs 77 → 75 (look proof), 78 → 76
(program map). **Hurried visits** (`s58/ab.sh`, fresh profiles, alternating, counters beside):

| | base | B1 |
|---|---|---|
| batch 1 (v1, busy: CPU 57-89 %, run queue up to 39) `ui:ready` median | 29.9 s | 26.6 s (B1 faster in 4 of 5 slots) |
| batch 2 (v2, quieter: CPU 38-52 %, queue ~0) `ui:ready` median | 24.4 s | 21.4 s (4 of 5; two B1 visits under 15.3 s) |
| visits with a frame > 300 ms in moves | 4/5, 2/5 | 3/5, 0/5 |

Verdict: **Go on about 3 s earlier (median, both batches); freezes fewer in both batches, not proven.** (`s56/trace.mjs`
prints only marks after 15 s: two B1 visits had Go on before that; bounded by their `ld:gone` at 15.2-15.3 s.)
Not checked: the phone.

### 4b. B2, measured and written in (dcf3ba2)

Timed first (`s58/postsync.mjs`: every synchronous `createRenderPipeline` and every frame of a hurried visit, fresh
profile): each tier change rebuilt the output, its RTT passes and (bloom back on) the bloom's high pass and composite
in the frame; the governor changes tier 2-3 times a visit (1 → 0 before Go on, 0 → 1 at the loader's exit, 1 → 0 in
move 1). In a move it cost **one frame of ~35-50 ms** (16.6 → 66.9 ms; 16.7 → 50.6 ms): small, no freeze > 300 ms
comes from it. The warm-up's 17 synchronous builds (~12 s into the load) share a frame of ~1.0 s (1,050 and 983 ms),
TAAU's three among them; the governor can climb to high on any device, so TAAU stays built (deferring it would move
its compile into the flight).

Cause: one `RenderPipeline` whose `outputNode` was swapped (three releases a program when its use count reaches 0),
and `RTTNode.setup` marks its quad for rebuild each time a graph holding it is built. Fix: one `RenderPipeline` per
output (edge smoothing × bloom), all built at warm-up and kept, the visit's own output built last. After: **no
synchronous build after warm-up but one bloom composite while the loader rests** (tier changes at 32, 70 and 71 s
rebuilt nothing). Look proof vs B1: values differ only by clocks (the meadow's stir state, Dusk lanterns' drift,
plankton, clouds, the lantern's rocking); resident programs 75 → 78 because the variants are kept (warm-up built them
in both). Two pairs still differ only by a uniform array's buffer name (`NodeBuffer_<id>`: FXAA's and the bloom
composite's), a B1-like duplicate in three: carried. Load not measured (B2 does not aim at it).

### 4c. B3 begun (s59): the sea, two ways

`noise.ts` (`noise2`/`noise3`/`noise3v`, temporary `?nz`): `l` = mx's gradients with the hash read from a 256² table (period 256 cells, mx's grain; 8 loads per 3D call), `v` = the plan's baked 64³ value texture (16 cells, trilinear). Sea cold compile, serial: mx 8.0/4.2 s (s58 6.6/7.3), `l` 2.2/2.4 s, `v` 1.3/1.1 s. Whole-load sums inside run-to-run noise (untouched shaders ±30-60 %). D47 at `?tier=low`: no visible difference beyond the clock; motion clips for the owner. Log: `docs/handover/sessions/2026-12-09-s59-b3-noise-sea.md`.

### 4d. B3 done (s60, D97)

Owner per place: sea, aurora, lanterns `v` from stills and clips, then "v for all remaining parts". Every Perlin call
(sea, aurora, lantern papers, falls, rock family, terrain, cloud sea) reads the 64³ picture through a frame tilted at
irrational angles (a straight read repeats every 16 cells: correlation 1.00 at 16/32/48 cells), gains 1.33 (2D) and
1.105 (3D) to mx's contrast; the sea's Worley stays three's. `?nz` and the lattice way removed. Measured: serial cold
compile 38.2/32.1 → 14.9/16.4 s (aurora 4.3/5.4 → 0.1/0.3, Golden's paper 3.0/2.8 → 0.3/0.3, Dusk and project
lanterns ~1.8 → ~0.3 each, sea ~7 → ~1); hurried visits (5 pairs, clean): `ui:ready` median 20.9 → 16.2 s (5/5),
`ld:whole` < 15 s in all new runs; frames > 300 ms in moves 2/5 → 3/5 (no clear change). Programs 78 → 78. Look
proof: only the noisy parts' values. Not checked: phone, WebGL2, frame rate in moves. Log:
`docs/handover/sessions/2026-12-10-s60-b3-noise-done.md`.

## 5. Not checked

- The synchronous post builds' cost (B2): counted, not timed.
- Which HLSL compiler Chrome uses on this laptop (FXC or DXC); the numbers are what the visitor gets either way.
- The phone: compile seconds measured only on this laptop; the phone's load is checked at each gate.
- Whether Midnight's parts (ridge, peaks, cloud sea, lone tree) show anywhere on today's route: the s52 audit says they
  show while move 4's light passes Midnight; my 23-point sweep of move 4 never drew them. Check in motion before
  dropping their builds.
- The serial measure inflates each build less than a parallel load would hide; the load's own numbers decide.
