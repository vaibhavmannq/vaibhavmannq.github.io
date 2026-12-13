# START HERE — the portfolio, every session

Read this file first, then `docs/handover/DECISIONS.md`, then the newest file in `docs/handover/sessions/`.
That is the whole ritual: three files, ten minutes, and you know exactly what to do. **Then, every session (s56, the
owner's bar): `docs/superpowers/specs/2026-12-09-technical-budget.md`** (work like a senior engineer: budgets, the
whole system first, known patterns before inventing, root fixes, say what was not checked). Older sessions are history,
not required reading; dig into them only when a decision needs its context.

Last updated: 2026-12-13, **s66, after the phone round (D108): the new hours are open (beach, cove, arch to Before dawn; inlet
from Night), links to other places load in ~15 s (were 47 s), stay is settled.** **Shipped: `world` = f2dddf8 (CI green), /coast/ = s66 (4e7c2d9).** **Then, on the owner's yes (D109): the inlet's
flicker fixed and the bare land planted; `world` = `s66` = 1de7198, /coast/ = coast-deploy 29d3a21, live.** **One checkout now:
this folder, on `world`; the worktrees are gone (session log, "The folders, reorganised").** (Before that: `world` = 9effe5f and
/coast/ (still s63) waited for the owner's word.) Left for Stage 3: TalkBack and a real postcard share with the phone in hand.
Earlier the same day (its "not pushed" and "left" are out of date), **s66: Stage 3's laptop work done (D107): stay run and fixed, the postcard, a link's hour opens
with the bar, the inlet's streaks gone.** Log: `docs/handover/sessions/2026-12-13-s66-stay-postcard-and-the-streaks.md`
(read "Open" and "Not checked" first). Branch `s66` (on `s65`), **not pushed**; `world` = 9effe5f; /coast/ still s63. Left:
the phone round (`.superpowers/s65/PHONE-ROUND.md`) and the owner's word on the four T12 videos (look only; the phone's
speed decides too). Next: prompt `.superpowers/coord/PROMPT-s67.md`.
Before that: 2026-12-12, **s65: the phone drag fixed, the hours left out and stay built (D106); stopped by the owner
mid-session 3.** Log: `docs/handover/sessions/2026-12-11-s65-phone-drag-and-the-hours-left-out.md` (read "Open" and "Not
checked" first). Branch `s65` (on `s64`) pushed as a branch (owner: "go ahead"); `world` = 9effe5f; /coast/ still s63. Waiting on the owner: his
word per T12 cell (four before/after clips sent to his phone, `.superpowers/s65/clips/t12-r*.mp4`), then the ranges.
Stay is built but untried in a browser. Gate green (632 tests, 378.6 kB). Next: prompt `.superpowers/coord/PROMPT-s66.md`.
Before that: 2026-12-11, **s64: CI green again; Stage 3's second session done, the hour bar settled by the owner
(D103-D105).** Log: `docs/handover/sessions/2026-12-11-s64-ci-and-the-hour-bar.md` (read "Open" and "Not checked"
first). **`world` = 9effe5f (the CI fix only: `?aa=smaa` out, the JS guard back under 410 kB), pushed, CI green;
`s64` pushed as a branch (the hour bar); /coast/ not redeployed (still s63).** `npm run size` is in the gate now. On
`s64`: at each calm rest a thin hour bar just above the controls (drag, tap, wheel, Shift + arrows; settles on the
nearest named hour; the light lingers near each), readiness (no load mid-drag), the slider for assistive tech. The
owner tried the options on his phone over the LAN and picked (D104); ranges from hour sheet v3 (D105): beach and cove
Golden-Blue hour, arch Golden-Night, falls Sunset-Sunrise, inlet Before dawn-Sunrise. Phone fps not measured.
Next: prompt `.superpowers/coord/PROMPT-s65.md` (the phone on USB, then Stage 3 session 3).
Before that: 2026-12-11, **s63: back to the video (D101, D102).** The owner dropped the north star's steering and
the wind; the build is the s51 look of his friend's video plus the invisible fixes, with six fixes on top (move 3's
land, fireflies, the moon's path, the inlet's stones/beach/green, the arch's crest), the aurora on live noise and
shadows by a measured GPU bench. **Shipped: `world` = s63 (dce1f40) on origin, /coast/ redeployed (owner: "Push and redeploy"; aurora "Keep live").** Log:
`docs/handover/sessions/2026-12-11-s63-back-to-the-video.md` (read "Open" first). Stage 3's visible part (T6-T16)
is next work, with his phone rounds. Gate now includes `npm run build` (T1 had broken it unseen).
Before that: 2026-12-10, **s61 late: three lanes (D99, D100): the hour split and the wind's first session merged into
`s61` (not pushed, not shippable: the wind is over budget and moves 3-4 are bare); Stage 1 measured (early compiles
no gain, reverted; FSR over limit; the wind field halved).** Owner's laptop/phone tests in one batch:
`.superpowers/coord/END-TESTS-s62.md`; lane state at the top of `.superpowers/coord/PROMPT-s62.md`.
Before that, same day, **s61: WebGL2 shows the world again; /coast/ redeployed twice; CI green; B4 built and held
(D98).** Log: `docs/handover/sessions/2026-12-10-s61-webgl-ci-b4.md` (read its "Carried to s62" first). **`world` =
`s61` on origin, /coast/ redeployed with all of it, B4 included (owner: "go ahead").** Shipped: the
WebGL2 fix (three r186 dropped a depth read's `.x`), then the project lanterns' keyboard twins (an old test-flight CSS
rule hid them since s47) and WebGL2's baked-only shadows (8-12 ms a frame less there). B4 (the lanterns one material
family): programs 78 → 72, no speed change you would notice; shipped after the re-measure. three r187 rolled
back (its `compileAsync` race; wait for r188). The measuring hooks drive the flight again; the census on WebGPU: live
shadows (phones) put Golden and the cove at ~100 draws. Phone not measured (not plugged in). Next: prompt
`.superpowers/coord/PROMPT-s62.md`.
Before that: 2026-12-10, **s60: B3 done: every Perlin noise reads a baked picture; Go on ~4.7 s sooner (D97).** Log: `docs/handover/sessions/2026-12-10-s60-b3-noise-done.md` (read its "Carried to s61" first). Branches `s58`, `s59`, `s60` **pushed to origin as branches** (owner: "push them"); `world` still = s57, /coast/ not redeployed. The owner chose the baked picture (`v`) for the sea, aurora and lantern papers from side-by-side stills and clips, then "go with v for all remaining parts". Every read goes through a frame tilted at irrational angles (a straight read repeats every 16 cells; the approved straight sea showed a speck grid), with gains to mx's contrast; `?nz` and the lattice way removed. Serial cold compile 38.2/32.1 → 14.9/16.4 s; hurried visits (5 pairs, clean machine): Go on median 20.9 → 16.2 s, new faster 5/5, world whole < 15 s; freezes no clear change. Owner viewed it on the laptop: "it felt good". Found after the close, pre-existing: on WebGL2 (no WebGPU) the screen stays dark (the near-field defocus pass's depth read does not compile): s61 first. Phone not checked. Next: that fault, B4, then re-measure; prompt `.superpowers/coord/PROMPT-s61.md`.
Before that: 2026-12-09, **s59: B3 begun: the sea's noise two textured ways behind `?nz`, waiting for the owner's eyes.** Log: `docs/handover/sessions/2026-12-09-s59-b3-noise-sea.md` (read its "Carried to s60" first). Branch `s59` (on local `s58`), **not pushed**. A CPU port of three's mx Perlin (within 2e-5 of the GPU); `noise.ts` gives `noise2`/`noise3`/`noise3v`: `?nz=l` a lookup table (mx's grain, no repeat), `?nz=v` the spec's baked picture (repeats every 16 cells). The sea's cold compile ~7 s → 2.2-2.4 s (`l`) or 1.1-1.3 s (`v`); whole-load sums within noise. D47 at `?tier=low`: no visible difference but the clock; 70 s clips at the two shore rests for the owner (`.superpowers/s59/d47-stack/clip-r0.mp4`, `clip-r4.mp4`), not yet watched. Next: prompt `.superpowers/coord/PROMPT-s60.md`.
Before that: 2026-12-09, **s58: Stage B measured and reordered (D96); B1 and B2 done.** Log:
`docs/handover/sessions/2026-12-09-s58-stage-b-measured.md` (read its "Carried to s59" first); spec
`docs/superpowers/specs/2026-12-09-stage-b-shader-cost.md`. Branch `s58` (on `s57` = origin/world + D95's docs),
**not pushed (owner: "Not yet")**, /coast/ not redeployed. Land and rock were already one material each; the load's
compile time is in three's MaterialX noise (sea 6.6 s, aurora, lantern papers, rock, terrain, falls; 36-37 s of cold
builds in all, serial), two graphs compiled twice, and the post chain rebuilt at tier changes. B1 (one WGSL text per
graph): look proof identical, Go on ~3 s earlier at the median (24.4 → 21.4 s), freezes fewer, not proven. B2 (post
outputs kept): no rebuild in moves. Next: B3, the noise as a baked texture, file by file, sea first; the patterns move
(only their character stays), the owner judges each place. Phone not checked. Next: prompt
`.superpowers/coord/PROMPT-s59.md`.
Before that: 2026-12-09, **s57: live shadows only where the GPU has room; Phase C done (but C8's input split);
Phase D's first round kept today's picture (D94).** Log: `docs/handover/sessions/2026-12-09-s57-shadows-phase-c.md`
(read its "Carried to s58" first). **`world` = s57, pushed** (owner: "update docs and push"; s54-s57 fast-forwarded,
CI checks only, /coast/ not redeployed: that is `main`, on the owner's word).
26aac46 reverted; live cascades off on Intel GPUs (decided at load), a shadow decal under the lanterns on the sand;
move-1 stutter clearly better (frames > 100 ms median 9 → 0), freezes and load likely better, not proven. The 6-10 s
after Go on is the test driver, not the app. Phase C: cave set, clouds' low layer, constant switches, the scroll
journey (and the live spot glints, owner: remove), bench on demand, `world/build.ts` and `app/reveal.ts`: look proof
identical each time; `dist` 51 MB, `boot.ts` 1,127 lines. Phone (Brave): unchanged, keeps its shadows. Open: Brave
hides the GPU vendor (the owner's Brave keeps the cascades; second signal in s58), FSR1 for the low tier, `input.ts`.
Next: prompt `.superpowers/coord/PROMPT-s58.md`.
Before that: 2026-12-09, **s56: the engineering bar written (D93); the freeze measured to its floor; Phase C begun.**
Log: `docs/handover/sessions/2026-12-09-s56-freeze-bar-and-phase-c.md` (read its "Carried to s57" first). Branch `s56`
(on `s55`, on `world` = s54), **not merged, not pushed**. Read the technical-budget page every session (the owner's bar:
budgets, the whole system first, web search for known patterns, root fixes, say what was not checked). The hurried
visitor's freezes come from a saturated 4-thread CPU, not one cause of ours; the shadow pre-build (26aac46) did not
help: **the owner decides whether to revert it**. Phase C: C1, C4 (part), C7 done (Biome 0 errors, `public/world` 58 MB).
Next: prompt `.superpowers/coord/PROMPT-s57.md`.
Before that: 2026-12-09, **s55: the owner flew the wind on the laptop and the phone: kept (D92).** Log:
`docs/handover/sessions/2026-12-09-s55-wind-flown-and-load.md` (read its "Carried to s56" first). Branch `s55`
(on `world` = s54), **not merged, not pushed**. The plankton answers the pointer again (the wake sparks out); move 2
~26 s at the cruise the owner picked ("c feels right"); phone: "everything felt good"; `?wk`/`?wf`/`?wl` out. Load,
measured old vs new alternating: Go on 27.6 → 23.4 s (median); the sea's shader starts beside stage A; Go on answers
0.9 s into the loader's exit (owner: "better"); the baked maps decode in a worker; B8 done. **Not fixed:** a hurried
visitor's move-1 freezes (0.4-2.4 s, also in s53; four fixes measured and dropped; the rest of the cost is in Chrome's GPU process).
Look proof and D47 passed (s55 adds no shader change; the 21 shots differ only by animation).
Next: prompt `.superpowers/coord/PROMPT-s56.md`.
Before that: 2026-12-09, **s54: the wind round (D90) built, not yet flown; Phase B begun (D91).** Log:
`docs/handover/sessions/2026-12-09-s54-wind-round-and-load.md` (read its "Carried to s55" first). Branch `s54` (3
commits on `world` = s53), **not merged, not pushed**. Wind (`?wind&wm=1,2`): gentler (settle 1.8 s, sideways ≤ 7 m/s),
no snap back (held, eased home over ~15 s), move 2 ~41 s (was ~107), wake light, Blue hour's plankton lights the wake,
the grass answer dropped (did not read); 30 fps over open water at speed on this laptop. Load: shaders were pre-built
for a render context never drawn (the sea compiled twice); fixed, far parts after the loader, Go on waits ≤ 6 s for
its next place; quiet loads 24.4 / 17.9 s to Go on (baseline 35-43 s) but not yet measured back to back. The owner
has not flown it; the phone was not on USB. Next: prompt `.superpowers/coord/PROMPT-s55.md`.
Before that: 2026-12-08, **s53: Stage 0 flown. The owner: "Yes, with changes" (D90). The wind goes ahead.**
Log: `docs/handover/sessions/2026-12-08-s53-stage-0.md` (read its "Carried to s54" first). Built on `s53`, now
`world` (pushed): the wind prototype behind `?wind` (`&wm=1,2` for move 2), the 5×9 hour sheet (`?hour=k`; 23 fine,
15 fixable, 7 hide, one cause: parts belong to an hour, not a place), P2 (move 4's sun strobe gone), G1 (Enter on the
end card's link), Phase A (credit link, noscript, README, case study, LICENSE, the portfolio's share card). /coast/
redeployed (db5fbe8), portfolio `main` pushed (e412d4e). P1's blade is far flat land seen edge-on, not fixed
(Stage 2). Next (s54): his changes to the wind first, then the phone ride; prompt `.superpowers/coord/PROMPT-s54.md`.
Before that: 2026-12-07, **s52: the audit (D88) and a new direction to the end (D89). Docs only.**
**After the ritual read `docs/superpowers/specs/2026-12-07-coast-north-star.md`: it is the guide for every session
from here to the finish** (the idea "you are the wind", four pillars, six stages with gates, eight finish checks).
D89: the owner lifted his earlier decisions as limits and asked for something amazing, impactful, with class; the
north star is a proposal until he has flown Stage 0's prototype and said yes. Also read `docs/handover/research/2026-12-07-s52-strong-gpu-ride.md` (a friend's RTX 5060: timelines, screenshots, a
full ride; it corrects the audit and adds Phase P to the plan). Then the audit and the repair plan:
The owner asked whether
the work is really done and to tear it apart: it is not done. Read, in this order, after the ritual:
`docs/handover/research/2026-12-07-s52-audit.md` (every finding with its evidence) and
`docs/superpowers/plans/2026-12-07-after-the-audit.md` (phases A–H, sessions s53–s57; **nothing in it is approved:**
its §0 has eight owner questions with a default each). Log: `docs/handover/sessions/2026-12-07-s52-the-audit.md`.
In short: first visit ~44 s to a control (world whole at 29.5 s, then 16 s of waiting for "calm"); this laptop shows
960×540 stretched; the land between the rests is the weakest part; "in progress" wording, no README, no name on
Coast; Enter on the end card's link restarts the flight; the nine-stop world's dead code still ships. Branch `s52`
(docs) is not merged or pushed: the owner's word first.
Before that: **s51 closed: Coast shipped, the D79/D80 plan is finished (D87).** Log:
`docs/handover/sessions/2026-12-07-s51-speed-and-switches.md` (parts 1 and 2). s51 (session 5 of 5): plants drawn by
index and only the cells in view, ~130 tuning switches removed (defaults in source; kept `tier p stop rest hud stills
webgl nogl aurora gpu up sharp aa ld`), sound context made at load, far parts join after the camera stops, the
governor's failed climb steps back; move 1 ~32 → ~42 fps, move 2 ~44 → ~50 fps on this laptop, looks unchanged (proof
in the log, D47 rechecked). Owner: "looks the same, feels smooth on phone - ship it". `world` = 6aac80b, pushed;
**live at https://vaibhavmannq.github.io/coast/** (coast-deploy f744f59). **No work is planned.** Carried, for the
owner to pick up or not: first visit ~44 s to Go on (laptop, fresh profile), move 3's smear on the low tier, ~4 s of
~20 fps at rest 0 after loading, Biome's 2 old errors. Start nothing without the owner.
Before that: s50 restart closed (see `docs/handover/sessions/2026-12-06-s50-falls-and-inlet.md`, its
"Restart" section and "Next (exact)"). **2026-12-07 (s50 restart, alone, D86):** the owner kept the falls and lanterns as
before (`?s50` removed) and the air rush (`?rush` removed); the cursor trail now Blue hour only. Sunrise's sun reads as a
sunrise (the dome darker at Sunrise, a gold lobe, cards toward the sun cream-gold; `?srsun`, `?srcg`); R3's rim trees lit
by the aurora (`?rimt`); moves 3 and 4 without dark stretches (the aurora comes in as the sky darkens and stays through
Midnight's light); Night's clouds lose Blue hour's violet with the blue (`?bcn`). D47 checked, unit 658/658. The plain's
smear at speed = the low tier: session 5. Push `world` on the owner's word; /coast/ waits for session 5.
Before that: s49 closed (see `docs/handover/sessions/2026-12-06-s49-clouds-sun-road.md`,
`docs/handover/sessions/2026-12-06-s50-falls-and-inlet.md` and their "Next (exact)"). **2026-12-07 (s49, alone,
D85):** the owner rode it: scenes 1–2 kept; the controls icons only with a 2.5 s fade in moves, `?` removed; Dusk's
lanterns lit before the water shows; no tap through the loader, no bare-page flash; speed measured (session log
table: ~1–3 fps in moves for the new sky); move 3's salmon glow and the manifest tool fixed. `world` pushed;
**/coast/ waits for session 5.** Next: s50 restarts (session 4 of 5) from `world`. **s49 (session 3 of 5):** clouds at every rest (a thin volumetric high sheet over the
cards, `?hs=0` before), Sunset's sun road in dashes (`?ssr=1,1,0,0` before), Night's moon a crescent with a small halo,
move 4's sky seam gone, Sunrise's far land hazed. **s50 (session 4 of 5):** aurora curtains ahead of move 3 and softer
curtain ends, basalt outcrops on move 3's plain, the falls' spray and framed lanterns (`?s50=0` before), the sunrise
lace calm, sound (no cave loop; an air rush by speed, `?rush=0` off). Merged into `world` (ff to s50), unit 658/658,
D47 checked; **not pushed, /coast/ not redeployed: owner's word first.** Session 5 = speed (the sheet and the road
first), then ship.
**The plan is D79/D80: Coast shows the owner's skills in four scenes, the viewer in control; 5 sessions (s47–s51), then
ship to /coast/ and stop.** Vision (approved): `docs/superpowers/specs/2026-12-06-coast-four-scenes-vision.md`.
**s47 (session 1 of 5) built the route and the controls** (plan `docs/superpowers/plans/2026-12-06-coast-four-scenes-s1.md`):
five rests (Golden, Sunset, Blue hour at the arch, Night at the falls, the inlet at sunrise), four moves, three long
crossings; Go on / Back / Pause; the governor now runs in the flight. Round 2 took the owner's six items (D81):
controls lit by the hour, Golden's blacks lifted, move 1's own meadow and a seaward gaze, Fly again at the last rest.
Round 3 (D82): **no cloud passes** (owner: "i don't like the concept of clouds at all"): open crossings, speed changes
eased (≤ 40 m/s²), the light running evenly through the hours, a new last move gliding down onto the beach at sunrise,
pebbles there. ~81 s of motion. **Live at https://vaibhavmannq.github.io/coast/** (s45's journey replaced; the
/coast/flight/ preview removed). Round 4 (D83): phone ride good; smooth across the whole run (unit-tested), Dusk's
lanterns light up instead of popping in, Golden's lantern ends the ride, grass with the end pebbles; move 3 25.5 s
(owner's call, D84 in s48: **keep 25.5 s**). **s48 (session 2 of 5):** a line per rest (the scene and the skill it
shows), an end card (Fly again, Share, a link to the portfolio), share tags with a card image, reduced motion as
cross-fades, `?` for the keys, five stills for devices with no GPU; the old Next ride's → no longer scrolls the page
under the flight. Laptop fps measured (move 2 ~2.5 fps lower than s47, cause not found: session 5). Next: owner rides
it, then commit/push/redeploy on his yes; s49 = session 3 (scenes 1 and 2 polished).
The world is not the portfolio (D74). Older plans are records, not to-do lists.
**After the three files of the ritual, also read
`docs/superpowers/specs/2026-11-11-world-design-amendment-1.md` and `docs/handover/research/README.md`.**
The owner switches accounts and models between sessions: always start fresh from these files, never resume.

## 1. What this is

Vaibhav's first personal portfolio, live at https://vaibhavmannq.github.io/ (repo `vaibhavmannq/vaibhavmannq.github.io`,
local `V:\Pdf\Project\my-portfolio`). The current live site ("Moonsink Shore", a moonlit sea, four pages, one moon) is
documented in `docs/HANDOVER.md` and `docs/superpowers/specs/`. **D74 (s44): moonlit STAYS the portfolio, at the root.
The world below is no longer the portfolio: it is a short shareable experience, the portfolio's lead project, linked
from it once finished (D72). No About/Projects/Contact content goes into the world; nine stops stay.**

The new site: **a night's walk through one original coastal world, rendered live in the browser.** The visitor arrives in a
cove at Golden hour; scrolling flies the camera along the coast and inland through nine places while the light turns
(Golden hour → Sunset → Dusk → Blue hour → Night → Deep midnight → Before dawn → First light → Sunrise). Each place is a
camera stop with the section's text. Things in the scene respond to hover and open on click (the projects live on
floating lanterns at the Night lagoon). Inspired by Wuthering Waves' night moods; everything is original, no game assets,
no borrowed set pieces (no towers, piano, etc.).

## 2. Where we are (2026-11-19, after s20)

> **s51 removed every `?` URL switch named in this file and in the session logs, except `tier p stop rest hud stills
> webgl nogl aurora gpu up sharp aa ld`** (the approved defaults are written into the source). The other names below
> (`?sky=photo`, `?stacks=old`, `?srsun`, `?hs`, `?s50`, …) are history: they no longer do anything.

- **Look: approved.** All nine hours exist as full-quality Blender renders (1920×1080, hybrid style), judged hour by hour
  and called "amazing". They are the **art direction** for each stop, not site pixels.
  Files: `.superpowers/brainstorm/lookdev/real/out3/out3/<hour>_hybrid_vivid.jpg`. Canvas: https://claude.ai/artifact/MDWVPSyo5eQF3p7rzMBsdY
- **World: decided.** Terrain formula + placements in `.superpowers/brainstorm/lookdev/real/coast.py`; the JS port
  (`.superpowers/spike/golden-cove/src/world.js`) matches it to 0.05 mm.
- **Direction: real-time 3D** (D7), production recipe D8.
- **Golden cove vertical slice, round 2 (s02).** `.superpowers/spike/golden-cove/` (throwaway, not in git).
  ≈3.0 MB per visit (was 12.1); first view 2.6 s at 10 Mbit/s; low/mid 60 fps through the flight on this laptop;
  3D trees, grass parting, pebbles, Sunset sky fixed, phone fixes, two-sky/one-sky switch.
  Verdicts: Golden ≈82%, Sunset ≈80%, whole stop ≈70%. Offline report: `.superpowers/spike/golden-cove/report/golden-cove-slice.html`.
- **Decided in s02:** D9 speed bar (name < 1 s, first view < 3 s on 10 Mbit/s, stop < 5 s, 60 fps on the default
  setting, ≈3 MB per stop); D10 two skies. Phone round 2: 52–60 fps on low, 54–60 at stops on high (WebGL2).
- **Parked:** grass parting feels weird on touch (owner); fade rocks/trees in instead of popping; phone default too low.
- **s03: design drafted** (owner skipped questions: "do it, then show me"; all nine scenes before any text):
  `docs/superpowers/specs/2026-11-10-realtime-world-design.md` (committed on `world`). Owner's view of it:
  `.superpowers/design/realtime-world-design.html` (offline). Found: the route is 5.8 km (four flights of 1-1.7 km)
  and the ground formula shows box edges from the air, so the build order is M0 rough whole night, M1 world pass,
  M2 the four unknowns (aurora, cloud sea, falls, cave), then places M3-M7, polish M8, text M9, launch M10.
- **Owner approved the design** ("everything looks good on paper, let's go"): D11–D14 recorded.
- **M0 done** (cdf951d; owner's phone test 2026-11-11: "running smoothly"). What made the phone smooth: s05 log.
- **M1, the world pass: done** on `world` (HEAD efe88a5, not pushed). Land outside the camera views is reshaped
  (wandering edges, ridges, gullies), trees and scrub along the flights, the last flight flies sideways, distance fades
  into the sky's horizon colour. Phone over USB: 59+ fps on every tier; owner's hands-on test: "feels good"; D16–D18
  recorded; fresh whole-branch review done, its four important findings fixed. Details, numbers, my % per flight:
  `docs/handover/sessions/2026-11-11-s06-m1-world-pass.md`. Every ruling and deferred minor:
  `docs/handover/ledgers/2026-11-11-m1-the-world-pass.md` (M0's is beside it).
- **M2, the four unknowns: started in s07, stopped part-way on the owner's word.** Plan:
  `docs/superpowers/plans/2026-11-11-m2-the-four-unknowns.md`; ledger (every ruling, every %):
  `docs/handover/ledgers/2026-11-11-m2-the-four-unknowns.md`; log: `docs/handover/sessions/2026-11-11-s07-m2-started.md`.
  - **Task 0, Research phase (D20, owner): first pass only.** The reference sheet is still owed.
  - Tasks 1–4 done and committed on `world` (5 commits, **not pushed**): the numbers in `shots.json`, `npm run compare`,
    the Blender export (`npm run world:blender`), the **aurora** (my 86–88 %), the **sea of cloud** (my 78 %).
  - Task 5, the **waterfall**: code written, tests green, committed as wip (147a61d), **never seen running**.
  - Task 6 (cave) and Task 7 (cost per part, phone over USB, verdicts, owner's page) not started.
  - Nothing has been measured for speed, on the laptop or the phone. The owner has seen nothing yet.
- **s08 was research only (no code):** `docs/handover/research/` now holds three.js r186 notes with exact API
  patterns, the M2 reference sheet (draft, with a watch list for the owner) and notes for M3–M10. **Read
  `docs/handover/research/README.md` before planning or building.** Log: `sessions/2026-11-11-s08-research.md`.
- **The owner gave full creative freedom in s08, cameras and design included (D22), accepted every idea in
  `research/inspiration-and-ideas.md`, and said yes to sound (D23).** My critique of the nine places and what I
  would change is `research/design-review-and-proposals.md`: Night redesigned, the stacks re-scattered, new
  cameras at II, III and VII, flights as shots. None of it is built or shown yet, and the spec is not amended.
- **Also from the owner in s08:** land from real reference, not imagination (D24); the world interactive "like we
  are in open world" (D25); a smooth, unhurried journey (D26). **All of D21–D26 is gathered in
  `docs/superpowers/specs/2026-11-11-world-design-amendment-1.md` (draft; it wins over the spec where they
  differ).** It holds Night's redesign brief (§5), look-around and spots (§6), the new pace (§7), and the
  changed build order (§10: a new M2.5, "the world from reference").
- **D24 covers everything, look and behaviour:** `docs/handover/research/reference-book.md` is the standing
  reference (an entry per element, real numbers, what gives a fake away). Cite it in every plan task.
- **Amendment 1 is approved (D27):** the owner accepted every recommendation; free roaming waits until after M8;
  the fallback stills come from the live site (no Blender round). Content answers: `research/owner-checklist.md`.
- **The owner added 128 reference photos and clips** to `.superpowers/refs/` (local, not in git). I viewed all of
  them; `research/owner-references.md` says what each element should take from them (D28). His motion video
  means: pointer parallax first, and something always moving.
- **s09 (2026-11-13): M2 continued, on `world`, pushed (15e5c8a).** The waterfall seen and fixed (78 % look);
  the new pace built (41 screens, camera top speed, a **Next** ride button and keys); pointer parallax built (works,
  but invisible until stops get near layers); aurora and cloud re-judged against the owner's photos (both 68 %);
  **the cave built** (Task 6, 74 % vs render); **costs measured on the laptop** and the cave/aurora/cloud made
  cheaper (Before dawn 60 fps at mid; flight at mid 59 fps, 0 frames over 50 ms; Midnight at mid still 47 fps, a
  scene cost for M6). Every number: the M2 ledger, "Session s09". **Phone measured at the end (WebGPU and WebGL2): 60 fps at every M2 stop and through the whole night on all tiers, 0 frames over 50 ms. M2 closed on my side; all four approaches kept.**
- **M2.5 plan written** (`docs/superpowers/plans/2026-11-13-m2.5-the-world-from-reference.md`); the owner chose
  subagent-driven execution. **s10 (2026-11-13): Tasks 1–3 done on `world`, not pushed** (ledger:
  `docs/handover/ledgers/2026-11-13-m2.5-the-world-from-reference.md`; working copy with briefs and reports in
  `.superpowers/sdd/2026-11-13-m2.5-the-world-from-reference/`):
  - Task 1: `npm run compare` shows the owner's photos as a third column (`.superpowers/refs/compare.json`).
    Before set for M2.5: `.superpowers/m25/before/`.
  - Task 2: one world state per hour (sun/moon height, moon phase, wind from the sea, Beaufort force); spray,
    cloud drift (0.4 × wind), sea chop and aurora dimming read it. Behaviour 80 %, look unchanged on purpose.
  - Task 3: **found that the live site has no stacks and no arch** (Blender only). The headland line is now pure,
    tested data in coast.py (falls seaward, uneven gaps, split pair, stumps, reef, shelves, fallen blocks, a
    remnant landward of the arch). Layout 58 % vs the owner's `cove-and-stacks` 12; still flat-topped posts.
  - **D29:** stacks and arch come in as Blender meshes; **Task 3c** added to the plan (spires, wedges, flared feet).
- **s11 (2026-11-13): M2.5 Tasks 3b–9 built on `world` (8ae305a..91d9b1d), not pushed.** 3b/3c subagent-driven,
  4–9 inline (owner: save tokens). The live world now has the lopsided arch and the headland stacks (Blender meshes in
  a place pack `public/world/stops/headland/`), tide bands, tinted shadow floors, night haze, glitter roads, a real
  crescent moon (the s07 bug was GPU `cos` precision), look-around (drag), Golden's paper lantern (parallax slide
  measured **3.0 %** of the width) and two spots to walk to. **D30: 5 MB per place.** Phone over USB: 60 fps
  everywhere, 0 frames over 50 ms. Open: laptop flights stutter with the rock in view (1–9 frames > 50 ms), the
  lantern still reads as a box, the final whole-branch review was not run (R33). Owner's page:
  https://claude.ai/artifact/9JhoxnNjFJcFhm8Ukape4A
- **s12 (2026-11-16): M2.5 final review done, one TDD fix pass (9a174b4, 7497f48), not pushed.** The headland pack
  no longer holds back (or breaks) the ground and sea; a sideways swipe mid-flight no longer strands the visitor;
  **the Blender stills are off over the live world by default** (R34, `?stills=on`); rock moss per vertex. The laptop
  flight stutter traced: GPU headroom on mid at 1080p in Dusk→Blue hour and Night→Midnight (15–21 ms/frame without
  the rock; rock adds 2–7 ms near Blue hour; A/B 7 vs 5.5 stutters/flight) → scene cost for M4/M6, not fixed.
- **s12, after the push:** a visitor's night on this laptop measured (governor settles on **low**; every flight
  0 slow frames except two first-trip freezes into Night and Midnight); Next-while-arriving fixed; the freezes cut
  from 0.73/0.82 s to 0.48/0.70 s (one-pass aurora/cloud, stage B builds for the scene pass); the mirror's first
  build of those two is still open (R38). Blender exports byte-stable (cave.bin triangle order). All pushed
  (…d5afa9e). **Phone, a visitor's night:** starts at high, settles on mid at Night, every flight 59–60 fps, the same
  two first-trip hitches only 0.17 s and 0.20 s (`.superpowers/m25/phone-visitor.mjs`).
- **s13 (2026-11-16): M3 started, inline, on `world`, not pushed (2f3d80a, acd7442).**
  - Research phase: `research/m3-cove-references.md`.
  - Plan: `docs/superpowers/plans/2026-11-16-m3-the-cove.md` (Tasks 0–8).
  - Ledger: `docs/handover/ledgers/2026-11-16-m3-the-cove.md`.
  - **Done:** Task 0 (research), Task 1 (37 k grass and flower plants made in the browser, each stop draws its own)
    and Task 4 (new cameras: Sunset down in the meadow, Dusk high looking down; D31, R42).
  - Low: 60 fps at the five cove stops. Mid: Sunset 55, Sunrise 53, Dusk 45 (the plants 1–3 ms; Dusk's mirror
    alone over budget looking down).
  - Phone not measured.
  - My looks: plants 68 %, Sunset 62 %, Dusk 35 %. **No cove place near 85 % yet:** the slab, the trees and the
    lanterns decide them.
- **s14 (2026-11-16): M3 Tasks 2 and 5 done, inline, on `world`, not pushed (482ccce, eb1154b).**
  - **Task 2:** a cove place pack `public/world/stops/cove/` (0.75 MB): the 24 cliff columns at Golden and Sunrise
    and the grove (43 Poly Haven trees and shrubs as wood plus leaf cards with bent normals), exported by
    `npm run world:blender` (now also runs Golden hour). The grove is pure data in coast.py (`grove_plants`).
  - **Task 5:** Dusk's 44 lanterns (strings, lit one by one on arrival, drifting, with streaks), one paper look for
    every lantern, and the lantern thread (claim at Golden → Dusk → First light's shallows; sessionStorage).
  - **D32:** things on land follow the live 8 m height grid, which lies 2–5 m under coast.py's formula along the rims.
  - My looks: Golden 64 %, Sunset 68 %, Dusk 58 %, First light 55 %, Sunrise 70 %. **Still no place at 85 %.**
  - Low: 56–60 fps at the cove stops on the warm laptop; cliffs and grove cost 2–5 ms of GPU. Mid is over budget at
    Dusk and Sunrise with or without them. **Phone not measured** in s13 or s14.
  - `horizon.spec.ts` (e2e) fails on clean HEAD too: pre-existing, open.
- **s15 (2026-11-16): M3 Tasks 3, 6, 7 done, inline, on `world`, not pushed (fddc8d3, fbd9e92, 07c5bfe).**
  - **Task 3:** First light's mist as a layer in the scene's one fog (`mist.ts`, no draw; the built-in height fog
    was tried and dropped, R53); the surf foam follows the wind force everywhere (R54).
  - **Task 6:** the life layer (`life.ts`, one sprite draw): gulls, bats, the Sunrise flock, petals, dew, and a fish
    ring on First light's mirror.
  - **Task 7:** one walk at Sunset, Dusk, First light (to the visitor's lantern) and Sunrise; glints and twins only
    at their own stop.
  - My looks: Golden 66 %, Sunset 68 %, Dusk 60 %, First light 66 %, Sunrise 72 %. **Still none at 85 %.**
  - Low 54–60 fps at the cove stops; mist and life cost nothing measurable; Golden at 14 materials (the cap).
  - Phone: cove stops 59–60 fps at mid and high; the first flight into Dusk hitches (3 frames, worst 117 ms;
    present in the s14 build too). Task 8 open: final review, owner page.
- **s16 (2026-11-18/19): M3 hitch fixed, look pass, final review, M3 finished; inline, on `world`, pushed (98d9b58..).**
  - The first flight into Dusk no longer builds shaders mid-flight (near parts compiled before the scene existed;
    Dusk's lanterns left the mirror, R65). Phone: 0 slow frames into Dusk, but measured on a build missing the grove.
  - Look: lanterns with a crown and a lit inside; light pools under Dusk's lanterns (their streaks had never shown:
    `positionLocal` vs `positionGeometry` in r186); bats' own outline; dome flower heads; Sunrise's walk ends on the
    arch; **Sunset's subject is one lone tree** (coast.py `LONE_TREE`, cove pack re-exported).
  - `world:report` now fails when the manifest is stale (the re-exported grove was refused at load).
  - Final review of M3 done: three important bugs, all fixed this session; two minors open (ledger).
  - Day 1 looks: Golden 70 %, Sunset 76 %, Dusk 70 %, First light 69 %, Sunrise 75 %.
  - **Day 2 (2026-11-19), M3 finished on my side (611323e, 1737fff):** `?cams=old` built; a backlit glow on the
    meadow's ground (Sunset); pebbles at Golden and First light; Golden's lantern out of the sun's road; a bolder First
    light mist. Phone (final s16 build): high all night, 0 slow frames into Dusk; cove stops 59.5–59.7. Gate green
    (`world:test` passed; e2e 23 passed, `horizon.spec` ×2 pre-existing).
  - **Final looks: Golden 76 %, Sunset 80 %, Dusk 74 %, First light 74 %, Sunrise 76 %.** None at 85 %; my
    recommendation: close M3 and carry the rest into M8 (list in the s16 log). Owner page with two questions (close
    M3? old or new cameras?): https://claude.ai/artifact/PrcvXudVZYCPSbpSAmFfU4
- **s17 (2026-11-19): M4, Blue hour, built on my side; inline, on `world`, not pushed (f950f6b..).**
  - Research sheet `research/m4-blue-hour-references.md`; plan `docs/superpowers/plans/2026-11-19-m4-blue-hour.md`;
    ledger `docs/handover/ledgers/2026-11-19-m4-blue-hour.md` (R76–R83); D35.
  - Built: plankton that lights only where water moves (rock waterlines, rare sparks, a trail under the pointer or a
    finger, the feet on a new wade spot); stars by magnitude against the sky's brightness (every night hour); scrub
    caps on the arch and stacks (the grove's shrub, placed in the browser); Blue hour's wind 0 → 0.5 and sand ribs;
    the flight to Night leaves under the arch's span with the gaze lifting.
  - **My looks: Blue hour 82 % at mid, 78 % at low** (before ~66 %). Not 85 (glare, boxy fallen blocks, low's
    mirror); I recommend closing M4 and carrying those into M8.
  - Speed: census inside D13; laptop low +1 ms at Blue hour, cove stops unchanged; nothing new to download.
  - Owner page with the asks (close M4; still M3's two answers, which arrived blank this session):
    https://claude.ai/artifact/R4rHJqRkc1hik7h7CsmRd9
- **s18 (2026-11-19): M5, Night, built on my side; inline, on `world`, not pushed (5e25461..).**
  - Research sheet `research/m5-night-references.md`; plan `docs/superpowers/plans/2026-11-19-m5-night.md`;
    ledger `docs/handover/ledgers/2026-11-19-m5-night.md` (R84–R98); D36.
  - Built: a bowl of ~1 900 basalt prisms made in the browser (`bowl.ts`), the crater's west rim lowered in coast.py
    (base re-baked) so the sky opens; a new camera 1 m over the lagoon; the moon as a crescent; the falls in two tiers
    of ribbons; Night's aurora as a corona (`corona.ts`) doubled in the lagoon, its green on the rock; fireflies that
    gather at the pointer and glowing reeds (`nightlife.ts`); one lantern per project plus the visitor's, hover lifts,
    click opens a card, keyboard twins (`projectLanterns.ts`, `overlay/projectCard.ts`); Night → Midnight up the falls.
  - **My looks: Night 72 % at mid, 70 % at low** (before 55 %), behaviour 78 %. Not 85 (even wall texture, bare rim,
    slim falls); I recommend closing M5 and carrying the rest into M8.
  - Speed: census inside D13 (Night 40 draws, 13 materials); low at Night +3.3 ms GPU, 59–60 fps; first ride into
    Night at low 0 slow frames (R38 measured, still M6's). Phone: Night 59.7 fps held still at mid and high; first-trip hitches into Night and
    Midnight as before (2 frames, worst 151 and 184 ms).
  - Owner page (close M5? phone): https://claude.ai/artifact/AQ9kvXB889kr9XvWbxerrs
  - Check scripts now run in one off-screen Chrome (`.superpowers/quiet-browser.mjs`; owner: no windows popping up).
- **s19 (2026-11-19): M6, Deep midnight, built on my side, and R38 fixed; inline, on `world`, not pushed (71a8e7d..).**
  - Research sheet `research/m6-midnight-references.md`; plan `docs/superpowers/plans/2026-11-19-m6-deep-midnight.md`;
    ledger `docs/handover/ledgers/2026-11-19-m6-deep-midnight.md` (R100–R110); D37.
  - **R38 fixed:** every part is built for the sea's mirror before it shows; three r186 had shared one camera uniform
    group between pre-built shaders (s12's upside-down view), now keyed per render context (`keyBuildsByOwnContext`).
    Laptop, first visit with no shader cache: into Night and Midnight 0 slow frames (old 500–1083 ms).
  - Midnight built: a designed ridge top of heather and grass (`ridge.ts`), the lone tree (cove pack), four ranges
    fading with distance (`peaks.ts`), the moon's road on the deck, smaller lumps, a late-night aurora (soft foot,
    pulsating patches); moonlit colours grey (Purkinje) at Night and Midnight.
  - **My looks: Midnight 74 % at mid, 72 % at low** (before 45 %), behaviour 72 %. Not 85 (heather as carpet, the deck's
    swells, the far plain, no earthshine); I recommend closing M6 and carrying the rest into M8.
  - Speed: census inside D13 (Midnight 38 draws, 10 materials); laptop low unchanged, mid cheaper. **Phone: R38 fixed (0 slow
    frames on every flight, tier high all night; old build 184/218 ms), Midnight 59.5–59.8 fps.** Firefox's smoke page-load bar (5 s) fails on this laptop in old and new builds.
  - The owner's six UI and motion sites (all milestones): `research/owner-sites.md`. (Kawaii Text Animation: dropped by the owner.)
- **Owner, end of s19 (D38): M3–M6 closed below 85 %, everything carried to M8; Sunset and Dusk keep the new cameras.
  M8 must fill Sunset's meadow view ("it feels empty"; the owner liked the old view): `?cams=old` stays as the
  reference until then.** No owner answers are pending.
- **s20 (2026-11-19): M7, Before dawn, built on my side; inline, on `world`, not pushed (a722889..).**
  - Research sheet `research/m7-before-dawn-references.md`; plan `docs/superpowers/plans/2026-11-19-m7-before-dawn.md`;
    ledger `docs/handover/ledgers/2026-11-19-m7-before-dawn.md` (R112–R122); D39.
  - Built: a passage of columns behind the chamber, made in the browser (`passage.ts`); the stop starts 14 m deep and
    walks to the old camera in 30 s or with the scroll (`walk.ts`; `?walk=0..1` holds it); the flight in backs in
    through the mouth facing the sea; the cave lit by the mouth's form factor (`caveLight.ts`) with Fingal's colonnade;
    one still pool mirroring the mouth, with drips; stones and stumps (`caveFloor.ts`); fungi in clusters that answer
    the pointer; leaf-shaped vines and moss (`vines.ts`); a faint skylight shaft, on by default (`?skylight=off`).
  - **My looks: Before dawn 72 % at mid, 70 % at low** (before 58 %), behaviour 74 %. Not 85 (stones barely read, a
    regular colonnade, a very dark deep start, thin vines); I recommend closing M7 and carrying the rest into M8.
  - Speed: census inside D13 (36 draws, 9 materials); laptop low +3–4 ms GPU at the stop, 60 fps; no new download.
    Cold first ride into Before dawn 0 slow frames; **out of it toward First light both builds freeze ~600 ms once
    (R121, open, older than M7)**. Phone: Before dawn 59.7 fps held still at mid and high; a ride into it hitches in
    both builds (worst 285 ms new, 368 old: R123, open).
- **Owner, end of s20 (D40): M7 closed below 85 %, leftovers to M8.** `world` pushed after the gate.
- **s21 (2026-11-20): M8 started, inline, on `world`, not pushed (625bfe3..).** Research sheet
  `research/m8-whole-night-references.md`; plan `docs/superpowers/plans/2026-11-20-m8-the-whole-night-polished.md`
  (12 tasks); ledger `docs/handover/ledgers/2026-11-20-m8-the-whole-night.md` (R124–R135); D41.
  - **R121 and R123 fixed (one cause):** the sky's hour slots get a binding each (`slotTexture`), the placeholder sky
    samples like a photo (`blankSky`), the eye's pre-build no longer culls. Cold whole night: 0 late pipelines.
  - **Sunset filled (D38):** a framing tree 8 m left, grass at the lens, drifts up the slope; `?cams=old` removed.
    Sunset 83 % mid / 82 % low.
  - A portrait framing per stop (`portraitYaw`); the first view waits behind the poster and a hairline loader for the
    opening stop's parts (cap 3 s past stage A); the cove pack is fetched with the base; the night cursor.
  - Phone: Sunset 59.6 fps at mid and high (old 59.4/59.7), every portrait subject in frame on the phone's screen.
  - Flights as shots (Task 6 done): Dusk → Blue hour skims among the lanterns toward the arch (84 %); Sunset → Dusk
    and Golden → Sunset fly sideways with the sea in view (80 %); out of the cave with a level gaze (72 %).
  - Look pass (Task 7) begun: Night 76 % (trees on the rim, varied walls; at 14 materials, the cap); Midnight 77 %
    (the pale slab was a bare patch at the feet; a flatter, lumpier cloud deck); Before dawn 75 % (stones that read,
    an irregular colonnade).
  - Open: R138 (a 216–366 ms frame ~1/3 into Dusk → Blue hour on cold rides, old path too, measured under low memory),
    R127 (a ~200 ms frame ~30 s after arriving at a stop, resting), R122, R101.
  - **This laptop has 7.7 GB; with the owner's apps open only ~1–2 GB is free. One test browser at a time, stopped
    after each run** (owner, s21: the test browsers were hogging RAM). `quiet-browser.mjs` now shuts its Chrome down
    when a check ends or crashes.
- **Owner, end of s21 (D42): the first view keeps waiting until the opening place is whole.** `world` pushed.
- **s22 (2026-11-20): M8 look passes and sound.** Run as a background job, which may not edit the main checkout: the work
  was done in worktrees (`s22`, then `s22-sound`) and fast-forwarded into `world`; the look passes are pushed (4cfdab0).
  - Task 7 closed: Dusk 78 % (mirror read smooth, the sky lights the land after sunset, grass at the lens), Golden 79 %
    (bloom capped at 3), Blue hour 83 %, Sunrise 78 % (side-lit blades, dew), Night 78 % (falls as wide as their
    layout), First light 78 % (a far mist bank); Sunset's slope probed, kept (needs content, not light). D43, R148–R155.
  - **Task 9, sound: built and approved (D44).** Eight CC0 loops (Freesound), `src/sound/`, the Sound button top right;
    picks and candidates on `.superpowers/sound-listen/` (local).
  - Task 10 in part: a lost GPU hands the view to the stills; the manifest preloaded.
  - Phone: Dusk, Night, First light, Sunrise 59.6–59.7 fps at mid and high (old 59.4–59.8). Not measured: R138, R127
    (laptop 0.9–2.2 GB free all day). 0 pipelines on every cold
    flight (R38 holds).
  - **Closing round: M8 done on my side.** Sound on the phone 59.5–59.6 fps on every flight; R127/R138 closed (not ours);
    Task 10 (Golden 60 fps at mid here), Task 11 (stills captured live, landscape + portrait), Task 12 (gate, review:
    no important findings). D45, R157–R159. None of the nine places at 85 % (Sunset and Blue hour 83).
- **Owner, end of s22 (D46): M8 closed below 85 %; M8.5 next, before the text.** M8.5 is driven by the owner's own
  hands-on testing (likes, dislikes, reviews), rounds until nothing he minds; the M8 carry list is its starting backlog.
  Plan: `docs/superpowers/plans/2026-11-20-m8.5-owner-hands-on.md`.
- **s23 (2026-11-21): M8.5 Task 0 done** (log `sessions/2026-11-21-s23-m8.5-start.md`, ledger
  `ledgers/2026-11-21-m8.5-owner-hands-on.md`). The owner tests at `http://localhost:4181` (laptop Chrome; phone Brave
  over USB + `adb reverse`); his guide: `docs/handover/m8.5-how-to-test.md`; starter `.superpowers/m85/start-test-build.cmd`.
  The `?hud` panel moved below the Sound button (R160).
  - **Round 1 in (owner, 22 screenshots): 17 items triaged in the ledger; 0 accepted yet.** #1 (waves) built twice; the
    second try (c024828: moving ring mesh, lace foam, spray) is **rejected (D47)**: foam like cracked tiles, the water
    "divided" along every flat shore, Blue hour's flares in rows; "the original water looked better". It is still in
    the code on `world` (not pushed). #2 measured and planned. Chrome's Modern Web Guidance installed as a plugin.
- **s24 (2026-11-21): M8.5 Round 1 batch 1 accepted, the GPU's limit, ultra, the governor** (log
  `sessions/2026-11-21-s24-m8.5-round1-batch1-gpu.md`; ledger R165–R177; D48, D49; not pushed).
  - Original water back; waves later behind `?sea=new` (D48). Owner accepted #6, #7, #11, #16, the card and scrollbar.
  - #17 part 1: limits measured (laptop holds 60 up to low ×~0.6; the phone up to ×1.25 everywhere but Night); a fourth
    tier **ultra** (×1.15); the idle mode no longer drops readers to low; the governor steps up only in flight, any
    time (D49). Phone: ultra all night, 59–60 fps.
  - #17d (the upscaler) is a WIP commit, off, never seen running. Check scripts this session: `.superpowers/m85/`
    (`world-sheet.mjs`, `gpu-sweep.mjs`, `phone-night-cdp.mjs`, `flight-ab.mjs`, `card-check.mjs`).
- **s25 (2026-11-21): M8.5 Round 1 batch 2** (log `sessions/2026-11-21-s25-m8.5-round1-batch2.md`; ledger R178–R184; not pushed).
  - #17d the upscaler behind `?up=1`: works, barely visible, costs 1–2 ms at low; my call: keep it off.
  - #3b the light turns through the whole flight; no false sun, moon or aurora while one light hands over to another.
  - #2: columns on Golden's right bank, shrubs on Dusk's slopes (`src/world/crags.ts`, per stop); Sunrise's left is #13.
  - Owner: stacks' scrub caps removed. Research for #9 and #13 in `docs/handover/research/m85-*.md`; the owner's photos
    and the yardstick in `research/m85-owner-photos-s25.md`. Batch-end checks: `world-sheet.mjs`, `netcheck.mjs`, `census.mjs`.
  - Batch 2 accepted and pushed (D50). #4 Sunset's poppies and #5 Dusk's silhouetted stacks and flowers built (batch 3).
  - Batch 3 after the owner's test: Sunset's poppies in dense drifts, Dusk's flowers cut back (R188); phone 59.5–59.8 fps
    at every cove stop on ultra (R189). All pushed (a1bab1a). #13 Task 0 done: `tools/world/shore_map.py` (R190).
- **s26 (2026-11-21): #13 the shore, #9 falls and walls, #8, #12, #14** (log `sessions/2026-11-21-s26-m8.5-shore-and-falls.md`;
  ledger R191–R196; D51; not pushed).
  - The cove is no longer four boxes: outlines in coast.py (`right_face_shift`, `left_face_shift` + `LEFT_TIP`,
    `terrace_sd`, the terrace's rolling top), cameras and spots protected (`PROTECT`), 55 cliff columns along the faces
    (`face_rocks`, `rocks_along`), tests `tools/world/test_shore.py`. Sunrise 82, First light 81, Dusk 82, Golden 80 %.
  - Night's falls: `?falls=plunge|shoulder|old`; my pick and the default is the plunge (74 %). Owner to confirm.
  - Owner page: https://claude.ai/artifact/8mTk9y589yNC4GTeZF2yj2 . Owner's bar (D51): Apple-level care, for humans.
  - Second half (R199–R203; committed, not pushed): #8 the crater meets the columns; #9's walls (tier line, pillars,
    slanted tops, stepped rim, tone by set, ledge shrubs); #12 a glide from the cave; #14 more Sunrise flowers.
  - **Open speed regression (R203):** cove stops 0.5–1 ms slower at low than at s26's start (Golden 58, Sunset 57,
    Sunrise 54 fps). Cause not found; measuring plan in the log.
- **s27 (2026-11-21): R203 fixed, #10, #14 part 2, #3a tries** (log `sessions/2026-11-21-s27-m8.5-speed-rides-sky.md`;
  ledger R204–R207; D52; not pushed).
  - R203: the mirror was redrawing the grove, rim trees and Night's ground it cannot show; now left out. Every stop at
    low is equal or faster than f61ed87; Night back to 60 fps.
  - #10: Midnight's ranges fade away from its eye, a far plain under them, the deck's edge broken (rides 55 → 72 %).
  - #14 part 2: `?sunrise=sun` for the owner; my pick is the original framing.
  - #3a: `?sky=drift|layer|volume` built, none ready (layers vanish into the photo's clouds; +2–8 ms). D52: the
    bigger job next (clouds out of the photos, our own layer).
- **Owner, end of s27 (D53): the audit's plan approved** (page https://claude.ai/artifact/MQGMVoiaMGHxiXTuZ7Q2Dz):
  relaxed limits (≈ 60 MB, a lantern loading experience, far versions always + close-up sets streamed in passages,
  60 fps kept), causes first then place by place, and the journey itself (no jerks, smooth speed, no dead stretches).
  Design: `docs/superpowers/specs/2026-11-21-world-to-100-design.md`.
- **s28 (2026-11-21): the plan and all of Phase 0** (log `sessions/2026-11-21-s28-w100-phase0.md`; plan
  `docs/superpowers/plans/2026-11-21-world-to-100.md`; ledger `ledgers/2026-11-21-world-to-100.md` R208–R214; pushed).
  - The journey measured (`npm run journey`, `.superpowers/w100/ride-frames.mjs`): long rides' judder fixed; open: the
    1.5–2.1 s stand-still after Next, gaze whips to 707 °/s, nothing near the lens for 4.7/8.4/4.8/7.0 s on III→IV…VI→VII.
  - GPU ceiling at low (provisional): ~3–5 ms headroom; budget per set ≤ 3 ms, 0.4 M tris, 150 draws, 128 MB.
  - Far layer + streamed sets + passages; Before dawn's cave is the first streamed set (arch, stacks, cliffs, grove are
    far layer).
  - **The lantern room** before the first view (`src/loading/`, look a, my 72 %); first visit per device only
    (localStorage); `?room=a` forces it; test browsers skip it unless `?room=`.
  - Phone (R215): the cave is built a slice per frame (no freeze arriving at Midnight); the room framed for portrait.
  - Owner page: https://claude.ai/artifact/WenenQWiXj2vn3eS3BCKMD
  - The room on the phone (R216): a real tap works; the room still freezes ~0.7 s while the world loads (halved).
- **Owner, end of s28 (D54): higher tiers may add detail** (denser sets on high/ultra over a complete low).
- **s29 (2026-11-22): Phase 1 written and started** (log `sessions/2026-11-22-s29-w100-phase1-start.md`; ledger
  R217–R220; not pushed). Room smoothness part 1 (laptop worst 217 ms, phone 0.5 s: below its bar, part 2 carried);
  edge smoothing per tier (FXAA low/mid/ultra, TAAU high; ultra kept on the phone); the ground by slope and height
  (`?ground=off` A/B). Owner asked "garbage in, garbage out, Witcher level?": yes, AA is the floor; light is next.
  Task 11's bake now covers rides too (one map per hour, blended).
- **s30 (2026-11-22): Task 11 baked light, 11b, Task 10 finer land; 11c's laptop half** (log
  `sessions/2026-11-22-s30-w100-light-and-land.md`; ledger R221–R224; not pushed). Baked shadows and sky occlusion per
  lit hour, blended in rides (`?baked=off`, 3.2 MB); rim on rock; a 4 m patch of the formula's ground over the cove
  (`?patch=off`); the live shadow on high carried to Phase 3. Cost at low +0.4–2.0 ms (R224). Phone: a wasted shadow
  read found and gated; the governor comparison is not settled (heat). **Phase 1: 6 of 8 closed, every one with a carry
  list (R224's table).**
- **s30, later: the phone and Phase 1 closed** (R225): the plants' light read made cheap and the ground's AO dropped;
  the phone now reaches ultra but sits a tier below the old build from VI (carried). Laptop low +0.0–1.3 ms.
- **s31 (2026-11-22/23): Phase 2 on the laptop** (log `sessions/2026-11-22-s31-w100-phase2.md`; ledger R226–R232;
  D55, D56; commits 37b750f … e10ed24, not pushed; owner page https://claude.ai/artifact/3z7UmoN2huKFvy92cDtxHW). The owner unplugged the phone early ("we perfect it on laptop and do it on
  phone at last") and left for the night ("choose recommended"; "judge what's looks good - rules can be bent").
  - 11d: the phone's lost tier is **one ride, VI → VII (Midnight → Before dawn)**: the drifting sky + Phase 1's light
    extras added up (R232); the sky's part cut (laptop: the session's work +0.0–0.5 ms at low); the light's part has no
    cheap cut (carried to Phase 3), so **the governor gives a tier that held one second chance** (R233): the phone now
    climbs back to high on VI → VII and holds it to IX, as the old build. **Phase 2 closed: 7 of 7, with carries.**
  - 11e: light maps per hour, the opening hour's before the first view (−2.5 MB before it; first view ≈ 1.5–1.8 s sooner).
  - 14: `?blacks=today|half|zero|deep`, **deep by default** (D56; Night's walls, Blue hour's silhouettes, the cave lifted
    by their own causes → Phase 3).
  - 14b: `?rest=boost` (off by default; the laptop at low cannot afford it; one strike per tier).
  - 12: **`?sky=drift` by default**: the photo's clouds move with depth, the glow stays (≈ +0.1 ms); `?sky=photo` before.
    The volumetric cloud layer is not built (carried).
  - 13: a swell behind `?sea=swell` (tilt only; off by default, D48); mirrors unchanged (a finer mirror showed nothing).
- **Owner, end of s31 (D57):** kept the swell and the rest boost (now default); felt no difference between the photo
  sky and the drift: **the clouds must be different**.
- **s32 (2026-11-23): Task 12, the sky's own clouds** (log `sessions/2026-11-23-s32-the-skys-own-clouds.md`; ledger
  R235-R238; D58; commits 4dc83cf..55b31d8, not pushed). Clear-sky copies of the photos (`tools/world/clear_sky.py`);
  a noise cloud layer tried and dropped; **cloud cards** chosen by the owner: 31 real cumulus shapes cut from CC0
  daylight skies (`tools/world/cloud_cards.py`), standing in the world (`src/world/cloudCards.ts`), normal-lit (The
  Witcher 3's method), clustered, drifting, edges that change, banks on the horizon. `?sky=photo` is the one A/B.
  Phone: the band version within 1 fps of the old sky on every ride at high. Laptop low: +0.3-2.3 ms vs the photo sky.
- **Owner, end of s32 (D58):** "cards it is, i don't want no images anymore - just keep on improving the cloud as you
  move to improve each scene"; "clouds must be dense and must move/feel alive".
- **s33 (2026-11-23): Phase 3 begun, II · Sunset (Task 16)** (log `sessions/2026-11-23-s33-phase3-sunset.md`; ledger
  R239–R247; not pushed). Clouds cropped (phone +1.7 fps), a sun with a glow and a gold sky toward it, the meadow's
  flowers by kind, the framing tree placed so its trunk reads, tussocks and a gust on the hill; blacks `mid` by default
  (owner). The lost phone tier on II → III is heat, not the clouds (old build the same). Sunset 72 → ~78 %. Helpers
  did read-only prep (owner's rule). Test tool fixed: Chrome now really closes (R243).
- **s33 day 2:** the owner called Sunset "beautiful" and asked for 100 %: far flowers as heads, the tree's rim and finer
  trunk, shrubs, dry turf, 42 clouds, the crest opened for the arch and sun (Golden's treeline kept), blacks `today`, the
  name hidden until M9. Sunset ~84 % (R251, with a plan to ~95).
- **s33 end (R252–R254, D60):** clean speed (close the owner's site tabs first!): ground tiles and a resting mirror; low
  rides 57–59 fps; phone faster than before on Sunset's rides; switches written in.
- **s34 (2026-11-27): Sunset ~84 → ~89 %** (log `sessions/2026-11-27-s34-sunset-to-89.md`; ledger R255–R259; commits
  8179b66 … 22f4131, not pushed). Rays on the sky for a horizon sun (screen shafts tried, dropped: nothing in front of the
  sun), motes, violet high sky, leaf glow, a near-field defocus, gust petals, a skein over the sun, crickets + gust swell,
  grass at the feet; the ground cheaper everywhere. Speed level with the base; "Sunrise 54 at rest" was the GPU-timer tool.
  Phone (R260): I → II level, II → III ~1–2 fps under the old build after two fixes. Open: the owner's test; carry B
  (~50 ms frames on every low ride, both builds); Sunset held at high and a natural night on the phone (heat).
- **s34 night (owner asleep, "continue … then start something else"):** Sunset's look pass (R261: thrift heads as balls
  of florets; the skein closer; **TAAU at high had been erasing every moving sprite**, fixed by depth-writing sprites; sun
  road and nearest blades carried with reasons) → **Sunset ~91 %**. Golden begun (Task 17, R262: violet bank, rays,
  bright near-sun clouds, the wet sand's bar broken into film) ~84 %.
- **s35 (2026-11-28): Sunset checked, Golden to ~90 %, a second session beside this one** (log
  `sessions/2026-11-28-s35-golden-and-two-sessions.md`; ledger R264–R268; D61, D62). Thrift pink back to s33's; Sunset on
  the phone checked; Golden's sticker-like cloud outlines fixed; with the owner's yes a Golden-only grade, the lantern as
  his water-lantern clip, darker violet water and a dense violet bank low across the sun (`?grade=0 ?lantern=old
  ?water=old ?sunbank=0`). **Owner: Golden "beautiful and amazing", Sunset "perfect"** once the skein was removed (D62).
  Speed carries closed: Sunset's +1.3 ms is spread (R266); low rides' 50 ms frames are the GPU's ceiling (R267, Phase 4).
  **s35b** (a second session, Dusk Task 18, log `sessions/2026-11-28-s35b-dusk.md`): 80 lanterns as a ribbon, ripples,
  right-slope flowers, afterglow off; Dusk ~68 %; merged bcf7267. Two sessions share this laptop by
  `.superpowers/browser.lock` (one test Chrome at a time; vitest `--maxWorkers=2`).
  Close: s35b merged (4c4ff36); three Golden/Dusk-only terms moved into uniform branches after the sweep caught them
  costing elsewhere; merged build level with the session's start (R268); Sunset's framing tree thinned by clumps (owner:
  "looks good").
- **s36 (2026-11-28): Dusk's far left wall and its sky** (log `sessions/2026-11-28-s36-dusk-wall-and-sky.md`; ledger R271;
  8b686b7). 14 basalt columns where the left face stands on the beach (`wall_rocks`; Dusk's and Sunrise's left views);
  a violet high sky at Dusk, off the mirror, behind `?dv=` (his call). Low sweep and phone level. Dusk ~71 %.
- **s36 later:** Golden ~89, Sunset ~90, Dusk ~74 % closed on my side (R272; phone owed). Blue hour begun with agents in
  worktrees: glow in the arch (`?bglow=0`) and silhouettes (`?bh=0`) merged; near rocks and clouds stopped mid-way
  (see the s36 log's last section).
- **s36 end:** Blue hour ~76 % (R273): glow in the arch, silhouettes (floor 0.4), near rocks with sparks, clouds by the
  hour, reshaped stacks; switches `?bglow=0 ?bh=0 ?bn=0 ?bcl=0 ?stacks=old`. Sweep level, cold rides 0 pipelines,
  world:test and vitest pass. Golden ~89, Sunset ~90, Dusk ~74.
- **s36 after the pause (R274):** Blue hour's box blocks → boulders; Night begun with agents: paper lanterns, brown
  walls and deeper blacks (`?nw= ?nb=`), reed clumps, stones, firefly discs (`?nr=0 ?ff=0 ?nrb=`, `?pl=old`); the wide
  falls rejected (`?nf=1`). Night ~54 → ~65 %. Speed level; world:test, vitest pass.
- **Brutal re-rating (R275, owner: no subagents from here):** Golden ~69, Sunset ~70, Dusk ~60, Blue hour ~64, Night ~46
  (earlier numbers were 12–20 points generous). Off by default after the review: Blue hour's near rocks (`?bn=1`),
  Night's brown walls (`?nw=1`), Night's fireflies (`?ff=1`).
- **Owner, end of s36 (D63):** not the renders' blacks (`today` stays; renders guide composition, shapes, light, mood);
  no subagents; brutal full-size ratings (R275, corrected): Golden ~69, Sunset ~72, Dusk ~63, Blue hour ~63, Night ~48,
  Midnight ~53; VII–IX not re-rated.
- **s37 (2026-11-29): V · Night** (log `sessions/2026-11-29-s37-night-walls.md`; ledger R276). Night's walls are one
  cliff of layered stone (`wallShell.ts`; `?wall=columns` the prisms), the corona inside the upper third, darker sparser
  reeds, warm fireflies, the near buttress stood back; `?lr=0` (the owner's call) keeps the aurora out of the lagoon.
  Speed level (laptop sweep, cold rides, phone held at Night). **Night ~63 % (was ~48), not 85**: carry list in the log. Owner (D64): likes the new walls and the lagoon's reflection (both kept).
- **s38 (2026-11-29): VI · Midnight** (log `sessions/2026-11-29-s38-midnight.md`; ledger R277). The saw-tooth ranges
  are one massif with a dominant soft peak by the moon (`?mpk=old`); the deck softer and carried out west/south on a
  graded grid (`?deck=old`); the near layer a moor: heather clumps, a grass bank low left, thrift on a dark knoll
  (`?mh=0`); the lone tree thinned by clumps (`?mt=0`); no cloud cards at Midnight (`?mcl=1`). **Midnight ~64 % (audit
  ~45), not 85**: carry list in the log. Owner (D65): "a lot better than old"; the new defaults kept.
- **s39 (2026-11-29): VII · Before dawn and VIII · First light** (log `sessions/2026-11-29-s39-before-dawn-first-light.md`;
  ledger R278). Audit ~33 / ~37. Dawn clouds by the hour (`?dcl=0`), Before dawn's dark bank and brighter mouth, the
  cave's look (`?cv=old`), smooth stones, corner vines (`?vn=old`); First light's thin mist (`?fm=1`), a wet rippled
  beach, far stacks on the left (`?fst=0`), no pebbles (`?fp=1`). **Before dawn ~53, First light ~68: not 85**; the cave
  sits 35 m up, so the render's near sea cannot show without moving it (owner's call). Carry lists in the log. Owner (D66): the thin mist kept.
- **s40 (2026-11-29): IX · Sunrise and I · Golden** (log `sessions/2026-11-29-s40-sunrise-golden.md`; ledger R279).
  Audit ~43 / ~53. Sunrise's own look by a new hour weight (`?srl=0`): pink-peach sky, streaked stratocumulus lit peach
  with mauve cores, thinner fog with a haze toward the sun, backlit land (sky fill 0.35), a dark bed under the bay.
  Golden: gold-white lit clouds with violet-grey shade and lit bases overhead (`?gcl=0,0,0`), cover 0.28 (`?gcv=0.4`), a
  muted taller sun bank, a larger sun core (`?gsun=0,0`), stronger rays (`?rg=0.8,0`), sky fill 1.8 (`?gfill=1`). Darker
  olive moss everywhere. **Sunrise ~55, Golden ~66: not 85**; carry lists in the log. Owner away: phone sheets in
  `.superpowers/w100/s40/phone/`. Owner (D67): "looks better than before"; the new defaults kept.
- **s41 (2026-11-29): II · Sunset and III · Dusk** (log `sessions/2026-11-29-s41-sunset-dusk.md`; ledger R280). Audit
  ~57 / ~58. Two new hour weights, `sunsetLook` and `duskLook` (`?ssl=0`, `?dkl=0`). Sunset: clouds as value contrast in
  their own hue, gold near the sun (`?ssc=`), a 0.8 share of Golden's grade (`?ssgr=0`), darker grass bases with a cool
  shade (`?ssg=0,0`). Dusk: violet cloud cores with a rose side toward the set sun (`?dkc=`; the owner rejected a similar
  look in s35b: his call). Both: no more marbled card edges. Night pass: finer short blades (`?sb=16,0.05`), Sunset's
  near blur tighter (`?nb=0.7,2.8`), Dusk's turf violet (`?dkt=0`). **Sunset ~62, Dusk ~61: not 85.** Sunset ~+1.0 ms at
  low (mostly the grade, `?ssgr=0`): open. What holds them is the
  cards' resolution, the sun road (water, D48) and Dusk's glow (afterglow off, his); carry lists in the log.
- **s42 (2026-11-30): IV · Blue hour** (same conversation as s41, after "continue"; log
  `sessions/2026-11-30-s42-blue-hour.md`; ledger R281). Audit ~58. The arch's opening rounded (seen from every cove hour;
  `?arch=old`), the stacks tapered to rounded tops (`?stacks=old`), Blue hour's cards without marbled edges
  (`?bhe=1,0`); light re-baked. **Blue hour ~62: not 85.** Open: the flats and waterline plankton sparks do not show
  (cause unknown; the log lists six tests and the next step).
- **s43 begun (2026-11-30): the rides' gaze** (log `sessions/2026-11-30-s43-rides.md`; R282): the gaze follows a smoothed
  path direction with longer hand-overs (`?gzw=0`, `?gzh=`); gaze max on the long rides 232–707 → 65–234 °/s. Open: the
  bends at speed, the dead stretches, the phone.
- **s43b (2026-12-01): the plankton found, and the same shader trap fixed world-wide** (log
  `sessions/2026-12-01-s43b-plankton-and-rides.md`; R283). three r186 TSL assigns a node used twice where it is first
  built: first built inside one branch, the other branches read zero. Plankton: every non-ring spark was black since M4
  (fixed by varyings; flats redesigned, `?pkf=old`). Audit tool for every shader (`.superpowers/w100/s43b/dumpall.mjs`,
  `unassigned.py`, dev server :4193): the sky's and cloud cards' sun bearing and hues, baked light's `far`; 0 hits after.
  First light's rose clouds and Sunset's violet tops now show (owner A/B :4187 old vs :4181). Blue hour ~66, First
  light ~72. **Rule: never share one TSL node between `If`/`select` branches; use a factory, a literal or a varying,
  and run the audit after any shader change.**
- **s43b, the dead stretches** (R284): IV → V skims the sea toward the moon (its light turned by half way), VI → VII
  crosses the moor low toward the dawn coast, `?fp=old` the old rides. V → VI carried: Midnight's ridge reads as a box
  seen from below and the deck fades under the ride (world work). The bends: the rides slow through them (R285), gaze
  max 130–160 °/s (was 180–234).
- **s43b end (D68, D69): the goal changed.** The owner's calls: old Sunset clouds, new First light, calm Blue hour sound,
  sparser plankton; **looks over metrics** ("I WOULD PREFER LOOKS OVER 1-2 FRAMES ANYTIME"); and **"make all scenes and
  trip 100% and show the result first" with performance ignored (D69)**. Volumetric clouds begun behind `?sky=vol`.
- **s44 (2026-12-01): A1 begun again, stopped by the owner part-way** (log `sessions/2026-12-01-s44-volumetric-clouds.md`;
  R288). The volumetric clouds (`?sky=vol`) rebuilt as two layers per hour (low cumulus/stratocumulus with a far bank,
  a high sheet of altocumulus cells or cirrus streaks) lit by the hour's sun through an atmosphere transmittance table:
  high cloud pink after sunset, low cloud in the earth's shadow. Blue hour's sky ~60, A1 ~45 %. Not shown to the owner,
  shader audit not run. **Start s45 at the log's "Next (exact)".**
- **Next: `docs/superpowers/plans/2026-12-01-looks-100.md`** (read it right after the three files): world-wide levers
  first (the volumetric clouds per hour, then light/atmosphere, water as his call, full-density ground and rock), then
  each place to 100 %, then the rides; show running before calling anything done. The Phase 3 finish plan's flaw and
  carry lists are the per-place backlog.
  - Still open from before: mid at Dusk/Sunrise and the mid rides on this laptop; the headland pack fetched at every
    start; `horizon.spec.ts` (pre-existing); the Firefox smoke timing.
  - First visits: measure with `QUIET_COLD=1` (`.superpowers/quiet-browser.mjs`; a second Chrome with no shader disk
    cache; restart it between runs) and `.superpowers/m6/first-ride.mjs` (START, FIRST, WAIT env; knows I–IX).
  - Phone setup that works: serve `vite preview --host 127.0.0.1 --port 4181`, run adb reverse and forward right
    before each run, wake the screen (`adb shell input keyevent KEYCODE_WAKEUP`); Brave must be in front; the scripts
    drive the open `localhost:4181` tab.
  - After a Blender re-export or a coast.py edit: `python tools/world/export_hours.py`, `bake_base.py` (it re-bakes the
    cove patch too; `--patches` alone for just the patch), `node tools/world/bake_flights.ts`, `bake_dressing.py`,
    **`python tools/world/bake_light.py` (8–11 min: the baked shadows are made from the ground, patch, rocks and trees, so
    any change to them needs it, or shadows fall in the wrong places)**, `node tools/world/manifest.ts`, then
    `npm run world:report`.
  - Measuring tools: `.superpowers/m25/*.mjs`, `.superpowers/m3/tools/`, `.superpowers/m4/tools/`, `.superpowers/m5/`,
    `.superpowers/m6/` (`first-ride.mjs`, `shot.mjs`, `strip.mjs`), `.superpowers/m7/tools/` (`flight-strip.mjs`,
    `cavebin.mjs`).
- **How to measure:** phone over USB (D18; memory "Phone over USB"); GPU timer queries, Chrome traces, interleaved A/B
  runs on the laptop (s05 log). World checks: `npm run world:test` (~12 min here, run in the background);
  look check: `npm run aerials -- <url> <outDir> [<beforeDir>]`.
- **The world's source of truth since M1 is `tools/world/blender/coast.py` + `keep.npz` in the repo.** The D6 render
  round must use that copy, not the older one under `.superpowers/brainstorm/lookdev/real/`.
- **Artifacts:** the owner is back on the artifacts account (s04); publish pages as artifacts again.

## 3. How we work (rules the owner set; break none)

1. **Show options running, never as screenshots.** Look-and-feel choices go in front of the owner on a real build served
   to their phone, behind a switch. They judge by feel and in motion.
2. **Honest verdicts, and the owner tests only what I call ready (D15).** Judge every piece yourself (likes, dislikes, a %),
   iterate until satisfied before asking for a phone test, say what is weak before they find it, push back
   with evidence when they are wrong. They welcome blunt notes and give them.
3. **These handover notes and the plans live in the repo** (`HANDOVER.md`, `docs/handover/`, `docs/superpowers/`),
   committed and pushed with the work (owner, s06; replaces s03's "local only"). The repo is public: no secrets, emails
   or device ids in them.
4. **Never push without asking.** Commits only when asked. No AI attribution in commits or their messages: no
   `Co-Authored-By`, no "Generated with", no session links (owner, s06: docs may mention tools; commits never).
5. **Clarity before building:** architecture, high/low-level design, device tiers, budgets, deploy, approved, before code.
6. **Measure before fixing.** Numbers, not guesses. This laptop has a real GPU (Intel UHD, headed Playwright Chrome gets
   WebGPU); only headless browsers render in software.
7. **Fast and cheap checks first.** Before any expensive step (a render, a build), use the cheap tools
   (`lookdev/real/tools/raymap.py`, `skypeek.py`, `probe.py`; the site's HUD) to find the problem.
8. **Keep the speed bar:** name on screen < 1 s, first scene < 3 s, 60 fps on this laptop at a reduced tier, no blank
   loading screen. (Aditya's reference site: 12–30 s blank loader, 14 MB, 30 fps at its lowest tier here.)
9. **The owner is learning.** Every change gets a plain-language walkthrough. Short, direct sentences.

## 4. The production recipe (agreed 2026-11-10, enforced by tools, see D8)

Vertical slice → written design → plan → build per stop. Budgets per tier checked in CI (size-limit + a perf check).
An asset pipeline script (Blender → meshopt meshes, KTX2 textures, baked light/AO, shrunk HDRIs). Loading in stages, cove
first. Quality measured while the first stop is visible. **The renders are the safety net:** a stop that can't hit budget
on a tier shows its render with light overlays instead of the live scene.

## 5. Where everything lives

| What | Where |
|---|---|
| Session logs (one per session) | `docs/handover/sessions/` |
| Reference research (links, what to take from each; D20) | `docs/handover/research/` |
| Decisions, numbered, append-only | `docs/handover/DECISIONS.md` |
| Scene work detail (Blender, renders, tools, per-hour notes) | `.superpowers/brainstorm/videos/HANDOVER.md` (+ dated logs beside it; NOT in git) |
| Blender scene script and tools | `.superpowers/brainstorm/lookdev/real/` (`coast.py`, `tools/`, `make_pack.py`) |
| Full renders (friend's RTX 5060) | `.superpowers/brainstorm/lookdev/real/out3/out3/` |
| Reference: Aditya's site (what the owner wants the feel of) | https://github.com/Addy3126/Portfolio-React, notes in `.superpowers/brainstorm/videos/reports/sites.md` |
| Canvas of all verdicts | https://claude.ai/artifact/MDWVPSyo5eQF3p7rzMBsdY |
| Old live site docs | `docs/HANDOVER.md`, `docs/superpowers/specs/` |
| Render pack for the friend's GPU | `.superpowers/brainstorm/lookdev/renderpack_batch3.zip` (+ `_patch.zip`, unsent; see D6) |

## 6. Closing a session (do this before context runs out, or when the owner says stop)

1. Write `docs/handover/sessions/YYYY-MM-DD-sNN-<topic>.md`: done, learned, decisions made (also add them to DECISIONS.md),
   open questions, the exact next step.
2. Rewrite section 2 of this file (and anything else that changed). Keep it two pages.
3. Tell the owner in one line where things stand. Ask before committing.
