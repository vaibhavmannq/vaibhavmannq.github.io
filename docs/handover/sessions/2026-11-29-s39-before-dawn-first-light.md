# Session s39 · 2026-11-29 · VII · Before dawn and VIII · First light

Opus 5.5, main account, inline on `world` (main checkout), no subagents (D63). Plan:
`docs/superpowers/plans/2026-11-29-phase3-finish.md` §3 VII/VIII ("audit both first"). Ledger R278. Working files
`.superpowers/w100/s39/` (`a0/` the audit, `p1/`–`p11/` the steps, `fin/` the final views, `nine/`, `gab/`, `ab/` the
sweep). Old build: `../wt-head` at 4013423 (the session's start) on :4187; new on :4191.

## Audit (before anything was built; full size, high, against the renders)
- **Before dawn ~33 %** (straight ~38, left ~30, right ~32, up ~35, down ~28). The plan expected ~55–65. Flaws: no sea in
  the mouth (a pale haze from the lip to the sky); the colonnade like stage curtains (strong stripes, ruled joints);
  the roof a soft mauve smear; flat-shaded paper stones; the pool a flat pale blob; vines as even bead chains along the
  whole rim; a few cyan specks for fungi; the inside lit evenly, wall to wall.
- **First light ~37 %** (straight ~42, left ~35, right ~35, up ~45, down ~30). Flaws: a grey-lilac overcast where the
  render has rose clouds left and silver right; the mist a glowing white bar that paled the reflection; the left
  horizon empty (the render: two stacks and a reef); dry beige sand with ink-blot pebbles (the render: wet, rippled,
  blue-grey sand that mirrors the sky).

## Found
- **The cave is 35 m up the cliff** (floor 34.9 m): from inside, the lip hides the near sea, so the render's near water
  can never show without moving the cave (coast.py + every bake). Not done; the far strip is made to read as sea
  instead (dark bank above it, dark haze). This caps Before dawn's straight view.
- The headland's own stacks stand behind First light's left cliff, so showing the headland pack there shows nothing.
- `|noise|` crack lines read as cartoon squiggles on the cave rock (s09's lesson, seen again); pits and tone lumps do not.

## Done (each on by default, with its switch)
1. **Dawn clouds** (`cloudCards.ts` branch, uniforms `dawnBank`/`dawnRose` through hours → light; `?dcl=0` all off):
   Before dawn a dark blue-violet bank low (denser), the higher clouds lit with more contrast; First light rose toward
   the sun's side, silver away.
2. **Before dawn's sky** (`sky.ts dawnBandFn`, dome and haze rows only, §4.6): a dark band 0–7° over the horizon (the far
   sea mirrors and fogs into it), the sky above lifted and a pale lobe toward the coming sun; card cover 0.78 → 0.6.
3. **The cave** (`cave.ts`, `?cv=old`): calmer columns (tone 0.88–1.12, facets ±16 %, faint joints and grooves); rock
   grain per pixel (two noise reads: tone lumps and pits, no lines); a steeper falloff from the mouth (form factor^0.85,
   gain ×1.55: the walls at the mouth as bright as before, the deep walls darker); a larger pool (2.8 m) with a cloudy
   sky in it; a wetter floor; fungi larger and brighter, and new clusters where the walls meet the floor
   (`caveFloor.ts`).
4. **Stones** (`caveFloor.ts`): smooth lumpy domes (12 × 4, shared vertices) in place of 6 × 3 flat faces.
5. **Vines** (`vines.ts`, `?vn=old`): 90 strands in two curtains at the mouth's upper corners, leafy at the rim, larger
   leaves.
6. **First light's mist** 1 → 0.3 (`hours.ts`, `?fm=1` the old): a thin band at the headland's foot, the reflection dark.
7. **Wet beach** (`terrain.ts`, by `dawnRose`): within ~1.3 m of the sea near the eye, the sand dark blue-grey, rippled,
   with films that mirror the sky.
8. **Far stacks** (`farStacks.ts`, `?fst=0`): two spires and three reef rocks ~400–500 m out on the left, one draw,
   hidden by an empty draw range away from First light.
9. **No pebbles at First light** (`pebbles.ts`, `?fp=1` brings them back): the render's wet sand is bare.
10. A grass clump at −33°, 1.7 m (scatter.ts): does not show (the sand there is under 0.2 m); carried.

## Checks (the §6 close)
- [x] Five views high at 1920 for both (`p11/`, `p9/`), flaws first, % per view (below). Low straight views in `fin/`
  (`bd-low3`, `fl-low`): the same pictures without the cave's grain and the pool's clouds.
- [x] Nine stops old/new at high: differences are drift and motion; Golden re-shot side by side: identical. Sunrise's
  mist now follows First light's (0.35 × 0.3): side by side nearly identical, the headland's foot a touch crisper.
- [x] Whole-night low sweep (best of 3, old 4013423 → new): level everywhere (−1.0 … +0.7 ms) **but Before dawn
  +4.3 ms** (7.4 → 11.7). Cause: the cave's per-pixel noise (the rock grain and the pool's clouds ran on every cave pixel).
  Both now only on mid and up (a uniform branch, `fine` from the tier's bloom). Then in sequence (Midnight → Before dawn →
  First light), old vs new ×3: **Before dawn 9.3 → 9.9 (+0.6)**, Midnight 11.6 → 11.5, First light 10.5 → 10.2.
- [x] Cold rides VI → VII → VIII → IX (QUIET_COLD, low): 0 pipelines on both builds; slow frames level (VII old 13/worst
  200, new 14/184; VIII 2/67 vs 1/67; IX 0/0).
- [ ] Phone: not plugged in.
- [x] vitest 608/608 (four tests moved to the new defaults: First light's mist, its pebbles); `world:test`: all world checks passed
- [x] Ledger R278, this log, HANDOVER §2.

## My % (brutal, full size, against the render)
- **Before dawn ~53** (was ~33): straight ~58, left ~56, right ~55, up ~52, down ~45.
- **First light ~68** (was ~37): straight ~74, left ~72, right ~58, up ~66, down ~72.
**Neither at 85.**

## Learned
- **TSL If scoping:** a node first built inside an `If` branch is declared in that branch's scope; reads of it outside
  later broke the pool at low (it vanished). Pass nothing shared into a branched Fn; build fresh nodes inside it.
- **Measure arriving, not only alone:** Before dawn measured alone (the walk's deep start) showed no cost; the sweep,
  arriving from Midnight with the chamber filling the screen, showed +4.3 ms.

## The owner's calls (on by default until he decides)
- **First light's mist 0.3** (`?fm=1` the s22 mist built from his mist photos). The reflection's crispness needs the thin
  mist; if he wants the old band back, its default returns to 1.
- **The dawn clouds** (`?dcl=0`): sky, D47/D58.
- **The cave's look** (`?cv=old`) and **the vines** (`?vn=old`); **far stacks** (`?fst=0`); **no pebbles** (`?fp=1`).
- **Moving the cave down** so the render's near sea shows: coast.py + every bake (a session's work).

## Carry list
**Before dawn:**
- The sea in the mouth is a thin far strip (the cave's height; moving it is coast.py + all bakes: owner's call).
- The mouth's sky: blotchy lilac cards seen from below; the render's is bright white with rays and a crisp dark bank.
- The walls are still a folded shell (cave.bin's shape); the colonnade calmer but the folds remain.
- The pool: no headland, rim or vines in its reflection, its outline a soft blob; the floor bare and dark in the down view.
- Stones read as smooth mushroom domes near the lip; the stumps are plain boxes (right view).
- Vines: clumps of dark beads, not leafy curtains.
- The roof: tone lumps with green moss smears.
- The walk's deep start (`?walk=0` showed the same frame as 1 in the shots tool: not judged).
**First light:**
- A bright hairline at the mist's foot along the waterline.
- The far stacks are smooth lathed shapes with flat colour; no texture or rim.
- The pink and silver halves meet in a soft vertical split; cloud texture blotchy.
- The right view: a big blank dark hillside and pale film smears on the sand.
- No grass at the lens's left (the clump falls on sand under 0.2 m).
- The walk-spot glint dot on the water.

## Next
s40 = IX · Sunrise and I · Golden per the plan. The owner's A/B for this session:
`/?cv=old#beforedawn`, `/?vn=old#beforedawn`, `/?dcl=0#beforedawn`, `/?dcl=0#firstlight`, `/?fm=1#firstlight`,
`/?fst=0#firstlight`, `/?fp=1#firstlight` (the query before the `#`).

## After the close (D66)
The owner, away from the laptop, saw the shots as phone sheets (`.superpowers/w100/s39/phone/`). On First light's mist he
chose "A new default": the thin mist (0.3) stays. The other calls (dawn clouds, cave look, vines, far stacks, pebbles,
moving the cave down) are still open.
Owner, from the phone sheets: the new looks (dawn skies, cave look and vines, far stacks, no pebbles) "look good on photos"; he will check them live when back. Moving the cave down is not decided.
