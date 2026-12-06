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
small halo. s49 took all four (order: clouds at every rest, then moon, seam, band).

## Next (exact)

Commits on `s50`: 7641cd7, b1b6418 (not merged; s49's sky is 32763fa on `s49`).

My verdict, full-size, rounded down: move 3 ~40 → ~55 % (aurora ahead and mirrored in the sea, outcrops on the plain;
still a long dark stretch at 400 m/s); R3 ~70 → ~72 % (softer spray, framed lanterns: small steps on an approved
scene); move 4 ~55 → ~58 % (no panel ends; the seam and the horizon band are s49's); R4 ~60 → ~63 % (the lace; the
sunrise itself waits on s49's sun and clouds).

1. Owner: look at `.superpowers/s50/show/*-old-top-new-bottom.jpg`; `?s50=0` for R3's falls and lanterns as before.
2. After the merge with s49: R4 with s49's sun (`?srsun=core,bloom,lobe`, now 6,0.8,0.5), send it numbers; re-shoot
   all five rests and four moves (D47).
3. Remove `?s50` once the owner picks.
4. Open: R3's rim trees are flat black cut-outs against the aurora; the plain's ground texture smears at speed.
