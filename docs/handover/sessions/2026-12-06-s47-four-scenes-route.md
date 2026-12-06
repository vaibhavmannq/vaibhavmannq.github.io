# s47 — 2026-12-06: four scenes, session 1 of 5 (route, rests, Go on / Back / Pause)

Vision session 1 (D79/D80; `docs/superpowers/specs/2026-12-06-coast-four-scenes-vision.md`). Plan:
`docs/superpowers/plans/2026-12-06-coast-four-scenes-s1.md`. Inline, no subagents. On `world`, **not committed**
(owner's rule: commits when asked).

## Done

| What | Where |
|---|---|
| Rests in the engine: opens at rest on R0; `goOn` flies one move and brakes onto the next rest (6 m/s² over the last 90 m, exact stop); the gaze blends from the path to the rest's view (stop's yaw/pitch/lens) over `blend` metres; `back` fades through the veil (0.45 + 0.6 s) to the rest before, or the one a move left; `pause` stops a move in ~0.3 s; `restart` fades to R0 | `src/journey/flight.ts` (`RestView`, `Table.rests/views`, `BRAKE`, `SETTLE`, `LAUNCH`, `brakeCap`) |
| The route: R0 Golden → **cove** → R1 Sunset → **ribbon** (off the east cliff onto Dusk's lantern ribbon) → **pass1** → **flats** → R2 Blue hour (square through the arch) → **arch** (through the opening) → **pass2** → **lagoon** → R3 Night → **falls** (up them) → **pass3** (Midnight, Before dawn as light) → **inlet** → R4 First light's camera at sunrise | `src/journey/flightPath.ts` |
| Controls: Go on (button, click on the world, Space, Enter, →), Back (button, ←), Pause/Resume (button, P, Esc), Fly again at the end; Space holds during a move; a drag at rest turns the head (look.ts), never goes on; `?rest=N` opens on rest N | `src/overlay/flightUi.ts`, `src/app/boot.ts`, `src/styles/world.css` |
| **The governor never ran in the flight** (F1 onwards: it skipped every frame with `app.override` set, and the flight sets it each frame). Now it runs, and steps down mid-move (motion hides it) | `src/app/boot.ts` |
| The acts (F2 Task 4) deleted: `ACTS`, `actAt`, `PART_ACTS`, `shownParts`, `acts.test.ts`; `?seek=` gone | |
| Tools: `tools/journey/ride-flight.mjs` (laptop: Go on at each rest, shots, fps per move), `ride-flight-phone.mjs` (same over USB), `.superpowers/s47-controls.mjs` (keys, click vs drag, pause, back in the real page) | |

Tests: 656/656 unit (route: five rests on the cameras, light forward, three passes, moves timed through the engine,
clearance), typecheck, Biome. Flight e2e rewritten for Go on / Pause.

## Measured (laptop, production build on :4181)

| Move | Length | fps (before → after the governor fix) | frames > 50 ms |
|---|---|---|---|
| 1 Golden → Sunset | 14.3 s | 29.7 → **44.2** | 7 |
| 2 Sunset → Blue hour (pass 1) | 24.4 s | 42.9 → **51.9** | 5 |
| 3 Blue hour → Night (pass 2) | 25.6 s | 50.7 → **57.5** | 1 |
| 4 Night → inlet (pass 3) | 20.2 s | 48.1 → **57.2** | 0 |

**The ride is ~84 s of motion, not the vision's 60–70 s.** Passes 7.8 / 8.1 / 5.9 s (thick 4.0 / 4.4 / 2.1 s). The
vision's "10–15 s a move" did not allow for a 6–8 s pass plus a settle into the rest: stopping from v takes v/6 s.
The route test's bound is "under 90 s" (commented). The headland treetop run from the test flight was cut for length
(move 2 now drops off the cove's east cliff onto the lantern ribbon). **Owner's call** when riding: a longer ride,
shorter passes, or less scenery between scenes.

Phone: not measured (no device on adb this session). `node tools/journey/ride-flight-phone.mjs <outDir>` with the
build on :4181 and `adb reverse tcp:4181 tcp:4181`.

## My verdict (frames every 5 s, rests at full size)

- Rests: all five land on their composed views (the arch square through its opening, the falls under the aurora,
  the headland mirrored at sunrise). Route-wise right; looks are sessions 3–4.
- Weak, carried: move 1 still faces the inlet's east cliff for ~2 s on the climb (raised earlier; less, not gone);
  move 2's drop into the inlet is dark for a moment; passes 2 and 3 are dark and blank (no visible cloud: session 4,
  owner's "cloud need improvement"); move 4 comes out of cloud over the grass south of the beach, not over water;
  "Fly again" sits over the last view (session 2's end card).
- Move 1 at 44 fps on this laptop with the governor working: the cove's cost (5.6 M tris at mid); session 5.

## Round 2: the owner's six items (D81)

After his first look the owner replaced the rest of the agenda with six items. My calls, each shot and judged:

| # | Owner | Done | Where |
|---|---|---|---|
| 1 | buttons and sound button to match the world | the controls take the hour's light (`--hour`, nine tints); three styles behind `?ui=`: **lantern** (default: a glow of the hour over dark glass, Go on breathing), `glass`, `line` (Fraunces italic over a hairline); the sound button follows | `flightUi.ts`, `world.css`, `boot.ts` (`HOUR_TINT`) |
| 2a | Golden: "reduce the all black" | sky fill on the land 1.8 → **3**: the headland and its cliff read as rock, not one black mass; the floor untouched (it reads as haze) | `hours.ts` `SKY_FILL.golden` (`?gfill=1.8` the look before) |
| 2b | Golden → Sunset: "empty/plain area" | (1) move 1 crosses a slope outside both stops' views, so neither planted it: a meadow of its own along the flight (~20 000 plants, densest at the line, drifts of poppies, thrift, yellow and white; none in Sunset's view or by Golden's eye), drawn only in flight; (2) the gaze turns to Sunset's view over the last **110 m** (was 25): out over the sea and the low sun with the meadow below, not up the backlit slope (150 m looked into the hill) | `scatter.ts` (`ROUTE_OWNER`, `ROUTE_STRIP`), `meadow.ts` (`routeWeight`), `flightPath.ts` |
| 3 | the cloud/mist "doesn't feel that good" | each pass has its own designed light (entry → middle → exit: pink at dusk, silver into the aurora's green, pale gold into dawn), swirls in the shell, denser cards (96) shown only in their own move, banks visible ahead and burst out of | `cloudFog.ts` (`setTint`, swirl, `even`), `passClouds.ts`, `boot.ts` (`PASS_LIGHT`) |
| 4 | Blue hour → falls: moon in the cloud, no aurora | the shell is whole from 0.55 and drawn over everything (no depth test): moon and Midnight's peaks hidden; pass 2 exits through green into the aurora | `cloudFog.ts` (`shellOpacity`) |
| 5 | falls → sunrise "the worst": black clouds, green area | pass 3 lit silver-green → pale gold (no black: the shell's brightness is the mean of its side and the opposite one, at dawn one side read near-black); it lifts ~20 m short of the rest over the wet sand, not over the grass | `cloudFog.ts`, `flightPath.ts` (`pass3`, `inlet`) |
| 6 | last rest said Go on, then Fly again | the last rest's button is **Fly again** from the start (no end panel) | `flightUi.ts` |

Tests: 662/662 unit (new: move 1's meadow lines the flight, a third flowers, out of Sunset's view, its own budget;
`routeWeight` none at any rest), typecheck. Biome clean on the changed files (two errors elsewhere, untouched:
`light.test.ts:230`, `trimCrown.test.ts:15`, and a stray `dist-flight-preview/` build in the repo root).

Tools: `.superpowers/s47-move-shots.mjs` (a move held at N points), `s47-rest-shots.mjs` (a rest plus held move
points per query, for A/B), `s47-pass-shots.mjs`; `window.__rests` (tools); the ride tools stop at the last rest
(its button now flies again; the laptop ride looped once before this).

**Speed** (production build on :4181, laptop under memory pressure: the system killed a longer A/B): move 1 35.7 fps
without move 1's meadow, 36.4 with it; move 2 45.9 / 47.2: no measurable cost. Absolute numbers are below the
round-1 44 / 52 because of the machine's state, not the change (the "without" runs fell too). Re-measure on a quiet
machine before calling move 1's speed.

**Still weak (my verdict, rounded down):** move 1's climb faces the inlet's east cliff for ~2 s (lighter with fill 3,
not gone; the gaze can't turn away there: Golden's view looks into the rock on the climb); the corridor's grass in the
slope's shade reads as texture, the flower drifts carry it; pass 2's middle is grey-violet and plain. Moves 1 → 2
look 65 %, passes 60 %.

## Round 3: no clouds, a seamless ending (D82)

| Owner | Done | Where |
|---|---|---|
| the passes bumpy, "sudden fast then abrupt slow"; "i don't like the concept of clouds at all" | the cloud passes are gone: `cloudFog.ts`, `passClouds.ts`, `cloudPass.ts` and their tests deleted, the scene fog back to s46's; the crossings flown in the open (crossing 1 over the mirror sea at the arch is the ride's best stretch). The table's speed never changes faster than **40 m/s²** (`ACCEL`), eased over ~1.2 s of flight (`EASE_S`); the brake cap rises at the same rate beyond its 90 m settle (it rose a metre per metre: ~50 m/s² of braking at the end of a crossing); `BRAKE` 6 → 8 | `flight.ts` (`ACCEL`, `EASE_S`, `brakeCap`), `boot.ts` |
| hours must change seamlessly | `LightFlow` (`flightPath.ts` `lightFlow`): between keys the light runs in ride time with the stops' plateaus taken out, so it never holds on a stop it passes; at a rest it is the stop's own. Blue hour → Night turns over [0.05, 0.85] of the ride (`timeline.ts` LIGHT_SPAN; was [0.03, 0.38], night just past the arch) | `flight.ts`, `flightPath.ts`, `timeline.ts` |
| "waterfall to sunrise ... ending must feel good" | the last move: up the falls, out over the lip under the aurora, over the high ground at ~40 m as the dawn comes up (Midnight, Before dawn, First light as light), over the cliff's edge west of the inlet (50 m: its trees), one glide down onto the wet sand, the gaze turning to the headland over the last 130 m | `flightPath.ts` (`pass3`, `inlet`) |
| pebbles on the beach at the end; "those straws look uneven" | First light's pebbles back by default (`?fp=0` off) and shown in Sunrise's light (the last rest's); the straws were the swash lace's threads stretched into dashes on the flat beach: in Sunrise's light they keep a quarter | `pebbles.ts`, `sea.ts` |
| the last two moves shorter | move 4 19.8 → 15.8 s; move 3 25.6 → 24.3 s (its 1.9 km crossing at 40 m/s² is ~12 s; faster means surges) | `flightPath.ts` |

Tests: 650/650 unit (new: speed change ≤ ACCEL flown at 30 fps; the light never holds mid-move; move 3 < 25 s, move
4 < 17 s; pebbles at the last rest), flight e2e, typecheck, Biome (changed files clean). Tools: `ride-flight.mjs`
without the cloud field; `tools/journey/passes_report.test.ts`, `.superpowers/s47-pass-shots.mjs` deleted.

Laptop ride (production build, machine short on memory): 14.8 / 26.4 / 24.3 / 15.8 s, **32.5 / 49.3 / 56.0 / 51.4
fps** (move 1's meadow costs nothing measurable, A/B above). Phone: the owner rides it at the end.

My verdict, rounded down: move 2 (open sea, the arch rising) 75 %; move 4 (the dawn coming up, the glide in) 65 %;
move 3 (dark hills under the moon, plain) 50 %; move 1 65 %; the ending's pebbles a drift to the right only.

## Round 4: smooth everywhere, the lanterns, the end beach (D83)

Owner: the phone ride "was good", without clouds; "check these kinds of stuff across the entire run" (the sudden stops
and bumps into the falls' bowl); the lanterns after Sunset "magically pop up"; grass with the end pebbles and a few
fewer pebbles; Golden's lantern at sunrise "if it's a good idea".

- Smoothness, whole run (tools/journey/smooth_report.test.ts, 60 fps): the table brakes to 0 at each rest along the
  engine's own eased brake; speed easing stops half way to a rest (it braked 10.8 m/s² in the last metres); the gaze
  turns to a rest's view by distance^0.7 (Night's 160° turn ran at ~80°/s, now ≤ 59°/s everywhere); the bank smoothed
  in two stages (70 → 40°/s); the falls climb starts higher (it grazed the rock at 1 m). A new unit test bounds height
  acceleration < 60 m/s², turn < 60°/s, bank < 45°/s; speed changes stay ≤ 41 m/s².
- Moves 14.3 / 25.1 / 25.5 / 16.0 s (80.9 s). **Move 3 is 25.5 s, not under 25**: round 3 had 24.3 s, the wider arch
  loop costs time, a faster arch won 1.3 s back. Under 25 needs a tighter loop (the whip comes back): the owner's call.
- Dusk's lanterns: drawn from 0.3 of the flight in as pale paper (dark paper read as black specks on the sun's path),
  lit one by one from 0.35 to 0.9 by the flight's progress, not the clock; the switch-on is behind the cliff (shots).
- Golden's lantern rests in the inlet's shallows at First light and Sunrise claimed or not (the ride ends on the lantern
  it began with), level 0.5 at the last rest.
- End beach: First light's grass stays on into Sunrise's light; dune grass clumps among the pebbles at the lens's right
  edge (the camera's sand is 0.12–0.2 m: First light's clumps, s39's too, never grew at the 0.2 floor); 20 % fewer
  pebbles there.
- Bug found in shots: the old scroll journey's hold still moved the page in the flight (a dark band 24–432 px at the
  top, flaky): the flight now never scrolls (no hold, overflow hidden, scroll restoration manual).
- Laptop ride (preview :4181): 14.6 / 25.2 / 25.5 / 16.0 s at 38–58 fps. **The proper laptop fps measure carries to
  session 2.**

## Next (exact)

1. Owner: move 3 smooth at 25.5 s, or a tighter arch loop for < 25 s (a little whip back)?
2. s48 = vision session 2: captions, end card, share tags, reduced-motion fades, keyboard help, a still fallback
   without a GPU. Carry: the laptop fps measure (full sweep); move 3's dark plain hills; move 1's climb past the inlet's cliff; the governor at move 1.
