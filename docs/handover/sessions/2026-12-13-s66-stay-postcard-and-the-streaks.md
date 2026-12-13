# s66: stay run and fixed, the postcard, a link's hour, the inlet's streaks

2026-12-13. Branch `s66` in `.claude\worktrees\s63`, from `s65` (44d968b). Stage 3 spec §9, session 3 (T13-T15). Tools
and outputs: `.superpowers/s66/`. Decision: D107. Inline, no subagents. **Laptop work done; the phone round and the
owner's answers are left** (the phone was not plugged in).

| commit | what |
|---|---|
| a827544 | T13: stay's first browser run, the waking tap fixed |
| 6383202 | T14: the postcard; a link's hour opens with the hour bar |
| 346d185 | the inlet bank's streaks; a pill behind Stay and Postcard |

## Stay (T13)

Run in a browser (`stay.mjs`, `staytouch.mjs`): drift, idle fade, Esc, a key or a hand on the hour, Go on, `?stay=N`, and
the veil at the range's end (beach, `?sp=4`: closed at 80 s, the hour back at the start behind it) all work. **Bug
found by touch, reproduced, fixed:** with the controls faded, the tap that brings them back also went on (any tap on the
world goes on), and where Go on had faded its click landed on the button that reappeared. That tap now only wakes. The
toggle has a name for screen readers on phones, where its word is hidden. `?sp`/`?st` stay in for the owner's pick
(defaults 6 minutes, veil).

## The postcard (T14) and links with an hour

A shutter left of the bar (`overlay/postcard.ts`): 12 frames at full size (at most 1920 px wide) behind a flash, the last
one over a caption strip; share sheet on touch, else a download and the link copied. Only sizes change; the boost and the
governor wait. Laptop, low tier: 1.0-1.7 s from click to file, longest frame 180-250 ms, the size goes back. Phone size
with a FAKED share sheet: the file and link are right. Spec §7's "one frame ≤ 300 ms on the phone" is not measured.
**Fixed on the way:** `?rest=N&hour=name` opened with no hour bar or Stay until the first move; the bar now opens at that
hour once the hours between are ready (an hour outside the range stays held with no bar, as the review tools need).

## The inlet bank's streaks (carried since s63)

Cause: the ground's patch texture was projected straight down, so it stretched down steep faces. Steep ground now reads
it sideways (as the rock detail does); the inlet's tussocks are 3D noise. This is on all steep land: every rest and
moves 1-4 were compared, no change but moving things. Cost, move 4 at mid, 1080p, 6 alternating pairs: 36.8 → 36.6 fps
(one run 33.4; noise).

## Gate (346d185)

vitest 638/638, tsc, Biome 0 errors, build, size 380.24 kB / 410. Against `world` (9effe5f, wt-head), production builds:
- look: 5 rests and 20 points on moves 1-4: only clouds, wind, waves and their reflections differ (top six viewed);
- Go on, fresh profile, 5 alternating pairs: world 25.5-37.4 s (median 29.5), s66 25.0-31.7 s (median 26.6): not slower.
  **Both are far above s61's 15.7 s**; the live build is slow here too, so it is not this work. Cause not looked into
  (the laptop's other load was not logged): recheck on a quiet laptop.

## The test browser was zoomed (a correction)

The quiet Chrome's profile had a saved zoom: 200 % for 127.0.0.1 since 10 Dec, 175 % for localhost since 11 Dec. Every
still from then had half the CSS width, so **control-layout judgements from s62-s65 stills are void** (A/B pairs had it on
both sides and stand). `quiet-browser.mjs` now clears it at every start. Re-checked at true size: no overlap or overflow
at 1280, 412 and 360 px (rests 0 and 3).

## The phone round (OnePlus, Brave, WebGPU, over USB)

Owner, on the four T12 videos: **"all yes"**; on stay's pace and end and on the push: **"go with your choice and push"**.

- **The new hours' speed: pass.** Each new hour held still 10-20 s at the beach, cove, arch and inlet: median 59.9 fps,
  averages 57-59.8, phone at 35-38 C. Frames over 50 ms: none at the beach and cove; 6 at the arch's and 3 at the inlet's
  Deep midnight (one of 334 ms).
- **Dragging** (saver off, the build of 0de2697, two 10 s sweeps a rest, `?hr=all`): median 59.9 at all five, averages
  53-60. Frames over 50 ms in the first sweep: cove 0, beach 3, arch 6, inlet 11, falls 6 (worst 217 ms); second sweep 0.
  **Spec's "no frame over 50 ms" is missed on a place's first drag.** Not traced.
- **Loading: a link to another rest (`?rest=`, `?stay=`, every postcard link) sat on the loading screen for 47 s**, its
  45 s cap. Boot wrote `#golden` into every address, so Golden was made ready while the flight stood elsewhere, and
  Golden's parts waited for the screen to go. Fixed (0de2697, `openingRest` in `overlay/links.ts`, tested): about 15 s. The
  beach is unchanged: 13.4 s before, 13.8 s after (median of 4 pairs).
- **The boost** (the sharper picture at rest): a drag could cost it for the visit; another hour's strike is now its own.
- **Left as it is:** the arch at Deep midnight is too heavy for the mid tier (about 45 fps at 636 px), so the governor steps
  down to low; the picture goes softer (424 px) and stays softer back at Blue hour, at 60 fps. A second fix (no governor
  while the hour moves) did not cure it and made drags worse (38-48 fps averages at four rests), so it was dropped:
  `.superpowers/s66/dropped-arch-sharpness.patch`.
- **Memory: pass.** Two laps: JS 34-36 MB, buffers 473-513 MB after GC, flat, no reload. `performance.memory` is coarse and
  stale: s65's 290 -> 631 MB was it.
- **Stay, 10 minutes at the cove: pass**: averages 55.6-59.2 fps, 35 C, no reload, a few hitches up to 0.39 s. Measured on
  the dropped build, with the cove's wider range (Golden to Before dawn). Buffers began at
  1.9 GB and ended at 262 MB: one page holds 262 MB (laptop) and 1,832 is seven of them, the seven test pages opened in
  that tab just before. An inference from the numbers, not traced.

Then the close: `HOUR_RANGES` widened (beach, cove, arch 0-6, inlet 4-8); stay keeps 40 s an hour and the veil; `?fk`, `?sp`,
`?st` and the bounce/hold ends are out. Gate: vitest 645/645, tsc, Biome 0 errors, build, 380.29 / 410 kB. In a browser (low
tier, no `?hr=all`): every new hour reached from the keyboard, no page errors, stay at the inlet restarts at Night.

## Not checked

- TalkBack, a real postcard share, the shutter's time on the phone: the owner with the phone in hand, about 10 minutes.
- The closing build on the phone (its ranges were tested there through `?hr=all` on 0de2697).
- Memory over a whole visit with the wider ranges kept (stay at the cove had its own); the cause of the first drag's slow frames.
- Load over a real network (all phone loads were over USB).
- The postcard at rests 1 and 4 and on WebGL2. Stay at rests other than the beach, cove and inlet. e2e.
- Seen at 960x540: the beach's lantern passes behind the Postcard label and makes it hard to read.

## Open

1. The 10 minutes with the phone in hand (above), then Stage 3 closes (T16).
2. **Shipped, owner "Yes":** `world` = f2dddf8, CI green; /coast/ = coast-deploy 4e7c2d9. Checked live on the laptop: opening
   (Go on 17.1 s), the beach to Night, a postcard saved, Go on to the cove, a link to the arch at Deep midnight (13.2 s);
   no errors. Seen there at 1280x720 too: the beach's lantern sits behind the Postcard label.
3. Go on from a fresh profile, rechecked: **mostly the laptop's state, not our code.** s61's saved build and s66 run the same
   way: the first three runs 29.2 (s61), 31.1 and 23.1 s (s66) with the processor at 100 %, then s61 16.1, 16.0, 14.3 and
   s66 16.6, 17.8 s. s66 may be 1-2 s slower than s61 (too few runs to say). What slowed the first runs was not found.
   Stopped on the owner's word ("no point in chasing 1-2 frames"). Tool: `.superpowers/s66/goon2.mjs`.
4. Deep midnight's foam line at the beach: accepted by the owner, could still be better. The falls' Golden lanterns: only if
   he wants that hour.

## Folder clean-up (owner: "clean up Project folder")

36 old worktrees removed (all their branches kept; `nwt-night-lagoon` and `s63-nz` each hold one commit that is only local),
plus the main checkout's old builds and the wt-main logs. Left: the main checkout, `worktrees/s63` (s66), `wt-head`,
`wt-main`. Two leftovers saved in `.superpowers/old-worktrees/`.

`.superpowers` then (owner: "i don't need those, we can always make them again"): 45,795 test screenshots, 7 render-pack
archives and 4 speed recordings deleted, 11 GB back on the disk. Kept: references, renders, texture sources
(`w100/s44/tex`), scripts, clips, every image a document names. The packs' scripts: `brainstorm/lookdev/renderpack-scripts/`.

## After shipping: the flicker and the bare land on the way into the inlet (owner's phone recording)

1. **The flicker.** For single frames the waterline jumped back by metres and the foam line came and went. Cause: the sea was
   one 16 km quad, so the world position the shader reads was too coarse near the eye. Now a sheet of tiles (100 m out to
   2.4 km, then growing; `seaLines`, sea.ts). 30 stills at 1 m steps, phone shape and tier: steady after, jumping before.
   First guess (`camera.near`) was wrong and tested. Side effect, as designed: foam lines that were broken now show whole, on
   the first beach too.
2. **"Barren and just green sheet".** Moor instead of lawn (terrain.ts `heathed`), 500-odd trees and shrubs, boulders, heather
   and rank grass (inlet.ts `approach*`), from the flight out of the falls to the end only. The trees at full detail were
   1.2 M triangles and took the approach from 60 to 35 fps on the laptop; `farProto` (grove.ts) draws them in 134 k, same
   picture. Cost left: 2-4 ms on ~37 ms at tier high, 1080p (two clean runs each); none seen elsewhere.
3. Checked: 16 points over the whole ride, old against new; 650 tests, tsc, Biome, build, 381.6 kB. **Not checked: the phone**
   (flicker and speed; it already fell to 30-50 fps there in the recording), WebGL2, the hours by hand at the inlet.
4. Could be next: move 3's `plateau-woods` are 924 k triangles at full detail; `farProto` fits them too.

## The folders, reorganised (owner: "remove worktree if not needed ... reorganize the folders")

All worktrees are gone: `my-portfolio` on `world` is the one checkout (older notes' `.claude/worktrees/sNN`, `wt-head` and
`wt-main` no longer exist). In the Project folder: `my-portfolio`, `coast-deploy`, `reference` (`friend-laptop-2026-12-07`,
`phone-recordings`, `videos`) and the owner's other three projects, untouched. `cmp` and `.playwright-mcp` moved to
`.superpowers/old-screenshots`. A second clean-up took about 8 GB more: the November recordings, old builds, clips and traces,
Coast's temp files and the test browser's profile. `.superpowers` is not in git: this laptop has the only copy.
The owner went through the live site after D109: "all good".
