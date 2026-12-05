# Looks first, then speed: the finish plan for the coast world

> **For agentic workers:** executed inline by the main session (owner: no subagents; superpowers:executing-plans).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every one of the nine stops and the rides between them looks good to the owner, then the whole thing loads
fast and runs smooth on this laptop and the owner's phone, then the live copy at /coast/ is updated and linked from
the moonlit portfolio.

**Architecture:** two phases, in order. **Looks (L1–L12):** one element at a time, each built behind a `?param` switch
(old vs new in the same build), judged at full size beside a real reference photo, then made default or dropped.
**Speed (S1–S4):** only after the owner closes the looks phase; no look changes in it except to fix a regression.

**Tech Stack:** TypeScript, three.js r186 WebGPU/TSL node materials, Vite 8, Vitest 5, Biome 2.5; shots with
`.superpowers/w100/s44/fastshots.mjs` (dev, :4193), live checks with `coastcheck.mjs`.

**Spec:** owner, s44 (2026-12-02): "let's plan everything so we can make everything look good first then focus on
optimization and smoothness". Element list and flaws: `docs/superpowers/plans/2026-12-02-world-audit.md` (D70 audit).
Purpose (D74): a short shareable experience, the moonlit portfolio's lead project; nine stops stay.

## Global Constraints

- Nine stops and their order stay (D74). Old clouds stay everywhere but Sunset (D73). Sun rays stay off (D73).
- Blacks stay `today` (D59); the loved per-hour colours stay (owner: Sunset "original one had better color").
- Original work only, no game assets (D58). Real references for every look call (D20, `.superpowers/refs/`).
- Must look good on this laptop (Intel UHD, WebGPU); stronger machines may get more (D71).
- No subagents. No AI attribution in commits. Ask before every push (to `world` and to `coast`).
- Scores only from full-size crops beside a reference, rounded down; "change vs before" said apart from "vs the bar".
- **The done-bar per item:** the owner's yes after at most **two review rounds**. After round two the better of
  old/new is kept and the item closes, even if not perfect (this is what makes the phase end; D72's lesson).

## Review Focus

- A look change in one place shows in another: every L-item touches shared shaders, so each ends with all nine stops
  old beside new (`fastshots.mjs <dir> all "a=" "n=<param>"`), not just its own stops.
- The rides, not only the stops: a change that looks right at rest can flicker or pop in flight; L12 rides all eight.
- The phone: every L-item notes its cost on this laptop's fps sweep (`gpu-sweep`) so S2/S3 are not surprised.
- Cold load: new textures or meshes add bytes; each item reports added MB per stop against the 5 MB budget (D-perStop).
- Night hours: a change tuned at a sunlit hour must not lift or tint the moon's hours (check Night and Midnight).

---

## Phase 1 — Looks (13 items, about 5 sessions)

Order: what shows most, at the first stops a visitor sees, first. Each item's steps are the same five:

- [ ] build it behind its switch · [ ] shots old vs new at its stops, full size, beside its reference
- [ ] all nine stops old vs new (Review Focus 1) · [ ] `npx tsc --noEmit -p .`, `npx vitest run` (611+ pass), commit
- [ ] owner review on :4181 (a batch of items per review, not one at a time) → default or dropped

| # | Item (audit #) | Stops it shows most | Files | Switch | What changes | Reference |
|---|---|---|---|---|---|---|
| L1 | **Flowers** (6) | Sunset, Dusk, Midnight | `src/world/meadow.ts` (`flowerClump`, `poppyClump`, `daisyClump`) | `?fl=` | Thrift as round heads of florets on stems, poppies as cupped petals; 3 sizes; drifts not confetti; light through petals | refs/meadow-and-flowers (anna-prokudina poppies, birgit-hermann) |
| L2 | **Grass form** (5, rest) | Golden, Sunset, Sunrise | `meadow.ts` (`tallTuft`, `shortTuft`) | `?gf=` | Blades tapered and curved, darker at the root (AO), seed heads on some | adam-pluchrat backlit field |
| L3 | **Trees** (7) | Sunset, Dusk, Sunrise, Golden | `src/world/grove.ts` | `?tr=` | Lit outer shell, darker interior, light through leaf edges toward the sun | refs (lone tree photos) |
| L4 | **Shore and surf** (8) | Golden, First light, Sunrise | `src/world/sea.ts`, `src/world/ground.ts` | `?sh=` | A foam line and lace at the water's edge, the wet dark glossy band, swash running up and back | refs beach/surf |
| L5 | **Sand and pebbles** (3) | Golden, First light | `ground.ts`, `src/world/pebbles.ts` | `?sd=` | Ripple marks, shaded stones of mixed size half sunk (now black beads) | refs beach |
| L6 | **Lantern paper** (16) | Golden, Night | `src/world/lantern.ts`, `lanterns.ts` | `?lp=` | Paper fibres and folds, warm light through it, its glow on the sand | refs lantern photos |
| L7 | **Clouds left** (12) | Blue hour, Golden | `src/world/cloudCards.ts` | `?bc=` | Blue hour's smeared blob cards fixed; Golden's sky lifted toward the `?sky=vol` look the owner liked | the s44 owner review shots |
| L8 | **Mist and distance** (10) | all | `src/world/mist.ts`, `skylight.ts` | `?ms=` | Height-fog layers over the sea and in hollows, distance layered not one haze | refs coast/haze |
| L9 | **Far land** (14) | Midnight, Dusk | `src/world/ridge.ts`, `heights.ts` | `?fr=` | Midnight's ridge with real faces (not a box), the moor with texture and rocks | refs moor/ridge |
| L10 | **Falls and cave** (15) | Night, Before dawn | `src/world/waterfall.ts`, `cave.ts` | `?wf=` | Falls in layered sheets with spray, wet rock; the cave's dark muddy interior given form and light | refs falls/cave |
| L11 | **Life and wind** (17, 18) | Golden, Sunset, Sunrise | `src/world/life.ts`, `gust.ts` | `?lf=` | Gulls by day, gusts that travel across the grass as waves | refs video frames |
| L12 | **The rides** (19) | all 8 flights | `src/journey/*` (no path changes unless a flight is broken) | — | Ride all eight at full size frame by frame; fix pops, flicker, dead stretches the L-items left | — |
| L13 | **Loading screen** (owner s44: "it's really bad") | before Golden | `src/loading/*` (`flow.ts`, `lanternRoom.ts`, `progress.ts`), `src/styles/world.css` | `?ld=` | A designed screen that belongs to the piece: the title, a lantern whose glow is the progress; the world never shows half-built (today: a flat yellow sky and a floating box, then the land pops in). No game (it would fight the load for the GPU and add bytes; owner asked, Claude advised against). 2–3 runnable versions first, owner picks | owner's UI sites (owner-ui-sites memory) |

Not in this plan (and why): light and shadow, rock and ground scans (done s44: live shadows and scans on by default);
the grade (owner kept the original, D73); sea waves (D48, the owner's call, not asked for); sky colour and sun/moon
(audit 55–65, the best-scoring); sound (later, outside the look).

**Review log.** Batch 1 (L1–L3), round 1, 2026-12-05: owner "everything new looks better", all three kept and on by
default (`?fl=0`, `?gf=0`, `?tr=0` give the look before). Cost found on the way: L2 tripled a tall tuft's triangles
(27 → 90), L1 took thrift 87 → 129 and buttercups to 83; fps not measured yet, carried to S2.
Batch 2 (L4–L6), round 1, 2026-12-05: owner "keep all three", on by default (`?sh=0`, `?sd=0`, `?lp=0` the look
before). L4: a swash line every ~11 s with lace, sized from the depth's screen slope (a flat bar no longer fills
white); L5: 800 wet pebbles in mixed sizes (was 500 dry); L6: cloudy paper, hotter core, sparser handwriting. Sand
ripples not touched (Golden's foreground is the wet mirror). Costs carried to S2: L4 adds two noise and one Worley
lookup per sea pixel near the shore; L5 +300 pebbles (~24k triangles, eye only).
L7 clouds, 2026-12-05: Golden round 1, owner liked both `bc=1` and Sunrise's style; `bc=1` kept (the sun bank off:
it read as violet shards, not one bank; `?sunbank=1` brings it back). Blue hour: round 1 (Sunrise's style) "looked
bad"; round 2 kept ("bottom is better"): Sunrise's wider, flatter cards in Blue hour's own colours (`?bc=0` before).
Carry: Blue hour's bands are smooth inside (no detail); a fix needs new card textures. `?sky=vol` stays opt-in (8.5 MB,
over Golden's 5 MB budget; a late upgrade after first view belongs to S1 if wanted).
L8 mist and distance, 2026-12-05: closed with no change (Claude's call, shown to the owner). Tried: the distance fog
denser near the sea and thinner up the cliffs (air's scale height 60–90 m, up to 2x at the sea): no visible change at
any stop (the far land at these hours reads as silhouettes on the sky; the fog is too thin to layer them); a faint sea
mist at Golden, Sunset, Dusk, Blue hour, Before dawn: at Blue hour a glowing line at the stacks' feet (the 2 m layer
seen from 500 m), at Dusk the shore washed flat (the "flat ghost" the owner rejected when Dusk's fog was halved).
Code removed. Real layered distance would need a taller evening mist layer with its own top; carried, not planned.
L9 far land, 2026-12-05: closed with no change (Claude's call). Tried `?fr=1`: two scales of patch and gully streaks
on terrain past 60 m (then 25 m, double strength): no visible change at Midnight, a faint patchiness on Sunrise's far
hills only. Midnight's "plastic" green slope behind the tree is the ridge's own near ground under the moon, and the far
mountain is the deliberately soft massif of s38 (peaks.ts, owner night-sky refs), so neither is reached by a far-terrain
shader. Carried: Midnight's mid slope needs its own surface (heath clumps, rock) as geometry or texture work.

Batch 4, 2026-12-05 (s45), built and sent, waiting for the owner: L13 three loading screens `?ld=lantern|horizon|still`
(HTML/CSS, held until the opening stop is whole); L10 `?wf=1` falls with rope contrast (cave relief tried twice,
dropped); L11 `?lf=1` a nearer gull (gusts at Golden/Sunrise tried, dropped: invisible); L12 Midnight -> Before dawn's
~1.5 s black start fixed (default); moor stretches and the moon blob on Blue hour -> Night carried. Detail: s45 log.
Batch 4 review, 2026-12-05: L13 c kept (round 2: the flare removed, a slow dissolve; the only screen, `?ld=off` the
old path; the lantern room deleted); L10 `wf` kept, on by default; L11 gull dropped ("looks fake"), gusts dropped
earlier. All of L1-L13 reviewed: waiting for the owner's "looks closed" to start Phase 2 (S1 cold load first).

Owner, 2026-12-05: "looks closed for now, go ahead": Phase 2 started (s45).
Phase 2, 2026-12-05 (s45). **S1** cold load: no mid-frame shader builds (pipelines built off the frame, shadow roles
before compile, the rest compiled one by one after Golden); scans only on discrete NVIDIA/AMD (owner agreed). Screen
lifts at 15-26 s here, no freeze; the < 5 s first-view bar is **not met** (Golden's own compile). **S2** frame rate:
shadow 2 cascades off strong GPUs (owner), sea foam and falls noise only where it shows (same look); slowest stop
27.1 -> 19.8 ms (28 -> 39 fps), no ride frame over 250 ms; 60 fps at rest **not met** at Sunset/Sunrise. Open with the
owner: the meadow's cast shadow (3-4 ms). **S4** shipped out of order on the owner's word ("push it now, phone test
after S4"): /coast/ live, noindex removed, all nine stops checked cold; moonlit's link committed, waiting for the
owner's yes. **S3** phone: next. Detail: s45 log.

Reviews: the owner reviews **L1–L3** together, then **L4–L6**, then **L7–L9**, then **L10–L13**. After the last
review the owner says "looks closed" and Phase 2 starts; nothing in the table is reopened after that.

## Phase 2 — Speed and smoothness (4 items, about 1–2 sessions)

| # | Item | Bar | Files | How it is checked |
|---|---|---|---|---|
| S1 | **Cold load** | First view < 5 s on 10 Mbit/s (D9); land never shows late; the cave never waits 20 s; behind L13's screen: the first stop complete before it lifts, every stop's shaders compiled early, the rest streamed while the visitor is at Golden (not all 62 MB up front) | `src/app/boot.ts`, `src/world/setStreamer.ts`, `src/loading/*` | `coastcheck.mjs` ×3 cold loads per stop: land present at 8 s every time |
| S2 | **Laptop frame rate** | 60 fps at rest on the default tier, no stutter in rides | `src/quality/*`, heavy parts from the L-items (first: L2's tall tuft 27 → 90 triangles; cheapest cut its extra joint, 54) | gpu-sweep old vs new, run alone (speed-verdict rule) |
| S3 | **Phone** | smooth on the owner's OnePlus over USB (localhost for WebGPU) | `src/quality/tiers.ts` | adb + CDP measure (phone-usb-measuring) |
| S4 | **Ship** | live /coast/ updated, noindex removed, linked from moonlit | coast-deploy, moonlit repo | live nine-stop check on the real URL; owner yes |

## Done

The world is done when S4 ships. New work after that only for a real reason (a visitor's feedback, a bug), as D72 set.
