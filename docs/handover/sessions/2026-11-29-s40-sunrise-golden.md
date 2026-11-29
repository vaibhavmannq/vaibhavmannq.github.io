# Session s40 · 2026-11-29 · IX · Sunrise and I · Golden

Opus 5.5, main account, inline on `world` (main checkout), no subagents (D63). The owner was away from the laptop
("send me labelled phone photo sheets at the end"). Plan: `docs/superpowers/plans/2026-11-29-phase3-finish.md` §3
(audit both first). Ledger R279. Working files `.superpowers/w100/s40/` (`a0/` the audit, `p1/`–`p5/`, `g1/`–`g3/` the
steps, `fin/` the final views, `nine/`, `ab/` the sweep, `phone/` the owner's sheets). Old build: `../wt-head` at a03c361
(the session's start) on :4187; new on :4191. New tool: `shoot.sh OUT TIER STOP VIEWS "label=query" …` (shots.mjs with
the lock and three retries: the quiet Chrome sometimes fails to start right after the last one closed, silently).

## Audit (before anything was built; full size, high, against the renders)
- **Sunrise ~43 %** (straight ~48, left ~38, right ~40, up ~52, down ~35). The plan's old ~75–78 was the generous bar.
  Flaws: grey-lilac cauliflower clouds (the render: pink-peach streaked stratocumulus lit from below); a pale haze over
  the whole far sea, the stacks ghosted; everything front-lit and flat (the render's right headland is a backlit
  silhouette); lime moss caps on the columns; the bay's pale bed and its dark flecks through the shallows; the right
  view a flat yellow plain to the horizon behind a curved shoreline; the left view's slope a faceted olive sheet.
- **Golden ~53 %** (straight ~62, left ~58, right ~32, up ~55, down ~60). Flaws: muddy grey-brown cloud lumps over most
  of the sky; the violet bank as flat saturated purple slivers; a small dim sun, faint rays; the right view nearly black;
  the lantern a box (the owner's, D61); overhead clouds slate lumps.

## Done (on by default, each with its switch)
1. **Sunrise's own look** (a new per-hour weight `sunrise`, HourPreset → light uniform, as `dawnRose`; `?srl=0` turns all of
   it off, nothing built):
   - the sky (sky.ts `sunriseSkyFn`, dome only, §4.6): peach low toward the sun, rose through the middle, mauve
     overhead, at the sky's own brightness (`?srs=peach,rose,mauve,lift` while tuning);
   - the clouds (cloudCards.ts `sunriseBodyFn`): field cards flattened ×0.5 and widened ×1.35 into streaks, the lit side
     pink→cream toward the sun and brighter than the sky behind, the shade mauve and darker than it (`?src=lift,shade,flat`);
   - the fog: FOG_TRIM 0.4 (the arch and stacks crisp), plus a far haze toward the sun only (boot.ts: forward scattering;
     the plain on the right goes into the glow, the stacks on the left stay clear);
   - the light: SKY_FILL 0.35 (the right headland and its bushes read as backlit silhouettes with form; light, not the
     floor: D59's floor untouched); `?srt=fogTrim,skyFill` while tuning;
   - the bed under the bay dark and even with depth (terrain.ts; the water's own shader untouched, D48).
2. **Golden** (all by Golden's existing weight `grade`):
   - clouds (`goldenBodyFn`, `?gcl=lift,shade,amount`, `?gcl=0,0,0` before): lit side gold-white and brighter than the
     sky, shade violet-grey; overhead clouds lit from beneath (the low sun lights their bases); the sun bank and the low
     clouds a muted dark violet, the bank taller on its card (0.32 → 0.5, the 4th `gcl` value);
   - cover 0.4 → 0.28 (`?gcv=0.4` before): a clear gold sky with puffs, as the render;
   - a larger sun core and skirt over the aureole (`?gsun=0,0` before);
   - rays: Golden's share 0.8 → 1.15 and higher reach (`?rg=0.8,0` before);
   - SKY_FILL 1 → 1.8 (`?gfill=1` before): the shaded beach and grass under the right cliff read; the silhouettes
     against the sun stay dark.
3. **Moss** (shared rock, arch.ts MOSS 0.09/0.15/0.03 → 0.07/0.10/0.035): dark olive, not lime. Nine stops checked.

## Checks (the §6 close)
- [x] Five views high and low at 1920 for both (`fin/`), flaws first, % per view (below).
- [x] Nine stops old/new at high (`nine/sheet1.jpg`, `sheet2.jpg`): the other seven hours identical but for camera sway.
- [x] Whole-night low sweep (best of 3, old a03c361 → new): Golden 11.4 → 10.6, Sunset 12.9 → 12.7, Dusk 11.3 → 11.4,
  Blue hour 9.6 → 9.4, Night 14.6 → 14.8, Midnight 11.2 → 11.2, Before dawn 7.8 → 10.1, First light 9.7 → 10.2, Sunrise
  12.4 → 12.9. Before dawn re-measured alone, old/new alternating ×3 (`abs/`): old 10.0/10.0/10.0, new 10.2/10.2/8.6:
  level (the sweep's 7.8 was a lucky low). Sunrise in the same run 12.5 → 13.0 best: **Sunrise +0.4–0.5 ms at low** (its
  sky branch, the cards' branch and the far haze); everything else level.
- [x] Cold rides (QUIET_COLD, low): I → II and VIII → IX, old and new: 0 pipelines, 0 frames over 50 ms on all four.
- [ ] Phone: not plugged in (the owner was away).
- [x] vitest 608/608 (light.test's sky-fill check moved to the new Golden 1.8 / Sunrise 0.35); `world:test`: all world checks passed
- [x] Ledger R279, this log, HANDOVER §2.

## My % (brutal, full size, against the render)
- **Sunrise ~55** (was ~43): straight ~62, left ~48, right ~50, up ~64, down ~50.
- **Golden ~66** (was ~53): straight ~75, left ~68, right ~45, up ~74, down ~68.
**Neither at 85.** Low looks the same pictures (no fine-only terms were added).

## Carry list
**Sunrise:**
- Clouds: a busy fish-scale texture, mauve-dominant; the render's big streaks with bright cream undersides and a warm
  glow low on the right are not there yet.
- The white smears on the far right sea (the horizon banks' reflections) read as fog lying on the water.
- The left cliff: ruled joints, the slope above it a faceted olive sheet (the 8 m ground), the beach blotchy.
- The right view: the far shoreline's hard curve still shows through the haze; the near cliff edge a dark box.
- The shallows: pale sand with dark flecks at the waterline (the down view).
- The walk-spot glint dot; the dark tree mass over the right headland's grass.
**Golden:**
- Clouds still beige-lilac cotton with sponge-like speckled edges (the cards' boil and photo detail), not the render's
  crisp white-gold edges; the bank is cards between clouds, not one mass right over the sun.
- No blown-out sun at the horizon (the bloom cap at Golden is 3, s22).
- The right view: the cliff a flat dark wall with vertical stripes (geometry), nothing lit on it.
- The lantern a box (the owner's D61), the glint dot on the sand.

## The owner's calls (on by default until he decides)
- Sunrise's whole look (`?srl=0`), its silhouettes (sky fill 0.35) and the far haze.
- Golden's clouds (`?gcl=0,0,0`), cover (`?gcv=0.4`), sun (`?gsun=0,0`), rays (`?rg=0.8,0`), sky fill (`?gfill=1`).
- The darker moss (no switch; everywhere).

## Next
s41 = II · Sunset and III · Dusk per the plan. The owner's A/B (query before the `#`): `/?srl=0#sunrise`,
`/?gcl=0,0,0&gcv=0.4&gsun=0,0&rg=0.8,0&gfill=1#golden` (all of Golden's at once), each piece alone as listed above.

## After the close (D67)
The owner, back on the laptop, opened Sunrise and Golden on :4181: "looks better than before". The new defaults stay;
the ratings and carry lists are unchanged.
