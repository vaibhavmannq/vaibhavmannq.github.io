# s50 — 2026-12-06: four scenes, session 4 of 5 (the falls, the inlet, moves 3 and 4, their sound)

Vision session 4 (D79/D80), run **at the same time as s49** (scenes 1–2, every rest's clouds) on one laptop, by the
board at `.superpowers/coord/BOARD.md`. Worktree `.claude/worktrees/s50`, branch `s50`, dev server :5192. Inline, no
subagents. Shots: `.superpowers/s50/` (`before/` is aa9786f; tool `shots.mjs`, 1920×1080, held frames).

## What I found at full size (before)

- **Move 3 (Blue hour → Night):** ~60 % of its frames a dark empty plain; **no aurora until the rest** (owner D81 #4):
  every curtain of Night's corona hangs in the north, behind a crossing that flies ~147° to the crater.
- **R3 (the falls):** the spray at the foot read as cotton balls with outlines; the sheet a straight-sided column; the
  two project lanterns blown-out cream boxes (no frame, no gradient).
- **Move 4 (Night → inlet):** the curtains, seen from above the bowl, end in straight vertical cuts (panels); a vertical
  pink/navy seam in the dawn sky; a curved dark band at the sea's horizon (world's edge).
- **R4 (the inlet at sunrise):** the swash lace still rows of hard white specks across the foreground; the sky one even
  lavender, the sun (in frame, top right) a tiny white dot.
- **Sound:** move 4 crosses Before dawn's light, whose bed was still **the removed cave's loop at full**; the crossings
  (up to 400 m/s, 60 m up) were silent.

## Done (mine)

| What | Where |
|---|---|
| Two aurora curtains in the south-east and south (a corona display fills the sky; owner aurora 2, 4, 8), ahead of move 3; Night's own frame (yaw −19°, 20 mm) never shows them (unit-tested) | `src/world/corona.ts` `CURTAINS`, `SOUTH_FROM` |
| Curtain ends fade over 18 % of their length on an eased curve and their rays shorten there (no more panels) | `src/world/aurora.ts` `edge`, `endRays` |
| Falls: the spray puffs' edges softer and their light raised so the skirt stays the brightest white; the sheet frays more toward the foot | `src/world/waterfall.ts` (`S50_LOOK`) |
| Project lanterns: thin dark corner posts and a foot rail, the candle's level brightest, the top dimmer (no clipping) | `src/world/projectLanterns.ts` (`S50_LOOK`) |
| Sunrise lace: in Sunrise's light the threads widen into soft faint clots (Golden untouched); s49's OK, lines 497–528 only | `src/world/sea.ts` |
| Sound: Before dawn's bed = night air thinning, a breeze, the first birds; the cave loop dropped (its file no longer fetched) | `src/sound/mixer.ts` `BED`, `LOOPS`; `engine.ts` `TRIM` |
| Basalt outcrops on move 3's plateau: 48 clusters of column stumps 22–150 m either side of the crossing's line, none near the bowl's rim or in the sea; the shared rock material, one draw, shown at Night and its moves (Night's frame unchanged) | `src/world/crags.ts` `plateauOutcrops`; `boot.ts` +2 lines (claimed on the board) |
| Sound: an air rush on the wind loop by the camera's own speed (none under 30 m/s, +0.4 from 300 m/s), from successive eye positions (a jump is not flight) | `src/sound/mixer.ts` `rush`, `engine.ts` `eye()` |

`?s50=0` (temporary) shows R3's falls and lanterns as before, for the owner's A/B.

## Asked of s49 (its files)

R4's sun disc, glow and warm cloud light; move 4's sky seam; the horizon band; Night's moon as a thin crescent with a
small halo. s49 took all four and did them (32763fa, 68e87e0). **I merged s49 68e87e0 into s50 (fde6426)** to judge my
scenes with its sky: the crescent reads, the move-4 seam is gone, late move 4 has a warm gold horizon; the horizon band
is lighter, not gone. `?srsun` (Sunrise's sun) barely changes anything from 6,0.8,0.5 to 16,2.6,1.3: the grade washes
it out; told s49 (10,1.6,0.9 if it wants a number). After the merge the R4 lace showed dotted bands again at some
swash phases: the front line and the meniscus, thin bands of depth on rippled sand; they now fade in Sunrise's light
too (152032a; five phases shot, `.superpowers/s50/m2/phases.jpg`).

## The merge (s50 finished second, so it merged, per the board)

`s50` holds every s49 commit (merges fde6426, 2f76534, 7128c94 = s49 f7545b0). Unit 658/658, typecheck clean. D47:
all five rests and four held frames per move of the merged build at 1920×1080 (`.superpowers/s50/d47/move1-4.jpg`):
nothing broken, the light runs evenly, both sessions' changes sit together. `world` fast-forwarded to `s50` in the main
checkout; **not pushed, /coast/ not redeployed** (owner's word first). Also `?rush=0` (953ab63): the air rush off, for
the owner's ear.

## Next (exact)

My verdict, full-size, rounded down: move 3 ~40 → ~55 % (aurora ahead and mirrored in the sea, outcrops on the plain;
still a long dark stretch at 400 m/s); R3 ~70 → ~72 % (softer spray, framed lanterns: small steps on an approved
scene); move 4 ~55 → ~58 % (no panel ends; the seam gone, the horizon band lighter); R4 ~60 → ~64 % (the lace gone;
s49's warmer sky and cells help a little; the sun is still a pale bloom, not a sunrise).

1. Owner: the four images in `.superpowers/s50/show/` (old top, new bottom); `?s50=0` (R3's falls and lanterns as
   before); ride with sound, default vs `?rush=0`: keep the air rush, moves 3–4 only, half as loud, or remove. Then
   push `world` and redeploy /coast/ on his word (memory: coast-live-deploy).
2. Remove `?s50` and `?rush` once he picks (s49's `?ccv`, `?hs`, `?ssr`, `?srsun` likewise).
3. Session 5 (speed, alone): s49's sheet and sun road first (`?hs=0`, `?ssr=1,1,0,0`); then move 1's ~30 fps and
   move 2's ~2.5 fps (s48). My additions cost little (outcrops one draw, ~7k vertices; two more aurora curtains on the
   same draw), unmeasured.
4. Open looks: the sunrise sun (Sunrise's grade washes any bloom out; `srsun` is not the lever); R3's rim trees flat
   black cut-outs; the plain's ground smears at speed; move 4's dark stretch between the aurora and the dawn.
5. `tools/world/manifest.ts` fails on HEAD (no stop rule for `clouds/*.bin`; s49 found it).
