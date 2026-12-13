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

## Not checked

- Anything on the phone: `.superpowers/s65/PHONE-ROUND.md`, all of it.
- **The T12 hours' speed on the phone.** s65's 59.5 fps covered only the ranges open then. The owner agreed (s66) that a
  yes to a video is a yes to the look only; the cove at Night is spec §12's named risk.
- The postcard at rests 1 and 4, on WebGL2, and its share sheet for real. Stay at rests other than the beach. e2e.

## Open

1. The owner's word per T12 video (look) + the phone's speed there → `HOUR_RANGES`, then `?fk` out.
2. The phone round; stay's `?sp`/`?st` pick, then the params out.
3. Push `s66`, `world` ← it, the /coast/ redeploy: the owner's word.
4. Deep midnight's foam line at the beach, the falls' Golden lanterns: only if he wants those hours.
