# s49 — 2026-12-06: Coast vision session 3 of 5 (clouds at every rest, Sunset's sun road, s50's sky asks)

Run beside s50 (vision session 4) on this laptop: worktree `.claude/worktrees/s49`, branch `s49`, dev server :5191,
shared board `.superpowers/coord/BOARD.md`, one test Chrome by `browser.lock`. Inline, no subagents. Owner decisions: D85
(after his rides on 2026-12-07). **Looks only: no speed was measured (board rule while two sessions run).**

## Done (commits on s49)

| Commit | What |
|---|---|
| 32763fa | **The sky's clouds at every rest (D80, "cloud need improvement").** The volumetric clouds' thin high sheet alone over the cloud cards (`volClouds.ts` high-only mode: no low ray march, `weather.bin` only, 1 MB), on by default, `?hs=0` the old sky. Per-hour sheet settings (`SHEET`: cover, cells or streaks, light, sky light, density) and the cards thinned where the sheet carries the sky (`skyClouds.ts HS_CARDS`: Sunset 0.6, Dusk 0.8, Blue hour 0.4, Sunrise 0.6). Night, Midnight, Before dawn, First light: no sheet; it fades out over the first ~fifth of move 3 and dims as it thins (it had lit gold-white on the dark sky halfway to Night), and comes in over move 4's last third. Sunrise (s50's ask): a warm bloom drawn after the sheet, a peach lobe toward the sun, the cards opened round the sun (`?srsun=core,bloom,lobe`). `?ccv=` scales every hour's card cover (tuning). |
| 68e87e0 | **s50's asks 3–5.** The moon's halo 4 → 1.8 radii, weaker for a thin crescent (read as a full moon in move 3). Move 4's sky seam: baked into `public/world/sky/beforedawn-clear.jpg` (a hard edge on its glow, a clear_sky.py artifact), blurred along the horizon with wrap; the original is in git history and `.superpowers/s49/beforedawn-clear.orig.jpg`; its manifest entry updated by hand (**`tools/world/manifest.ts` fails on HEAD: "no stop rule for clouds/detail.bin"**, pre-existing). Sunrise's haze also beyond ~2.5 km in every direction (boot.ts fog `far`; the far plain read as a dark band in move 4's descent). |
| 5f6a20c | **Scene 1, light on water: Sunset's sun road.** `sea.ts`, Sunset's weight only (`sunsetLook`): far road ×6.5, lobe narrowed (power ÷ 0.45), a 12 m facet, and a noise long across the sun's bearing / short along it that breaks the far road into dashes, as the render's road. `?ssr=gain,width,far,dashes` (`?ssr=1,1,0,0` before). Sunrise's sheet as cells, not streaks (s50: "ripples in the sky"). |
| 26dd86b | **Scene 2's composition and move 1's climb** (`flightPath.ts`, after the s50 merge, alone). Blue hour's rest view `REST_VIEW`: 24 mm, 3.5° up, yaw −67, the whole arch and its reflection ring (picked from five framings). Golden's gaze turns over 90 m leaving it (was 20): move 1's climb keeps the low sun, the water and the stacks, not the inlet's dark cliff wall (tried 60 and 90). |
| f63e947 | **Move 2's dark drop.** Found with dense held frames: 4–7 % into the move the flight fell 22 → 4.6 m off the inlet's east cliff over ~30 m and the gaze pitched ~26° down at the shaded far shore. `RestView.blendOut` (new, `flight.ts`, optional; default = `blend`): leaving Sunset the gaze keeps the sun and the inlet's mouth over 320 m (tried 220, 320): the drop now shows the gold road, the stacks and their reflections. The descent graded over ~80 m (floors 22/16/10/4 m; 4 m over the ribbon at Dusk, 2.5 by the next key; look-ahead pitch peak −29° → −22°). |
| bcc3c03 | The no-GPU stills (`public/world/stills/rest-0..4.webp`, 53–134 KB) and the share card (`public/og.jpg`, 1200×630, the arch at Blue hour; the old one in `.superpowers/s49/og.orig.jpg`) reshot from this build (22 s waits, the mirror built). Not in the manifest. |
| 7aab821 | **Owner (after riding): Sunset and Blue hour "Better"** (`?hs`, `?ssr` defaults stay). **Dusk's lanterns popped up on move 2** (the new gaze sees the inlet before 0.3 of the ride, where they were first drawn): drawn from the Sunset rest on (unlit, out of its view; checked at full size) and lit one by one from 0.05 to 0.55 of the ride in (was 0.35–0.9): lit on the water as it comes into view. |
| c489e46 | **Owner: "`?` does nothing", the controls "as Apple does", a tap while loading skipped a scene, a wait after 100.** `?` did open the keys (checked); the hint's "? keys" was text that looked tappable. `?ui=capsule` (new default): one frosted capsule, the system font, the main action a filled pill in one fixed place (Go on / Pause / Resume / Fly again; Pause a quiet glass while moving), Back / Share / Keys round icons with tooltips naming the key, Back slides in, page dots for the five rests, a spring as the bar appears, a soft press; `?ui=float` the same pieces each in its own glass; the old `lantern|glass|line` kept. Keys is a real button (hint's "? keys" too), the card has a close button. Go on / Back / Pause do nothing while the loading screen is up (25 taps + → during a load: still at rest 0). The number holds at 97 until the screen leaves (it showed 100 when the parts were in, then waited for calm). **The wait itself is not shorter**: measured whole → leave 1.2 s and 6.4 s on two loads (shaders building / stalls), then ~2.5 s of dissolve; `performance.mark('ld:whole')` added for session 5's speed work. |
| 1a19d02 | **Owner: liked the new controls; "? doesn't work, remove it"; "minimalist, only icons, or show full only at stops".** The keys card, its button, `?` and the hint's "? keys" removed (the hint: → go on · ← back · drag to look around). In a move the capsule is two round icons (Back, Pause / Resume, tooltips with the key); at a rest in full (Go on with its word). `?ui=icons`: icons at the rests too. |
| 483bf4c | **Owner: the sound toggle the same; the bar fading in a move.** The sound is a round icon with a tooltip (Mute / Unmute). In a move, after `IDLE_MS` 2.5 s without a pointer, touch or key, the controls, the dots and the sound fade over 0.8 s (`html.is-ui-idle`); any movement brings them back in 0.3 s; never at a rest or paused. On touch the first tap only wakes them. |
| e3dbf21 | **Owner picked: the icons-only controls ("good", `?ui=icons`) and the 2.5 s fade.** Now the default (no `?ui`); `?ui=capsule` keeps Go on in words at the rests. |
| 6e9602d | **`tools/world/manifest.ts` runs again.** The files fetched by their own address stay out of the list (the clouds' noise, the loading and no-GPU stills, the scanned surfaces: each failed the run with "no stop rule"). Rebuilt: 63 files; the only change `light/light.json`'s stale entry (1486 → 1391 bytes since 37b750f; the hashes are never checked at runtime, bytes feed the budget and the progress). |
| 0957a97 | **Move 3's salmon glow fixed** (owner: "do these"). Blue hour's sheet is gone by 0.08 of the hour turn into Night (was 0.22: orange-lit cells on the night sky ~24 % into the move; the sky darkens faster than the hour weight turns). Old / 0.08 / `?hs=0` compared over the first 40 % of move 3 (`.superpowers/s49/m3s/sheet.jpg`). |
| 4f9a2e1 | Speed tools for session 5: `ride-flight.mjs` logs each rest's fps; `?ldcap=ms` (temporary) for the loading hand-off. |
| 611dc3e | **Owner: the bare page flashed for a split second on load** (the name, the line, "lighting the coast 0" in black serif on white). The dev server injects the CSS from the script after the first paint (the built page links it in `<head>`, render-blocking). `index.html` now holds `body` at opacity 0 on the night colour until `world.css` sets it back to 1: with the script held 3 s, the page stays night, then the loader (`.superpowers/s49/fouc.mjs`). |

**Speed, measured (production build on :4181, 1920×1080, `ride-flight.mjs`, back to back new / old / new / old, old =
`?hs=0&ssr=1,1,0,0`; the owner's apps open per D76; `.superpowers/s49/speed/`):**

| | new (two runs) | old (two runs) | |
|---|---|---|---|
| move 1 | 29.1 / 27.0 fps | 28.5 / 28.9 | ~ −0.6 (noise) |
| move 2 | 35.9 / 36.7, 81 / 86 frames > 50 ms | 36.7 / 38.8, 65 / 56 | ~ −1.5 fps, ~23 more slow frames |
| move 3 | 48.1 / 48.0, 30 / 22 | 51.5 / 50.0, 16 / 18 | ~ −2.7 fps |
| move 4 | 41.6 / 43.8 | 43.9 / 43.7 | ~ −1 |
| rests 1–4 | 54–60 | 44–60 | at the 60 fps cap: no difference visible |
| ready | 32.8 / 36.5 s | 28.1 / 27.8 s | longer, but mostly the calm wait (below) |

The high sheet and the road cost ~1–3 fps in moves and some slow frames; kept (the owner: "Better"); session 5 decides
with the phone.

**The loading hand-off (`.superpowers/s49/handoff.mjs`):** after the opening stop is whole the screen waits for calm,
which counts **every** pipeline build in the world (other stops streaming), so it often hits the 8 s cap (8.3 s
measured); then a **1–2.5 s single-frame freeze during the dissolve**, with the old sky too (2466 ms default, 2549 ms
`?hs=0`; one run 1016 ms ~1 s before gone). This is what the owner saw as a delay after 100. Not changed (a shorter cap
only moves the freeze into the world); session 5: find what compiles at the hand-off, wait only for the opening view's
builds.

**Sunset's meadow and cards: tried, no clear gain.** The existing levers (`?ssg=1,1.8`, `?ssg=1,1.6&gm=0.85`, `+ccv=0.5`)
barely move it at full size (`.superpowers/s49/ss2/sheet.jpg`, the render top left): the gap is structure (the render's
grass tufts, deep shade, pink thrift vs our dense poppy carpet, owner-asked), not a setting.

Shared files touched (announced on the board first): `src/app/boot.ts` (the volNoise block, the fog `far` line),
`public/world/sky/beforedawn-clear.jpg`, `public/world/manifest.json` (one entry). s50 merged s49 up to 5f6a20c into
s50 (clean).

Checks: unit 658/658 (after the s50 merge; three slow bake tests time out under load, pass alone), typecheck clean,
Biome format on the changed files (old lint warnings in cloudCards.ts untouched). Whole-world (D47) on the final build:
all five rests at 1920×1080 (`.superpowers/s49/stills/sheet.jpg`) and five held frames per move against the session's
start (`.superpowers/s49/mvf/m1..m4.jpg`); move 1 and 2's drop in detail (`m1b/sheet.jpg`, `m2c/cmp.jpg`).
`flight.ts` and `flightPath.ts` are shared files (alone by then; noted on the board).

Tools (all take RIDE_URL, default :5191): `.superpowers/s49/rests.mjs` (full-size rests with extra params),
`moves.mjs` (held frames along moves, old/new queries), `frame.mjs` (one held frame per query), `lock.sh` (waits for
s50's lock line, takes ours, runs, stops Chrome, releases), `shaderr.mjs` (prints the full WGSL error).

## My verdict (full size, vs the renders, rounded down)

- **Sunset ~70 % (was ~60).** The dappled altocumulus lit gold toward the sun and violet away is the render's sky;
  the road now glitters in dashes under the sun with the stacks' reflections in it. Weak: the road spreads wider than
  the render's column; the remaining cards still look painted (puddle-like lit patches); the meadow reads murky brown.
- **Blue hour ~66 % (was ~62).** The render's mackerel sky (violet cores, pink lit edges). The glow in the arch was
  tried brighter (`?bglow=12,5,0.16,1,0,1`, `10,6,0.2,0.9,0,1`): small gain, risks s36's "white sheet"; left as is.
  The framing now 24 mm, 3.5° up (26dd86b): the full arch and reflection ring; ~68 % with it.
- **Move 1 and move 2: their carries fixed** (held frames; the owner's ride confirms how it feels in motion: the gaze
  now lags the path for longer, a sweeping look at the sun while the flight crosses the inlet).
- **Sunset's road width: tried and dropped.** Narrower (`?ssr=8,0.3`, `10,0.22`, `12,0.15`) smears the road and loses
  the dashes; its width is the mirror's bright sky near the sun, not the glitter lobe. Fewer cards (`?ccv=0.6–0.7`):
  no clear gain. Kept as 5f6a20c.
- **Golden: unchanged on purpose** (owner: "beautiful and amazing"); a light cell sheet only.
- **Sunrise (s50's scene): a modest step.** Cells instead of a flat lilac lid, a soft sun bloom; the grade washes
  colour out, so the sun is not a gold disc (s50 agreed `?srsun` is not the lever).

## Learned

- A tuning constant named like one already in sky.ts (`SRS`) compiled to `null` in WGSL; `shaderr.mjs` finds such
  errors in one run.
- The cards draw over the dome, so a dome layer shows only in their gaps: the sheet works because the cards are thinned.
- The sea's mirror sometimes is not built 10–14 s after a test load (flat brown sea); present at 30 s with and without
  the sheet. Test waits ≥ 18 s; the owner's ride should confirm the first view waits for it (D42).

- A dark stretch in a move is often the gaze, not the light: the chase camera looks along the path, so a drop or a
  turn faces whatever the path faces. A rest view's blend (and now `blendOut`) keeps the eye on the scene; five held
  frames per move missed move 2's drop (it lasts ~3 s): sample a move densely (`F0`/`F1` env on `moves.mjs`).

## Carry (not done this session)

1. **Speed (session 5, first thing): the high sheet (per sky pixel and again in the mirror) and Sunset's road are
   unmeasured.** A/B `?hs=0`, `?ssr=1,1,0,0`. Move 1 is already ~30 fps here.
2. ~~Sound for scenes 1–2~~ **the owner listened (2026-12-07): fine as is ("anything works").** Was: reviewed, not changed. The beds are the owner's own calls (Sunset
   s34: lap, breeze, first crickets, a gust swell; Blue hour s43b: a soft lap, a trace of swell, the night air). No
   later session owns this (s4 = scenes 3–4, s5 = speed and ship), so unless the owner listens it ships as is: **listen
   at Sunset and Blue hour on the ride and say what is missing or too loud**; s50 picks it up. s50's air rush
   (`?rush=0`) also plays in moves 1–2.
3. Sunset: the remaining cards' painted look; the meadow's murk (not worked; the road width tried and dropped above).
4. ~~Move 3's salmon glow~~ fixed (0957a97). ~~`tools/world/manifest.ts`~~ fixed (6e9602d).
5. The loading hand-off: the calm wait (often the 8 s cap) and a 1–2.5 s freeze in the dissolve (session 5, above).
6. Remove `?ccv=` once the owner has picked.

## Next (exact)

**Closed 2026-12-07.** Owner (D85): Sunset and Blue hour "Better", the icons-only controls with the 2.5 s fade, the
sound at Sunset and Blue hour fine. `world` fast-forwarded to `s49` and **pushed** (`origin/world`); **/coast/ not
redeployed: it waits for session 5** (owner). Session 4 (s50) restarts from `world`: scenes 3 and 4, moves 3 and 4,
their sound, and s50's own open owner calls (`?s50`, `?rush`). Session 5: speed (the table above, the loading hand-off),
remove the tuning params, ship.
