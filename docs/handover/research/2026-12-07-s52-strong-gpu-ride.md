# s52: the friend's RTX 5060 — load timelines, six screenshots, a 95 s ride video (2026-12-07)

The first full ride anyone watched in s52, and the first look at Coast on a strong GPU. It **corrects the audit** in
several places (§1) and adds new findings (§3). Material (local, not in git): `V:\Pdf\Project\reference\`
(6 JPEGs 2560×1080, one MP4 2560×1032, 30 fps, 94.8 s, WhatsApp-compressed). I viewed every screenshot at full size
and the video as 95 one-per-second frames plus frame-by-frame cuts of the last move.

Machine: RTX 5060, an ultrawide 2560×1080 screen (21:9), DPR 1, Chrome Incognito, 160 Mbit/s. His words: about
"10 seconds" to the play button; the ride "smooth"; and "beach water was flickering when I was in air in last scene;
it kept flickering from when it first came in view till I landed; after landing it was fine".

## 1. Corrections to the audit (`2026-12-07-s52-audit.md`)

1. **Captions show.** Every rest shows its name and line ("Coast", "The cove", "The arch", "The falls", "The inlet"),
   and the end card reads "Built by Vaibhav Mann with three.js and WebGPU. See more of my work →". The audit's §1.6
   doubt is closed: the capture tool's hold was the cause. The owner's name IS on Coast, at the end. (A credit at the
   first rest is still worth having: most visitors leave before the end.)
2. **The picture on a strong GPU is far better than the audit's scores.** Those were for the low tier. At
   high/ultra: Golden, Sunset and the arch are crisp and close to the owner's approved frames; the falls are good.
   My upper bounds at this tier, stills only: Golden ~75, Sunset ~80, Blue hour ~85, Night ~70, Sunrise ~70 %.
3. **Move 2 is not empty.** In motion at this tier it has Dusk's lantern ribbon on the water (0:18–0:21), rippled
   reflections and the arch growing: one of the best stretches. The audit judged four stills that missed the lanterns.
   Its real defect is the long middle (0:21–0:28: seven seconds of the same picture, banked).
4. **Sound** was on in his screenshots (it starts with the first Go on, as designed).
5. **"Strong GPUs fetch 37 MB of scans" did not happen here:** see §2.

## 2. The load on the RTX 5060

| Mark | First visit | Reload |
|---|---|---|
| `boot:pipeline` | 0.50 s | 0.22 s |
| `boot:skies` (stage A ends) | 1.72 | 1.33 |
| `boot:stageB` (the base is first requested) | 2.34 | 1.89 |
| `boot:surfaces` | 2.44 | 1.96 |
| `boot:built` | 3.38 | 2.81 |
| `ld:whole` (Golden complete) | **5.77** | **5.12** |
| far wave ends (`gov:reset:base`) | 10.11 | 9.45 |
| loader gone (`gov:reset:whole`) | **12.49** | **11.91** |
| `tier:1>2`, `tier:2>3` | 115.3 s, 119.6 s | (not reached before the paste) |

What it shows:
- **The "calm" diagnosis is confirmed on a second machine.** Golden is whole at 5.8 s; the loader leaves at 12.5 s,
  2.4 s after the far wave's last compile. With plan B2 (far wave after the loader) the control would be there at
  about 5.8 + 0.65 + 2 ≈ 8.5 s; with a shorter exit, less.
- **Compile, not download, is the cost even here:** the reload with everything cached saves 0.6 s. The sea alone
  takes 2.1 s (3.61–5.77) and is the last opening part; the aurora 1.5 s; the cloud sea 1.0 s.
- **The scanned surfaces never loaded.** `boot:surfaces` follows `boot:stageB` by 0.1 s and the page fetched 0.0 MB
  from `/surfaces/`. The snippet's own adapter read gave empty `vendor` and `architecture`, so `strongGpu()`
  (`src/quality/gpu.ts:24-27`, vendor must be `nvidia` or `amd`) was false. Either Chrome hides the adapter info in
  Incognito or on his setup, or it always does on this driver. **So the s44 scans, built for exactly this machine
  (D71), may never have been seen by anyone outside the test rig.** To settle: ask him to run
  `(await navigator.gpu.requestAdapter()).info` in a normal (non-Incognito) window and send the output, and whether
  the browser is Chrome or another Chromium (Brave hides it). Then decide: detect strength by measurement (the
  governor reaching ultra) instead of by vendor string, and load the scans after the first view (plan B7 as written).
- **An RTX 5060 sat on the mid tier (0.75 scale) for 115 s.** `bootTier()` starts every device on mid
  (`src/quality/tiers.ts:60-62`) and the governor climbs only in flight (D49). He rested at Golden for two minutes
  before flying, so the first scene, the one every visitor sees, was drawn at 75 % on the strongest machine. (The rest
  boost lifts a rest one tier: mid → high, not ultra.) Fix: let the governor climb at a rest too when frames are far
  under budget (for example p95 < 50 % of the target for 2 s), one step per 2 s, hidden by the rest boost's own
  cross-over; or start at high when the first 60 frames after the loader are fast.
- `downloaded MB: all 1.6` on the first visit is not a clean number (the page had been open 228 s and Incognito had
  likely loaded it once already); ignore it.
- Console: `Calling [RenderPassEncoder].Draw with an index count of 0 is unusual.` From s51's indexed plants: a draw
  is issued when no cell is in view. Set `mesh.visible = false` (or skip the draw) when the visible count is 0.

## 3. New findings from the screenshots and the video

Times are video time. He flew without resting long, so the 95 s cover the whole night.

**A. A hard dark blade on the horizon in moves 1 and 4: the edge of the world.**
- Move 1, 0:04–0:07: a long, sharp, dark tapered wedge lies along the sea's horizon while the camera banks.
- Move 4, 1:26–1:28: a huge dark curved band sweeps across the sky from the horizon, like a planet's limb.
- Both are the far land or sea disc's rim seen from height while banked, with the distance fade ending in a hard
  line. This is the audit's "compass arc" (§3), and it is far more visible in motion than in the stills: it reads as
  a rendering error, not as coast. **Highest-priority look bug in the moves.** Start: what geometry ends there (the
  base's outer ring in `terrain.ts`, the sea's disc in `sea.ts`) and where the fog's far value sits against it; fix
  by fading both to the sky's horizon colour before their edge, at every height (M1 did this for the stops' eye
  heights only, I think: verify).

**B. The bay water's flicker in move 4: found. It is the sun glitter strobing.** He added: "flicker was there in
  the last seconds" of the video. Frame by frame over the last move (video 1:28–1:31; cuts kept in the session
  scratchpad, not in git): as the bay comes into view the sun's glints on its ripples appear in one frame (bright
  pixels in the lower right quarter go from ~150 to ~6 300 between two consecutive frames, then ~10 000–12 000) and
  **every frame shows a different set of streaks**: positions and shapes do not carry from one frame to the next.
  As the camera slows and lands the count falls to ~0 within half a second and the water is steady. That is exactly
  "flickering in the air, fine after landing". Cause in the code: `src/world/sea.ts:366-405`, the glitter road: each
  wave facet "glints only when it mirrors the sun or moon exactly" (`facetGlint(4.0, 0)`, `facetGlint(0.5, 11)`, a
  narrow lobe from `glitterPow`). With a still eye the same facets stay lit; with an eye moving at tens of m/s, low
  over the water toward the sun, the set of facets that mirror the sun changes completely every frame: a strobe.
  It will be on every machine and tier; it is strongest here because Sunrise's sun is low and ahead, and the
  camera descends onto the water. (The same term at Golden and Sunset is seen from a rest or a slow start, so it
  reads as twinkle there.) Fixes to try, in order: (1) scale the fine facets' glint (the 4.0 term) down by the
  eye's speed, leaving the coarse 0.5 and 0.08 terms, which change slowly (boot already passes the flight's `v`:
  see `mixer.ts:93` `speed`); (2) widen the lobe while moving (lower `glitterPow` by speed), trading sparkle for a
  soft sheen; (3) evaluate the glint against a smoothed eye position (a ~0.3 s low-pass) so the lit set drifts
  instead of jumping. Test: hold nothing, fly move 4 at ultra, capture 30 consecutive frames over the bay, count
  bright pixels that are lit in frame n and dark in n+1; it must fall by an order of magnitude; and the rests'
  glitter (R0, R1, R4) must be unchanged in D47. My earlier guess (depth precision, camera `near 0.1` /
  `far 14000`, `boot.ts:904`) is **not** what the video shows; keep it only as a thing to check if a flicker
  remains after this fix.

**C. A 21:9 screen crops the compositions.** At Golden the hero lantern is cut in half by the bottom edge; at
  Sunrise the sun sits outside the right edge (a white bloom at the border); at the falls the top of the aurora and
  the fall's lip are cut. The camera keeps its vertical field of view, so wide screens lose top and bottom. Portrait
  got its own framing in M8 (`portraitYaw`); ultrawide has none. Fix: above ~2:1, widen instead of crop (hold the
  horizontal field of view of 16:9, or blend), and check each rest at 21:9 and 32:9.

**D. The shore foam is a fish-scale pattern.** At Golden and Sunrise the foam line on the wet sand is rows of small
  identical arcs, a moiré-like halftone, clearly synthetic at this resolution (it was "blocky pixels" at low: same
  cause, coarser). `sea.ts` / the shallows' lace. It needs an irregular, broken edge, not a tiling.

**E. The ground is soft even at ultra.** In move 3 (1:00–1:04) and move 4 (1:25–1:28) the turf is a blurred,
  low-frequency green; in move 4 it looks motion-smeared in every frame. So "move 3's smear" is not only the low
  tier: the ground material has no fine detail at this distance, and the scans that would give it never loaded (§2).
  With the scans confirmed loading, re-judge; without them the ground needs a detail layer of its own.

**F. Move 3 confirmed as the weakest.** 0:53–0:59: six seconds of near-black with a thin line of shore. 1:00–1:02:
  the outcrops are green-brown cubes scattered on a flat moor (the "green cubes" of the audit: confirmed in motion).
  1:03–1:04: the crater from above reads as a model: a round pit with flat green patches. 1:05: the camera passes
  through a tree's leaf cards (they fill the frame for a moment). The arrival, 1:06–1:09, is good.

**G. Leaving the falls (move 4's start).** 1:21: the camera skims the fall's lip: flat paving-like rock and a
  blurred sheet of water, too close to hold up. 1:22–1:24: the aurora seen side-on is three or four flat sheets
  with hard ends: paper ribbons. 1:24 → 1:25: **the light jumps from deep night with aurora to a grey overcast dawn
  in under a second**; the aurora is simply gone. The s50 note says moves 3–4 have no dark stretches; here the
  hand-over reads as a cut.

**H. Banking.** The horizon is tilted 15–25° for long stretches (0:02–0:08, 0:21–0:32, 0:51–0:59, 1:25–1:28), about
  half of all flying time. `ROLL_CAP` is 15 (`flight.ts:302`); the look-around he was using may add to it. On an
  ultrawide screen it is strong. Worth judging on the owner's own screen whether it reads as flight or as a tilted
  picture; a passive viewer cannot level it.

**I. Look-around shows the unbuilt sides.** At the arch he dragged left (0:41, 0:43): the left of the frame is a
  flat dark indigo with nothing in it. At the falls he looked up: the aurora's crown has a dark band across it and a
  teal cloud blob inside the curtain. Looking around is allowed today and is not safe at every rest: clamp the yaw
  and pitch per rest to what was built, until the hour-and-place work fills more.

**J. Small things.** Sunset's far flower heads are visible triangles at this resolution (bottom of the frame). Blue
  hour: a bright hairline along the waterline under the stacks; small round rocks in the arch's gap read as floating
  pebbles. Night: the lanterns are good here; the spray is still cotton sprites. Sunrise: the visitor's lantern is a
  tiny box far out, hard to notice as the ending.

**K. What is good, to protect.** The arch at Blue hour is the best frame of the piece and holds at 2560 wide. The
  cove at Sunset with the poppies. The lantern ribbon in move 2. The descent into the crater and the reveal of the
  falls. The pointer's plankton trail at the arch (he found it without being told: the one interaction a stranger
  discovered).

## 4. What this changes in the direction

- The north star's diagnosis ("a film the visitor's computer cannot play") is true for weak machines and too harsh
  for strong ones: on an RTX the film plays, loads in ~12 s and is beautiful for three of five scenes. The floor
  (load, the low tier's picture) matters even more, because the gap between what he saw and what this laptop shows
  is the gap between a good piece and a poor one.
- The moves' defects are worse than the stills showed in two places (the horizon blade, the night-to-dawn cut) and
  better in one (move 2).
- **A stranger found the plankton trail by himself and used look-around at two rests.** That is direct evidence for
  the north star's idea: given something that answers, a visitor plays with it.
- New work, placed in the plan: P1 the horizon blade (A), P2 the flicker (B), P3 the tier at rest and strength by
  measurement (§2), P4 ultrawide framing (C), P5 the foam (D), P6 the night-to-dawn hand-over and the aurora side-on
  (G), P7 look-around limits (I), P8 the zero-count draw warning.

## 5. Still open with the friend

1. `(await navigator.gpu.requestAdapter()).info` from a normal Chrome window, and which browser he used.
2. If he can: a screen recording made with OBS or the Xbox Game Bar (not WhatsApp-compressed: send the file by
   Drive) of move 4 only, to catch the flicker.
3. After the fixes: the same two pastes again, and one ride.
