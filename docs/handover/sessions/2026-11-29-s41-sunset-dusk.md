# Session s41 · 2026-11-29 · II · Sunset and III · Dusk

Opus 5.5, main account, inline on `world` (main checkout), no subagents (D63). Plan:
`docs/superpowers/plans/2026-11-29-phase3-finish.md` §3 (audit both first). Ledger R280. Working files
`.superpowers/w100/s41/` (`a0/` the audit, `c1/`–`c6/` Sunset's steps, `d1/`–`d3/` Dusk's, `fin-high/`, `fin-low/` the
final views, `nine/` old vs new, `ab/` the sweep). Old build: `../wt-head` at 03608b5 (the session's start) on :4187;
new on :4191. New helper: `cmp.py` (crops of one view across variants, two columns).

## Audit (before anything was built; full size, high, against the renders)
- **Sunset ~57 %** (straight ~64, left ~50, right ~58, up ~60, down ~45). s36's ~72 was generous. Flaws: lilac clouds
  like marbled paint (the stacked see-through card edges, each lit at its thin rim, read as ink contour lines); no
  sun-lit structure in them; one orange-sepia wash over the meadow (lit tips and bases the same value); the nearest
  blades flat wide triangles; pink defocused thrift blobs at the lens (right, down); a pale washed sea with no sun road;
  bright mote flares that bloom into stars; a dark bare patch mid-meadow with repeated spiky tufts; the left view muddy.
- **Dusk ~58 %** (straight ~64, left ~45, right ~58, up ~62, down ~60). Flaws: a flat lilac sky, its clouds lilac flecks
  in the sky's own hue (marbled the same way); no glow over the set sun, no dark cloud bank on the horizon; the stacks
  washed by the horizon haze; the headlands lit purple slabs with vertical stripes (left view: a curtain wall); an olive
  mottled beach patch in the left view; the lanterns and the rippled mirror are the place's strengths.

## Done (on by default, each with its switch)
1. **Two new hour weights**, `sunsetLook` and `duskLook` (types → hours → light uniforms, as s40's `sunrise`); `?ssl=0`,
   `?dkl=0` turn each look off (nothing built).
2. **Sunset's clouds** (cloudCards.ts `sunsetBodyFn`, its own uniform branch): value contrast in the card's own hue, a
   gradient map of the photo's lit structure (G) nudged by the card's normal toward the sun; gold only near the sun; low
   and away from it the shade deepens to violet. The thin-rim light (`through`) off at Sunset, the thin parts thickened
   (`ssDkAlphaFn`): no marbled contour lines. `?ssc=lift,shade,thick,amount,through,g0,g1,litMax` while tuning.
   Tried and dropped: explicit pink/gold lit colours (went khaki under the grade, `c3/`).
3. **Sunset's grade**: a 0.8 share of Golden's grade (pipeline.ts; the toe, violet shadows / gold lights, saturation) by
   Sunset's weight (`?ssgr=` its share). The meadow's darks deepen, the trunk and shade go violet.
4. **Sunset's grass** (meadow.ts): bases darken faster toward the root, the sky's share of its light cooler (`?ssg=bases,cool`).
5. **Dusk's clouds** (`duskBodyFn`): cores a darker violet than the sky (lower on the horizon, darker still), the side
   turned to the set sun rose; thin-rim light off, thin parts thickened (`?dkc=dark,lift,thick,amount,through`). A
   ratio on each card's own light, never a flat colour or a rim on the alpha edge (s35b's stickers): none seen.
   **The owner turned a similar look off in s35b ("today is good"): his call** (`/?dkl=0#dusk` is today's).
6. Tuning switches for cover: `?ssv=` (Sunset, 0.5), `?dkv=` (Dusk, 0.36), unchanged by default.
7. Tried and removed: a soft glow over Dusk's set sun (no rays; invisible over the already near-white low sky at
   strengths 1–3); taller horizon banks at Dusk (no visible change: the far banks fade into the haze).

## Checks (the §6 close)
- [x] Five views high and low at 1920 for both (`fin-high/`, `fin-low/`): low gives the same pictures.
- [x] Nine stops old/new at high (`nine/sheet1.jpg`, `sheet2.jpg`): the other seven hours identical but for camera sway.
- [x] Whole-night low sweep (best of 3, old 03608b5 → new): Golden 10.9 → 10.7, Sunset 13.9 → 14.9, Dusk 12.8 → 12.3,
  Blue hour 10.8 → 10.5, Night 17.4 → 16.9, Midnight 12.1 → 12.6, Before dawn 10.7 → 10.5, First light 10.8 → 11.4, Sunrise
  14.4 → 15.1 (the whole laptop ~1 ms slower than in s40: Sunset's old build 12.9 then). Isolated on the new build,
  alternating ×3 (`iso.sh`): Sunset on 14.3, looks off (`ssl=0&dkl=0`) 14.6, no grade 14.7; Sunrise 13.8 / 13.2 / 14.9 and
  First light 10.5 / 10.3 / 10.5 with nothing of theirs switched: the noise is ~±1 ms. **Sunset's look costs nothing
  measurable; level.**
- [x] Cold rides (QUIET_COLD, low) I → II, II → III, III → IV, old/new ×3 alternating: 0 late pipelines into II and III in
  both builds; 2 on III → IV in both builds in rounds 2–3 (older than s41). Slow frames noisy and not one-sided (round 2
  old 109/28/11, new 3/56/20; round 3 new 1/6/20, old the same order); round 1 ran beside `world:test`.
- [ ] Phone: not plugged in.
- [x] vitest 608/608. `world:test`: all world checks passed.
- [x] Ledger R280, this log, HANDOVER §2.

## My % (brutal, full size, against the render)
- **Sunset ~60** (was ~57): straight ~68, left ~52, right ~62, up ~64, down ~52.
- **Dusk ~60** (was ~58): straight ~66, left ~46, right ~59, up ~65, down ~62.
**Neither at 85**, and small gains: the clouds no longer read as marbled paint and Sunset's values separate, but what
holds both down is not shading. The cards are 256 px photo cells magnified over half the sky (soft, blotchy, no
cauliflower detail), and the renders' biggest features (Sunset's sun road on the water, Dusk's glow with rays and its dark
horizon bank) are the owner's water call (D48) or were turned off by him (the afterglow, s35b).

## Carry list
**Sunset:**
- Clouds: blotchy, soft, too dense overhead; no crisp lit edges (atlas resolution: a finer cloud atlas or a detail
  noise inside the cards is the next lever; Golden and Sunrise share the same problem).
- No sun road on the water (D48: the owner's call; Golden got its own water with his yes).
- Near grass: flat wide triangles and an orange band at the lens; the pink thrift heads at the lens read as smudges in
  the defocus (right, down views).
- Mid-meadow dark patch with repeated spiky tufts; the left view dark and muddy under the grade.
- Mote flares still bloom into small stars now and then (`?mote=10,30` narrows them; not judged).
**Dusk:**
- No glow over the set sun, no rays, no dark horizon bank (the owner's afterglow call; a soft glow did not read).
- The stacks washed by the horizon haze (fog trim 0.5 is the owner's "today's", s35b).
- Headlands: lit purple slabs with vertical stripes (sky fill 2 is the owner's); the left view's curtain wall.
- The olive mottled beach patch in the left view.

## The owner's calls (on by default until he decides)
- Dusk's clouds (`/?dkl=0#dusk` today's): he rejected a similar look in s35b.
- Sunset's whole look (`/?ssl=0#sunset`), or each piece: the grade alone (`/?ssgr=0#sunset`), the grass
  (`/?ssg=0,0#sunset`).
- Night pass: the finer short blades at every cove stop, Golden first (`/?sb=16,0.05#golden` the old); Sunset's tighter
  near blur (`/?nb=0.7,2.8#sunset`); Dusk's violet turf (`/?dkt=0#dusk`).
- Speed: Sunset ~+1.0 ms at low, mostly the grade; the phone check before keeping it.

## Next
s42 = IV · Blue hour and the start of the rides, per the plan. Queries go before the `#`.

## After the close: the night pass (owner: "run all night, am going to sleep")
Built on the pushed close (69b012b); each change judged at full size before it stayed.
1. **The short meadow's blades** (meadow.ts `shortTuft`, every cove stop): the same 16 blades, 3.2 cm wide at the root
   (5 cm before): at Sunset's lens each blade had read as a flat triangle 10 cm wide. 26 at 2.2 cm looked finest but
   measured ~+0.5 ms at Sunset and Dusk (iso, alternating ×3); 20 at 2.5 cm was tried; 16 narrower reads nearly as fine
   for no more triangles (`g2/cmpD.jpg`). `?sb=16,0.05` the old (the owner: check Golden with and without it).
2. **Sunset's near-field blur** (pipeline.ts NEAR_BLUR): full under 0.5 m, gone by 1.6 m (0.7 / 2.8 before): the thrift
   heads 1–2 m out had blurred into pink smudges (the render has no lens blur). `?nb=0.7,2.8` the s34 range.
3. **Dusk's turf** (terrain.ts, by `duskLook`): after sunset the ground's colour fades and leans violet at its own
   brightness, 0.6 of the way (`?dkt=0` the old): the olive-yellow beach patch of the left view and the olive slope of
   the right view are gone.
4. Tried and removed: a sun road at Sunset (facets tilted 3–6×) and Golden's darker water at Sunset (`?ssw=`): no visible
   road from this camera (the sea is a thin strip under the sun's bloom); fine billows inside the cloud cards from the
   cloud map (G read as sponge grain; R at 2–5 cycles changed nothing visible).

**Speed after the night pass (low, laptop):** whole-night sweep old 03608b5 → new (`sweep2.log`): level everywhere within
the laptop's ±1 ms but Sunset 12.5 → 13.8 (fps 55 → 51) and Before dawn 8.4 → 10.2 (nothing of ours there; s40 saw the same
lucky low). Sunset isolated across builds (`iso2.sh`, alternating ×3, best of): old 13.3, new 14.3, new without the grade
(`?ssgr=0`) 13.6. **Sunset is ~+1.0 ms at low, about two thirds of it the grade** (Golden pays the same grade). Kept: the
grade is the biggest visible gain at Sunset. Open for the owner: `?ssgr=0` trades it back; the phone is not measured.

Nine stops old/new at high after the night pass (`nine2/sheet.jpg`): the other hours unchanged at sheet size (the finer
short blades are below what the sheet shows at Golden, First light, Sunrise).

**Night-pass %:** Sunset ~62 (straight 68, left 53, right 65, up 64, down 58); Dusk ~61 (straight 66, left 52, right 61,
up 65, down 62). Still not 85. The carry lists above stand, minus the two items fixed here (the thrift smudges at the
lens; Dusk's olive beach patch). New on Sunset's list: the cloud cards need better source images, which the
night's tries could not replace (shared by Golden, Dusk and Sunrise). Measured: the sources
are 4K/8K equirect skies (`tools/world/cloud_cards.py`), ~11 px per degree at 4K, so a 20° cloud is ~230 px: the 256 px
cells already hold all the detail the photos have; larger cells gain nothing. The lever is new sources: CC0 skies at
16K or more, or high-resolution cloud photos, cut by the same tool.
