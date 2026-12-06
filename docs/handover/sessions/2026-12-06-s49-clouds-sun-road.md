# s49 — 2026-12-06: Coast vision session 3 of 5 (clouds at every rest, Sunset's sun road, s50's sky asks)

Run beside s50 (vision session 4) on this laptop: worktree `.claude/worktrees/s49`, branch `s49`, dev server :5191,
shared board `.superpowers/coord/BOARD.md`, one test Chrome by `browser.lock`. Inline, no subagents. No owner decisions
this session (no new D-number). **Looks only: no speed was measured (board rule while two sessions run).**

## Done (commits on s49)

| Commit | What |
|---|---|
| 32763fa | **The sky's clouds at every rest (D80, "cloud need improvement").** The volumetric clouds' thin high sheet alone over the cloud cards (`volClouds.ts` high-only mode: no low ray march, `weather.bin` only, 1 MB), on by default, `?hs=0` the old sky. Per-hour sheet settings (`SHEET`: cover, cells or streaks, light, sky light, density) and the cards thinned where the sheet carries the sky (`skyClouds.ts HS_CARDS`: Sunset 0.6, Dusk 0.8, Blue hour 0.4, Sunrise 0.6). Night, Midnight, Before dawn, First light: no sheet; it fades out over the first ~fifth of move 3 and dims as it thins (it had lit gold-white on the dark sky halfway to Night), and comes in over move 4's last third. Sunrise (s50's ask): a warm bloom drawn after the sheet, a peach lobe toward the sun, the cards opened round the sun (`?srsun=core,bloom,lobe`). `?ccv=` scales every hour's card cover (tuning). |
| 68e87e0 | **s50's asks 3–5.** The moon's halo 4 → 1.8 radii, weaker for a thin crescent (read as a full moon in move 3). Move 4's sky seam: baked into `public/world/sky/beforedawn-clear.jpg` (a hard edge on its glow, a clear_sky.py artifact), blurred along the horizon with wrap; the original is in git history and `.superpowers/s49/beforedawn-clear.orig.jpg`; its manifest entry updated by hand (**`tools/world/manifest.ts` fails on HEAD: "no stop rule for clouds/detail.bin"**, pre-existing). Sunrise's haze also beyond ~2.5 km in every direction (boot.ts fog `far`; the far plain read as a dark band in move 4's descent). |
| 5f6a20c | **Scene 1, light on water: Sunset's sun road.** `sea.ts`, Sunset's weight only (`sunsetLook`): far road ×6.5, lobe narrowed (power ÷ 0.45), a 12 m facet, and a noise long across the sun's bearing / short along it that breaks the far road into dashes, as the render's road. `?ssr=gain,width,far,dashes` (`?ssr=1,1,0,0` before). Sunrise's sheet as cells, not streaks (s50: "ripples in the sky"). |

Shared files touched (announced on the board first): `src/app/boot.ts` (the volNoise block, the fog `far` line),
`public/world/sky/beforedawn-clear.jpg`, `public/world/manifest.json` (one entry). s50 merged s49 up to 5f6a20c into
s50 (clean).

Checks: unit 656/656, typecheck clean, Biome format on the changed files (old lint warnings in cloudCards.ts untouched).
Whole-world (D47): all five rests at 1920×1080 and five held frames per move, old vs new
(`.superpowers/s49/cmp-new1.jpg`, `mv/sheet12.jpg`, `mv/sheet34.jpg`, `mv5/sheet.jpg`). Night's rest unchanged.

Tools (all take RIDE_URL, default :5191): `.superpowers/s49/rests.mjs` (full-size rests with extra params),
`moves.mjs` (held frames along moves, old/new queries), `frame.mjs` (one held frame per query), `lock.sh` (waits for
s50's lock line, takes ours, runs, stops Chrome, releases), `shaderr.mjs` (prints the full WGSL error).

## My verdict (full size, vs the renders, rounded down)

- **Sunset ~70 % (was ~60).** The dappled altocumulus lit gold toward the sun and violet away is the render's sky;
  the road now glitters in dashes under the sun with the stacks' reflections in it. Weak: the road spreads wider than
  the render's column; the remaining cards still look painted (puddle-like lit patches); the meadow reads murky brown.
- **Blue hour ~66 % (was ~62).** The render's mackerel sky (violet cores, pink lit edges). The glow in the arch was
  tried brighter (`?bglow=12,5,0.16,1,0,1`, `10,6,0.2,0.9,0,1`): small gain, risks s36's "white sheet"; left as is.
  The camera is unchanged (composition carry below).
- **Golden: unchanged on purpose** (owner: "beautiful and amazing"); a light cell sheet only.
- **Sunrise (s50's scene): a modest step.** Cells instead of a flat lilac lid, a soft sun bloom; the grade washes
  colour out, so the sun is not a gold disc (s50 agreed `?srsun` is not the lever).

## Learned

- A tuning constant named like one already in sky.ts (`SRS`) compiled to `null` in WGSL; `shaderr.mjs` finds such
  errors in one run.
- The cards draw over the dome, so a dome layer shows only in their gaps: the sheet works because the cards are thinned.
- The sea's mirror sometimes is not built 10–14 s after a test load (flat brown sea); present at 30 s with and without
  the sheet. Test waits ≥ 18 s; the owner's ride should confirm the first view waits for it (D42).

## Carry (not done this session)

1. **Speed (session 5, first thing): the high sheet (per sky pixel and again in the mirror) and Sunset's road are
   unmeasured.** A/B `?hs=0`, `?ssr=1,1,0,0`. Move 1 is already ~30 fps here.
2. Scene 2's composition (the camera framing at the arch) not touched; the shared `scenes.ts`/`flightPath.ts`.
3. Move 1's climb past the inlet's cliff and move 2's dark drop: not worked (the held frames show no fault at five
   samples per move; needs a ride).
4. Sound for scenes 1–2: not touched. s50 added an air rush on the wind loop by camera speed (moves 1–2 hear it; the
   owner is deciding, `?rush=0` on s50).
5. Sunset: the remaining cards' painted look; the road's width toward a column; the meadow's murk.
6. `tools/world/manifest.ts` fails on HEAD (no stop rule for `clouds/*.bin`).
7. Remove `?ccv=` once the owner has picked.

## Next (exact)

Owner: ride :5191 (or the merged build): Sunset and Blue hour with `?hs=0` vs default and `?ssr=1,1,0,0` vs default;
keep or drop each. Then the merge per the board (the second session to finish merges s49 then s50).
