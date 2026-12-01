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

## Piece 2: the rides
(below, as it goes)
