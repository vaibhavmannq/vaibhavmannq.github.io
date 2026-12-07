# Coast, the north star: what this becomes, and the way there (s52, 2026-12-07)

**This file is the guide until the end.** Every later session reads it after the ritual. It says what Coast is for,
what it becomes, in what order, how each step is judged, and when the whole thing is finished. The findings behind it:
`docs/handover/research/2026-12-07-s52-audit.md`. The repair tasks it builds on:
`docs/superpowers/plans/2026-12-07-after-the-audit.md` (phases A–H, cited here by letter).

**Standing (D89):** the owner lifted his earlier decisions as limits: "forget about the rules I have imposed as
decision; I give you permission to go outside the box; let this work mean something, amazing and impactful, with
class." So no earlier D-number binds this direction. Three things still bind, because they are not design rules:
his taste (what he called beautiful stays the baseline to beat, shown old-top/new-bottom), honesty (measure, say what
was not checked, round scores down), and safety of his accounts and machine (push and deploy on his word, one test
browser, no recursive deletes of linked folders). This direction itself is a proposal until he says yes to §2.

---

## 1. The honest diagnosis in one paragraph

Coast is a film that the visitor's computer has to render. A film is judged on its picture alone, and this picture is
drawn at 960×540 on the machines most visitors have, after a 44 s wait, by a camera crossing ground at up to
300–400 m/s (`src/sound/mixer.ts:93-98`) that was never dressed for it. Fifty sessions went into five frames; the
visitor spends most of the 81 s between them, and does nothing. Polishing the frames further cannot fix that. The
piece needs a reason for the visitor to be there.

## 2. The idea: you are the wind

**Coast becomes: one night on one coast, and you are the wind that crosses it.**

The visitor does not watch a camera fly. The visitor is the moving air: low, close, unhurried, steering. Wherever the
wind goes, the world answers: grass lies down and springs back, petals lift and follow, the sea takes a wake, the
plankton lights where it is touched, lanterns drift and their flames lean, fireflies scatter and regather, the
aurora leans with the gusts, and the sound is the wind itself, with a note for each thing it wakes. At each place the
wind can rest, and there the night itself is in the visitor's hand: drag, and the light turns from golden hour to
sunrise over the same rock. At the last place the wind dies at sunrise and leaves one lantern on the water.

Why this, and not another idea:
- **It is already half built.** Grass parts for the pointer (M3, s13), the plankton lights under a trail
  (`src/world/plankton.ts:78, 116`), fireflies gather at the pointer (`nightlife.ts:319, 490`), petals ride gusts
  (`gust.ts`), lanterns drift, the air rush follows speed (`mixer.ts:104`), every part reads one wind vector
  (`hours.ts:334`), and any two hours' light can be blended anywhere (`hours.ts:361`, `blendHours`). Today these are
  scattered tricks at single stops. The idea makes them one language.
- **It turns the weakest part into the heart.** The moves are empty because the camera is high, fast and passive. A
  low, slow, steered wind looks at what is near, and what is near answers. Empty ground stops being a backdrop and
  becomes the instrument.
- **It suits a weak GPU.** Near-field motion and response read well at low resolution; far vistas do not.
- **It shows the skill instead of naming it.** "A time-of-day system" as a caption is a claim. Dragging the night
  across the arch is the proof.
- **It has class.** The family is Flower, Journey, ABZÛ: no score, no text walls, no tutorial; one verb, a world that
  answers, an ending that means something. The existing restraint (icons only, one line per place) fits it.

Considered and not chosen:
- *Free roaming open world.* The owner's old wish (D25). The land outside the route is not built, the height grid is
  8 m, and an empty world you can walk is worse than an empty world you fly past. The wind's corridor (§4.1) gives
  the feeling of freedom inside ground that can be finished.
- *A game layer* (scores, laps, unlocks, as Bruno Simon). Wrong tone for this world; it would be a costume.
- *Only repairing* (the audit's plan alone). It yields a faster, cleaner film. Still a film.

## 3. The four pillars and what "amazing" means for each

| Pillar | The visitor's experience | The bar |
|---|---|---|
| 1. The wind (moves) | Within 5 s of the first view, moving the pointer or a finger moves the air, and something answers. In a move, the visitor steers a low glide; every stretch has near things that answer. | A stranger, given no instruction, is steering and smiling within 10 s. No 3 s stretch without a visible answer to input. |
| 2. The night in your hand (rests) | At a rest, a horizontal drag turns the hour. The same place runs golden → sunrise under the finger, live. Releasing eases to the nearest named hour. "Stay" keeps it running as an ambient scene. | Any hour at any of the five places looks intended, not broken. 60 fps while dragging on the phone; no hitch on this laptop. |
| 3. The making, shown | One key or button lays the engineering over the live scene: structure, mirror, light maps, tier, frame time, what the wind is touching. A case study and the source are one click away. | A senior engineer can name three real techniques after 30 s, without reading anything. |
| 4. The floor | Usable in ≤ 10 s. Sharp at this laptop's tier. No dead code, no silent failure, keyboard and screen reader can do everything, name and source visible. | Audit §1, §4, §5, §6 all closed. |

And one ending: **the lantern.** The visitor's lantern (the thread from s14: claimed at Golden, seen again later) is
the one thing the wind carries all night. At sunrise the wind sets it on the inlet and dies. Optional, later: the
inlet shows the lanterns of the last visitors, each a point of light (§4.6).

## 4. Design, deep enough to build from

### 4.1 The wind's flight (replaces the on-rails moves)

- **Corridor, not rails.** The route stays (`src/journey/flightPath.ts`, the `Table` of `flight.ts`). The visitor's
  position is the route's point plus a lateral offset `d` (± `W(s)` metres) and a height offset `h`. `W(s)` is data
  per stretch: wide over water and plain (± 60 m), narrow in the cove and at the falls (± 8 m), zero in the last
  metres into a rest so every rest's approved frame is exact. Steering eases `d` and `h` toward the pointer's
  screen position (or tilt, or arrow keys); the bank is the existing roll (`ROLL_CAP`, `flight.ts:302`).
- **Low and slow.** Height above ground 3–12 m in the open (today up to 60 m). Speed 12–40 m/s by default (today up
  to 300–400 m/s). The route's long crossings become too long at that speed: 1.9 km at 30 m/s is 63 s. So:
  - shorten the route where it crosses nothing (re-key `pass1`, `pass2`, `pass3`), and
  - let the visitor **gust**: hold (space, press, or a long touch: the gesture that today holds the flight) to surge
    to 90–120 m/s with the picture stretching and the rush rising; release to ease back. The wind decides how long
    the night takes: an unhurried crossing ~4 min, a gusting one ~90 s.
  - Go on / Back stay as the way to skip: "carry me to the next place" for anyone who will not steer, and for
    reduced motion (cross-fades, as today).
- **Never hit anything.** `src/journey/clearance.ts` (unused today, do not delete it in Phase C) has `obstaclesFrom`
  and `clearanceHits`: build the obstacle grid from the height map and the rock packs, and push `h` up and `d` away
  so clearance stays ≥ 2.5 m. Unit-test with random steering inputs over the whole route: no frame below clearance,
  acceleration within the comfort limits the flight tests already hold (≤ 40 m/s², `ACCEL`, `flight.ts:108`).
- **No input, no problem.** With no steering the wind follows the centre line with a slow drift and still answers
  nothing less than a film: the piece must stay beautiful for a passive viewer and for a screen recording.
- **Comfort.** Horizon stays level beyond the bank cap; no forced camera turn faster than 60 °/s; reduced motion:
  no steering, cross-fades.

### 4.2 The world answers (one system, not seven tricks)

- **A wake field.** One small texture in world space around the camera (256², ~120 m across, scrolling with the
  camera): each frame the wind's footprint (a soft disc under the camera's ground point, strength by speed and gust)
  is stamped in and the old field decays (~2 s on grass, ~6 s on water). WebGPU: a compute pass or a two-target
  ping-pong render; WebGL2 fallback: the ping-pong. Every part samples it by world x,z:
  - grass and flowers: bend away and down by the field's gradient (the meadow already bends for wind and parts for
    the pointer: replace the pointer term with the field);
  - sea: add the field as a height and foam term: a wake. This is not the rejected wave system (D47/D48 was a moving
    mesh with tiled foam); it is a local stamp on the existing water;
  - plankton: the field is the "stir" input at every night hour, not only Blue hour (the owner cut the cursor trail
    to Blue hour in D86 because it was a cursor effect in the wrong places; as the wind's wake on night water it has
    a reason);
  - petals, motes, leaves (`life.ts`, `gust.ts`): spawn from the field's rising edge, follow the wind vector;
  - lanterns: drift and flame lean by the field at their place; a gust near a string of Dusk's lanterns swings it;
  - fireflies: scatter from strong field, regather after;
  - the falls' spray: bends with the wind near it;
  - aurora: its sway speed and lean take the gust level (global, not the field).
- **Rule:** one shared uniform block (`wind.field`, `wind.gust`, `wind.dir`), read by parts; no part gets its own
  pointer logic again. Each answer is a few shader lines on an existing part.
- **Budget:** the field ≤ 0.3 ms at low. Each answer measured by `gpu-sweep.mjs` old vs new.

### 4.3 The corridor's ground (what the wind flies over)

This is audit §3 and plan Phase E, but aimed: the content goes where the wind can touch it.
- Along the whole corridor, ± `W(s)` + 20 m: grass or heath or wet sand or water. No bare stretch longer than 1.5 s
  of flight at default speed. Plants use the cell culler (`plantCells.ts`), so density off-route costs nothing.
- Per stretch one "instrument" that makes the answer obvious: move 1 the flower hill (petals lift in drifts); move 2
  the open water (wake, plankton as the light goes, birds lifting off as the wind arrives, one stack passed close);
  move 3 the moor and a stream under the aurora (heather ripples, the stream takes the wake and mirrors the sky,
  fireflies); move 4 the cliff-top heath down to the inlet (tall grass, the surf below, the lantern ahead).
- A finer ground under the corridor: 4 m patches (the cove has one: `manifest.base.patches`, `boot.ts:352-357`)
  baked along the route by `tools/world`, so low flight does not show the 8 m facets.
- The world's outer edge is never in frame at 3–12 m height: the low flight removes audit §3's "compass arc" by
  itself. Keep a sea-fog bank as insurance (plan E4).

### 4.4 The night in your hand (rests)

- At a rest, a horizontal drag (or ← → held with Shift, or a slider that appears on the dots) sets `hour`, a
  continuous 0–8 over the nine presets (`HOURS`, `hours.ts:270`), blended by `blendHours` (`hours.ts:361`). Sky slots,
  baked light maps (one per hour, blended in moves already), stars, aurora, plankton, lanterns' glow all follow the
  hour as they do in a move.
- **Known risk: place × hour was only ever judged on the diagonal** (each place at its own hour, and the moves'
  blends). Off-diagonal looks will show holes: per-stop terms keyed by `StopId` instead of by hour (the
  `Partial<Record<StopId, number>>` tables in `hours.ts:89-218` mix "the hour's light" with "this place's art
  direction"); parts that exist only at one hour (Dusk's lanterns, Night's aurora). First task: a 5 × 9 contact
  sheet (five rests × nine hours) from a `?hour=` hook; mark each cell fine / fixable / hide. Ship the hours that
  hold; clamp the drag's range per place where they do not. Even three hours per place is the feature.
- Cost: the baked maps for other hours load after the first view already (`baked:sunset…` marks); a drag needs the
  neighbours in memory: load on first drag, show the dots as busy meanwhile.
- **Stay:** a toggle at a rest hides the controls; the hour then drifts by itself, a full night in ~6 minutes, with
  the place's sound. `?stay=2` opens straight into it. This is the screensaver, the "leave it on" tab, and the
  background for the portfolio's own hero if the owner wants one.
- **Postcard:** in a rest, the shutter saves the frame with a small caption (place, hour) and gives a link that
  reopens at that place and hour. The share image then matches what the friend sees on opening.

### 4.5 Sound: the wind is the instrument

- Keep the eight loops and the rush. Add a small generative layer (Web Audio, no files): each kind of answer has a
  voice in one pentatonic scale per hour: petals lifting a soft pluck, a lantern swinging a low bell, plankton a
  glassy tick, grass a filtered noise swell tied to the field's strength. Sparse, quiet, never a melody on its own:
  the visitor's path writes it. A gust opens a low-pass filter on everything.
- Sound starts with the first deliberate input, as today; the toggle stays.

### 4.6 The lantern and the others (the ending, and the only online part)

- The visitor's lantern rides ahead of the wind in every move (a point of warm light on the route's centre line,
  30–50 m ahead: it also teaches where the route goes without a HUD). At the inlet the wind lowers it onto the water.
  End card as today plus the postcard and the two links (portfolio, how it was made).
- Later and optional: on release, the visitor may leave the lantern (no text, just a light with the hour they
  arrived). The inlet shows the last ~50. One serverless function and a KV store; no accounts, no free text, so
  nothing to moderate. Do this last or never; the piece must be whole without it.

### 4.7 The making, shown

- Plan H1, with one addition that only this piece has: **show the wind field.** The overlay cycles: structure
  (depth-edge view), the wake field as a heat map on the ground, the mirror's texture, the baked light map, numbers
  (tier, scene scale, draws, triangles, frame ms). Each with one line naming the technique.
- The case study (plan A4) gets the story of this turn: a film that nobody could watch became a thing to play, and
  the measurements before and after.

### 4.8 Out of the piece: making it count

Impact is not only the page. Four things, each small:
1. **An upstream report to three.js.** `keyBuildsByOwnContext` (`src/render/pipeline.ts:471-478`) works around a real
   r186 defect: shaders pre-built with `compileAsync` share one camera uniform group across render contexts, so a
   mirror camera overwrites the eye's. Write a minimal repro (one scene, one reflector, `compileAsync`), check it on
   the current three.js release, file the issue with the repro and the workaround. A merged fix or an acknowledged
   issue in three.js is worth more to a reviewer than any frame.
2. **A write-up that teaches,** offered to Codrops or posted on the three.js forum's showcase: "A frame-time governor
   and a wind field for a WebGPU landscape on integrated graphics", with the numbers. The case study is its draft.
3. **A small extracted library** if, and only if, it falls out clean: the governor + rest boost (`src/quality/`, ~400
   lines, already unit-tested, no three.js types needed) as a package with a README.
4. **Showcase submissions** when §6's last gate passes: three.js forum showcase, Awwwards, FWA, a 20 s capture for
   social. Not before.

## 5. The road, to the end

Every stage ends with something the owner can feel, and a gate. A stage that fails its gate is cut back, not pushed on.

| Stage | Sessions | What is built | Gate (owner, on his devices) |
|---|---|---|---|
| **0. Prove the feel** | 1 | A rough prototype of §4.1 + §4.2 on move 1 only, behind `?wind`: corridor steering, low and slow, the wake field bending the existing meadow and stamping the sea. No new art. Plus the 5 × 9 hour sheet of §4.4 (stills only). Plus plan A and G1 (the cheap trust fixes), since they need no decision. | He flies move 1 as the wind on the laptop and the phone. Question: "is this the piece?" If no: fall back to the repair plan (A–G) alone and finish there. |
| **1. The floor** | 2 | Plan B (load ≤ 10–15 s), C (dead code out; keep `clearance.ts`, `look.ts`, the pointer and tilt input), D (the low tier's picture). | Fresh-profile load on his phone and laptop; old/new stills; the look proof. |
| **2. The wind, whole** | 3 | §4.1 for all four moves (route re-keyed low, corridor widths, gust, clearance, the lantern ahead); §4.2 every answer; §4.3 the corridor's ground and patches, move by move (3 and 4 first: they are the emptiest). | He flies the whole night. Per move: old-top/new-bottom at 4 points, and the 3 s rule (§3). Phone holds its tier. |
| **3. The night in your hand** | 2 | §4.4: hour drag at the rests for the cells the sheet marked fine or fixable; stay; postcard. Plan F's rest defects as they come up under new hours. | He drags every place through its range on the phone. No broken hour ships. |
| **4. Sound, ending, the making** | 2 | §4.5, §4.6 (without the online part), §4.7, plan G (resilience), accessibility of the new input (keys for steer, gust, hour; reduced motion path; screen-reader lines per place and hour). | A stranger test: someone who has not seen it, no instruction, watched for 2 minutes. Write down what they did and said. |
| **5. Out of the piece** | 1 | §4.8: repro and issue, case study and write-up, README, showcase capture; optional: visitors' lanterns. | Ship. Then stop: §6. |

That is about eleven sessions. Stage 0 is one session and decides everything after it; nothing past it is promised
before he has flown it.

Order inside every session, always: measure → build behind a temporary `?` hook → judge in motion old vs new → write
the winner into the source, remove the hook → gate (tsc, vitest, Biome, D47, rides) → owner → push on his word.

## 6. Finished means

All true, each checked on the day, not from memory:
1. Fresh profile: something answers the visitor's input within 10 s on this laptop and on his phone.
2. A full night flown passively drops no frame > 50 ms after the first 10 s on the phone, and this laptop holds its
   tier's target in every move.
3. The 3 s rule holds over the whole corridor (a script samples the wake field's visible answers along the centre
   line and at both corridor edges).
4. Every hour that the drag allows at every place has been seen at full size by the owner.
5. Keyboard only, and a screen reader, can fly, rest, turn the hour, reach both links.
6. The page, the repo and the portfolio card say who made it, link the source and the case study, and say nothing is
   "in progress".
7. A stranger steered within 10 s without being told how.
8. The three.js issue is filed; the write-up is published or submitted.

When these eight are true the work is done, whatever else could still be better. Carry the rest in a list and stop.

## 7. What can go wrong, said now

- **The feel may not land.** Steering a camera can feel like fighting it. Stage 0 exists to find out in one session.
  Tuning knobs to try before giving up: how fast `d` follows the pointer (a spring with ~0.6 s settle), corridor
  width, height, speed, the size and lag of the wake.
- **This laptop's GPU.** The wake field and denser corridor cost time on a machine already at the low tier. Phase D
  and the cell culler are the budget. If a move cannot hold 30 fps at low with the answers on, thin the answers at
  low (grass and water first; petals and fireflies last), never the steering.
- **Off-diagonal hours.** Some place × hour cells will look wrong for reasons that take days each. Clamp, do not fix
  them all.
- **Scope.** Eleven sessions is a real cost after fifty. The stages are ordered so that stopping after any gate
  leaves a better, whole piece: after 0 + 1 the film is honest, fast and sharp; after 2 it is the wind; 3–5 add
  depth and reach.
- **Taste.** The owner approved these frames over many rounds. The rests keep their exact cameras (`W(s)` = 0 into a
  rest); the hour each place opens on is unchanged. What changes is everything between, and what the visitor may do.

## 8. For the implementer, every session

1. Ritual, then this file, then the audit, then the repair plan's "How to work".
2. Find the stage in §5. Read the matching §4 parts and the repair-plan phases they cite.
3. Before building anything that is a matter of feel, build the roughest runnable version and put it in the owner's
   hands (his rule: show runnable examples; he judges by feel).
4. Write a short plan for the session's tasks (files, tests, measures) from §4; this file gives the design, not the
   line-by-line steps for stages 2–5, because Stage 0's result will change them.
5. Close with what the gate said, in his words, in DECISIONS.
