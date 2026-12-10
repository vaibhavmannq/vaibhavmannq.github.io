# Stage 2: the wind, whole (spec, s62, 2026-12-10)

**Status: a proposal. No code is written from it until the owner approves it** (memory `clarity-before-building`).
Written in worktree `s62wind` from `world` = s61 (de07991). Read with: the north star
(`2026-12-07-coast-north-star.md` §2, §4.1-§4.3, §5, §6, §7), the repair plan's Phase E
(`plans/2026-12-07-after-the-audit.md`), D88-D98, and the engineering bar (`2026-12-09-technical-budget.md` §1).

What Stage 2 is (north star §5): §4.1 for all four moves (route re-keyed low, corridor widths, gust, clearance, the
lantern ahead); §4.2 every answer; §4.3 the corridor's ground and patches, move by move, moves 3 and 4 first. Gate: the
owner flies the whole night; per move old-top/new-bottom at 4 points and the 3 s rule; the phone holds its tier.

**How this spec was made, and its limits.** Code and docs read; the ground under every move sampled from
`public/world/base/heights.bin` (the 8 m grid) with a script; move times estimated by integrating the wind's own speed
rules over the keys (the estimate gives move 2 = 26.6 s; s55 measured ~26 s, so it is close). Old images looked at:
`.superpowers/s61/dl-sheet.jpg` (move 2 at nine points), `.superpowers/s51/d47/m3-2, m3-3, m4-2, m4-3.jpg`. **Not
checked:** nothing was run in a browser (the laptop's test Chrome belongs to Stage 1's speed work). So there is no
measured frame rate, draw count or GPU time for any move today beyond the numbers already in the logs; moves 3 and 4
have never been flown with the wind. Every cost below marked "est." is an estimate to be replaced by T0's measurement.
The sources named under "known pattern" were cited from memory; their links were not opened this session (the
implementer opens each before building, bar §1.3).

---

## 1. What exists now, move by move

### 1.1 The shared pieces (all behind `?wind` today)

| piece | where | state |
|---|---|---|
| The switch | `src/world/windField.ts:24` `WIND_ON = Q.has('wind')` | **Off for every real visitor.** The live /coast/ flies on rails. |
| Which moves steer | `src/app/boot.ts:592-596` `?wm=` (default `1`) | Move 1 only by default; the owner flew `?wind&wm=1,2`. Moves 3 and 4 never had the wind. |
| Steering model | `src/journey/wind.ts:48-66`, `:134-180` | Critically damped spring, settle 1.8 s, gain 0.7, sideways ≤ 7 m/s, height 3-9 m, cruise = the route's speed clamped 15-220 m/s, gust ×1.7 (≤ 300), ease 180 m into/out of rests (≤ 40 % of a move). Approved in feel (D92: "steering feels better", the drift home "alright"). |
| Corridor width | `boot.ts:836-845` (a closure in boot) | ±40 m; ±6 m in the cove's first ~70 m; move 2 narrows to ±12 m over its last 250 m because there is no rock clearance. Not data; not per move. |
| Width clamp | `wind.ts:153` | `if (|d| > width) d = ±width`: a hard clamp. Where the corridor narrows faster than 7 m/s at the flight's speed, the camera jumps sideways (move 2's 40 → 12 m over 150 m at ~50 m/s is ~9 m/s). |
| Input | `boot.ts:580-599`, `:707-771`, `:792-822` | Pointer position steers and is held when still; arrows drift 0.8/s; one finger steers, two gust; tilt by change from a baseline (5° dead zone); off-input eases home over ~15 s (`WIND_HOME_S` 5). Space / press = gust. All inside `boot.ts` (C8's `input.ts` split not done). |
| Ground clearance | `wind.ts:163-177` | Ground only (three samples ahead), ≥ 2.5 m. **No obstacles** (cliff, arch, stacks, trees). `src/journey/clearance.ts` (`obstaclesFrom`, `clearanceHits`) is used only by the route tests (`tools/journey/obstacles.ts`). |
| Wake field | `windField.ts:69-115` | CPU: decay all 65,536 cells, stamp, convert to bytes, upload 64 KB, every frame: **0.5-1.7 ms CPU** on this laptop (s53/s54); budget 0.3 ms. |
| Field reads | `windField.ts:49-61` | `fieldAt` 1 tap + `fieldGrad` 4 taps = 5 texture reads per vertex (meadow) and per water pixel (sea). |
| Field strength | `windField.ts:74-77` | `near = 1 − (agl − 2)/16`: **zero above 18 m.** With `hFast` 0.1 m per m/s (`wind.ts:171`) the camera is ~21-27 m up at 200 m/s, so **over the fast open water the wind stamps nothing.** The bow stamp sits at most 34 m ahead (`:88`), at the very bottom of the frame at that height (lens 15.5 mm when fast, `flight.ts:594`: the lower edge is ~36° down, ground seen from ~1.35 × height). |
| Gust as a uniform | `windField.ts:44` `windGust` | Written, read by no part. |
| Measuring hooks | `src/app/bench.ts:383-390` | `__flightPose(move, t)` holds the rails' point; no corridor offset `d`/`h`; returns nothing (no draws/triangles at that pose). |

### 1.2 The answers (north star §4.2)

| answer | where | state |
|---|---|---|
| Grass bends | `src/world/meadow.ts:708-716` | Bend away and lie down in the field. Does not read at 3-9 m on the low tier (s54; a sheen was tried at 5× and removed, D91). |
| Sea wake | `src/world/sea.ts:369-393`, `:591` | Rings 0.7, foam 0.14; none at Blue hour (`wakeWater`, `boot.ts:948`). Owner: "if the view then yes it's beautiful" (D92). |
| Plankton | `boot.ts:950-963`, `src/world/plankton.ts:78-121` | The steering pointer's ray stirs the water (owner D92: "interaction with mouse, not an aftereffect"). `PLANKTON` is 1 at Blue hour only (`src/journey/hours.ts:218-228`), so it lives at move 2's end and fades over move 3's start. |
| Petals | `src/world/life.ts:343-378`, `:419` | Torn loose by the timed gust band, Sunset only. Not tied to the wind. |
| Motes | `life.ts:293` | Ride the hour's wind vector. Not tied to the wind. |
| Lanterns (Dusk) | `src/world/lanterns.ts:114`, `:299-328` | Drift with the hour's wind (≤ 0.03 m/s). Not tied to the wind. |
| Fireflies | `src/world/nightlife.ts:269-322`, `:490-495`; `boot.ts:965-976` | Gather at the pointer's water point at Night. Not tied to the wind. |
| Falls spray | `src/world/waterfall.ts:238-239`, `:277` | Drifts with a `wind` uniform (the hour's). Not tied to the wind. |
| Aurora | `src/world/aurora.ts` | Its own motion; no gust term. |
| Rush (sound) | `src/sound/mixer.ts:104` | By speed. Already follows a gust. |

### 1.3 The four moves

Lengths from the keys (`src/journey/flightPath.ts:63-197`); ground from the height grid; times estimated with the
wind's cruise rule (15-220 m/s, accel 30 m/s², braking 8 m/s² into rests) at today's keys.

| | move 1: Golden → the cove (Sunset) | move 2: → the arch (Blue hour) | move 3: → the falls (Night) | move 4: → the inlet (sunrise) |
|---|---|---|---|---|
| keys | `cove` :64-84 | `ribbon` :86-101, `pass1` :103-113, `flats` :115-121 | `arch` :123-131, `pass2` :133-147, `lagoon` :149-161 | `falls` :163-172, `pass3` :174-191, `inlet` :192-196 |
| length | 176 m | ~1.6 km | ~2.3 km | ~0.5 km |
| under it | meadow slope 15-40 m | inlet, then ~1 km of open sea (−22 m), the arch's flats | the flats (~0.9 km, 0.2 m water), open sea (~0.8 km), landfall on the long strand (y ≈ 75), the plain (~0.5 km, 20-33 m), the bowl's west gap | the lagoon, up the falls' face, high heath 30-55 m, the cliff edge, a glide to the wet sand |
| rails today | ~12 s (est.), 2-3 m over ground | 25 s (s54), up to 330 m/s, 30 m up | 25.5 s (D84), up to 400 m/s, **45-70 m up** | ~13 s (est.), **26-42 m up** |
| with the wind | ~13.6 s (est.) | **~26 s (measured s55)**, ~21-27 m up at speed (est.) | ~26 s (est.); never flown | ~16 s (est.); never flown |
| the wind steers | under `?wind` | under `&wm=1,2` | no | no |
| what it shows | half the frame a dark hill (audit §3); route meadow 3× under `?wind` (`src/world/scatter.ts:26-41`, `:491`) | Dusk's ribbon, then a mirror with the arch growing (dl-sheet: 6 of 9 frames are sky, horizon and flat water) | m3-2/m3-3: aurora over a dark plain, outcrops as small dark cubes, a pale foam line at the shore; nothing near the lens | m4-2/m4-3: bare dark heath filling the lower half, a lone tree, the coast's long arc; the "blade" (P1) |
| near content | route meadow (owner 6) | Dusk's 44 lanterns | none | the falls at the start |
| 4 m patch | yes (the cove patch, `tools/world/bake_base.py:91`) | the cove part only | **no** | **no** (outside the cove box) |
| frame rate, laptop low | ~42 fps (s51, rails) | ~50 (s51, rails); **30 fps over open water at speed** (s54, wind and rails alike: frames just over 16.7 ms, vsync halves) | not measured | not measured |

**Read.** The wind exists as a tuned two-move prototype over approved feel values. Stage 2's real work is: make it the
default for everyone, take it into moves 3 and 4 (which are built for a high, fast camera), make it answer where it
cannot today (fast water, obstacles, the plain, the heath), give it a GPU field, and dress the ground it flies over.

---

## 2. The design

### 2.1 The wind everywhere, by default

- `WIND_ON` and `?wm` go. Every visitor's moves are the wind's (all four). The `!WIND_ON` branches are deleted
  (C9's rule), not kept as a second path. Reduced motion keeps its cross-fades (`flight.crossOn`); no steering.
- A passive visitor (no input) flies the centre line with today's slow drift home: the piece stays a film.
- The settled feel values (settle 1.8 s, gain 0.7, sideways ≤ 7 m/s, the 15 s drift home, one finger steers / two
  gust) are the defaults for all moves. They are not re-tuned unless the owner asks.
- Input moves out of `boot.ts` into `src/app/input.ts` first (C8's last piece), unchanged, with the look proof. Then
  G5's tilt rules land there (tilt only while the last reading is < 500 ms old and no pointer moved since; first
  reading = baseline; iOS asks permission on the first Go on tap; a denial = no tilt).
- A one-time hint line at rest 0, "move to steer · hold to gust", fades on the first steering input (north star §9).
  Owner question 5.

### 2.2 The corridor as route data

- `Key` gets `w?: number` (half width, metres), interpolated along the table like `agl`; `buildTable` returns
  `width[]`; `windStep` reads `table.width` at `s`. The closure in `boot.ts:836-845` goes.
- **Taper rule (fixes the hard clamp):** a corridor may narrow by at most `latMax / v` metres per metre at the
  table's speed there (7 m/s ÷ speed), checked by a unit test on the built table. The clamp at `wind.ts:153` becomes a
  limit on the spring's target, so the camera is led in, never jumped.
- Widths (first values; the owner judges them in flight):

| stretch | half width | why |
|---|---|---|
| any rest ± the ease (180 m, ≤ 40 % of the move) | eases to 0 | every rest's approved frame is exact (already so via `windWeight`) |
| move 1, the cove's first 70 m | 6 | between the cliff and the headland's rock |
| move 1, the meadow | 40 | as flown |
| move 2, Dusk's ribbon | 15 | stay among the lanterns |
| move 2, open sea | 60 | north star §4.1 |
| move 2, the arch's last 250 m | 12 → 30 once obstacle clearance (2.4) exists | today's 12 is only for want of clearance |
| move 3, through the arch's opening | 3 | the opening |
| move 3, the flats and the sea | 60 | open |
| move 3, landfall and the plain | 40 | moor dressing reaches ± (W + 20 m) |
| move 3, the bowl's west gap | 8 | the gap |
| move 4, the falls' face | 6 | north star §4.1 |
| move 4, the high heath | 40 | open |
| move 4, the cliff edge and the glide | 25 → 0 | into the inlet's rest |

Known pattern: per-knot data on a spline (road and river tools: Unity Splines' `SplineData<T>`, Houdini's per-point
attributes on a curve); and the "rail with a box" of on-rails games (Star Fox 64, Panzer Dragoon): the player moves
inside a frame that follows the rail. Fits because our route already is a spline table with per-sample data.

### 2.3 Route re-keyed low (moves 3 and 4; moves 1 and 2 checked)

Under the wind the keys' `agl` matters only inside the ease zones: where the wind holds the camera (`w` = 1) its own
height rule decides (`wind.ts:171`: ground + 3-9 m + 0.1 m per m/s over 15). So "re-keying low" is three things: the
keys' **speeds** (the cruise follows them), their **shape** (where the line goes), and their **`agl` near the rests**.

- **Move 3.** The ground forces the shape: the arch faces away from Night (a U-turn after the opening), and there is
  no land between y ≈ 850 and y ≈ 100, so ≥ 0.75 km of open sea must be crossed. The design: through the opening
  low, the turn at 8-15 m (today 30-70 m), the flats and the sea low and fast (the plankton and the aurora's
  reflection are the content), **landfall over the strand** (surf line, wet sand), then low over the moor (heather,
  regrouped outcrops, the stream: 2.5) into the bowl's gap. Prototype `?m3=a|b|c`:
  - a: today's line and speeds, the wind's height (~26 s; ~25 m over the sea at speed);
  - b: the same line, sea capped at 120 m/s (~32 s est., ~14-20 m over the sea);
  - c: b, with the turn tightened and the landfall moved east along the strand so the plain stretch is longer
    (~30 s est.).
- **Move 4.** Up the falls' face as today (narrow), then the heath at the wind's height (6-12 m, today 26-42 m), the
  gaze turned 20-30° inland on the high part so the coast's long arc is not centre frame (plan E1), over the cliff
  edge with the surf below (2.5), one glide down. The night-to-dawn light must not jump in under a second (P6): the
  key `at` values spread the light over the whole climb. Prototype `?m4=a|b|c`: a: today's line at the wind's height;
  b: a + the inland gaze; c: b + a line along the cliff top's edge (the sea and surf on the left).
- **Move 2.** Keep the owner's "c" pace (D92). Check only that `pass1`'s keys (30 m `agl`, `:107-111`) do not pull
  the camera up inside the ease zones; lower them to the wind's height there.
- **Move 1.** No change to the line; the D47-approved Sunset arrival stays.
- Every option keeps the comfort limits the route tests hold (accel ≤ 40 m/s², `flight.ts:108`; no forced turn
  > 60 °/s), checked by `npm run journey` and the flight unit tests before the owner sees it.

### 2.4 Clearance: a baked obstacle table in corridor coordinates

- **Known pattern:** configuration space (Lozano-Pérez 1983): grow every obstacle by the camera's radius, then keep
  the camera's point outside the grown shapes. For a camera that only goes over or around things, the grown shapes
  reduce to a **floor height map** (the highest grown obstacle top over each spot), a max-filter; terrain-following
  flight in games reads exactly such a map. A true distance field (Felzenszwalb and Huttenlocher's distance
  transform) is not needed.
- **Ours:** `tools/journey` already decodes every solid thing into points (`tools/journey/obstacles.ts`: arch,
  stacks, cliffs, grove, rim trees, columns, crags, dressing). A new bake grows them by 2.5 m and writes, in the
  wind's own coordinates (`s` along the route, `d` across it, 2 m × 2 m bins over ± (W + 5) m), only the bins where an
  obstacle stands above the ground: a sparse list `(s-bin, d-bin, top)`, est. 10-30 kB, to
  `public/world/journey/clear.bin`, with a hash of the keys. Runtime: `windStep` takes
  `max(ground ahead, obstacle top ahead) + clear`; and pushes `d` away from a bin that is too tall to climb within
  the comfort limit (a cliff, the arch's legs) by lowering the spring's target range there.
- Tests: the route hash must match `flightKeys()` (a stale table fails CI); the existing random-steering test
  (`tests/unit/wind.test.ts:74`) runs over all four moves with the real obstacles: 50 runs, no sample closer than
  2.5 m to ground or an obstacle point (`clearanceHits`), accelerations within limits. This also fixes P8's "camera
  through the tree in move 3".
- Then move 2's end widens from ±12 m.

### 2.5 The field on the GPU, one source, one shared block

- **Known pattern:** a camera-centred interaction grid that each frame stamps "motors" and decays, sampled by
  vegetation: God of War's wind (Sean Feeley, "Interactive Wind and Vegetation in 'God of War'", GDC 2019); the same
  as a 2D texture in GPU ping-pong: three.js `GPUComputationRenderer` and its `webgl_gpgpu_water` example (a heightfield
  stamped by the mouse); for water, Crest (open-source Unity ocean): camera-centred LOD textures with dynamic waves
  and foam fed by interaction inputs. The moving window addressed by world position modulo its size is the
  toroidal update of geometry clipmaps (Losasso and Hoppe 2004); ours already works so.
- **One source:** `src/journey/windTrack.ts` (pure, tested): a ring of the wind's last ~6 s of footprints at 10 Hz
  (x, z, time, strength, velocity). The GPU field is drawn from it; parts that run on the CPU (petals, motes, birds)
  query it analytically (strength now at x, z). No GPU read-back.
- **The pass:** two 256² render targets, half float (RGBA16F; WebGL2 through `EXT_color_buffer_float`, near
  universal; on 8-bit fall back with a linear floor `max(0, v·k − 1/255)` so values never stick). One full-screen quad
  per frame: read the previous field (5 taps), decay it, add up to 16 stamp segments (a uniform array: the path since
  last frame, and the bow ahead), and write **R = strength, G/B = its gradient (central difference of the previous
  frame, one frame late: invisible), A = spare**. Parts then read one tap instead of five. Est. GPU < 0.1 ms (65 k
  pixels), CPU ≈ 0.02 ms (uniforms). **+1 program, +1 draw.**
- **Strength at speed (fixes "no wake over fast water"):** `near` is measured against the wind's own cruise height,
  not a fixed 18 m: `near = 1 − (agl − hWant(v)) / 16`, where `hWant` is the height rule of `wind.ts:171`. A fast high
  glide stamps a wider, lighter footprint. The window's centre moves ahead of the eye along the gaze by ~0.3 of its
  size, and the bow's lead grows with height (`lead ≈ 2.1 × agl`, inside the window), so the answer lands where the
  frame shows ground. Whether the fast crossings then show a wake at all is the owner's pick (`?wk2`, 2.8).
- **Risk, said now:** an extra render pass inside three r186's render-context keying (`render/pipeline.ts`
  `keyBuildsByOwnContext`, the R38 contexts) may build its pipeline in the wrong context or rebuild in a move. It must
  be pre-built by `render/prime.ts` and checked with `coldride.mjs` (0 pipelines made in moves). **Fallback** if it
  fights r186: keep the CPU field but store the stamp's *time* per cell and compute the fade in the shader (no decay
  loop; the CPU touches only stamped cells), measured against the same 0.3 ms budget.
- **The shared block** (`world/windField.ts`, the only place parts import from): `wind.field` (texture),
  `wind.gust` (0-1, global), `wind.dir` (vec2, the wind's heading), `wind.at` (the eye's ground point). Rule: no part
  gets its own pointer logic again. The one exception the owner asked for, the plankton's pointer stir (D92), reads
  the steering input from `app/input.ts`, not a handler of its own.

### 2.6 Gust

- Today: hold = ×1.7 the cruise (≥ 35, ≤ 300 m/s), accel 30 m/s², the rush follows speed. Kept.
- Added: `wind.gust` rises with the hold (0 → 1 in ~0.4 s, back in ~1.2 s); the field's stamp radius and strength
  ×1.5 while gusting; parts read `wind.gust` (2.7). The "picture stretching": a field-of-view kick, the standard
  speed cue of racing games, a few degrees, eased.
- Prototype `?gu=a|b|c`: a: FOV +5° only; b: a + the stronger stamp; c: b + motes streaking past (CPU sprites from
  the track, stretched along the velocity).

### 2.7 Every answer (north star §4.2)

Each is a few lines in a program that already exists (no new program), reading the shared block. Each is judged in a
≥ 60 s clip at `?tier=low` (memory `pin-tier-look-ab`), old above new.

| answer | moves | design | known pattern |
|---|---|---|---|
| Grass, flowers, heath | 1, 3, 4 | Today's bend kept; the readable answer is the corridor's **taller** grass and heath (2.8) plus petals/seeds (below). Prototype `?gr=a|b|c`: a: bend + taller corridor grass; b: a + petals or seeds lifted; c: b + the gust band's sheen (`gust.ts`, honami) driven by the field instead of the clock. If none reads on low, the bend stays (it is cheap) and the petals carry it. | honami (Raupach, Finnigan and Brunet 1996, already cited in `gust.ts`); grass bending in a wind texture (Ghost of Tsushima, Eric Wohllaib, "Procedural Grass in 'Ghost of Tsushima'", GDC 2021) |
| Sea | 1 (cove), 2, 3 | As s54/s55 (rings 0.7, foam 0.14), none at Blue hour. With 2.5's strength-at-speed: `?wk2=a|b`: a: the fast crossings stay calm mirrors (only plankton and the pointer answer there); b: a long, light trail behind at speed. | Crest's interaction inputs |
| Plankton | 2, 3 | The pointer stirs as now. Owner question 4: hold `hour.plankton` through move 3's sea crossing (a place term, not an hour term), fading at the strand. | (the project's own, `stir.ts`) |
| Petals, seeds, motes | 1 (petals), 4 (seeds at dawn) | Spawned where the track's strength is rising (the leading edge), carried by `wind.dir`, from `life.ts`'s existing sprites. Sunset's timed gust petals stay at the rest. | Flower (thatgamecompany 2009): the wind's trail of petals |
| Birds | 2 | `life.ts`'s birds lift off a stack's top when the track passes within ~40 m (one flock, once). | |
| Dusk's lanterns | 2 | Drift and tilt by the field at each lantern (one tap in the family's vertex stage, `world/lanternFamily.ts`); a gust swings the nearest. | |
| Fireflies | 3 end, 4 start | Pushed along the field's gradient, regather over ~4 s (the lure's own easing, `nightlife.ts:490-495`). | |
| Falls spray | 4 start | The spray's `wind` uniform (`waterfall.ts:239`) adds `wind.dir × wind.gust` when the eye is within ~60 m. | |
| Aurora | 3, 4 | Sway speed and lean take `wind.gust` (global). | |

### 2.8 The lantern ahead

- North star §4.6: the visitor's lantern rides ahead and teaches the route without a HUD. **Known pattern:** Ghost
  of Tsushima's Guiding Wind (Sucker Punch, 2020): the world itself points the way, no marker.
- Design: a pure `leadAt(s, v, d)` in `src/journey/`: the route's point `30 + 0.15·v` m ahead (≤ 60 m), half the
  wind's lateral offset (eased 2 s, so it stays in view when the visitor steers), 3-5 m over the floor (2.4), a slow
  bob. It fades in after Go on and out as the wind's weight falls into a rest (never inside a rest's frame). Drawn
  with the lantern family's material (`world/lanternFamily.ts`: same graph, other uniforms = same program; B4
  showed this): **+1-2 draws, +0 programs.** The thread (`src/journey/thread.ts:20-26`) is unchanged: Golden's beach
  lantern, Dusk's drift, the shallows at the inlet; the ending (setting it on the water) is Stage 4.
- Prototype `?la=a|b|c`: a: the paper lantern itself, 40 m ahead; b: only its warm halo, a point of light;
  c: no lantern, Guiding-Wind style: a faint pull stamped ahead in the field so the grass and petals ahead lean along
  the route. Owner question 3 decides who gets it (every visitor, or only after claiming at Golden).

### 2.9 The corridor's ground (north star §4.3, plan E0-E5), moves 3 and 4 first

Rule for all: content lies along the route's ground track ± (W + 20) m, outside every rest's protected view (a
keep-out wedge per rest from its camera, yaw and lens, mirroring `PROTECT` in `tools/world/coast.py`); it draws only
in its own move (`routeWeight`-style weights, `meadow.ts:605-615`) and only the cells in view (`plantCells.ts`); it
never casts live shadows (the eye-only layer), so the phones' cascades do not grow; its scatter runs in the far wave
after the loader (no change to Go on).

**Known pattern:** run-time placement over a density map with cell culling (Jaap van Muijden, "GPU-based Run-time
Procedural Placement in Horizon Zero Dawn", GDC 2017); ours is the CPU version already in use (`scatter.ts`,
`plantCells.ts`). Finer local ground: fixed high-resolution tiles over a coarse grid (chunked or clipmap terrain);
ours is the cove's 4 m patch (`bake_base.py:85-153`: 0.2-0.9 ms at low for 640 × 536 m, s30). Height fog for the
world's edge: exponential height fog (as in Unreal; Wenzel, "Real-time Atmospheric Effects in Games", SIGGRAPH 2006).

| move | ground (from parts that exist) | the instrument (north star §4.3) | subject (plan E3: sketch to the owner first) |
|---|---|---|---|
| 3 | **4 m patch** over the strand and plain (box ~x −720..−384, y −384..144, multiples of 8 from the base's corner, est. 30 kB, ~20 k triangles), held to the 8 m ground in the bowl and at Night's camera; heather and tussock clumps (the moor recipe, `ridge.ts:139`; `tussocks.ts`) as meadow owner 7; outcrops regrouped into 4-5 clusters with one large mass each (`crags.ts:187` `plateauOutcrops`); a wet band at the strand (the cove's tide-band shading). E5's night light: a moon-side lift on wet ground and a faint aurora-green ambient on the plain (uniforms; R3's rim-tree term reused). | the night sea (plankton, the aurora's mirror), then heather rippling under the aurora, fireflies at the bowl | a stream across the plain that mirrors the aurora (the sea's mirror material on a thin strip at the plain's low line: no new program if it is the same graph; check `heights` for a natural low line first) |
| 4 | **4 m patch** over the falls' top and the heath (box ~x −344..−40, y −432..−176, est. 25 kB), held at Night's and the inlet's cameras; heath grass as meadow owner 8; scrub and tree groups along the cliff top (`rimTrees`-style placement, `edgeScrub`); heath colour by slope (terrain shader uniform); **a sea-fog bank** over the far shore (`mist.ts`, no draw; plan E4) against the coast's arc and P1's blade (s53: flat dark land seen edge-on). | tall heath, the surf below, the lantern ahead | a broken headland with surf below the cliff the camera crosses (foam already follows the wind force, R54) |
| 1 | flower drifts down the seaward face (not only the crest), 6-10 shrubs (`edgeScrub`), 3 boulders (`crags.ts`); the 3× route meadow of `?wind` becomes the default, re-checked for cost | the flower hill: petals lift in drifts | none |
| 2 | Dusk's ribbon as is | the open water: wake, plankton, birds | one sea stack passed within 30-40 m on the seaward side (a stack mesh from the headland pack, new rotation and scale; plankton at its waterline comes free from `waterline(...)`) |

Prototype per move: `?m3g=0|1|2` and `?m4g=0|1|2` (none / dressing / dressing + subject), old-top/new-bottom stills at
4 points plus a ride.

### 2.10 The 3 s rule, measured without a browser first

North star §3: no 3 s stretch without a visible answer. A pure check in vitest (`tools/journey/answers.test.ts`):
fly the table passively and with random steering (centre and both edges), and at every 0.25 s ask whether, within the
view frustum and 45 m, the track's strength > 0.1 meets an answering thing: a plant cell of the move's owners, water
(ground < 0), a Dusk lantern, a spawned sprite, a firefly area, or the lantern ahead. Fail any 3 s window with none.
It finds empty stretches before any browser time. Then the frames confirm it: 8 points per move at `?tier=low`.

---

## 3. Budgets

Laptop = Intel UHD, tier low (960 × 540 drawn on a 1080p screen), no live cascades. Phone = the owner's OnePlus
(Brave, WebGPU at localhost, high/ultra, live cascades). "Today" = numbers already in the logs; "est." = estimates.

| | shared | move 1 | move 2 | move 3 | move 4 |
|---|---|---|---|---|---|
| draws today (laptop) | rests 38/43/20/45/67 (s61 census) | not measured (T0) | not measured | not measured | not measured |
| draws added (est.) | field +1, lantern +1-2 | +2 (shrubs, boulders) | +1 (stack) | +6-8 (moor owner, shared material) + patch +1 + stream +1 | +6-8 (heath owner) + 2-4 (scrub, trees) + patch +1 |
| programs | **72 → 73** (the field pass; owner question 6) | +0 | +0 | +0 (stream = the sea's graph; if not, +1: cut first) | +0 |
| triangles added (est.) | ~0 | ≤ 0.1 M | ≤ 0.05 M | ≤ 0.4 M | ≤ 0.4 M |
| CPU per frame | field 0.5-1.7 ms → **≤ 0.1 ms** | sprites from the track ≤ 0.1 ms | | | |
| GPU ms added, laptop low (est.) | field pass < 0.1, reads ≤ 0.2 (1 tap, not 5) | ≤ 0.8 | ≤ 0.5 | ≤ 2.0 (patch 0.2-0.5, moor ≤ 1.5) | ≤ 2.0 |
| load | Go on unchanged (scatter in the far wave); download +≤ 120 kB (clear.bin, two patches) | | | | |

**Gates (all old vs new, alternating, two runs each, quiet machine, counters logged, `?tier=low` pinned):**
- Laptop, per move: median fps not below today's by more than 2 (plan E6); where today is ≥ 40, it stays ≥ 40; no 5 s
  window below 30 fps p50 (north star §7: else thin the answers at low). Today's 30 fps over open water at speed is
  the known floor there (vsync halving), not a regression.
- Programs ≤ 73. Draws at any move point ≤ 75 (laptop) and ≤ 130 (phone, cascades), triangles ≤ 2.5 M.
- Field: CPU ≤ 0.1 ms, GPU ≤ 0.3 ms with all reads. 0 pipelines made in moves (`coldride.mjs`).
- Phone: 0 governor step-downs over a passive night; no frame > 50 ms after the first 10 s (north star §6.2).
- Load: Go on median of 5 fresh visits within 0.5 s of the baseline (same build without Stage 2's far-wave work).
- Rests: D47, all five rests unchanged but for time (the field is zero at rest; corridor content outside the wedges).

**How measured:** draws/triangles/materials: `__flightPose(move, t, {d, h})` extended to return the census of that
pose (T0), 8 points per move, centre and both edges; GPU ms: `.superpowers/s61/gpums.mjs` (timer queries) at the same
poses; fps: `__benchFlight` and `.superpowers/s54/windfps2.mjs` (passive and scripted steering), then the whole
`gpu-sweep.mjs` old vs new back to back (memory `speed-verdict-whole-sweep`); programs: `progmap.mjs`/`ctime.mjs`;
phone: `gpu-sweep.mjs` with `PHONE=1` and `tools/journey/ride-flight-phone.mjs` over USB.

---

## 4. Prototype plan (the owner picks by flying, never from words)

Each look choice is built first behind a temporary `?param` with its options, flown by the owner on the laptop (and
the phone where it changes touch or cost), picked, written into the source, and the param removed in the same
session. Options are sent as stacked old-top/new-bottom JPGs and ≥ 60 s clips (memory `phone-review-images`).

| param | choice | options | when |
|---|---|---|---|
| `?m3` | move 3's line and pace | a today's line at the wind's height (~26 s) · b sea capped 120 m/s (~32 s) · c b + tighter turn, longer plain | 2a |
| `?m4` | move 4's line | a the wind's height · b + inland gaze · c + along the cliff edge | 2a |
| `?la` | the lantern ahead | a paper lantern · b halo only · c none, Guiding-Wind pull | 2a |
| `?gu` | gust feel | a FOV kick · b + stronger stamp · c + streaking motes | 2a |
| `?wk2` | wake at speed | a calm mirror · b long light trail | 2a |
| `?gr` | grass answer | a taller grass · b + petals/seeds · c + field-driven sheen | 2b (needs the corridor's grass) |
| `?m3g`, `?m4g` | ground density | 0 none · 1 dressing · 2 dressing + subject | 2b |
| `?fog` | move 4's far shore | a none · b sea-fog bank | 2b |

Not prototyped (already flown and approved): the steering feel, move 2's pace, the drift home, the sea wake's
strength at slow speed, the plankton's pointer stir.

---

## 5. Tasks

Each ≤ one session-hour, in order. "Measure" names the number that decides done. The gate of every code task is
`npx tsc --noEmit`, `npx vitest run --maxWorkers=2`, `npx biome check .`; the look proof if nothing may show; D47 if
something shows at a rest.

### Stage 2a: the wind everywhere, on today's ground (2 sessions)

| # | task | files | measure | done when |
|---|---|---|---|---|
| T0 | Baseline. Extend `__flightPose(move, t, {d, h})` to apply a corridor offset and return draws/triangles/materials (dev and `?gpu` only). Record every move at 8 points: draws, triangles, GPU ms, fps (laptop low, passive); the phone if plugged in. | `src/app/bench.ts` | the table itself | a "moves" row on the budget page; the session log has the table |
| T1 | Input out of `boot.ts` into `app/input.ts`, no behaviour change; G5's tilt rules. | `src/app/input.ts`, `boot.ts` | look proof; unit tests for tilt age, baseline, denial | `boot.ts` shorter; tests pass |
| T2 | Corridor as data: `Key.w`, `table.width`, the taper rule and its test, the clamp → target limit; closure out of boot. Widths of 2.2 for moves 1-2 only. | `flight.ts`, `flightPath.ts`, `wind.ts`, `boot.ts` | sideways speed never > 7 m/s with a full swing in narrowing stretches (unit) | test green; moves 1-2 fly as before (s54's `windride2.mjs` trace) |
| T3 | The wind by default in all four moves; `WIND_ON`, `?wind`, `?wm`, `WIND_STRIP` and the off branches removed. Moves 3 and 4 on today's keys. | `windField.ts`, `boot.ts`, `flight.ts`, `meadow.ts`, `sea.ts`, `scatter.ts` | programs (72 expected); D47 rests; the random-steering test over 4 moves (ground only) | all pass; a ride of the whole night |
| T4 | The track and the GPU field pass (R strength, GB gradient), pre-built in `prime.ts`; meadow and sea read one tap. | `journey/windTrack.ts`, `world/windField.ts`, `render/prime.ts`, `meadow.ts`, `sea.ts` | `__wind.ms` CPU ≤ 0.1; GPU ≤ 0.3 ms (`gpums.mjs`, field on/off at 4 move points); `coldride.mjs` 0 pipelines in moves | numbers met; wake look old/new the same at slow speed |
| T5 | Strength at speed, window ahead, bow lead by height; `?wk2` options. | `windField.ts` | frames at 4 points of move 2's open water, old/new | owner picks a or b |
| T6 | Obstacle bake (`clear.bin`, sparse, route hash) and its use in `windStep`; the clearance test over all moves with real obstacles; move 2's end widened. | `tools/journey/obstacles.ts`, new bake script, `wind.ts`, `flight.ts`, `public/world/journey/` | 50 random runs, 0 hits < 2.5 m; file ≤ 50 kB | test green; P8's tree passed clear |
| T7 | `?m3` options built and checked (route tests, durations by `vprobe.mjs`, fps at low). | `flightPath.ts` (temporary alternative keys) | durations; accel; fps | three options ready to fly |
| T8 | `?m4` options built and checked; P6's light spread over the climb. | `flightPath.ts` | as T7; the light's step per second | ready to fly |
| T9 | The lantern ahead, `leadAt`, `?la` options. | `journey/lead.ts`, `world/lanternFamily.ts` use, `boot.ts` (or `world/build.ts`) | +draws, programs 72/73 unchanged by it | ready to fly |
| T10 | Gust: `wind.gust`, FOV kick, `?gu` options. | `windField.ts`, `flight.ts` | fps while gusting at speed (laptop low) | ready to fly |
| T11 | Answers in existing programs: Dusk's lanterns, fireflies, falls spray, aurora gust. | `lanternFamily.ts`, `nightlife.ts`, `waterfall.ts`, `aurora.ts` | program count unchanged; GPU ms at the matching poses old/new; 60 s clips | each answer seen in a clip |
| T12 | The hint line at rest 0 (if Q5 yes); plankton through move 3's sea (if Q4 yes). | `overlay/flightUi.ts`, `hours.ts` or `plankton.ts` | screen reader reads the hint once; clip of move 3's sea | owner sees both |
| T13 | **Owner flight 2a:** `?m3`, `?m4`, `?la`, `?gu`, `?wk2` flown (laptop, then phone over USB); winners into source, params out. | `flightPath.ts` and the above | his picks in his words | params gone; D-number written |
| T14 | **Gate 2a:** whole night passive and steered, old vs new: per move fps, the whole `gpu-sweep.mjs`, D47 rests, phone sweep; `answers.test.ts` first version (expected to fail on moves 3-4's land: that is 2b's list). | `tools/journey/answers.test.ts` | the gates of §3 | a stop-able, whole piece: the wind in every move |

### Stage 2b: the corridor's ground, moves 3 and 4 first (3 sessions)

| # | task | files | measure | done when |
|---|---|---|---|---|
| T15 | E0: the corridor plot (top-down over the height map, ± W drawn, the rest wedges) and three references per move (`.superpowers/refs/` contact sheets and the web); `docs/handover/research/s6N-moves.md`. | `tools/journey/flightMap.py`, research note | | plot and note exist |
| T16 | Rest keep-out wedges in TS (mirror of `PROTECT`) with a test that no corridor instance falls in any rest's view. | `world/corridor.ts` | unit | test green |
| T17 | Two 4 m patches (move 3's strand and plain, move 4's heath), held at Night's and the inlet's cameras and in the bowl; `npm run world`, world tests. | `tools/world/bake_base.py` | GPU ms of each patch at its move's 8 points (eye + mirror); D47 at Night and the inlet | ≤ 0.5 ms each; rests unchanged |
| T18 | Move 3 ground: moor owner 7 (heather, tussocks), scatter in the far wave; wet strand band. `?m3g`. | `scatter.ts`, `meadow.ts`, `world/build.ts` | census + GPU ms at 8 points; `ld:` marks (Go on unchanged) | within §3's move 3 column |
| T19 | Move 3 outcrops regrouped; E5 night light (moon lift, aurora ambient). | `crags.ts`, `light.ts`/`terrain.ts` uniforms | stills old/new at 4 points | owner stills |
| T20 | Move 3 subject: the stream. Sketch (plot + one mock frame) to the owner first; build on his yes. | `world/stream.ts` (sea material) | programs unchanged; GPU ms | owner yes |
| T21 | Move 4 ground: heath owner 8, cliff-top scrub and trees, heath colour by slope. `?m4g`. | `scatter.ts`, `meadow.ts`, `dressing`/`grove` placement, `terrain.ts` | as T18 | within §3's move 4 column |
| T22 | Move 4: the fog bank (`?fog`), P1's blade checked at 8 points banked; the surf subject sketched, built on his yes. | `mist.ts`, `sea.ts` (foam) | stills; dark-surface metric (plan E6) | owner picks |
| T23 | Move 1: flower drifts on the seaward face, shrubs, boulders; the 3× route meadow cost re-checked. | `scatter.ts`, `build.ts` | census + fps move 1 | no fps loss > 2 |
| T24 | Move 2: the stack passed close; birds lifting from the track. | `build.ts` (stack instance), `life.ts` | census; clip | owner clip |
| T25 | `?gr` options (taller corridor grass, petals/seeds from the track, field sheen); owner picks. | `life.ts`, `meadow.ts` | clips at `?tier=low` | his pick in source |
| T26 | `answers.test.ts` green over all moves (passive, centre, edges); E6's dark-surface metric per move, old/new. | tests, `.superpowers` script | both metrics | 0 empty 3 s windows; metric not worse |
| T27 | **Gate 2b and the owner:** per move old-top/new-bottom at 4 points + a ride, the whole sweep laptop, the phone, D47, load (5 fresh visits alternating), programs; all temporary params gone (list checked by grep); comments in touched files rewritten (C9); budget page numbers. | docs | §3's gates | the owner flies the whole night: his words in DECISIONS |

### Sessions

The road says 3. **I estimate 5: 2 for 2a, 3 for 2b,** and 6-7 at the stages' track record (D95: ~1.4×). Why more
than 3: Stage 0 built steering for two moves only; moves 3 and 4 are built for a high camera and need new lines and
clearance; the GPU field and the obstacle bake are new systems; and plan E alone was costed at two sessions before
the wind made the ground matter more. The split gives a stop point: after 2a the piece is "the wind" in every move,
whole, on today's ground (north star §7: every gate leaves a whole piece).

---

## 6. Owner questions (one message, each with a default)

1. **The wind for everyone.** Make the wind the default for every visitor in all four moves (the `?wind` flag goes;
   Go on still carries anyone who does not steer)? *Default: yes.*
2. **Two halves, about five sessions.** Split Stage 2 into 2a (the wind in every move on today's ground; you fly the
   whole night) and 2b (the ground, moves 3 and 4 first, then 1 and 2), about five sessions rather than three?
   *Default: yes.*
3. **Your lantern ahead.** Shown to every visitor (the wind lifts it from Golden's sand at the first Go on), or only
   after you claim it at Golden? *Default: every visitor; claiming still makes it warmer, as today.*
4. **Plankton beyond Blue hour.** Today they live only around Blue hour. Let them light under your pointer over all
   of move 3's night sea, fading at the shore? *Default: yes.*
5. **A hint line.** At the first rest, one line, "move to steer · hold to gust", that fades on your first move and
   never shows again in the visit (you chose icons only in D85)? *Default: yes.*
6. **One more GPU program.** The wake on the GPU costs one program (72 → 73; the proposal was ≤ 70). Accept it?
   *Default: yes; Stage 2 adds no other program, and the stream is cut before it adds one.*

---

## 7. Risks, and what to cut if a gate fails

| risk | sign | first response | cut (in this order) |
|---|---|---|---|
| The laptop's GPU at low (north star §7) | a move's 5 s window < 30 fps p50, or median down > 2 fps | measure which part (on/off at the pose) | thin the answers at low: grass and water first, petals and fireflies last; then corridor density at low (route owners 0.4 → 0.25); then drop the patches at low (8 m ground); **never the steering** |
| The field pass fights r186's render contexts | pipelines made in moves; a wrong-camera picture in the mirror | pre-build in `prime.ts` in the drawn context (s54's finding) | the time-stamp CPU field (2.5 fallback) |
| Moves 3 and 4 fight the steering (U-turn after the arch, the falls' face) | the owner feels forced again (D90) | narrower W and longer ease there, so the wind lets go where the line must turn | rails (W = 0) through those stretches only |
| Low flight shows more of P1's blade (flat dark land edge-on) | the blade in frames of moves 1 and 4 | the fog bank (T22) | reshape the far shore (`coast.py`, re-bake): its own task, only on his word |
| Patches shift placements near Night's bowl or the inlet | D47 differences at rests 3 or 4 | hold radius around cameras and the bowl | shrink the patch box away from the rest |
| Corridor content enters a rest's approved frame | D47 | the wedge test (T16) | remove that cluster |
| The phone's cascades grow | phone step-downs | check nothing new casts (eye-only layer) | thin the phone's corridor density |
| Load slows (scatter, patches) | Go on median > baseline + 0.5 s | move the work later in the far wave | scatter move 3/4 ground on the first Go on |
| The grass still does not read on low (D91) | owner: "not sure" again | petals and seeds carry the answer | keep the bend, drop the sheen |
| Scope | 2a not closed in 2 sessions | carry 2a's leftovers before starting 2b | 2b's subjects (stream, surf, stack) go last and may drop |

---

## 8. Not checked (said plainly)

- No browser run: no fps, draws, GPU ms or triangles for any move today; moves 3 and 4 never flown with the wind;
  durations and heights for them are estimates from the keys and the wind's rules.
- The ground under the moves was read from the 8 m height grid only (no patches, no meshes); "the strand", "the
  plain" and "the heath" are read from heights and old shots, not from a fresh look.
- Whether three r186 builds an extra render-target pass in the right context (2.5's risk).
- Whether half-float render targets are available on the owner's Brave on the phone over WebGL2 (it uses WebGPU,
  where they are core).
- The phone in any Stage 2 sense (the last phone ride was s55).
- The cited talks and examples were not re-opened this session.
