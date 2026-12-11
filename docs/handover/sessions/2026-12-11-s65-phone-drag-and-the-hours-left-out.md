# s65: the phone drag fixed; the hours left out (T12) built; stay (T13) built

2026-12-11/12, the owner on Remote Control. Branch `s65` in `.claude\worktrees\s63`, from `s64` (c118f44). Spec
`docs/superpowers/specs/2026-12-10-stage3-hour-in-hand.md` §9 session 3. Tools and outputs: `.superpowers/s65/`.
Decision: D106 (my calls). Inline, no subagents. Stopped by the owner ("let's stop after this") mid-session 3.

## Commits on `s65` (pushed as a branch after the close, owner: "go ahead")

| commit | what |
|---|---|
| 6e1b508 | T10: no layout reads in the frame (the phone drag) |
| 584cf2d | T12: four of the five left-out cells, each for the owner's word |
| d08ecba | T13: stay (`?sp`, `?st` TEMP for his pick); not yet run in a browser |
| d35e236 | T12: the near-crown fade scoped to the by-hand places (D47 flight check) |

## T10: the phone while dragging (OnePlus, Brave, WebGPU over `adb reverse`, the visitor URL, its own tier 0.59)

Tool `phonedrag.mjs` (plain CDP socket, real touch by `adb shell input swipe`, 10 s sweep across the bar; the page's
top is 250 px down the screen; **a tap probe on the world goes on**, do not use one).

- First round (s64 build): median 59.5-59.9 fps at all five rests (budget ≥ 58: pass); frames > 50 ms 0 / 3 / 5 / 19 /
  12 (beach, cove, arch, falls, inlet; worst 352 ms at the falls): budget "none" failed at the falls and inlet.
- Phone trace (`trace-r3.json`, `tr*.py`): the main thread spent ~8 ms a frame on style recalc and two **forced**
  style+layout passes in the frame callback (8-28 ms each in the long frames): `--hour` written on `<html>` every frame
  the hour moves (the whole page restyled, 4.2 ms measured on the phone vs 1.3 ms on `.flight-ui`), then
  `host.clientWidth` (fitView, every frame) and `window.innerWidth` (lantern hover, `projectAt`) read after it. Known
  pattern: no layout reads after writes in a frame; custom properties on the smallest subtree.
- Fix 6e1b508: sizes from the ResizeObserver callback and the resize event; `--hour` on `.flight-ui` and `#sound` only,
  changes under 3 levels a channel wait ≤ 150 ms. Flight moves benefit too (the hour moves every frame there).
- Falls, old (s64, wt-head on :4183) and new alternating, 2 sweeps each: average fps while dragging 52.8/46.0/51.9/51.6
  → 57.6/56.5/55.3/59.2; p95 33-34 → 17 ms (3 of 4); **frames > 50 ms 2,0,2,0 → 6,4,1,0: no clear change**. They come
  at the press (touch-down) and the turnaround, not at the hours; the laptop shows none (16-17 ms through three
  presses, `lapdown.mjs`). Carried to the final phone round with a trace.

## T12: the hours left out (sheet v3, D105) — four fixes, the owner's word per cell pending

Review clips sent to the phone (before s64 top / after bottom, 7 s per hour, tier low):
`.superpowers/s65/clips/t12-r0.mp4` (beach), `t12-r1.mp4` (cove), `t12-r2.mp4` (arch), `t12-r4.mp4` (inlet).

1. **The aurora at the by-hand places** (beach, cove, inlet: the aurora only by the hand on the hour). Night's
   curtains are a corona made in code, feet 20-38° up all round: from these low sea views a heavy band cut across the
   top. There the aurora is now Midnight's low curtains (feet 1-14°), the dome turned so they stand in the view as
   behind the arch (`handTurn`: the flight pose's yaw is the sky azimuth; arch faces −67°). Flight, arch, falls unchanged.
2. **The foam's key light by strength** (s62's `?fk` fault 2): `smoothstep(0.7, 1.7, keyStrength)`; sunlit hours keep 1,
   Night 0.42 → 0, Deep midnight 0.96 → 0.17. Night's white shore line → a faint lace. **Deep midnight at the beach:
   only partly**: the swash front still flashes a bright line as it runs up (ambient term `ambSky × 1.8`, not probed).
   `?fk=0` = before (TEMP).
3. **The moon road under the drawn moon**: Deep midnight's key lamp is at −82°/7° (it lights the land) but s63 drew
   its moon at 145°/17° (`SKY_MOON`), so the arch saw a road with no moon (the blob). The road follows `moonDir` while a
   moon is up; Night's lamp and disc are the same (140°/22°): unchanged.
4. **The grove's aurora light on near crowns** (fault 3, s50's `auroraTop` tuned on the falls' far rim trees): a fifth
   of it within 8-30 m, **only while resting at a by-hand place** (first version faded it everywhere and move 4's climb
   out of the falls lost its olive crowns, s50's decision: caught by the flight check, fixed d35e236). The cove's far
   tree (~40 m) still glows a little.
5. **Not fixed: the falls at Golden** (the project lanterns dark boxes on a glare pool): needs a daylight term in the
   shared lantern material (B4 family) and opens one hour. Left out of range.

Ranges **not changed** (HOUR_RANGES as D105): opening them waits for the owner's word per cell. If he approves:
beach 0-6? (Deep midnight's line), cove 0-6, arch 0-6, inlet 4-8.

D47 proof: each rest's own hours old vs new (`native/stack-*.jpg`): identical but for clouds, water, fireflies (means
2.9-10.9 of 255, the cove's from drifting clouds); First light's foam unchanged. Flights: moves 2-4 at 5 points each
(`flightcheck.mjs`, `flights/`): 14 of 15 means < 1.3; move 4's start was the grove change, now scoped and rechecked.

## T13: stay (built, unit-tested, NOT run in a browser)

A toggle "Stay" (clock icon) right of the hour bar, after it in the tab order, `aria-pressed`. On: the dial's new
`drift` mode moves the hour on through the ready range; the controls, line, bar, toggle and cursor fade after
`IDLE_MS` (flightUi's idle now also while `is-staying`); any input shows them. The toggle, Esc, a hand on the hour
(drag, wheel, keys) or the flight leaving ends it. `?stay=N` opens on rest N and starts stay once the range is ready.
TEMP for the owner: `?sp=4|6|9` minutes for the 9 hours (default 6 = 40 s an hour), `?st=a|b|c` at the range's end
(a: a dark veil 1.4 s, the hour back to the start behind it; b: runs back; c: holds). 5 new unit tests (632 in all).

## Gate (s65 head d35e236)

vitest 632/632, tsc, Biome 0 errors, `npm run build`, `npm run size` 378.6 kB / 410.

## Not checked

- **Stay in a browser at all** (laptop or phone); its 10-minute phone memory run (spec §7).
- The phone after the fixes: only the falls was re-measured; **memory** (skies kept, and a JS heap read of 290 → 631 MB
  at the inlet after the falls, unexplained) and **TalkBack**: listed in `.superpowers/s65/PHONE-ROUND.md`.
- The press-time spikes on the phone (no trace yet).
- Deep midnight's foam line at the beach (the ambient share); the inlet's sand sparkle field at night.
- T14 postcard, T15 gate (no-drag look proof vs s63, Go on 5 pairs), the inlet descent's turf smear: not started.
- e2e locally.

## Open (carry to s66)

1. The owner's word per T12 cell (the four clips) → set `HOUR_RANGES`; then remove `?fk`.
2. Stay: run it (laptop, then phone), the owner picks `?sp`/`?st`, params out; 10 min memory on the phone.
3. The final phone round: `PHONE-ROUND.md` (drag sweep, touch-down trace, memory, TalkBack).
4. T14 postcard (or to Stage 4), T15 gate, T16 close; the falls' Golden lanterns (daylight paper) if wanted.
5. Carry: the inlet descent's turf smear.
