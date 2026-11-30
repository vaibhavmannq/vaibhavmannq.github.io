# Phase 3, finished: nine complete places and eight rides in 6–8 sessions (s37 → s44)

Written at the end of s36 (2026-11-29). Supersedes the order in `2026-11-21-world-to-100.md` Phase 3; that file keeps
the per-place task detail (Tasks 16–21, with 19/20/21 drafted). Ledger: `docs/handover/ledgers/2026-11-21-world-to-100.md`
(R271–R275 are s36). Decisions to know before anything: **D59 + D63 (blacks stay `today`; renders are not the black
reference), D47 (whole-world changes checked at all nine stops), D48 (water is the owner's call), D58 (cloud cards),
D63 (no subagents)**.

## 1. The bar (D63, R275)

A place is done at **≥ 85 % by the brutal rating**:
- shots at full **1920 × 1080**, high and low, five views (0 L R U D), opened at full size, never judged from a sheet;
- against its render (`.superpowers/brainstorm/lookdev/real/out3/out3/<hour>_hybrid_vivid.jpg`) for **composition,
  shapes, light direction, mood and detail**; colour and contrast are ours; **never** marked down for "not black enough";
- **flaws listed first**, then the % per view; no credit for "better than yesterday" or for the owner's praise;
- speed level with the session's start (whole-night low sweep, alternating, best of three), phone level after a
  cool-down, cold rides with no new late pipelines, `world:test` and vitest green.

Today (s36 end, R275 corrected): Golden ~69, Sunset ~72, Dusk ~63, Blue hour ~63, Night ~48, Midnight ~53 (from stills),
s37: **Night ~63** (R276; carry list in the s37 log). s38: **Midnight ~64** (R277; audit ~45; carry list in the s38 log). s39: **Before dawn ~53** (audit ~33), **First light ~68** (audit ~37) (R278; carry lists in the s39 log). s40: **Sunrise ~55** (audit ~43), **Golden ~66**
(audit ~53) (R279; carry lists in the s40 log). s41: **Sunset ~60** (audit ~57), **Dusk ~60** (audit ~58) (R280; carry
lists in the s41 log). s42: **Blue hour ~62** (audit ~58) (R281; the plankton open, see the s42 log).

## 2. Schedule (one place or pair per session; every session ends with its close and a push)

| Session | Work | Target |
|---|---|---|
| s37 | **V · Night**: walls rebuilt as layered stone (the core flaw), then reeds, corona, left view, lagoon | Night ≥ 85 |
| s38 | **VI · Midnight**: cloud sea to the lens, one big peak + fewer ranges, moor near layer, the tree | Midnight ≥ 85 |
| s39 | **VII · Before dawn** and **VIII · First light**: re-rate brutally, fix | both ≥ 85 |
| s40 | **IX · Sunrise** and **I · Golden** | both ≥ 85 |
| s41 | **II · Sunset** and **III · Dusk** | both ≥ 85 |
| s42 | **IV · Blue hour**; start the **rides** | Blue hour ≥ 85 |
| s43 | **The eight rides** as shots (3–5 beats, something near the lens, no dead stretch > 1 s, no gaze snap) | rides done |
| s44 | Spare / Phase 3 close: all nine at low and high, nine-stop sheet, sweep, phone night, the owner's full test | Phase 3 closed |

If a place is not at 85 by its session's end: write its carry list honestly (memory: closed-with-carry-list) and move
on; s44 is the buffer.

## 3. Per place: the flaws to fix (R275, full-size)

**V · Night (s37)** — render: chunky brown cliff blocks with horizontal strata, the falls central and bright, a dark
lagoon, sparse dark reeds in the corners, warm firefly glows, the aurora a long curtain inside the frame.
1. **Walls: a fence of vertical columns** (bowl.ts prisms in a ring). Colour is not the problem (brown → picket fence,
   `?nw=1`, rejected). Rebuild the read: wider blocks, broken by **horizontal strata/ledges** and stepped tiers, joints
   faded with distance, moss in bands; the rim irregular, never a row of rounded post tops. Measure: no repeating
   vertical period visible at 1920 in the straight and right views.
2. Reeds (`?nr=`): bright gamey cyan blades → dark teal, thinner, fewer, lit only at the tips; sparser than now.
3. Fireflies (`?ff=1` rejected: hard discs): if redone, tiny warm points with a soft halo, a few near-lens bokeh only.
4. The corona's main fold cut at the frame top (two blobs): one curtain inside the upper third (an agent's try was
   stopped unfinished; do it fresh).
5. The left view: a blurred flat green wall (the near buttress/defocus): give it form or turn the default left view.
6. Lagoon (owner's call): an agent's try darkened only 9 % and dimmed the falls' column: redo or leave.
7. Kept: the paper lanterns (`?pl=old`), the falls' round-2 spray (`?nf=0` the old plunge; puffs a bit cartoon).

**VI · Midnight (s38)** — Task 21 in the old plan has the full list: the deck as a sea to the lens (soft billows, dark
creases), the far plain without the band and cones, one dominant soft peak + 3–4 ranges, the heather as clumps with
grass/thrift/stones, the tree thinned (Sunset's clump method), stars graded, earthshine, the aurora inside the frame.

**VII/VIII/IX** — audit first (five views low/high, full size), then the plan's Phase 3 rule per place.

**I · Golden (s40)** — grey-violet cutout clouds (cards need sun-lit structure, not flat tints), no sun burst/rays as the
render, no wet-sand mirror (the render's camera is at the water's edge: the owner's call), the right view nearly black
(our light, not blacks: it needs something lit to read).

**II · Sunset (s41)** — one orange-sepia wash: separate the meadow's values (lit tips vs dark bases, the tree darker
than the sky, cooler shadows); the nearest blades are flat wide triangles (a finer blade for the near ring only); heavy
near blur in the left view; the render's grass tufts and the sun's road on the water.

**III · Dusk (s41)** — the sky is the gap (flat lilac; the owner turned the afterglow and twilight clouds off; the violet
high sky `?dv=` is his call); lanterns read as small stars (the halos helped); the headlands lit purple slabs (form, not
blackness: rim and texture).

**IV · Blue hour (s42)** — stacks are tombstone slabs (round shoulders, varied taper, broken tops: coast.py + export +
bake), the boulders under the arch read as two flat ovals, blotchy clouds, no plankton in the near water (the near rocks
`?bn=1` were rejected: dotted LED lines); keep the glow in the arch and the silhouettes at `today`'s floor.

## 4. Mistakes not to repeat (s36 lessons)

1. **Judging from contact sheets.** 480–640 px tiles hide low-poly blades, slabs, dotted sparks, planks. Always open
   the full 1920 shot of each view before giving a %.
2. **Rating against yesterday or the owner's praise.** Only against the render (composition, shape, light, mood,
   detail). Praise means he likes it, not that it is done.
3. **Blacks.** Never default a darker floor; never penalise lighter shadows (D63).
4. **Subagents.** None (D63). Their merged work was judged too quickly.
5. **Switch defaults.** A new look ships on by default only after a full-size review; otherwise it stays behind its
   switch. Every switch is listed in the ledger row.
6. **Sky cost on the phone.** Anything in `sky.colorAt` runs 5× per cloud-card pixel over ~6 screens of cards: put
   per-hour sky effects on the dome only (`smooth`/dome path in sky.ts), never in the cards' reads.
7. **First-draw hitches.** A mesh made visible mid-ride sets up its buffers on the phone mid-flight (117–184 ms):
   keep parts processed from load (never culled) and hide them with an empty draw range (nearRocks.ts pattern).
8. **8-bit sky staircase.** The clear-sky JPEGs climb one level per ~8 texels; the dome averages 4 taps along u
   (`SKY_SMOOTH`). Don't remove it; don't apply it to the clouds' reads.
9. **The night cursor** sits at (W/2 ± 540, H/2) after `shots.mjs` drags: not a scene bug.
10. **Phone heat.** Past ~60 °C (max thermal zone) every build falls to ~35 fps. Blank the tab
    (`Page.navigate about:blank` over CDP), wait until < 45 °C, alternate old/new, ≤ 4 rides per cool-down.
11. **Memory.** 7.7 GB laptop: one test Chrome; nothing heavy beside Blender or `bake_light.py` (shots fail silently).
12. **Cold rides.** The departure frame from a stop (167–433 ms, cold browser only, R138) is old; compare against the
    old build before calling anything a regression.
13. **`world:test` takes 12–40 min** (test_reshape is slow): run it in the background with a waiter, never twice.
14. **Asset changes** (coast.py, Blender export) need `bake_light.py` (8–11 min) — check which bakes read the part
    (`grep` the bake scripts) instead of running the whole chain.

## 5. Tools (s36, `.superpowers/w100/s36/`)

| Tool | Use |
|---|---|
| `shots.mjs <out> <tier> "label=query" …` (env PORT, STOP, VIEW=0,L,R,U,D, OFF=part,part) | five views at 1920 |
| `ride.mjs` / `ride-bh.mjs` (POSES="1:0.3,…") | frames along rides (port 4191 hard-coded) |
| `../s35/nine.mjs <out> high` (PORT) | nine stops, straight, during the hold |
| `sweepab.sh` (old :4187 vs new :4191) / `iso.sh STOPS "label=query" …` | speed: whole night A/B / one build's switches |
| `.superpowers/m6/first-ride.mjs <tier> <port> <rides>` (QUIET_COLD=1, START, FIRST, Q) | cold rides, pipelines |
| `../s35/phone-hold.mjs` (PORT, Q, STOP, HOLD, ROUNDS), `phone-ride.mjs` (PORT, Q, START, RIDE) | phone over USB |
| `../s35/gpuidle.ps1` | wait for a quiet GPU |
| `../../browser.lock` | one line "<session> <what> (started HH:MM)"; delete only your own |

Servers: `npx vite preview --host 127.0.0.1 --port 4181` (owner, phone), 4191 (mine), `../wt-head` on 4187 for the old
build (`git checkout --detach <sha>` + `npx vite build`; its node_modules is a junction: never delete recursively).
Phone: `%LOCALAPPDATA%\Android\platform-tools\adb.exe`, `adb reverse tcp:4181 tcp:4181`, `adb forward tcp:9222
localabstract:chrome_devtools_remote`, wake the screen, Brave in front.

## 6. Every session's close (copy into the session log)

- [ ] Five views low + high at 1920 for each place touched, flaws first, % per view (full-size, against the render)
- [ ] Nine-stop sheet old vs new if anything shared changed (sky, sea, rock material, light, cards)
- [ ] Whole-night low sweep vs the session's start; `iso.sh` for any stop that moves > 0.5 ms
- [ ] Cold rides in/out of the places touched (QUIET_COLD), compared with the old build
- [ ] Phone (if plugged in): held at high + its two rides, after a cool-down, old vs new alternating
- [ ] `world:test` (background) and vitest (`--maxWorkers=2`)
- [ ] Ledger row(s), the session log, HANDOVER §2, commit, push (no AI lines in commits)
- [ ] Tell the owner the % table and the switches to try
