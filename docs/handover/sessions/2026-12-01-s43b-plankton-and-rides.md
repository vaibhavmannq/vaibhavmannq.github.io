# Session s43b · 2026-12-01 · Blue hour's plankton found (a three.js shader trap), the same trap fixed world-wide; the rides

Opus 5.5, main account, inline on `world`, no subagents (D63). Owner's brief: the plankton bug first (s42 log "Second
round"), then finish the rides (finish plan §2 s43), each piece closed with §6 and pushed; "run all night" if he says
so. Mid-session he left for 1–2 h: "continue work and don't stop". Working files `.superpowers/w100/s43b/`. Old build:
`../wt-head` at 404e3a0 (the session's start) on :4187; new on :4191 (and :4181, the owner's).

## Piece 1: the plankton (R283)

### What was wrong
Not the GPU, not the instance count, not the hash. **A three.js r186 TSL code-generation trap:** a node used in more
than one place is kept in a shader variable, assigned where it is first built. In plankton.ts the spark's position
`at` and `isFeet` were first needed inside the ring sparks' branch (`select(isRing, ringB, …)`); the fragment shader
assigned them only there, and the other branches (waterline, flats, stirs) read them unassigned: `at` = (0, 0),
`isFeet` = false. Every non-ring spark got brightness 0 in the fragment stage, while the vertex stage (which builds
`at` first, at the top) drew its quad at full size: black quads, added to the water. Found by:
1. a debug spiral and "everything at brightness 1, coloured by kind": all kinds drew where they should (s42/s43's
   "none drawn at hand-placed points" was a wrong test);
2. brightness split into its terms, each fed to the colour with a forced hue: every term was fine alone, the nested
   `select` as a whole read 0 in the fragment stage;
3. `?pkv=0` vs a varying: with the brightness passed as a varying, the sparks showed;
4. the WGSL (`renderer.debug.getShaderAsync` on the dev server, `.superpowers/w100/s43b/wgsl.mjs`): `nodeVar12` (`at`)
   and `nodeVar13` (`isFeet`) assigned inside `if (nodeVar8)` (the ring) and read in its `else`.

### Fix and look
- Brightness and hue go to the fragment stage as varyings (worked out once per spark in the vertex stage; the
  fragment shader is now ~5 lines). The waterline flares, the flats and the pointer's stir bursts all show for the
  first time since M4.
- The flats redesigned against the render's near water (a field of small cyan points): each breathes on its own
  4–9 s clock between 0.3 and 0.9 with the rare flash on top (was a 0.25 s flash every 6–20 s: lit ~2 % of the time),
  cyan, 5–8 px and 0.55 as tall as wide (they lie on the water), 5 000 of them (was 1 600), 2 600 on a 16 m tile round
  the eye so the water 2–8 m out holds them (from Blue hour's 0.4 m eye the 40 m tile's sparks crowd into the horizon).
  Low draws fewer far flats (the tier's grass share: 3 560). **`?pkf=old`** the flats before (with the fix).
- Speed at Blue hour, low (best of five, alternating, 0.75 GB free): 13.9 → 14.9 ms with all 5 000; with the tier trim
  12.6 → 12.7 ms (level).

## Piece 1b: the same trap everywhere (R283)
The side note was right that other parts could share it, so every shader was checked, not eyeballed:
`.superpowers/w100/s43b/dumpall.mjs` dumps the WGSL of every part's materials (114 at Golden, 118 at Before dawn with
the cave set) and `unassigned.py` flags any `nodeVarN` read where no assignment reaches it on every path (tested on the
bug's shape). Before: hits in the sky, the cloud cards, the shared rock material (arch, stacks, cliffs, bowl, crags,
pebbles), terrain/ridge and dressing. After: **0 in all 118.** The post pass (grade, bloom, near blur) checked by
reading: nothing shared across its branches. Grass, grove, life, fireflies, lanterns were clean.

What the hits were, and what they did on screen:
- **sky.ts `sunFlat`** (the sun's compass bearing), first built inside Sunset's violet branch: at every other hour the
  other branches read a zero vector. Golden's gold glow on the clouds' 2nd–5th reads, Before dawn's pale lobe toward
  the coming sun, Sunrise's "toward the sun" (a flat 0.27) never pointed at the sun.
- **sky.ts hues** (`VIOLET_HUE` and the others written `vec3(…).div(lum)`): first built in one hour's branch, black in
  the others. **Sunset's cloud tops were mixed toward black instead of violet** (the muddy taupe).
- **cloudCards.ts `sunFlat`**, first built in Before dawn's branch: **First light's rose side and Sunrise's warm side
  on the clouds never aimed at the sun.**
- **baked.ts `far`** (one texel past NEAR_TAPS m): built in the coarse map's branch; the fine map and the second
  hour's reads took four taps everywhere. Speed only.
Fix: hues are literal `vec3`s (`unitHue`, `hueOver`), `sunFlat`/`glowHue`/`far` are factories built afresh in each
branch. Comments at each say why.

Look, nine stops at high, before (404e3a0) vs after (`sky-before/`, `sky-after/`, `ba-*.png`):
- **First light: rose clouds on the sun's side now show** (the render's pink left sky; before, grey). The biggest
  change, toward the render.
- **Sunset: the cloud tops are clean violet** where they were a muddy taupe (s34's violet high sky as written; the
  render's violet overhead). The owner called the old Sunset "perfect": his A/B is :4187 (old) vs :4181 (new).
- Golden, Sunrise, Before dawn: small. Dusk, Blue hour, Night, Midnight: within motion noise.

### Checks (§6)
- [x] Blue hour five views high and low at 1920 (`fin-high/`, `fin-low/`); a pointer stir (`stir.png`).
- [x] Nine stops old/new at high (above).
- [x] Whole-night low sweep, old 404e3a0 → new (best of 3): Golden 13.4 → 12.8, Sunset 15.8 → 15.8, Dusk 13.3 → 13.5,
  Blue hour 11.0 → 11.9, Night 18.2 → 21.4, Midnight 14.5 → 15.2, Before dawn 9.7 → 10.3, First light 11.8 → 12.5,
  Sunrise 15.6 → 15.4. Night and Midnight re-measured alone (best of 5): 21.4 → 21.3, 14.9 → 14.9 (the sweep's old
  Night 18.2 was one lucky run; its three were 18.2/18.7/21.6). Everything within the laptop's noise (0.75 GB free all
  session: memory compression at 2 GB).
- [x] Cold rides III → IV → V (QUIET_COLD, low): 0 late pipelines old and new; frames > 50 ms noisy both ways (old
  17/15, new 2/38).
- [ ] Phone: not plugged in.
- [x] vitest 608/608 (twice). `world:test` not run: no world asset changed.

### My % (brutal, full size, against the render)
- **Blue hour ~66** (was ~62): straight ~72, the near water now holds the render's scatter; still the slab-like tall
  stack, the beaded boulders, pale-rimmed clouds in places; at low the sparks are faint.
- **First light ~72** (was ~68): the rose sky toward the sun is the render's; its pink is more salmon and patchier than
  the render's soft wash, and the water's reflection of it is faint.
- Sunset: unchanged ~62 by my eye at this size (cleaner violet, no new flaws).

### For the owner
- Blue hour: `/#bluehour` (move the pointer over the near water: the stir bursts work now); `/?pkf=old#bluehour` the
  flats before.
- Sunset and First light changed by a bug fix, not a new look: old on http://localhost:4187, new on :4181.

## Piece 2: the dead stretches (R284)

Measured first on the current build (the edges in `.superpowers/w100/edges.json` were from s28's paths;
`ride-frames.mjs` re-run at low, 48 frames a ride): III → IV had none left (s43's gaze), IV → V 5.6 s, V → VI 5.9 s,
VI → VII 2.5 s. A top-down map of the paths over the heights (`.superpowers/w100/s43b/map.png`) showed why: IV → V
crossed ~1.3 km of open sea at 160–240 m, V → VI and VI → VII glided at 400 m over a dark moor.

Built (old rides for the owner's A/B: **`?fp=old`**, which loads `flightPaths-s43.json` and drops the per-ride
settings below):
- **IV → V skims the sea toward the moon.** After the arch turn it drops to ~20 m over the open sea (Night's moon at
  bearing 140°, the leg 149°: dead ahead), the coast and surf line growing, then climbs over the cliff (25–31 m) into
  the crater as before. **Its light turns within [0.04, 0.5] of the ride** (timeline.ts `LIGHT_SPAN`; every other ride
  turns across all of it): a hand-over between two lights shows no road while the key swings, so with the light turning
  across the whole ride the moon's reflection only came at the very end. Longest dead 5.6 → 3.7 s; the last ~4 s of
  dark sea is t 0.3–0.45, before the moon is up.
- **VI → VII crosses the moor ~50 m up** (off the ridge down its flank, ground 25–72 m) toward the dawn coast, the stacks
  and arch out on the sea, instead of a 403 m glide through haze. Dead 2.5 → 1.0–2.2 s (two runs; frames sit near the
  0.03 edge line). Its new path reversed at the cave's mouth while the hand-over was half done (505 °/s): the hand-over
  now ends 0.15 early on this ride (camera.ts `HAND_EARLY`), so the gaze is already on the stop's view: 94 °/s (old 207).
- **V → VI: not fixed.** Tried over the moor and up the ridge's face, one steady climb, and a cruise at the ridge top's
  height over Midnight's cloud deck: seen from below or level, Midnight's ridge reads as a flat-topped box or a smeared
  wedge, worse than the dark glide; and the deck fades out over 700 m toward its east edge (x 380), right under this
  ride. Kept the 412 m glide with the gaze near the horizon (camera.ts `PITCH_FLOOR` −3°: stars, the land's edge, the
  ridge from above) instead of on dark slopes. Still 5.9 s dead at low, where the stars drop out.
- tools: the journey report now prints where each ride's gaze is fastest (motion.ts `maxAt`).

### Checks (§6)
- [x] Frames at 1920, high: `fin-rides/` (new) and `fin-rides-old/`; sheets `fp1`–`fp5` for the tries.
- [x] Journey report and edges on the final build (`edges2/`): dead IV → V 3.7 s, V → VI 5.9, VI → VII 2.2; gaze max
  IV → V 180, V → VI 234, VI → VII 94 °/s.
- [x] Ride pacing at low, old 404e3a0 → new (`pace-old/`, `edges2/pace-low.json`): IV → V p95 16.9 → 16.8 ms, > 50 ms
  1 → 1; VI → VII p95 33.2 → 17.3, > 50 ms 8 → 1; the unchanged rides within their usual noise.
- [x] Cold rides IV → V → VI → VII (QUIET_COLD, low): the same 2 late pipelines on V → VI in both builds (older than
  this session), none elsewhere.
- [x] vitest 608/608 (aurora.test's two sample points moved into IV → V's new light span; what they assert is kept).
- [ ] Phone: not plugged in. No stop's look changed, so no sweep.

### My % (brutal, full size)
- IV → V ~70 (the moonlit run: moon, stars, surf line; the reflection a soft disc where a calm sea shows a column of
  glints, the hills bare and smooth). VI → VII ~66 (dawn sky over the coast and stacks; a bare dark moor below).
- V → VI ~45: the dead stretch stays.

### Carry (V → VI and the rest)
- V → VI needs world work, not a camera: Midnight's ridge given rock faces and a broken top (it reads as a box from
  any side), or the deck carried east under the ride (changes Midnight's approved view, D65: the owner's call), or
  something near the lens on the glide (the plan's passages).
- IV → V t 0.3–0.45: dark sea before the moon is up; the moon's reflection a disc.
- The bends at speed: done below (Piece 3); what is left is listed there.

## Piece 3: the bends at speed (R285)
A probe (yaw and pitch rates per sample) put the peaks in two real turns, not in the gaze's smoothing: IV → V turns
~110° in under a second at ~240 m/s after the arch (t 0.27–0.33), V → VI swings ~125° east over the falls' lip (t
0.21–0.34) while its first hand-over is at its fastest. A wider gaze window barely helped (180 → 167; wide windows broke
V → VI); rounding V → VI's corner with evenly spaced points did not either (reverted, the approved path past the bowl's
walls kept).
- **The rides slow through those bends** (camera.ts `SLOW_AT`, `flightProgress`; Amendment 1 §7 "slow at the
  reveals"): the speed curve dips by up to half around the bend (1 − depth·(1−x²)³, smooth at its edges), renormalised
  so the ride's length and time are unchanged; the rest of those rides ~5 % faster at the top. IV → V at t 0.3 ± 0.08
  (depth 0.5), V → VI at t 0.27 ± 0.1 (0.55). `?fp=old` without.
- Gaze max: IV → V 180 → 130 °/s, V → VI 234 → 158 °/s (old paths 191 / 234). No speed steps; jerk p95 IV → V
  3 875 → 5 957 (under III → IV's band). Unit test `tests/unit/flightProgress.test.ts`.
- Pacing at low: inconclusive under 0.75 GB free. Four runs: frames over 100 ms appeared on V → VI with the old rides
  on the new build (333 ms) and with the new (333, 167), and on unchanged rides in the old build (IV → V 166, VI → VII
  150 × 19). No change of the rides adds work to a frame (same parts, same shaders); to re-measure with memory free.
- Still above the plan's line: 130–160 °/s at those two turns; the next lever is wider turns (the arch's turn is boxed
  in by the broken block south of the arch) or a later first hand-over on V → VI.

## Piece 3b: IV → V's moon sooner
- Its light now turns within [0.03, 0.38] (was [0.04, 0.5]): the moon is up from t 0.35 and its reflection leads from
  t 0.4 (was 0.5). Dead by the measure unchanged (3.7 s: the remaining dead frames are the descent at t ~0.3).
- Tried and dropped: a pitch floor (−5°) to keep the moon in frame while descending: the frame centre turned to dark
  sky and the measure went 3.7 → 6.2 s (`edges3/`), though the frames looked better to me. The measure was calibrated by
  eye (R209); not overruled from stills. The moon is cut at the frame top for ~0.5 s at t 0.4–0.45.
- aurora.test sample points moved with the span. vitest 611/611.

## The owner's test and calls (D68)
- Old Sunset kept (R286): the cloud cards' reads other than the zenith's take the high sky toward black (`colorAt(dir,
  true)`, sky.ts `makeVioletFn(darkTops)`), which is exactly what the bug did (the old shader built the zenith read first,
  the only one that kept its violet). Checked against :4187 at the same view: cloud region colour means equal (130/79/89),
  difference 4.4 against a motion floor of 3.5. `?scv=1` the true violet.
- First light's rose clouds kept. Blue hour's sound: `{ cove-lap 0.5, open-sea 0.18, night-air 0.25 }` (was open-sea 1).
- Plankton flats 1 800, half on the near tile (`?pkn=1000|3000` to compare; `dens-sheet.png`).
- IV → V: the level gaze back (PITCH_FLOOR −5°), the moon in frame as it drops to the sea (looks over the number).
- Next, his ask: the best-looking clouds, performance ignored, then discuss.

## The new goal and the volumetric clouds (D69, R287)
- The owner: the clouds "look like water painted blobs"; "first provide me the best look you can create - like 100%
  without any care for performance"; then "don't limit yourself just to the clouds, make all scenes and trip 100% and
  show the result first". Plan: `docs/superpowers/plans/2026-12-01-looks-100.md`.
- Built behind `?sky=vol` (`src/world/volClouds.ts`, noise from `tools/world/cloud_noise.py`). Found on the way: a plain
  texture sample inside the march's branches is not allowed in WGSL (it drew nothing; reads use an explicit level);
  the shaped noise sits at 0.63–0.96, so cover cuts it between 0.96 and 0.80 (a gentler cut was a uniform overcast);
  a narrow density edge left a bright shell (neon outlines): now a wide soft edge, lighter self-shadow, stronger
  multiple scattering, moonlight at 0.22 of the key. Shots `.superpowers/w100/s43b/vol1`–`vol7`.
- State: Golden reads as real cumulus with soft gold edges and rays through the gaps. Not judged yet at the other hours;
  the aurora draws over the clouds; nothing tuned per hour beyond cover.
