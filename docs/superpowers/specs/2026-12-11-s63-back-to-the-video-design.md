# s63: back to the video, then fix what it showed (design, 2026-12-11)

Owner's Q&A (s63, on the phone). Notes: `.superpowers/s63/NOTES.md`.

## 1. Intent

The owner liked Coast as it was in the friend's RTX 5060 ride of the s51 build (`V:\Pdf\Project\reference\WhatsApp
Video 2026-12-07 at 21.20.55.mp4`; world 6aac80b, coast-deploy f744f59): "I liked this site as it was before we
started; now it's become a lot different and many things I don't like." The work since s52 (the north star, "you are
the wind") moved it away from what he loved. The goal: **the video's look and feel**, with the invisible fixes kept,
then a short list of fixes to faults the video itself shows. All 16 of his screenshots come from that video.

## 2. Goals

1. **The video's look and feel**: the ride plays itself (no steering), at the video's pace, with its light, sky, sea and
   scenes. Proof: video-top / new-bottom stills at the same moments of the ride (the video's own frames, the build's
   frames at the matching flight position), sent to his phone.
2. **Keep every invisible fix and speed gain since s51**: WebGL2 shows the world (ab0be6c), the project lanterns'
   keyboard twins (71a24de), the squash fix (0ba92f1), the faster load (B1, B2, B4, the baked light maps in a worker,
   Go on during the loader's exit, the status line), the sun glints steady in move 4 (377469b), Enter on the end card's
   link, the maker's name and the case study link, the swash fix (af1ecdb), CI green.
3. **Noise**: live MaterialX noise for the **aurora only**; every other part stays on the baked picture (owner, after
   the s63 live-vs-baked video pairs: "live for aurora, baked for the rest").
4. **Fixes on top** (his list, in his order):
   - **F1, the land from Blue hour to the falls** (move 3; images 1-5): dense meadow, trees thickening into a wood near
     the falls, real boulders, a stream toward the falls, heather. The box/cylinder clumps go (replaced by real shrubs
     and rocks).
   - **F2, the fireflies** (the falls; image 6): small bright points with a small soft halo (not blobs), spread through
     the trees, banks and over the pool (not one clump), each blinking on its own rhythm, dimmer and greener-yellow.
   - **F3, the moon**: back (s62 removed it), on a believable fixed path: never hidden behind the aurora curtains on the
     way to the falls, and no fast swing from right to left on the way from the falls to the beach. Likely cause of the
     swing: `hours.ts` blends the moon's azimuth/elevation between hours, and move 4 runs Night -> Sunrise in seconds,
     so the moon sweeps the sky; the builder confirms before fixing.
     Back means as in the video: the disc, its halo and its road on the sea (images 1-2 show it), and on Midnight's
     sea of cloud. The path must also hold when the viewer turns the hour (Stage 3): the moon moves slowly, never jumps.
   - **F4, the inlet's stones**: removed (already done on s61, c6c1636; owner: "add in all or remove"; my call, he
     agreed: remove).
   - **F5, the inlet's shore and green** (images 11-13): a real sand beach (sharp sand, a darker wet band at the
     water, foam lace, pebbles), a rocky shore where it meets the cliffs, and sharper, denser grass on the clifftops
     (tufts and blades, not a flat blurry texture).
   - **F6, Blue hour's arch top**: something only Blue hour has, that suits a sea arch and doesn't look out of place
     (owner: bushes gave Blue hour its own touch; "if you can add something unique ... good, if not it's up to you").
     Builder makes 2-3 options, the owner picks from pairs.
5. **Shadows by measurement, not by brand**: live shadow cascades where the machine has room, baked elsewhere. Today
   (s57) every Intel GPU gets baked and Brave hides the brand anyway. Owner: an 11th-gen i3 needs baked; an i5/i7
   (larger Iris Xe), AMD, strong GPUs and phones should get live if they can run it.
6. **Keep Stage 3** (the viewer turns the hour at each rest; spec `2026-12-10-stage3-hour-in-hand.md`, approved D99)
   and **Stage 1** speed work (as a gate that never changes the look).
7. **The squash never returns**: an e2e test that fails if the canvas's drawn aspect does not match the window after
   load (and after a resize).

## 3. Non-goals

- Steering of any kind (the wind, Stage 2a/2b, the wake field, `app/input.ts` steering, the corridor, `clear.bin`).
- FSR 1 as the low default (`?fsr`, `?lscale` stay TEMP or go).
- New scenes or a new route.

## 4. Anti-goals (fails even if it works)

- Anything that reads less like the video at a matching moment, unless it is one of F1-F6.
- A frame-rate drop on his laptop's low tier from the removals (the wind's removal should only help).
- Brand-keyed rules (vendor strings) for any quality choice.
- Moon or fireflies that look like sprites stuck on the screen.

## 5. Constraints

- Owner's laptop: 11th-gen i3, Intel UHD, WebGPU, low tier; good on it, better on stronger machines (D71).
- **Looks first everywhere** for F1 (same dressing on phones even if frames drop; owner s63). D13's census budget
  (<= 60 draws, <= 14 materials, <= 2.5 M triangles) is reported, not a veto, for F1.
- three r186 (r187 crashes the load; wait for r188).
- Reviews: stacked old-top / new-bottom stills or videos to his phone per fix; his own ride once at the end. Ship:
  ask him, then push `world` and redeploy /coast/.
- Working practice: no subagents; quiet test Chrome with `browser.lock`; `?tier=low` in look A/Bs; noise in motion
  judged from clips (`.superpowers/s63/vclip.mjs`, virtual clock, 30 fps).

## 6. Approaches (owner picked 1)

1. **From today's `s61`, remove the visible changes** (picked, recommended). The fixes, the load work and Stage 3's
   split are already there; the wind is the one big removal and lives in a few files (windField, input, flight,
   boot's input/field lines, sea/meadow wake lines, scatter's route strip, `clear.bin`). The video match is proven
   with stills.
2. From the video's build (6aac80b), carry the fixes forward. Right look on day one, but ~40 fixes were written on top
   of the wind code and would need rewriting, and Stage 3 redone. Slower, riskier. Not picked.

## 7. What changes, in order

| step | what | proof |
|---|---|---|
| 0 | The squash test (e2e, canvas aspect = window aspect after load and after a resize) | test fails on a build without 0ba92f1, passes with |
| 1 | Remove the wind: steering, the wake field, the wind's camera offset, move timings back to s51's (move 2's 41 s / 26 s cruise back to the video's), plankton as in the video; the TEMP `?wf`, `?wk2` go | video-top / new-bottom stills at matching flight positions, every move; D47 21 shots; tsc, vitest, Biome |
| 2 | The aurora on live noise (`aurora.ts` imports mx noise; the prime keeps mx_noise_float for it only) | Night clip pair; programs count; load re-measure |
| 3 | Shadows by measurement: a short timed check at load (GPU frame time with the cascades on vs off, three's timer queries where present, else frame pacing) picks live or baked; brand rules removed | this laptop -> baked; forced-strong profile -> live; the census |
| 4 | F3 the moon | Night -> Midnight -> Sunrise clip, moon path traced on screen |
| 5 | F2 the fireflies | falls clip pair, full size |
| 6 | F1 move 3's land | move 3 clip pair; census; laptop fps |
| 7 | F5 the inlet's shore and green | move 4 + R4 stills, full size |
| 8 | F6 Blue hour's arch top (2-3 options) | R2 stills per option |
| 9 | Stage 3 sessions (spec as approved), Stage 1 speed checks | as in their specs |

Each step: pairs to the owner's phone, his rating, iterate. One commit (or a few) per step on `s63`.

## 8. Decided by the owner

Revert = the look + fixes; no steering; approach 1; aurora live, rest baked; inlet stones removed; looks first
everywhere for F1; F2's four faults; F3 keep and fix; F5 all three; shadows by measured capability; Stage 3 and
Stage 1 kept; pairs per fix; ask before shipping.

## 9. Left to the builder (my calls, open to his correction)

- The swash fix stays (it removes a fault the video does not show).
- What F6 is (2-3 options; leads: sea-thrift cushions and grass tufts as on real arches like Durdle Door, roosting
  seabirds, a lone wind-bent shrub) and the moon's exact path and phase.
- The timed shadow check's threshold (the frame budget at the tier's target fps, with margin) and when it runs (the
  loader's rest, not in a move).
- Which s51 flight values come back when the wind goes (the video's timings are the reference; read them from 6aac80b).
- F1's mix and density (looks first), using the existing scatter, grove and dressing parts where they fit.
