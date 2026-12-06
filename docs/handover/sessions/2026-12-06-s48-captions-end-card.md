# s48 — 2026-12-06: four scenes, session 2 of 5 (captions, end card, share, reduced motion, keys, no-GPU stills)

Vision session 2 (D79/D80; `docs/superpowers/specs/2026-12-06-coast-four-scenes-vision.md`). Inline, no subagents. On
`world`, **not committed** at the time of writing (owner's rule: commits and pushes when asked).

Owner's call at the start: **D84, move 3 stays 25.5 s.**

## Done

| What | Where |
|---|---|
| One line per rest, fading in 0.5 s after the camera is still, out as a move begins: R0 "Coast" (the piece) and the four scenes with the skill each shows (D80, direct). Serif name, one-line skill, a soft dusk glow behind it so it reads on Sunrise's pale sand | `src/journey/scenes.ts` (`REST_CAPTIONS`), `src/overlay/flightUi.ts`, `src/styles/world.css` |
| R0's hint until the first Go on: "→ go on · ← back · ? keys" (mouse) or "Tap to go on · drag to look around" (touch) | flightUi.ts |
| End card: at the last rest, the inlet's line gives way after 4.2 s to "Coast · Built by Vaibhav Mann with three.js and WebGPU · See more of my work →" (https://vaibhavmannq.github.io/); bar: Back · Fly again · Share | scenes.ts `END_CARD`, flightUi.ts |
| Share: the system share sheet where there is one (phones), else the link copied ("Link copied"); the URL without tool parameters | flightUi.ts `shareUrl` |
| Share tags: title "Coast · Vaibhav Mann", description, og:* and twitter:* with a 1200×630 card (the arch at blue hour, `public/og.jpg`, 55 KB), canonical /coast/. Loader title "Where the Light Goes" → **Coast** (D78's one name) | `index.html`, `public/og.jpg` |
| Reduced motion: Go on cross-fades through the veil to the next rest (0.8 s in, 1.1 s out), never moves | `src/journey/flight.ts` `crossOn`, `CROSS_IN/OUT`; boot.ts |
| Every fade (Back, Fly again, a reduced-motion Go on) holds its veil closed until the rest's place and sky are ready (`jumps.ready`, capped at 4 s) | flight.ts `hold/release/fadeId/fadeTarget`; boot.ts |
| Keys: `?` opens a small card of the keys (top left), `?` or Esc closes it (Esc closes it before it pauses anything) | flightUi.ts, boot.ts |
| No GPU path (`?nogl`, or WebGPU and WebGL2 both missing, or the device lost): the same controls walk five stills, one per rest, cross-fading 1.2 s, with the lines and end card. Stills shot from the live build at 1920×1080 (`public/world/stills/rest-0..4.webp`, 38–101 KB); the nine stops' old stills stay off in the flight | flightUi.ts `still`, boot.ts `stillsWalk`, `.superpowers/s48/rest-stills.mjs` |
| **Bug fixed:** the old scroll journey's Next ride still took → and glided the page under the flight (the s47 "dark band" came back on the first → press: scrollY 0 → 3060 mid-move). The ride and touch snap are off in the flight, and any scroll goes straight back to 0 | boot.ts |

Tests: unit 656/656 (+4 engine tests: crossOn, held fades, fade ids), typecheck, Biome clean on the changed files
(old warnings elsewhere). e2e: two new tests (no-GPU walk with lines and end card; `?` and Esc), both pass. In-page check
`.superpowers/s48/s48-ui.mjs`: lines, hint, keys, end card, reduced-motion cross-fade (rest 1 after 4.1–4.5 s including
the wait for Sunset's place), stills walk: all as designed. Shots: `.superpowers/s48/ui/` (grid2.jpg, phones.jpg).

## Measured (laptop, production builds, 1920×1080 asked, ride-flight.mjs, owner's apps open per D76)

| Move | s47 HEAD (13c633f) | s48 | |
|---|---|---|---|
| 1 Golden → Sunset | 29.5 / 30.0 (and 32.0 / 30.3 on s47's earlier build) | 31.0 / 32.0 / 28.7 / 32.9 | same |
| 2 Sunset → Blue hour | 49.3 / 48.1 (49.5 / 49.4) | 46.3 / 46.9 / 47.3 / 44.9 | **s48 ~2.5 fps lower, every pair** |
| 3 Blue hour → Night | 54.5 / 53.7 (54.6 / 54.5) | 54.5 / 54.5 / 54.3 / (39.5 hot) | same |
| 4 Night → inlet | 47.7 / 47.9 (48.0 / 48.9) | 49.7 / 49.4 / 47.6 / (39.2 hot) | same |

Slow frames (> 50 ms) per move: move 1 39–72 on both builds, move 2 22–38, move 3 2–6, move 4 4–7. The last s48 run
fell on moves 3–4 (a hot laptop slump). **The move-2 gap is not the caption:** `?cap=0` (temporary, removed) on vs off,
two runs each from rest 1: 42.7 / 43.1 vs 42.5 / 41.6. Cause not found; nothing else in the diff runs per frame during a
move. Carried to session 5 (speed) with move 1's 30 fps (the cove's cost; s47 found the same).

## My verdict

- The lines read on every rest at 1600 and phone size; the end card sits over the sunrise sand without hiding the
  headland. Weak: at Golden on a 16:9 laptop the line's left edge runs close to the lantern (narrowed to 29ch; still
  near at 1280 wide). Owner's eye decides whether it moves.
- Copy is mine (drafts in the vision were softer; D80 asked for direct skill labels): easy to change in scenes.ts.

## Next (exact)

1. Owner: ride it (laptop and phone). The lines' words, the end card's line and link text, the share card image (the
   arch), the keys card. Commit, push `world`, redeploy /coast/ on his yes (memory: coast-live-deploy).
2. s49 = vision session 3: scenes 1 and 2 at full size (light on water, the arch), the sky's clouds at both rests, their
   sound. Carry: move 3's dark plain hills; move 1's climb past the inlet's cliff; the governor at move 1; move 2's
   ~2.5 fps (s48) and move 1's 30 fps on this laptop (session 5).
