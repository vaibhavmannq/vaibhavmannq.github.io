# Stage 3: the night in your hand (spec, s62, 2026-12-10)

Status (s64): **approved ("Approve both, all defaults", s61 late); sessions 1 and 2 done.** T1-T5 (s62), T6-T11 (s64:
the bar won over b and c, its place, release and curve kept, ranges set from sheet v3; D103-D105). Next: the phone
round's fps, then session 3 (T12-T16). Was: proposal, for the owner's approval before any code. Written from code and docs only (see §12, "Not
checked"). Builds on the north star (`2026-12-07-coast-north-star.md` §4.4, §5 row 3, §6 checks 4 and 5, §7), the
repair plan's Phase F, D90, D93, D95, D59 and D47, and the technical budget (`2026-12-09-technical-budget.md`).

The gate, from the road (north star §5): **"He drags every place through its range on the phone. No broken hour
ships."** Finish check #4: every hour the drag allows at every place is seen by the owner at full size. Finish check
#5: keyboard only, and a screen reader, can turn the hour.

---

## 1. The finding that changes the plan

The s53 hour sheet (`.superpowers/s53/hour-sheet.jpg`, marks in `hour-marks.md`: fine 23, fixable 15, hide 7) was
made with a hook that moved **the place and the hour together**. So most of its "fixable" and "hide" cells measure
the hook, not the design.

Why: the world has one index for both "where" and "when". `FrameState.a` / `.b` (`src/journey/timeline.ts:41-60`)
are stop indices into `STOP_IDS`, and each stop is both a place and an hour. The hook (`src/app/boot.ts:775-781`)
overwrites `a` and `b` with the hour. Every part that decides **whether it is drawn** from `state.a` then thinks the
camera is at another place, and hides. Examples:

| Part | Visibility read | Effect in the sheet |
|---|---|---|
| arch, stacks | `archInPlay`, `stacksInPlay` (`src/world/arch.ts:75-80`, `stacks.ts:24-29`; sets in `headland.ts:17-18, 32-33`) | arch gone at night, midnight, before dawn, first light (rest 2) |
| cove rock, trees | `coveInPlay` (`src/world/cliffs.ts:9-18`), `grove.ts:476, 493, 520` | headland trees gone at rests 0, 4 |
| meadow, flowers | `plantWeight` / `routeWeight` (`src/world/meadow.ts:589-611, 956`) | "no flowers", "bare" at rest 1 |
| crags, pebbles, far stacks | `crags.ts:290`, `pebbles.ts:161`, `farStacks.ts:108` | "bare" |
| midnight's ridge, peaks, tree | `ridge.ts:299`, `peaks.ts:298`, `grove.ts:571` | (drawn at the wrong places) |

So the first build task is not 22 art fixes. It is one structural change: **split the place from the hour**, so
parts that say *where* read the place and parts that say *when* read the hour. s53's own log says the same ("parts
are owned by a STOP, not a PLACE … one structural task", `docs/handover/sessions/2026-12-08-s53-stage-0.md:73-76`).
After the split, the sheet must be made again (sheet v2). My reading of what it will show is in §3, marked as a
prediction.

A side note on the sheet: its shots show the capsule with Back and Play, and the third page dot lit in the rest 1
column (`hr-b/0-r1.jpg`, `hr-b/2-r1.jpg`). So they were held frames (`__flightHold`), not true rests. Rest-only
logic (keyboard twins, look-around, the rest boost) was not in them. Sheet v2 must open real rests (`?rest=N`).

---

## 2. What exists now (with evidence)

### 2.1 How the hour is computed

| Step | Where | What |
|---|---|---|
| The flight gives a journey position `u` | `boot.ts:881, 894`; route keys `flightPath.ts:52-59` (`restOn`) | each rest key carries an `at` (an hour or a point on a ride) |
| `u` becomes a `FrameState` on the old nine-stop track | `boot.ts:899-900`, `timeline.ts:84-130` | at a rest: `kind 'stop'`, `a = b =` the rest's stop, `hourWeight 0` |
| Two presets are blended | `boot.ts:935-939`; `hours.ts:270` (`HOURS`), `hours.ts:361-405` (`blendHours`) | key light, fog, exposure, sky tint, stars, moon, swell, aurora, mist, plankton, per-stop looks |
| The light uniforms are set | `boot.ts:940-942`; `light.ts:211` (`lightValues`), `light.ts:348` (`apply`) | uniforms only, every frame already |
| The controls take the hour's tint | `boot.ts:782-791` (`--hour`) | CSS variable, set only when it changes |
| Sound follows the track, not the hook | `boot.ts:171-175` (`sound.frame(frameAt(...))`), `sound/mixer.ts:27-37` (`BED`) | the s53 hook never reached the sound |

Rest to stop (`src/journey/scenes.ts:35-41`, `flightPath.ts:69, 82, 119, 159, 195`):

| Rest | Name (`REST_CAPTIONS`) | Camera | Own hour (`at`) | `h` (STOP_IDS index) |
|---|---|---|---|---|
| R0 | Coast (the beach) | golden | golden | 0 |
| R1 | The cove | sunset | sunset | 1 |
| R2 | The arch | bluehour (s49 view) | bluehour | 3 |
| R3 | The falls | night | night | 4 |
| R4 | The inlet | firstlight | **sunrise** | 8 |

### 2.2 What is per hour on the GPU, and what a drag would need

| Thing | Today | Cost of moving the hour |
|---|---|---|
| Light, fog, exposure, sky tint, floor | uniforms from `blendHours` (`hours.ts:361`) | none new: already per frame |
| Baked shadows | **5 hours** baked (golden, sunset, night, midnight, sunrise: `public/world/light/light.json` `hours`), one layer each in two `DataArrayTexture`s (coarse 4 m over the whole base, fine 1 m in a 1024 m window per hour) (`baked.ts:16-23, 520-553`); `shadowBlend` picks the two layers nearest the key light (`baked.ts:104-128`) | uniforms only; all five layers are loaded after the first view (`build.ts:406`, `baked:<hour>` marks). Hours with no casting key (dusk, blue hour, before dawn, first light) show no baked shadow by design (`keyShines`, `BLEND_REACH`) |
| Fine shadow windows | SW corners: golden (−615, −238), sunset (−649, −215), night (−926, −645), midnight (−211, −1488), sunrise (−614, −282), 1024 m each | **The arch (−1008, 1156) is in no fine window.** At the arch under a sunlit hour the land gets the 4 m map only. It never mattered (Blue hour has no key). To judge in sheet v2 |
| Sky photos | 2048×1024 RGBA each, no mips (`skies.ts:61-68`) = 8 MiB of GPU memory each; the store holds 4 (`skiesToHold`, `skies.ts:22-28`) and releases the rest (`skies.ts:208-221`) | **The gap.** A drag over 9 hours needs up to 9 skies (72 MiB); today a far hour shows the nearest loaded sky (`pickSkyTexture`) |
| Sky shader | `texA`, `texB` from `skies.get(state.a / .b)` (`sky.ts:630-636`) | a bind change when the pair changes; no rebuild |
| Cloud cards | weather by `state.a / .b` (`cloudCards.ts:802-806`); instance data rebuilt on the CPU every frame already (`cloudCards.ts:900-930`) | none new |
| High cloud sheet | by `state.a / .b` (`volClouds.ts:500-506`) | uniforms |
| Aurora | by `auroraWeights(state)` (`aurora.ts:148-155, 292`) | visibility + uniforms; its program is in the 72 |
| Plankton | `hour.plankton` (`plankton.ts:323-324`), Blue hour only (`hours.ts:218-228`) | already keyed by hour |
| Cloud sea (Midnight) | `deckWeight(hour.cloud, eye height)` (`cloudSea.ts:342-348`) | keyed by hour, hidden low down (rests are low) |
| Dusk's lanterns | in play by stop (`lanterns.ts:131-137`); lit by `duskLitSince(state)`, a share of the ride, not the clock (`lanterns.ts:144-149, 306-322`) | presence must stay by place; the lit share must come from the hour |
| Project lanterns (the portfolio's projects) | `nightWeight(state)` (`projectLanterns.ts:159-161`, `nightlife.ts:79-82`) | **only at Night**: an hour drag away from Night at the falls would hide the projects and their keyboard twins (`boot.ts:933-934`) |
| Fireflies | `nightWeight(state)` (`nightlife.ts:482`) | needs place × hour |
| The visitor's lantern (Golden) | `inPlay(s)`, `level(s)` by stop (`lantern.ts:339-342`) | glow should follow darkness |
| Live shadow cascades (phones, discrete GPUs) | three's `CSMShadowNode` (`light.ts:330`), drawn every frame | no extra cost from a moving key |
| Sound | `BED` per stop mixes place sounds (cove lap, open sea, falls by distance) with hour sounds (crickets at dusk, night air, dawn chorus) (`mixer.ts:27-37`) | must split: place bed + hour bed |

Programs: **72 per visit** (s61, budget page). Nothing above needs a new shader. Risk: a part drawn for the first
time in a render context it was never drawn in (for example the aurora in the cove's mirror) may build a new
pipeline at the first drag (§5.4).

### 2.3 What the rests' controls do today

- Look-around: a drag on the world layer turns the head ±40° yaw, ±15° pitch (`journey/look.ts:6-13`), only for
  pointer-downs inside `#world` (`boot.ts:524-571`). Touch: sideways = turn, vertical = browser (the layer is
  `touch-action: pan-y pinch-zoom`, `world.css:95`). Reduced motion: no look-around (`boot.ts:904`).
- A tap on the world at a rest goes on (`boot.ts:563-569`, `flightClick`).
- Keys at a rest: → / Enter / Space go on; ← back; P / Esc pause (`boot.ts:729-760`). **Arrows go on or back even when
  focus is on a control**: only Enter and Space respect `isControl` (`boot.ts:704-706, 733`). A slider would break.
- The five page dots are `aria-hidden` (`flightUi.ts:81`). A Share button exists only at the last rest (`flightUi.ts:86`).
- The mouse wheel is unused (only "wake" listeners: `loop.ts:13`, `flightUi.ts:140`).
- The loop halves its rate after 8 s without input (`loop.ts:12`): good for "stay".
- The rest boost draws a rest one size larger, and backs off for the visit if it cannot hold the frame rate
  (`quality/restBoost.ts`, header).

### 2.4 The `?hour` prototype

`boot.ts:775-781` (s53, commit 8459be3, marked TEMP): `?hour=0..8` sets `a = b = hour`, `hourWeight 0` on every frame,
wherever the camera is. It moves the place too (§1). Stage 3 replaces it.

---

## 3. The five rests: which hours, what breaks, what is fixable

Three columns per cell: the s53 mark (seen, but made with the place moved), my prediction after the split (not
seen: nobody has rendered it), and the reason. "Fixable" = the hour reads, one fault to fix. "Hide" = the drag must
not reach it until fixed. **Every prediction must be checked on sheet v2 before any range is set.**

### R0 Coast, the beach (own hour 0, golden)

| h | s53 | After the split (predicted) | Why / what to check |
|---|---|---|---|
| 0 golden | fine | fine | shipped frame |
| 1 sunset | fine | fine | |
| 2 dusk | fine | fine | s53 showed Dusk's lanterns far off because the place moved; after the split they are not in play at the beach (a `?dl` choice, §8) |
| 3 blue hour | fixable: trees gone | fine (to see) | trees return (place) |
| 4 night | fixable: stacks, grass, trees gone | fixable | parts return; a bright thin line along the shore at night and midnight (seen, cause not known); the visitor's lantern should glow brighter |
| 5 midnight | fixable: bare | fixable | as night |
| 6 before dawn | fixable: bare, grey | fixable | grey is the hour's own light |
| 7 first light | fine | fine | |
| 8 sunrise | fine | fine | |

### R1 The cove (own hour 1, sunset)

| h | s53 | After the split (predicted) | Why / what to check |
|---|---|---|---|
| 0 golden | fixable: no flowers | fine (to see) | flowers return (place) |
| 1 sunset | fine | fine | shipped frame |
| 2 dusk | fixable: bare | fine (to see) | meadow returns; Dusk's lanterns are in play at the cove already (`lanterns.ts:133`) and would light with the hour: likely a strong cell |
| 3 blue hour | **hide**: bare slab, white glare | fixable | slab fixed by the split; the glare is Blue hour's glow at the set sun's bearing (`ARCH_GLOW`, `hours.ts:110`), blown from this camera (seen full size, `hr-b/0-r1.jpg`): weight it by place or cap it |
| 4 night | fixable: bare | fixable | the meadow under aurora was never judged |
| 5 midnight | **hide**: bare, moon glare cut square | hide until fixed | seen full size (`hr-b/2-r1.jpg`): the moon's light on the sea ends in a hard vertical edge at the left. A sky/sea fault, not a place fault: one fix |
| 6 before dawn | fixable | fixable | |
| 7 first light | fixable: stacks gone | fine (to see) | stacks are seen from the cove (`STACKS_SEEN_FROM`) |
| 8 sunrise | fine | fine | |

### R2 The arch (own hour 3, blue hour)

| h | s53 | After the split (predicted) | Why / what to check |
|---|---|---|---|
| 0 golden | fine | fine | land gets the 4 m shadow only (no fine window here) |
| 1 sunset | fine | fine | same |
| 2 dusk | fine | fine | |
| 3 blue hour | fine | fine | shipped frame |
| 4 night | **HIDE**: arch and stacks gone | fixable | arch returns; the arch under aurora never judged; the moon is behind the camera (night moon az 140°, view yaw −67°) |
| 5 midnight | hide: arch gone | fixable or hide | Midnight's moon (az −82°, el 7°) sits beside the view: s53 shows a large white moon road on the mirror; with the arch back it may be the best cell or blown: judge at full size |
| 6 before dawn | hide: arch gone | fixable | arch returns, dim light |
| 7 first light | hide: arch gone | fixable | |
| 8 sunrise | fine | fine | |

### R3 The falls (own hour 4, night)

The falls' own parts are not gated by stop (the falls by distance, `waterfall.ts:415`), so s53's marks here are
mostly real.

| h | s53 | After the split (predicted) | Why / what to check |
|---|---|---|---|
| 0 golden | fine | fine | project lanterns must stay (§4.6) |
| 1 sunset | fine | fine | |
| 2 dusk | fine | fine | |
| 3 blue hour | fixable: flat | fixable | likely cause (not traced): Blue hour's rock silhouette look (`SILHOUETTE`, `hours.ts:163`) is keyed by hour on the shared rock material, so it may darken the falls' rock too: weight it by place |
| 4 night | fine | fine | shipped frame |
| 5 midnight | fine | fine | |
| 6 before dawn | fixable: dull | fixable | |
| 7 first light | fine | fine | |
| 8 sunrise | fine | fine | |

### R4 The inlet (own hour 8, sunrise)

| h | s53 | After the split (predicted) | Why / what to check |
|---|---|---|---|
| 0 golden | fine | fine | |
| 1 sunset | fine | fine | |
| 2 dusk | fine | fine | |
| 3 blue hour | fixable: bare headland | fine (to see) | headland returns |
| 4 night | fixable: bare | fixable | |
| 5 midnight | fixable: bare | fixable | |
| 6 before dawn | fixable: bare | fixable | |
| 7 first light | fine | fine | |
| 8 sunrise | fine | fine | shipped frame |

### 3.1 Ranges

The drag is a line from golden (0) to sunrise (8). A range must be **contiguous and contain the place's own hour**:
skipping a hidden cell would be a cut, not an hour turning.

| Rest | Range from s53's "fine" alone (today, no split) | Predicted after the split, before fixes | Predicted after the fixes in T13 |
|---|---|---|---|
| R0 | 0–2 | 0–3 (night hours fixable) | 0–8 |
| R1 | 1 only (no drag) | 0–2 (Blue hour glare, Midnight's moon edge) | 0–4, then 0–8 when the moon edge is fixed |
| R2 | 0–3 | 0–3 | 0–8, Midnight on the owner's look |
| R3 | 4–5 | 4–5 (Blue hour, Before dawn fixable) | 0–8 |
| R4 | 7–8 | 7–8 or wider | 0–8 |

Rule (north star §7): clamp, do not fix everything. Three hours per place is already the feature. A cell that
needs more than one session-hour to fix stays outside the range and goes on the carry list.

---

## 4. The design

### 4.1 Place and hour, split (the base for everything else)

- `FrameState` stays as it is and means **the place** (from the flight's `u`). No visibility code changes.
- New `When` (new file `src/journey/when.ts`): `{ a, b, w, sky }` = two hour presets (STOP_IDS indices), the light's
  share of `b`, and the sky photos' share. `whenOf(state)` returns `{ a: state.a, b: state.b, w: state.hourWeight,
  sky: state.skyWeight }`, exactly today's values. `whenAt(h)` turns a continuous hour 0–8 into a `When`.
- `WorldFrame` (`src/world/part.ts:8-14`) gains `when`. Parts that say *when* read `f.when`; parts that say *where*
  keep `f.state`. By default `when = whenOf(state)`, so **every frame without a drag is identical to today** (the look
  proof checks it).
- The readers to move to `when` (all small edits): the light block (`boot.ts:935-942`), the tint (`boot.ts:782-791`),
  `sky.ts:632-636` and the sky store's hold list, `cloudCards.ts:802-806`, `volClouds.ts:500-506`,
  `aurora.ts:148-155`, the sound mix (§4.8). Parts that need both: Dusk's lanterns (presence by place, lit share by
  hour), fireflies (place = the falls, hour = night or midnight), the visitor's lantern (presence by place, glow by
  darkness), the project lanterns (§4.6).
- Per-hour looks that are really one place's art (`SILHOUETTE`, `ARCH_GLOW`, `BLUE_CLOUDS`, `RIPPLE`, `HIGH_SKY`,
  `DAWN_*`, `SUNRISE_LOOK`, `SUNSET_LOOK`, `DUSK_LOOK` in `hours.ts:82-200`) stay keyed by hour for now. Sheet v2
  shows which leak into other places (predicted: `SILHOUETTE` at the falls, `ARCH_GLOW` at the cove). Those get a
  place weight, one at a time, only where a cell is fixable because of them.
- Everything that depends on "time since arrival" must become a pure function of the hour while the hour is in the
  visitor's hand (the scrubbable-timeline rule, §6): Dusk's lit share, the life layer's `since` (`life.ts:565-566`).
  Clock-driven motion (aurora bursts, flicker, drift) stays on the clock.

### 4.2 The hour value

- `h` is continuous, 0–8 (golden … sunrise, STOP_IDS order). Named hours are the integers.
- `whenAt(h)`: `a = floor(h)`, `b = a + 1`, `w = curve(h − a)`, `sky = w` (if `w = 0`, `b = a`). The adjacent pairs are
  the same pairs the moves already blend, with the same special cases the owner has seen (`blendMoon`, `roadBetween`,
  `BCN`, `auroraWeights`' Blue-hour-to-Night case). The curve is a prototype choice (`?hc`, §8): linear, or a soft
  step that lingers near named hours.
- At a rest, while the hour is not the place's own, `when = whenAt(h)`. On Go on or Back the hour eases home to the
  place's own hour over at most 1 s while the move starts (its first second is slow and its route light is still at
  the rest's hour), then `when` hands back to `whenOf(state)`. Reduced motion: the hour jumps home under the
  cross-fade's veil. Check: the largest per-frame change of exposure and key colour at the hand-over is no larger than
  the move's own per-frame change.
- The flight code (`flight.ts`) does not change. The dial lives beside it.

### 4.3 The gesture (phone and laptop)

The north star asked for "a horizontal drag" at a rest. That drag is taken: it is look-around, and a stranger used it
(north star §1). Three ways to put the hour in the hand, to be tried on the phone (§8, `?hd`):

| `?hd` | Phone | Laptop | For | Against |
|---|---|---|---|---|
| **a. The hour bar** (my default) | at a rest the five page dots open into a thin track with ticks for the named hours in range and a thumb (a sun or moon mark); drag the thumb or anywhere on the bar's 44 px tall hit area; tap a tick to go there | same with the mouse; plus the **wheel or a trackpad swipe over the world** turns the hour | no gesture conflict (the bar is outside `#world`, so look-around and tap-to-go-on are untouched); it *is* the accessible slider (§4.9); discoverable | a control, not the world itself; a small target on the phone |
| b. Drag the world, look-around moves | one-finger sideways drag on the world = hour; look-around moves to two fingers | left-drag = hour, right-drag = look | most direct; the north star's words | look-around harder to find; two fingers already mean "gust" in moves (D91) |
| c. Hold, then drag | press and hold the world ~350 ms (a small dial appears under the finger), then drag sideways = hour; a plain drag still looks around | Shift + drag, and the wheel | keeps both on the world | hidden; needs the long-press menus suppressed (`contextmenu`, `-webkit-touch-callout: none`) |

Rules for all three:
- Only at a rest (`flightResting()`, `boot.ts:454`), not in the stills walk, not under the loading screen.
- Pointer capture on the dragged element (`setPointerCapture`), `touch-action: none` on the bar only.
- Input events only store the wanted `h`; the frame applies it once per animation frame (§5.3).
- A pointer-down on the bar is a control: `isControl` (`boot.ts:704-706`) gains `[role="slider"]`, so a tap on the
  bar never goes on.
- Release (`?hs`, §8): stay where let go; or ease to the nearest named hour (a critically damped spring, ~0.6 s); or a
  flick carries on and settles on a named hour.
- The thumb's label ("Blue hour") shows while dragging and for 1.5 s after; it changes text only when the named hour
  changes (no per-frame layout).
- The controls' tint (`--hour`) follows the hour.

### 4.4 With the flight controls and Stage 2's wind

- Moves are untouched: no hour drag while moving. The wind's steering, gust (hold, two fingers, Space) and arrows in
  moves (`boot.ts:707-760`) are Stage 2's and keep their meaning.
- At a rest: → / Enter / Space go on, ← back (unchanged). **Shift + ← / →** steps the hour one named hour (§4.9).
  The global key handler must skip plain arrows when focus is in the slider (today only Enter/Space are skipped,
  `boot.ts:733`).
- Go on while the hour is away from home: the hour eases home as the move starts (§4.2). Back: the same, under the veil.
- If Stage 2 makes the world answer the pointer at rests (plankton, fireflies), hovering is unaffected; only drags on
  the bar (option a) are taken.

### 4.5 Readiness: what must be loaded before an hour is offered

- **Skies:** on arrival at a rest, after the camera settles and the frame is calm, the store fetches the skies of the
  place's range, nearest hours first, one decode at a time (the worker decodes; the upload is one 8 MiB texture).
  The hold list at a rest becomes the range (≤ 9 skies = 72 MiB; today 4 = 32 MiB). If the phone's memory does not
  allow it (§5), fall back to a sliding window of four around `h`, fetched in the drag's direction.
- **Parts:** an hour is offered only when the parts it shows have joined (`app.joined`), the same rule Go on uses
  (`missingOnTheWay`, `boot.ts:615-633`). Example: at R0 right after the loader the aurora may still be compiling in
  the far wave.
- **Not yet ready:** the part of the track beyond the ready edge shows dimmed, the slider has `aria-busy="true"`, the
  thumb stops at the edge. No spinner.
- Baked shadow maps need nothing new: all five layers are resident after the first view.

### 4.6 Hour-content rules (what appears with the hour)

| Thing | Presence | Light |
|---|---|---|
| Aurora | by hour (night, midnight), every place | as today |
| Plankton | by hour (Blue hour), on the sea only | as today; check the falls' lagoon is not lit (fresh water, `hours.ts:213-217`) |
| Dusk's lanterns | by place (the cove, Dusk's shallows), as today | lit share from the hour: dark before sunset → lighting through dusk → lit after; at R0 and R4 under Dusk: `?dl` (§8) |
| Project lanterns | **by place: always at the falls** (the projects and their keyboard twins must be reachable at any hour) | glow by darkness: soft paper by day, lit at night |
| Fireflies | place (the falls) × hour (night, midnight) | as today |
| The visitor's lantern | by place (Golden), as today | glow by darkness |
| Moon, stars, cloud weather, mist | by hour | as today |

### 4.7 Stay

- A toggle at every rest ("Stay", `aria-pressed`). On: the controls, caption and cursor fade out; the hour drifts by
  itself through the place's range; the place's sound plays. Any input shows the controls again; the toggle or Esc
  ends stay. The drift's pace: about 40 s per named hour (a full night ≈ 6 min, north star §4.4); `?sp` tries 4, 6, 9
  minutes.
- The end of the range (`?st`, §8): a slow veil back to the range's start; or ping-pong (time runs back); or hold at
  the end.
- `?stay=N` opens straight into stay at rest N (north star). No wake lock (battery); the loop's idle halving
  (`loop.ts:12`) applies.
- WCAG 2.2.2 (content that moves for more than 5 s can be paused): stay is opt-in and has its own off switch.
- Reduced motion: stay still drifts the hour (light, not motion; no camera move); the end of the range is a veil.

### 4.8 Sound

- `BED` (`mixer.ts:27-37`) splits into a **place bed** (cove lap, open sea, ridge wind; the falls stay by distance,
  `fallsNear`) and an **hour bed** (crickets at sunset and dusk, night air at night, dawn chorus from first light).
  `mix` takes the place and `when`. A unit test checks that on the diagonal (every stop and every ride sample) the
  levels equal today's table.
- The engine (`engine.ts:32, 118, 159`) already updates 10 times a second with 0.4 s glides: a drag needs nothing more.
- Stage 4's generative layer is not in this stage.

### 4.9 Accessibility (finish check #5)

Pattern: the WAI-ARIA slider (§6). The hour bar is one element:

- `role="slider"`, `aria-label="Time of night"`, `aria-valuemin`/`max` = the range's ends, `aria-valuenow` = `h`
  rounded to 2 decimals, `aria-valuetext` = the words below, `aria-describedby` → a hidden line with the hour's
  sentence. In the tab order after Go on; visible focus ring.
- Keys on the slider: ← / ↓ one named hour earlier, → / ↑ one later, Home / End the range's ends, Page Up / Down the
  same as the arrows (nine values only). The value glides there in ~0.6 s; reduced motion: at once.
- Anywhere at a rest: Shift + ← / → does the same without focus (`aria-keyshortcuts` on the slider). A pointer, wheel
  or Shift-arrow change is announced once, after it settles, in a polite live region. Changes made on the focused
  slider are not also announced (the screen reader reads `aria-valuetext` itself): no double speech.
- `aria-valuenow` and `aria-valuetext` change only when the named hour changes or the value settles, never every
  frame.
- Not offered (the bar hidden): no GPU (stills walk), the loading screen, moves.
- Check: keyboard only and NVDA on this laptop turn the hour at all five rests; TalkBack on the phone if it is on USB.

**Words read** (`aria-valuetext` = "<hour> at <place>"; the sentence goes to `aria-describedby`):

| h | Hour name | Sentence |
|---|---|---|
| 0 | Golden hour | The sun is low and warm over the sea. |
| 1 | Sunset | The sun touches the horizon. |
| 2 | Dusk | The sun has gone. The sky turns violet. |
| 3 | Blue hour | The last light is under the horizon. The sea is a still mirror. |
| 4 | Night | Stars, the moon, and the aurora. |
| 5 | Deep midnight | The aurora hangs in the west. The moon is low. |
| 6 | Before dawn | Grey cloud, and the first pale light. |
| 7 | First light | Rose cloud and mist on the water. |
| 8 | Sunrise | The sun clears the land. |

Places: "the beach" (R0), "the cove" (R1), "the arch" (R2), "the falls" (R3), "the inlet" (R4). Between named hours
(pointer only): "Between night and deep midnight at the falls". Place additions, appended to the sentence:

| Cell | Added |
|---|---|
| R1 at dusk | Lanterns light up on the water. |
| R3 at any hour | Lanterns float on the lagoon; each opens a project. |
| R3 at night, deep midnight | Fireflies over the water. |
| R2 at blue hour | The arch and its reflection make one ring. |
| R4 at sunrise | Your lantern is far out on the water. |

The words are a draft; the owner may reword. They live in `scenes.ts` beside the captions.

### 4.10 The postcard

- A shutter button at every rest ("Save a postcard"). One frame is drawn at full size (scale 1.0, width capped at
  1920) behind a short white flash, then the tier's size comes back. Only sizes change, so nothing rebuilds (as the
  rest boost, R38). The frame is read in the same animation frame it is drawn (a WebGPU canvas's texture expires
  after the task), then drawn onto a 2D canvas with a caption strip: "Coast · The arch · Blue hour" and the short
  link.
- The link: `?rest=N&hour=<name>` (the real hook replacing s53's `?hour=k`). Opening it rests at N with that hour;
  the reveal waits for that hour's parts and sky as it waits for the place's today.
- Phone: `navigator.share({ files, url })` when `navigator.canShare({ files })` says yes; else a download. Laptop: a
  download, and the link copied.
- Honest limit: the link's preview card on social sites stays the static share card (GitHub Pages has no server to
  make one per postcard). The postcard image travels as a file beside the link.

---

## 5. Cost, build and smoothness

### 5.1 Per frame

| Work when `h` moves | Where | Expected | Measure |
|---|---|---|---|
| `whenAt`, `blendHours`, `lightValues` | CPU | < 0.05 ms (already done every frame for the route) | `performance.now()` around the apply, laptop, 600 frames |
| Light, sky, cloud, aurora uniforms | GPU uniform writes | none new | — |
| Sky pair change at a named hour | bind change | first use of a texture builds a bind group: < 1 ms, once | frames > 20 ms at crossings |
| Cloud cards | CPU, already per frame | none new | — |
| Sound levels | 10 Hz | none new | — |
| Thumb, label, tint | compositor transform; text only on named-hour change | < 0.1 ms main thread | Performance panel, one drag |
| Aurora drawn at a place that never drew it | +1 draw, a full-dome transparent pass | the largest new GPU cost; phone at the cove with live cascades is the worst case | `gpums.mjs`, census at R1 at night |

### 5.2 Builds and programs

- No new material, no new shader text: **programs stay 72**. Stay and the postcard are DOM and 2D canvas.
- Possible new **pipelines** (program × render state) the first time a part is drawn in a new render context (the
  mirror, the shadow pass). Measured in T9; if any appear, pre-build them at rest arrival in idle time through the
  existing pre-build path (`compileThenAdd`, `world/build.ts`), never during a drag.

### 5.3 Keeping the drag smooth on the phone

- Pointer events only write the wanted `h`; one apply per animation frame (§6, rAF-coalesced input).
- The shown `h` follows the wanted `h` with a short critically damped spring (~80 ms) so a 30 Hz touch stream on a
  60 Hz screen does not step.
- Nothing loads, decodes, uploads or compiles during a drag (§4.5 makes sure of it before the hour is offered).
- No layout per frame: thumb by `transform`, ARIA and label only on named-hour change.
- The rest boost stays as designed (it backs off by itself if a drag at night makes the frame slow); T10 measures
  whether it backs off, and on which cells.
- Temporal history: a jump of more than half an hour in one frame (keys under reduced motion, a tick tap with snap
  off) resets the history (`pipeline.resetHistory()`, as cuts do, `boot.ts:917`).

---

## 6. Known patterns used (searched 2026-12-10; links found by search, not every page read in full)

| Pattern | Where it comes from | Why it fits |
|---|---|---|
| Time of day as keyframed presets blended by the hour | the common game approach; e.g. *Assassin's Creed Shadows* baked 11 time-of-day key frames for its lighting (SIGGRAPH 2025 Advances course, [slides](https://www.realtimerendering.com/advances/s2025/content/Advances%202025%20-%20Raytracing%20the%20world%20of%20Assassin's%20Creed%20Shadows.pdf)); *Far Cry 3* kept precomputed transfer so its lighting could follow a dynamic time of day ([GDC 2012](https://gdcvault.com/play/1015957/Deferred-Radiance-Transfer-Volumes-Global)) | Coast already is this: nine presets (`HOURS`) blended by `blendHours`, five baked shadow key frames blended by the two nearest (`shadowBlend`). Stage 3 only lets the visitor drive the blend. No new system |
| Precomputed lighting interpolated between the two nearest keys | the same sources; our `shadowBlend` (inverse-angle weights, fade beyond 10°) | keeps baked shadows valid while the key moves; hours with no key show none rather than a wrong one |
| Scrubbable timeline: state is a pure function of time, so seeking any way gives the same frame | video and animation players; the Web Animations API's [`currentTime`](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime) | why `since`-style state must become a function of `h` (§4.1); dragging back and forth must never leave lanterns half-lit |
| Accessible slider | WAI-ARIA APG [slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) and its [media seek example](https://www.w3.org/WAI/ARIA/apg/patterns/slider/examples/slider-seek/) (`aria-valuetext` as readable words); MDN [slider role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/slider_role) | the hour bar is exactly a slider with named values; one element serves pointer, keys and screen readers |
| Drags with pointer capture, `touch-action`, one update per frame | MDN [`setPointerCapture`](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture), [`touch-action`](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action); Chrome's [drag guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/drag.md.txt) | the browser would otherwise take the gesture (`pointercancel`); input stored, applied in the frame |
| Critically damped spring for smoothing and snapping | Game Programming Gems 4, "Critically Damped Ease-In/Ease-Out Smoothing" (T. Lowe, 2004) | settles without overshoot, frame-rate independent; used for the snap and for following the finger |
| Pause for auto-moving content | WCAG 2.2 [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) | stay is opt-in and can be stopped |
| Share a file with a link | MDN [`navigator.canShare`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare) (Web Share with files) | the postcard on the phone; download where not supported |

Invented here, because nothing known fits: the split of "place" from "hour" is this project's own debt, not a known
pattern; the per-place range clamp is a plain rule.

---

## 7. Budgets and gate numbers

Every speed verdict: old and new alternating, at least 2 runs each (5 for load), one quiet test Chrome, `?tier=low`
pinned for looks (memory: pin tier), the machine's other load logged (budget page §2). Phone over USB (adb + CDP,
`localhost` URL for WebGPU).

| Budget | Now | Gate for Stage 3 | Tool |
|---|---|---|---|
| GPU programs per visit | 72 (s61) | **72** after dragging every place through its range | `progmap.mjs` (s58), census |
| Pipelines built during a drag | not measured | 0 on the second sweep; first sweep: no frame > 50 ms on the laptop | new `hourdrag.mjs` + frame log |
| Phone, while dragging | not measured | **median ≥ 58 fps and no frame > 50 ms** over a 10 s sweep of each place's range, live cascades on (the phone keeps them) | `hourdrag.mjs` over CDP |
| Laptop (low tier, Intel), while dragging | rests' fps from `restfps.mjs` | no frame > 50 ms; fps no more than 2 below the same rest without a drag | `restfps.mjs`, `hourdrag.mjs` |
| Look with no drag | s61 shots | **identical** to s61 (look proof) after T2-T4 | `same.mjs` + `samecount.py` |
| D47 at native hours | s61 `d47-b4/` | the 21 shots unchanged except where a fix was approved | `all.mjs` |
| Draws at a rest (D13: ≤ 60 / ≤ 14 materials / ≤ 2.5 M tris) | 38/43/20/45/67 (no cascades), 98/103/43/44/64 (cascades) | each allowed cell ≤ its rest's own count + 3 | `census.mjs` with `?hour` |
| Sky memory | 4 × 8 MiB | ≤ 9 × 8 MiB at a rest; if the phone shows pressure (tab reload, jank), the sliding window | phone `chrome://gpu` memory, CDP heap, reload count |
| Go on, fresh profile | median 15.7 s (s61) | no clear change (5 pairs) | `ab.sh`, `absum.py` |
| JS (CI guard) | 407.7 kB gz | ≤ 410 kB gz (the feature ~3-5 kB) | CI |
| Postcard shutter | — | one frame ≤ 300 ms on the phone (behind the flash) | CDP trace |
| Stay, 10 minutes on the phone | — | no memory growth, no frame > 100 ms | CDP |

---

## 8. Prototype plan (every look and feel choice by hand, on his phone)

Each choice goes behind a temporary `?param` with 2-3 options. The owner tries them on his phone (and the laptop)
and picks by feel, not from words. The winner is written into the source and the param removed in the same session.

| Param | Choice | Options | My default |
|---|---|---|---|
| `?hd` | the gesture | a hour bar + wheel / b world drag, look on two fingers / c hold then drag | a |
| `?hs` | on release | a stay where let go / b ease to the nearest named hour / c flick, then settle | b |
| `?hc` | the curve between named hours | a linear / b a soft step that lingers near each named hour | b |
| `?st` | stay at the range's end | a veil back to the start / b ping-pong / c hold | a |
| `?sp` | stay's pace | 4 / 6 / 9 minutes a full night | 6 |
| `?dl` | Dusk's lanterns seen from R0 and R4 under Dusk | a not in play / b in play and lit | a (less risk) |
| `?pc` | postcard caption | a strip under the image / b small text on the image's corner | a |
| `?hr=all` | tools only: offer every hour, ignoring ranges, for the sheet and the owner's review | — | removed at the end |

The real `?hour=<name>` (with `?rest=N`) stays: it is the postcard link.

---

## 9. Tasks (ordered; each about one session-hour or less)

Sessions: **3** (the road says 2). Reason: the split and sheet v2 must come first and need the owner's eyes before
ranges are set; the fixes' size is unknown until then; stages have run ~1.4× their plan (D95). Two sessions are
possible if sheet v2 needs few fixes and the postcard moves to Stage 4.

**Session 1: the split and the new sheet**

| # | Task | Files | Measure | Done when |
|---|---|---|---|---|
| T1 | Baseline | none | programs, census per rest, rests' fps (laptop low; phone if on USB), sky memory | numbers in the log and the budget page |
| T2 | Split, part 1: `When` and the light | new `journey/when.ts`; `world/part.ts`; `boot.ts` (light block, tint: a few lines); `world/sky.ts`; `assets/skies.ts`; `world/cloudCards.ts`; `world/volClouds.ts`; `world/aurora.ts` | look proof vs s61; unit tests for `whenOf`, `whenAt` | identical frames; tests pass |
| T3 | Split, part 2: hour content | `world/lanterns.ts` (lit share from hour), `world/projectLanterns.ts` (presence by place, glow by darkness), `world/nightlife.ts`, `world/lantern.ts`, `world/life.ts` (`since` from hour while held), `boot.ts` twins line | look proof; unit tests (lit share equals today's on the diagonal; monotonic in `h`) | identical frames; tests pass |
| T4 | Sound beds split | `sound/mixer.ts`, `sound/engine.ts`, `boot.ts:172` | unit test: diagonal levels equal today's | tests pass (listening is the owner's) |
| T5 | The real `?hour=` + sheet v2 | `boot.ts` (replace s53's hook), a sheet script in `.superpowers/s6x/` | 45 shots, real rests `?rest=N&hour=k&tier=low`, 1920×1080, quiet browser | sheet + marks file; owner reviews it and sets the ranges (the first part of finish check #4) |

**Session 2: the hand on the hour**

| # | Task | Files | Measure | Done when |
|---|---|---|---|---|
| T6 | The dial model (pure) | new `journey/hourDial.ts` | vitest: range clamp, readiness edge, the three release options, ease home, key steps | tests pass |
| T7 | The hour bar and the three gestures | new `overlay/hourUi.ts`, `styles/world.css`, `boot.ts` (one mount call; `isControl` gains slider; global keys skip the slider); options b and c in the input module (§10) | laptop drag frame times | the owner can try `?hd=a,b,c` |
| T8 | Readiness | `assets/skies.ts` (hold the range at a rest), `boot.ts` or `hourUi.ts` (parts joined) | phone memory, frames > 50 ms at arrival and drag | nothing loads during a drag |
| T9 | Pipeline census per place × range | `.superpowers` tool `hourdrag.mjs` | programs, pipelines, frames > 50 ms, first and second sweep | 72 programs; 0 slow frames on the second sweep; pre-build added if needed |
| T10 | The owner's round on the phone | — | phone fps while dragging per rest (§7) | `?hd`, `?hs`, `?hc` picked; winners in source; params out |
| T11 | Accessibility | `hourUi.ts`, `scenes.ts` (words), `boot.ts` (Shift + arrows) | keyboard only + NVDA at five rests | finish check #5's "turn the hour" passes |

**Session 3: the cells, stay, postcard, gate**

| # | Task | Files | Measure | Done when |
|---|---|---|---|---|
| T12 | Fix the fixable cells, one group per hour: the cove's Blue hour glare, Midnight's moon edge, rock silhouette by place, night at R0/R4, plus Phase F items that show under new hours | `sky.ts`, `hours.ts`, `arch.ts`, others as found | old-top/new-bottom per cell, `?tier=low`; D47 at native hours | each cell fine or out of range, owner's word per cell |
| T13 | Stay | `hourUi.ts` (or `overlay/stay.ts`), `flightUi.ts` (hide), `boot.ts` (`?stay=N`) | 10 min on the phone | `?st`, `?sp` picked; param out |
| T14 | Postcard | new `overlay/postcard.ts`, `boot.ts` (`?rest&hour` open) | shutter frame time on the phone; a link opens at the same place and hour | `?pc` picked; works on phone and laptop |
| T15 | Gate | — | tsc, vitest, Biome; look proof (no drag) vs s61; D47; per-place strips of every allowed hour at full size for the owner; Go on 5 pairs; phone sweep at each rest | the owner drags every place through its range on the phone; no broken hour |
| T16 | Close | log, HANDOVER, DECISIONS, budget page | — | written |

Phase F items not reached by T12 stay on the carry list (north star §9 lists them by rest).

---

## 10. Conflicts with Stage 2 (built in parallel)

| File | Stage 2 (the wind) | Stage 3 (the hour) | How to keep apart |
|---|---|---|---|
| `app/boot.ts` | input handlers for steer/gust (`boot.ts:573-822`); likely moved to `app/input.ts` (plan C8) | the `When` line in `frame()`, the light block, one mount call, `isControl`, Shift + arrows | Stage 3 adds no input handler to `boot.ts`: the hour bar owns its own events (option a). If option b or c wins, they go into `app/input.ts` after Stage 2 has created it. Post every `boot.ts` edit on the board with the lines |
| `journey/flight.ts`, `flightPath.ts` | corridor, gust, re-keyed route | **no change** | the ease-home lives in `hourDial.ts` |
| `world/part.ts` | maybe a wind field in the frame | `when` in `WorldFrame` | additive fields; land T2 first, it is two lines |
| world parts: `lanterns.ts`, `nightlife.ts`, `aurora.ts`, `life.ts`, `plankton.ts`, `sea.ts`, `meadow.ts` | the wind's answers (lean, scatter, wake, bend) | presence/hour reads (a few lines each, T2-T3) | Stage 3 touches only the visibility/hour lines; ask Stage 2's session before touching the same function |
| `sound/mixer.ts`, `engine.ts` | the rush, maybe answer voices | the bed split | split first (small, tested), Stage 2/4 add on top |
| `overlay/flightUi.ts`, `styles/world.css` | the hint line "move to steer · hold to gust · …" | the bar where the dots are; "drag to turn the night" wording | one shared hint line, worded together; Stage 3's styles in their own block |
| `journey/scenes.ts` | — | the words per hour and place | Stage 3 only |

Order: D95 puts Stage 2 before Stage 3. My proposal (Q6): land T2-T4 (the split; no visible change, look proof
identical) **first**, as a small commit both stages build on. The rest of Stage 3 starts after Stage 2 merges, and
sheet v2 is redone then (the wind changes the sea, plankton and grass that the sheet shows).

---

## 11. Owner questions (one message; each has a default)

1. **The gesture.** Try the hour bar, the world drag, and hold-then-drag on your phone, and pick? *Default: the hour bar
   on the dots, plus the wheel on the laptop; look-around stays on the world.*
2. **Which hours ship.** Only cells you call fine at full size, with each place's range one unbroken stretch around its
   own hour, and no drag at a place with fewer than three hours? *Default: yes.*
3. **The project lanterns at every hour.** Keep them on the lagoon at all hours (softly lit by day), so the projects
   can be opened at any hour? *Default: yes.*
4. **Stay.** A full night in about 6 minutes, and at the end of a place's range a slow veil back to its start?
   *Default: yes; you try 4/6/9 minutes and veil/ping-pong/hold.*
5. **The postcard.** A sharper image than the live picture (one slow frame behind a flash), saved through the phone's
   share sheet or downloaded on the laptop, with a link that opens at that place and hour? *Default: yes; it moves to
   Stage 4 if Stage 3 runs long.*
6. **Order.** Land the place/hour split now, before Stage 2's code (no visible change, proven identical), so the two
   stages do not collide later? *Default: yes.*

---

## 12. Risks, and what to cut

| Risk | Sign | Response |
|---|---|---|
| Off-diagonal cells take days | T12 cells over one hour each | clamp the range (north star §7); carry |
| Sky memory on the phone | tab reloads, slow frames after loading the range | sliding window of 4, fetched in the drag's direction |
| First drag builds pipelines | frames > 50 ms on the first sweep | pre-build at rest arrival (T9) |
| The phone cannot hold 60 fps at night at the cove (aurora + cascades + 103 draws) | gate fails at R1 | narrow R1's range there; then the rest boost backs off; never thin the place's own hour |
| Gesture fights look-around or Go on | owner trips on it | option a (the bar) has no overlap by construction |
| Hour-keyed art leaks to other places | sheet v2 cells (Blue hour's silhouette at the falls, its glow at the cove) | place weights, one table at a time |
| Stage 2 changes what the sheet shows | sea, plankton, grass differ | sheet v2 after Stage 2 merges |
| Screen readers chatter | NVDA reads every step | ARIA updates only on named-hour change; one announcement after a settle |
| Handover from a dragged hour to the move pops | visible jump at Go on | ease home ≤ 1 s, measured per-frame change |
| `?hour=k` used by old tools | sheet scripts break | the new hook takes names and numbers |

**Cut order if the gate fails:** (1) the postcard → Stage 4; (2) stay's loop end and pace choices → stay holds at the
range's end; (3) ranges narrowed to the cells already fine; (4) a place that cannot hold the phone's frame rate gets
no drag. Never cut: the split (it is the base), keyboard and screen-reader control, "no broken hour ships".

Also out of scope (north star §9): open at the visitor's local clock (`?now`), Stage 4's generative sound, the
visitors' lanterns.

---

## 13. Not checked (this spec was written with no browser and no build)

- Nothing was rendered or run. Every "after the split" cell in §3 is a prediction from code and from the s53 sheet.
- Seen: the s53 sheet (small), and two full-size cells (`hr-b/0-r1.jpg` cove at Blue hour, `hr-b/2-r1.jpg` cove at
  Midnight). Not seen at full size: the other 43 cells, and anything since s53 (B3's baked noise, B4, the wind) at
  off-diagonal hours.
- The cause of the bright shore line at R0 and R4 at night hours (seen in the sheet; not traced).
- Whether the arch's land shadows at sunlit hours look soft (no fine window there): reasoned from `light.json`, not seen.
- Whether the plankton shows on the falls' lagoon at Blue hour.
- Pipeline counts at new place × hour cells; phone memory with nine skies; the phone's fps at any rest (it has not
  been on USB since s55).
- Whether a WebGPU canvas read in the same frame works through this project's post chain (the postcard); T14 checks
  it, with `readRenderTargetPixelsAsync` on the output target as the fallback.
- The game sources in §6 were found by search; the SIGGRAPH slides and the GDC page were not read in full.
