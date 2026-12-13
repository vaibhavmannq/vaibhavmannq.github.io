# Decisions (append-only; never rewrite, add a new entry that supersedes)

Format: number, date, decision, why, what it replaced. Owner = Vaibhav. Earlier (Sept–Oct) decisions about the live
Moonsink Shore site are in `docs/superpowers/specs/`; this log starts with the new site.

**D1 · 2026-11-08 · The new site is a journey through one world at nine hours, not one static scene.**
Why: the owner, on seeing a nine-hour storyboard that never left the cove: "I am into open world, this is too static."
Replaced: the single-cove storyboard.

**D2 · 2026-11-09 · Hybrid look: realistic light, water and materials + Wuthering Waves colour accents and a few glowing
details.** Never flat two-colour, never white-fur grass, never glowing-cyan water. Real sky photos (Poly Haven HDRIs)
recoloured per hour, not painted cloud cards. Night skies: stars and an aurora.
Why: in the first full renders the realistic versions won because they mixed light and dark; the stylised versions were
"stuck in two colours". Replaced: separate realistic vs stylised variants.

**D3 · 2026-11-09 · The arch stays, 1.7 km out, but never alone: the last piece of an eroded headland among stacks and reefs.**
Why: alone it "looked weird". Replaced: a lone arch.

**D4 · 2026-11-10 · Auroras are natural: folded, overlapping curtains sweeping diagonally, a wobbling yellow-green lower edge,
rays of different lengths fading to violet, uneven brightness, navy starry sky.** Never one smooth arc with regular rays.
Why: the owner on the first version: "too rigid and artificial"; photo references given. Replaced: the even ribbon.

**D5 · 2026-11-10 · The nine full renders are approved as the art direction for the nine stops.** Owner: "YOU ARE AMAZING";
three small notes (aurora, falls, vines) fixed. Three full-size-only flaws (a shrub on the falls, square vine leaves, the
pale tide-pool shelf) are fixed in the script but not re-rendered.
Why: the look has been judged hour by hour, in finished pictures, as the process required.

**D6 · 2026-11-10 · Don't re-send renders to the friend's GPU now; batch all Blender fixes into ONE later render round
together with the site's real requirements** (frame size, separate passes, whatever the live build turns out to need).
Why: the current renders are good enough to design against; a shrub is not worth a round trip. Replaced: a patch render.

**D7 · 2026-11-10 · The site is a real-time 3D world in the browser (plain TypeScript + three.js 0.186 on the existing
site stack), NOT baked renders with parallax and shader motion.** Camera flies between stops on scroll; things in the
scene respond to hover and click (projects on floating lanterns at the Night lagoon, my placement, owner's "all good").
No free walking. The renders become each stop's target look and the low-tier fallback.
Why: the owner, shown three motion sketches cut from the renders: "I don't want these simple animations but I want a real
world interactive experience like Aditya's" (R3F site; facts in the s01 session log). Replaced: the depth-layer plan.

**D8 · 2026-11-10 · Production recipe:** vertical slice (Golden cove) → written design → plan → build per stop behind flags;
per-tier budgets enforced in CI (size-limit + a perf check); one asset-pipeline script (Blender → meshopt, KTX2, baked
light/AO, shrunk HDRIs); staged loading, cove first, quality measured while visible, no blank loader; renders as the
safety net on weak tiers; the owner judges running builds on their phone behind switches; milestones per stop; the old
site kept at `/moonlit/`.
Why: the owner: "I just hope we can execute this well enough"; confidence comes from process, not hope.

**D9 · 2026-11-10 · The speed bar for the 3D site:** your name on screen under 1 s; the first view under 3 s on a 10 Mbit/s
connection; each stop complete under 5 s; 60 fps on each device's default setting; about 3 MB per stop.
Why: the old site's bar (1.5 MB, one sea shader) cannot hold a world with terrain, rocks and trees; the visitor rules stay
(name at once, no blank loader, smooth, works on phones), the numbers follow what the slice measured. Owner: "yes to the new
speed bar". Replaced: the old site's 1.5 MB figure as a budget for the new site.

**D10 · 2026-11-10 · Two skies: each stop keeps its own approved sky photo;** during a flight the next stop's sky fades in.
Why: the Sunset sky is the best part of its render; the one-sky option (Golden's clouds recoloured) lost it. Owner chose
"two skies" after seeing both running on the phone. Replaced: my earlier recommendation of one sky per stretch.

**D11 · 2026-11-10 · Build order for the live world:** M0 the rough whole night (all 9 stops and 8 flights over simple
ground, nine skies and hours, places shown as their renders), M1 the world pass, M2 the four unknowns (aurora, sea of
cloud, waterfall, cave) one view each, M3–M7 the places, M8 polish, M9 text, M10 launch. All nine scenes before any text.
Why: the slice proved 146 m of a 5.8 km route in sunlight; the unknowns go first. Owner: "I want all 9 scenes created
first", then on the design: "everything looks good on paper, let's go". Spec: `docs/superpowers/specs/2026-11-10-realtime-world-design.md`.

**D12 · 2026-11-10 · The world pass:** the ground formula is reshaped (noise-warped edges, inland ridges, a colour map,
distant dressing) so the land holds up from the air; the nine approved camera views stay, checked with `raymap.py`.
Why: the formula shows box edges and bare land from flight height (maps in the s03 design page).

**D13 · 2026-11-10 · One shared material set for the whole world** (about a dozen, ≤ 14), ≤ 60 draws per frame including
the reflection pass, checked in CI by a census. Why: three's WebGPU renderer builds a shader per material (≈ 13 ms each,
s02); new materials at each place would freeze every arrival.

**D14 · 2026-11-10 · Textures stay WebP** until measurement (phone GPU memory, upload hitches > 50 ms) says KTX2.
Why: WebP measured small in the slice and needs no 200+ KB decoder. Replaced: D8's "KTX2 textures".

The design's nine "my calls" (§20: 1 screen per stop and 1–2.2 per flight; long flights glide 80–250 m; rail jumps
fade; blurred render at first paint; glow without real lights; grass parting off on touch; coast.py into the repo; mid
start with the governor; text mapping I/III/V/IX for later) are accepted with the design.

**D15 · 2026-11-10 · The owner tests only builds I call ready.** I judge every build myself the established way (likes,
dislikes, a %), on the laptop and in the phone emulation, and keep iterating until I am satisfied; then the owner does the
phone recording. Owner: "I don't want to test until you think it's perfect, follow that what you like, don't like and
percentage method and don't stop until you are satisfied with the final build".
Why: two phone rounds in s04 spent the owner's time on problems I could have found first. Replaced: asking for a phone
recording after every fix.

**D16 · 2026-11-11 · (my call, owner to confirm) "The nine views stay" means: exactly unchanged within 1.5 km of each
camera, in every framing the site shows (16:9, square, portrait), plus anything that could shadow that ground; the far
background beyond 1.5 km may change; ground under Midnight's sea of cloud counts as hidden.**
Why: the strict rule protected 45 % of the map and all the land the flights cross, so the world pass could change
nothing a visitor sees from the air. With these two rules 17 % is protected. Measured change in the far background:
Blue hour 0.3 %, Midnight 1.2 % of view rays, the other seven 0. Replaced: D12's "the nine approved camera views stay".

**D17 · 2026-11-11 · Distance fades into the sky's own soft horizon colour, by compass direction; the hour presets' fog
colour no longer colours the fog.** Why: a separate fog colour drew a hard line where sea met sky on high flights (M0
look note); browser open-world builders settle on the same fix. Replaced: fog colour from the hour presets.

**D18 · 2026-11-11 · Phone checks run over USB (adb + remote debugging) on `localhost`, before any hands-on test.**
Why: the LAN address is not a secure page, so the phone silently used WebGL2; recordings cost frames and showed only
symptoms. The owner still gives the final feel verdict by hand (D15).

D16 confirmed by the owner, 2026-11-11, after the hands-on phone test of M1: "feels good, I trust you".

**D19 · 2026-11-11 · The handover notes and plans are committed and pushed with the work; the no-AI rule covers commits and
commit messages only.** Owner: "add handover and plans to github - don't worry about ai, it shouldn't show in commits
or it's message that's all". Replaced: s03's "handover notes stay local".

**D20 · 2026-11-11 · M2 gets a Research phase: before a look is called done, it is judged against real references
(photographers and videographers of the real thing), not only against our own render.** Owner, mid-build: "take
reference from internet as well, there are some really amazing photographer and videographer", then "add it in
Milestone as a Research phase". The references go in `docs/handover/research/` as links with what to take from each.
Why: the renders are our own guess at an aurora, a cloud sea, a waterfall and a cave; the real ones are the bar.
Adds to D5 (renders as art direction); the compositions stay.

**D21 · 2026-11-11 · The renders are the floor, not the ceiling.** Owner, s08: "I don't want us to be confined to just
the render, if you get any inspiration or idea say it". Ideas that go beyond a render (a story thread, real sky
phenomena, creatures, pointer responses, sound) are welcome, are said out loud, and are shown running behind a switch
for the owner to keep or drop. (My reading, owner to confirm: cameras and set pieces still do not change without a
yes per case; the budgets of D9 and D13 still hold.) The running list: `docs/handover/research/inspiration-and-ideas.md`.
Why: the renders were our first guess at each place; research and inspiration should be able to improve on them.
Widens D5 and D20.

**D22 · 2026-11-11 · Full creative freedom for the builder, cameras and design included.** Owner, s08, after seeing
the ideas list: "all of them ... you are free to change the design of cove or anything you wish, even the camera
angles, I GIVE YOU FULL FREEDOM TO YOUR CREATIVITY AND IMAGINATION". Every idea in
`docs/handover/research/inspiration-and-ideas.md` is accepted to build. Replaces my caveat in D21 (cameras and set
pieces needing a yes per case) and loosens D5, D16 and the spec's non-goal "changes to an approved composition".
What still holds (my reading): the speed bar (D9), the material and draw limits (D13), no game assets or borrowed set
pieces, D15 (the owner tests only what I call ready), and every change is shown running and can be switched back.
A changed view is said out loud with before and after, never slipped in.

**D23 · 2026-11-11 · Sound: yes.** Owner, s08: "sound yes". Opt-in (silent until the visitor says yes, a visible
toggle), loaded only after opt-in so D9 is untouched; one ambience per place, cross-faded with the hours. Its own
short design before it is built. Replaces the spec's non-goal "Sound".

**D24 · 2026-11-11 · Land forms are built from real reference, not imagined.** Owner, s08: "the views, walls, stone
cove look out of place because we are imagining it instead of taking reference". Every rock form is built against a
named real place with photos kept locally; the compare tool shows the photo beside the live view. (My call: the whole
coast becomes one real kind of place, a northern basalt coast; `docs/handover/research/reference-landforms.md`.)
Extends D20 from the four unknowns to all land.

**D25 · 2026-11-11 · The world should feel interactive, "like we are in open world".** Owner, s08. (My call, owner to
confirm: delivered as look-around at every stop plus two to four spots per stop the camera can walk to, each with a
small discovery; free roaming stays out as in D7 until after M8. If the owner means free roaming, this entry is
replaced.) Amendment 1 §6.

**D26 · 2026-11-11 · The journey is smooth and unhurried, never "over in a blink of an eye".** Owner, s08. (My call:
about 41 screens instead of 21, a top speed for the camera however hard the scroll, and a "ride" control that plays
a flight at its designed length.) Replaces the design's call 1. Amendment 1 §7.

Amendment 1 to the design (`docs/superpowers/specs/2026-11-11-world-design-amendment-1.md`) gathers D21–D26; it is a
draft until the owner has read it.

D24 widened by the owner the same day: "real reference for everything that we create ... whether it's the waterfall,
fog, aurora etc. ... and how they would react in a real world scenario so it doesn't feel foreign". So D24 covers
every element and its **behaviour**, not only rock. The standing source is
`docs/handover/research/reference-book.md`: an entry per element (look, behaviour, numbers, what gives a fake away);
every plan task that makes or tunes something cites its entry; each place has one world state (sun or moon angle,
wind, moon phase) that every moving part reads; look checks give a % for look and a % for behaviour.

**D27 · 2026-11-11 · The owner accepted every recommendation in the s08 checklist (A1–A9), so Amendment 1 is approved
and my calls in D24–D26 are confirmed.** In short: look-around and spots now, free roaming judged after M8; real
behaviour with styled colour (a crescent moon where the aurora is strong); a basalt coast; Night rebuilt; new cameras
at Sunset and Dusk; a night about twice as long with a camera top speed and a ride control; one prompt for sound and
tilt; fallback stills captured from the finished live site (**replaces D6's Blender render round**); the lantern
thread. Content: Eventide plus "How this world was built" on the lanterns, the built-with-AI fact stated openly; About
kept ambiguous; contact links as on the current site; no paid domain. Answers in full:
`docs/handover/research/owner-checklist.md`.

**D28 · 2026-11-11 · The owner's own references are the first authority for look.** He added 128 photos and clips to
`.superpowers/refs/` (local only). What they show, element by element, is `docs/handover/research/owner-references.md`;
it overrides the search-based research where they differ. From his motion video: **the view must answer the pointer at
once (parallax of about 3 % of the screen between near and far), and something must always be moving on its own.**
So every stop needs a near layer. Sharpens D25.

**D29 · 2026-11-13 · (my call, owner told in chat) The sea stacks and the arch come into the live world as meshes
exported from Blender, not through the height field; M2.5 gains a Task 3c for the stacks.** Found in s10: the live
site had no stacks at all (they lived only in the Blender scene, below coast.py's render-setup marker); the dark
blocks at Golden are headland ground. On the 8 m height field a 7 m stack would be a pyramid and no undercut notch
is possible. So: Task 3 made the stacks pure, tested data (the real headland sequence); Task 3b exports the arch;
Task 3c exports the stacks, shelves and fallen blocks as one merged mesh in the shared rock material (one draw,
≤ 150 k triangles), with spires, wedges and flared feet from the owner's `cove-and-stacks` 12. If the census or the
phone says no, the fallback is said out loud. Replaces the M2.5 plan's "rebake with `npm run world`" for Task 3.

**D30 · 2026-11-13 · New download per place: ≤ 5 MB (was ≈ 3 MB in D9).** Owner, s11, on hearing the arch and the
stacks (1.9 MB of rock) left the cove places about 0.9 MB for trees, flowers, lanterns and near layers: "increase the
limit". The number is my call: at 10 Mbit/s 5 MB takes about 4 s, inside D9's "each stop complete under 5 s". The
first-view (stage A ≤ 1.2 MB) and world-base (≤ 1.0 MB) budgets do not change. Enforced in `src/assets/manifest.ts`
`BUDGETS.perStopBytes` (CI: `npm run world:report`). Replaces D9's "about 3 MB per stop".

**D31 · 2026-11-16 · (my calls, s13; owner told in chat) The M3 plan, and the cameras at Sunset and Dusk move.** The M3
plan is `docs/superpowers/plans/2026-11-16-m3-the-cove.md`. Its calls:
- The cove's plants are made in the browser (no download).
- Each stop draws only its own plants (R40).
- Sunset's camera goes down into the meadow at (86, 96), eye 0.6 m.
- Dusk's camera goes to the plateau's top edge at (32, 30), looking down 18°.
- The M1 keep protects the approved render views, not the new ones (R42).

Why: Amendment 1 §4 and D22. The before views are kept as shots in `.superpowers/m3/`. A live switch back is still
owed.

**D32 · 2026-11-16 · (my calls, s14; owner told in chat) The cove gets its own place pack, and things on the land
stand on the live height grid.** `public/world/stops/cove/` holds the cliff columns and the grove (0.75 MB), counted
against the five cove stops. Plants and rocks follow the site's 8 m grid where it differs from coast.py's formula
(2–5 m along the rims): six of 43 plants are left out where the grid is sea (R43), and cliff columns whose tops would
just poke through the turf are lowered (R47). The thread is kept per visit in sessionStorage. Ledger: R43–R52.

**D33 · 2026-11-18 · (my calls, s16; owner told in chat) Sunset gets a lone tree of its own, and Dusk's lanterns leave
the water's mirror.** A new plant in coast.py's grove (`LONE_TREE`, group "lone": the old tree's model at (62.8, 145.8),
scale 2.2) is Sunset's subject (owner `meadow-and-flowers` 10), so the grove the other places show is unchanged. Dusk's
lanterns and their streaks draw for the eye only: the streak is their reflection, and the mirror's first build of them
hitched the first flight into Dusk. Ledger: R65–R71.

**D34 · 2026-11-19 · (my call, s16; owner asked to "cover and finish M3 here" and is asked on the M3 page to confirm)
M3 closes below the 85 % bar, at Golden 76 %, Sunset 80 %, Dusk 74 %, First light 74 %, Sunrise 76 %.** The look items
left (Golden's glare, Sunset's clump, Dusk's mirror resolution and foreground, First light's mist, Sunrise's sun shafts,
faceted flower heads) move to M8 polish, where the whole night is judged together. `?cams=old` stays until the owner
picks the Sunset and Dusk cameras. Rulings R72–R75 (pebbles, the backlit meadow, the lantern's place, the switch).

**D35 · 2026-11-19 · (my calls, s17; owner told in the session log and on the M4 page) Blue hour, M4.** The stop's camera
stays; "the arch overhead" is the flight to Night leaving under the span with the gaze lifting (`FLIGHT_OVERRIDES`,
`LOOK_UP`). Sea sparkle lights only where water moves (waterlines, rare sparks, the pointer's trail, the wading feet),
in one sprite draw, Blue hour only. Stars are shown by magnitude against the sky's own brightness, every night hour.
Scrub caps are placed in the browser by coast.py's rule and drawn with the grove's material, only at Blue hour and its
flights. Blue hour's wind is force 0.5 (was 0). A new spot, "Wade out into the flats". Ledger: R76–R83.

**D36 · 2026-11-19 · (my calls, s18; owner told in the session log and on the M5 page) Night, M5.** The bowl of
basalt columns is made in the browser (`src/world/bowl.ts`), real prisms in the shared rock material, no download;
coast.py lowers the crater's west rim so the sky opens there (the base re-baked; Night's old view kept in the M1 keep).
Night's camera stands 1 m over the lagoon inside the south wall (`?cams=old` keeps the old one, without the bowl).
Night's moon lights as its crescent (lamp 5.0 → 0.7). The falls come in two tiers of ribbons over a stepped ledge.
Night's aurora is a corona made in the browser (`corona.ts`), every ray toward one apex; Midnight's is unchanged. The
rock takes a faint aurora green. Fireflies gather where the pointer meets the water; reeds frame the near shallows;
one lantern per project plus the visitor's floats on the lagoon, hover lifts it, click opens a card, each has a
keyboard twin. Night → Midnight goes up beside the falls. Ledger: R84–R98.

**D37 · 2026-11-19 · (my calls, s19; owner told in the session log and on the M6 page) Deep midnight, M6, and R38.**
Every part's shaders are built for the sea's mirror as well as the scene pass before it joins, each build keyed by its
own render context (`keyBuildsByOwnContext`, using three's `renderer.debug.onNodeBuilderCreated`): three r186 shared one
camera uniform group between pre-built shaders, which is why s12's attempt drew the eye's view upside down. Midnight's
ground within 60 m of the eye is designed in the browser (`ridge.ts`: a 7° shoulder of heather and grass, a knoll),
drawn in the terrain's material; the eye stands 1.6 m over it. Heather is a new plant kind; Midnight is the meadow's
sixth stop. In the moon's hours plants, turf and leaves lose most of their colour (Purkinje) and no backlit glow comes
through them. The lone tree is the cove pack's tree at coast.py's midnight prop. Four ranges at 1.5–7.5 km are made in
the browser (`peaks.ts`), each paler with distance, their feet in the deck, which now reaches north to y = −100. The
deck carries a forward-scatter road toward the moon and is dimmer elsewhere; its lumps are smaller. Midnight's aurora
is the late-night kind: a soft foot, weaker (× 0.78), patches breathing on 6.5/11/17 s clocks. Ledger: R100–R110.
The owner's six UI and motion sites are surveyed for every milestone in `research/owner-sites.md`.

**D38 · 2026-11-19 · (owner, s19) M3, M4, M5 and M6 close below the 85 % bar; their leftovers go to M8. Sunset and
Dusk keep the new cameras.** Closing scores (mine, look at mid): Golden 76, Sunset 80, Dusk 74, First light 74,
Sunrise 76, Blue hour 82, Night 72, Deep midnight 74. Every carried item is in the s16, s17, s18 and s19 logs. On the
cameras the owner added: "honestly I really liked the old sunset; if possible try adding some more in view as it feels
empty; do it in M8". So M8 fills Sunset's new meadow view (more in the frame, the old view's richness as the guide);
`?cams=old` stays as that reference until the M8 Sunset pass, then goes.

**D39 · 2026-11-19 · (my calls, s20; owner told in the session log) Before dawn, M7.** The stop starts 14 m deeper, in
a passage of basalt columns made in the browser behind the chamber (`passage.ts`, merged into the cave's one mesh; no
Blender re-export), and walks to the old camera in 30 s while resting, or with the scroll (`walk.ts`); the flight in
backs in through the mouth facing the sea and ends at the deep end. The cave is lit by the mouth's form factor computed
at load (`caveLight.ts`), not cave.bin's bake, shown with its range compressed (share^0.6); the chamber's walls carry
Fingal's colonnade in the shader. One still pool mirrors the mouth from any eye (ray to the mouth's plane), with two
drips; cobbles, boulders and stumps on the floor; fungi in clusters that brighten along the pointer; leaf-shaped vines
on the lip; a skylight shaft, faint and cool (no beam before dawn), on by default with `?skylight=off`. Ledger:
R112–R122.

**D40 · 2026-11-19 · (owner, s20) M7 closes below the 85 % bar, at Before dawn 72 % (mid), 70 % (low), behaviour 74 %;
its leftovers go to M8.** Carried: the floor's stones that barely read, the regular colonnade, the very dark deep start,
thin vines, the straight slab outside, the fungi's pointer wave not judged in motion; R121, R122, R123. The skylight
stays on by default (`?skylight=off` remains for comparison).

**D41 · 2026-11-20 · (my calls, s21; owner told in the session log) M8's first parts.** The sky's hour slots keep a
binding each and the placeholder sky samples like a photo, so no shader is rebuilt on a first trip (R121 and R123, one
cause). Sunset's meadow view gets a framing tree 8 m to the left (the old tree's model, grove material), grass at the
lens sides and flower drifts up the slope; `?cams=old` is removed (D38's condition met). On a portrait screen each stop
turns toward its subject. The first view waits, behind the poster and a hairline loader under the name, for the parts
the opening stop shows (capped at 3 s past stage A), and the cove pack is fetched with the base when the visit opens on
a cove stop: D9's "first view < 3 s" is met by the poster, the whole live view following (~4.5 s on 10 Mbit/s). A
night cursor (a glow and short trail, mouse only, night hours). Ledger: R124–R135.

**D42 · 2026-11-20 · (owner, s21) The first view waits until the opening place is whole.** Asked to choose between keeping
the wait (poster, name and loading line until the opening stop's parts have joined, capped 3 s past stage A; the live
world at ~4.5 s on 10 Mbit/s), a 1.5 s cap (~3 s, with late pop-in), or the old half-built world at ~2.2 s, the owner
kept the wait. D9's "first view < 3 s" is met by the poster and the name; the live world must arrive whole. Ruling R132.

**D43 · 2026-11-20 · (my calls, s22; owner told in the session log) M8's look passes.** The sea's mirror is read with a
cubic B-spline filter at every hour (its edges were stair-stepped blocks). After sunset the sky's dome lights the land
twice as strongly at Dusk (`SKY_FILL`), plants and grove included. The bloom is fed light capped at 3, so the sun's road
no longer spreads a haze (Golden) and Blue hour's arch-foot glow softens. Upright blades take a low sun from the side;
Sunrise's dew is 160 points. **No sun shafts at Sunrise** (the sun is 76° off the gaze, out of frame; the approved
render has none). Night's falls read as wide as their layout, with denser spray at the foot. First light's mist banks up
past 40 m while the water at the feet and the far treetops keep the reference rules. A lost GPU hands the view to the
stills. Sunset's shaded slope is kept (probed: no sun reaches it; it needs content, not light). Ledger: R148–R155.

**D44 · 2026-11-20 · (owner, s22) Sound is in, as designed.** The owner approved the one-page sound design
(`docs/superpowers/specs/2026-11-20-sound-design.md`) and, after listening on the laptop, the build and its eight loops
("looks and sounds good"). The files come from Freesound (CC0) instead of Pixabay, which refuses automated access; each
file's source and author is in `tools/world/sources.json`; candidates stay on the owner's listening page
(`.superpowers/sound-listen/`, local). Ambience only, no music; silent and unfetched until the Sound button. Ruling R156.

**D45 · 2026-11-20 · (my calls, s22 closing round; owner told in the session log) M8's last tasks.** The fallback stills
are captures of the live site (landscape and portrait per place; a screen 4:5 or taller gets the portrait one), as D27
asked; the Blender renders remain the art direction and `npm run compare`'s reference. Mid's mirror drops to 0.3 of the
screen and two of the ground's noise calls become sine patterns (Golden holds 60 fps at mid on this laptop). R127 and
R138 are closed as not ours: R127 appears only in the cold test Chrome or under memory pressure, R138 only in a browser
that has never drawn a page. Rulings R157–R159.

**D46 · 2026-11-20 · (owner, end of s22) M8 closes below 85 %; M8.5 comes before the text.** M8 closes with every task done
and none of the nine places at 85 % (Sunset and Blue hour 83, the rest 75–79). Instead of moving to M9, a new milestone
M8.5 polishes the world from the owner's own hands-on testing: "in M8.5 I will start my hand on testing and will give my
proper experience to you, my likes and dislikes and reviews on how we can improve it". Plan:
`docs/superpowers/plans/2026-11-20-m8.5-owner-hands-on.md`; the M8 carry list is its starting backlog.

**D47 · 2026-11-21 · (owner, end of s23) The round-1b sea is rejected; the original water is the baseline.** After
testing c024828 on his laptop: "the foam looks weird and odd … the original water looked better", "remove symmetry from
waves/splash in Blue hour", "can you see how the water is divided … I believe you don't think how it would affect the
world". The next attempt at #1 starts from the water before M8.5 (sea.ts and plankton.ts as at 226e1f8), and any change to
the whole sea is judged at all nine stops and along every flight before he sees it. Ledger R164.

**D48 · 2026-11-21 · (owner, start of s24) Waves later, quick wins first, the card fixed now.** Asked before any world
work: (1) the original water is back (e95ad59); waves are tried again only after the rest of Round 1, behind a switch
(`?sea=new` against the original) so he can flip between them, and only after every stop and flight is checked (D47);
(2) Round 1 goes quick wins first (#7, #6, #11, #16), then #17 sharpness, #3b, #2, then the rest, sent to him in batches
of 3–5; (3) the two project-card faults Chrome's Modern Web Guidance showed (the journey scrolled behind an open card; a
click on its padding closed it) are fixed in the first batch. Ledger R165–R171.

**D49 · 2026-11-21 · (owner, s24) Find the GPU's limit; an ultra tier; the tier climbs in flight.** "Forget our limits
and see the absolute limit of this site on GPU", on the laptop and his phone (sweeps in the ledger, R172). Then "ultra
first, then the upscaler": a fourth tier, ultra (high at ×1.15 size: what held 60 fps at Night on his phone). How the
tier is picked: he chose a test behind the poster; built, it failed (the rest of the world is still loading when the
poster lifts: readings flipped run to run, a false ultra on this laptop, 1–3.8 s more poster), so he chose the second
option: the governor steps **up only while the camera moves**, at any point in the visit (was: on arriving, first 20 s
only), and never while the visitor reads. Down steps need two slow seconds in a row. Ledger R172–R176.

**D50 · 2026-11-21 · (owner, s25) Batch 2 accepted; #9 by my judgement; no stills, scanned 3D rock allowed.** Batch 2
("both good"): #3b (the light turns through the whole ride) and #2 (Golden's columns, Dusk's shrubs) accepted; `world`
pushed. #9 (Night's falls): "you decide after creating both": build the continuous fall with a splash at a shoulder and
the clean plunge behind a switch, judge them, keep one. #13 (the shore): "I don't want stills in my website": no
painted or photographed backdrop; a scanned cliff face is allowed because it is 3D geometry lit by the world (a
photogrammetry mesh), not a picture. He also wrote "I don't like the sky": every hour's sky is a still photo on a sphere (the cause of #3a,
"clouds feel like a background image"); whether #3a moves earlier is asked (s25). Ledger R185.

**D51 · 2026-11-21 · (owner, s26) The bar is Apple-level care, judged by people.** "I want Apple level dedication and
perfection on this site … they understand human psychology, this website isn't for bots and scrapers but for humans
to experience." Every piece is judged by how it reads to a person in motion, not by a passing test; tests guard what
must not break. Also s26 (my call, owner to confirm by flipping `?falls=`): Night's falls are the single plunge, not the
shoulder (ledger R195). Ledger R196.

**D52 · 2026-11-21 · (owner, s27) The sky: try every way, then choose; a bigger job is accepted.** On #3a: "try all and
then choose, cloud might be the deal breaker so i accept a bigger job". Three tries were built behind `?sky=` (R207);
none was ready, so the next try is the bigger one: the photos' painted clouds taken out and one cloud layer of our own,
judged in motion everywhere (D47). Also s27 (owner, away two hours): "continue and finish everything in round 1".

**D53 · 2026-11-21 · (owner, end of s27) The night's walk to 100 %: the audit's plan approved.** After the audit page
(https://claude.ai/artifact/MQGMVoiaMGHxiXTuZ7Q2Dz; 44 problems, 8 causes): (1) the limits are relaxed: ≈ 60 MB in all,
a 5–15 s loading experience, no fixed material/draw caps, the whole coast as far versions with one place's close-up
detail streamed in a passage on each ride; 60 fps kept; (2) the order: causes first, then place by place, then the
whole night; (3) the loading experience is the paper lantern; (4) "focus on the journey itself: the camera jerks and
speed, smoothness and the view along the way", no dead stretches until the view arrives. Design:
`docs/superpowers/specs/2026-11-21-world-to-100-design.md`. Replaces the rest of M8.5 Round 1 (#3a, #1 inside it).

**D54 · 2026-11-21 · (owner, end of s28) Higher tiers may add detail.** After the GPU ceilings (R210, R215: this laptop
at low ~0.4 M extra triangles per place; the owner's phone at high 2–4 M): high and ultra may add detail — denser plants,
more stones and props near the camera, finer far versions — on top of a complete low. Every visitor still sees the same
places, framing, light and colour; low is judged on its own and must look whole. This amends spec §13.1 ("tiers change
cost only, never content") for density and near detail only. Each place's set gets a low version (R210's budget) and a
rich version (sized to the phone's ceiling at high), both judged.

**D55 · 2026-11-22 · (owner, start of s31) Phase 2's order, the phone from the start, a rest boost.** Phase 2 written in
detail first, then: (1) with the phone plugged in, profile rides IV→IX against the old build and win back the lost tier;
(2) light maps per hour, opening hour first; (3) exposure with a `?blacks=` A/B (today / half / zero), checked at all nine
places and every ride; (4) `?rest=boost`: more quality while resting, 60 fps kept in rides, behind a switch for him to feel
on the phone. Mid-session: "we perfect it on laptop and do it on phone at last" (the phone unplugged; phone checks batched
at the end); "heat happens if we stay longer than 10–15 mins, nobody is going to do that realistically" (no heat soak for
the boost); then "work all night … choose recommended if you have a decision to make".

**D56 · 2026-11-22 · (owner, s31) Judge by what looks good; rules can be bent.** On the darker blacks overriding his older
rule (owner-references §17, "no darker than about #10123a"; M2.5's `SHADOW_FLOOR`): "judge what's looks good - rules can be
bent". The newer wish (s30: the renders' true blacks) wins where it looks better; `?blacks=today` keeps the old look for
his A/B. Ledger R228.

**D57 · 2026-11-23 · (owner, end of s31) The swell and the rest boost by default; the clouds must change.** After his
phone test of the four switches he kept `?sea=swell&rest=boost`: both are now the default (`?sea=original`, `?rest=off`
give the old). On the sky: "honestly i felt no difference with sky photo and new sky - the clouds must be different
(next session work)": the drift (R230) does not answer #3a; the next session builds clouds of our own (D52's bigger
job, the plan's C6), judged in motion against the photo sky. Deep blacks were not objected to (stay the default).

**D58 · 2026-11-23 · (owner, s32) The sky's clouds are cloud cards of our own; no photo clouds.** After the options
behind `?sky=` (R235-R237) and his phone test of `band`: "cards it is, i don't want no images anymore - just keep on
improving the cloud as you move to improve each scene". The default sky is each hour's clear-sky copy under cloud
cards (real cumulus shapes cut from CC0 daylight skies, standing in the world, lit by our sun and moon through normals,
drifting and changing shape); `?sky=photo` stays as the one A/B; the other tries are removed. Also from him this
session: "clouds must be dense and must move/feel alive"; The Witcher 3 and 4 as references (s32: their method, normal-
lit cloud layers, may be used; their art may not, the founding no-game-assets rule). The clouds keep improving inside
Phase 3, place by place. Ledger R235-R238.

**D59 · 2026-11-23 · (owner, s33) Blacks: a middle ground; helpers only read and prepare.** "going all black in turn
made every colour we worked so hard on vanish - can we find a middle ground": `?blacks=mid` (85 % of the sky's fill,
35 % of the floor) is the default; `deep` and `today` stay for his A/B (R245). On agents: "i meant for reading and
preparing or for researching": helper agents do research and prep notes only; building and measuring stay with the main
session (one test browser on this laptop). Also: judging shots at 1920 × 1080.
  Amended at the end of s33 after his own test of `deep`, `mid` and `today`: "&blacks=today is better and so is gust":
  **`today` is the default again** (the floor as before Task 14); `mid` and `deep` stay as switches; the gust is kept.

**D60 · 2026-11-24 · (owner, s33) Sunset's composition: one framing tree, the arch and sun clear, Golden's treeline kept.**
From five running previews he picked "only the near left tree" and refused a raised eye (the sun road); "the trees at the
right most side" seen from Golden must stay. Resolved by removing from the world only the 7 crest plants that crowd
Sunset (invisible or minor from Golden) and making the rim's shrubs wind-cut cushions at 60 % height (coast.py
SUNSET_CLEAR / SUNSET_SQUAT). Also from him: blacks `today` (D59 amended), the gust kept, the name and line hidden until
M9, and the order for next sessions: Sunset to ~95 % in s34, the other places from s35.

**D61 · 2026-11-28 · (owner, s35) Golden's grade, lantern and water: built behind switches; the result called "beautiful and
amazing".** Asked before each (s34 left them for him): the sepia grade "Golden only, behind a switch"; the lantern
"rebuild it now"; the water "try it behind a switch" (D48 stands for every other hour). After opening Golden on this
build: "it's actually beautiful and amazing, keep up the awesome work". The new versions are the defaults; `?grade=0`,
`?lantern=old`, `?water=old` keep the old for A/B until Phase 4 tidies the switches. Also this session: a second session
(s35b, Dusk) ran beside this one on its own branch, sharing the laptop by a lock file (`.superpowers/browser.lock`); with
two sessions and Brave open there is room for one test Chrome only (one shot job was killed for low memory). Ledger
R264–R267.

**D62 · 2026-11-28 · (owner, s35) Sunset: no skein, the far gulls stay; Dusk's picks; two sessions at once.** On Sunset:
"everything is perfect in sunset, just the birds"; after the side-on rebuild, "neh just remove them keep these random ones
flying in the distance": the skein is gone, the gulls kept. On Dusk (asked by s35b): headlands as today, afterglow off,
flowers on the right slope yes ("flowers are always welcomed"), the new lanterns kept, ripples on the water yes. He ran a
second session (s35b) beside this one to use more of the session allowance; they shared the laptop by a lock file and
messages, s35b's branch merged at the close.

**D63 · 2026-11-29 · (owner, s36) Not the renders' blacks; no subagents.** "are we aiming for all black renders? If yes
we moved ahead from that and decided for not exactly the black from render as it defeats the point of our work we have
done to create good contrast and add colour to the world": D59's `today` blacks stand everywhere; the renders are the
reference for composition, shapes, light and mood, never for black levels (Blue hour's and Night's darker floors are
switches only). Also: "don't use subagents after this and review everything subagents has done ... BE BRUTAL": work
inline; ratings at full 1920 × 1080 against the render, flaws first (R275).

**D64 · 2026-11-29 · (owner, end of s37) Night: the new walls and the lagoon's reflection kept.** After his test of Night
on :4181: "i like the reflection and new walls". The layered stone walls (`wallShell.ts`) stay the default; the aurora's
reflection in the lagoon stays (the `?lr=0` switch, which he saw no change from, most likely because the query sat after
the `#`, is not needed: the lagoon item of the finish plan §3 Night 6 is closed as is). Ledger R276.

**D65 · 2026-11-29 · (owner, end of s38) Midnight: the new look kept.** After opening `/#midnight` on :4181: "a lot better
than old". The massif, the softer carried-out deck, the moor, the thinned tree and the clear sky stay the defaults; the
open calls in the s38 log (D48 deck, colour, sky) are answered by this. The switches (`?mpk=old ?deck=old ?mh=0 ?mt=0
?mcl=1`) stay until Phase 4 tidies switches. Praise is not the bar (finish plan §4.2): Midnight stays ~64 % with its
carry list (R277).

**D66 · 2026-11-29 · (owner, end of s39) First light: the thin mist kept.** Shown the s39 shots side by side on his phone
(thin mist 0.3, the new default, vs the s22 mist at full strength, `?fm=1`), he chose "A new default". The thin mist stays;
its switch stays until Phase 4 tidies switches. Sunrise's leftover mist follows it (0.35 of First light's). Praise is not
the bar (finish plan §4.2): First light stays ~68 % with its carry list (R278).

**D67 · 2026-11-29 · (owner, end of s40) Sunrise and Golden: the new looks kept.** Back on the laptop, after opening
`/#sunrise` and `/#golden` on :4181: "looks better than before". Sunrise's look (`?srl=0`) and Golden's clouds, cover, sun,
rays and sky fill (`?gcl=0,0,0 ?gcv=0.4 ?gsun=0,0 ?rg=0.8,0 ?gfill=1`) and the darker moss stay the defaults; the
switches stay until Phase 4 tidies switches. Praise is not the bar (finish plan §4.2): Sunrise stays ~55 %, Golden ~66 %
with their carry lists (R279).

**D68 · 2026-12-01 · (owner, s43b) Old Sunset clouds, new First light, a calm Blue hour, sparser plankton; looks over
metrics; the best look first.** After testing s43b on :4181 against :4187: "old sunset is better and new first light":
Sunset's cloud cards read the high sky toward black, not violet, as they did s34–s43b through a shader bug (now on
purpose, `?scv=1` the true violet); First light's rose clouds (the fix) kept. "blue hour audio is loud waves coming and
going and we see nothing": Blue hour's bed is a soft lap with a trace of the swell. "new plankton is cover too much,
it's should be sparse but not that sparse": 1 800 flats (was 5 000; `?pkn=` to try). "new rides are better than before
but can be improved". Then, twice: **"I WOULD PREFER LOOKS OVER 1-2 FRAMES ANYTIME"** (automated measures such as the
dead stretch never veto a better-looking frame: IV → V's level gaze restored) and **"first provide me the best look you
can create - like 100% without any care for performance then we will discuss"**, after "right now cloud looks like water
painted blobs".

**D69 · 2026-12-01 · (owner, s43b) The goal now: every place and the whole trip at 100 % on looks, performance ignored;
show the result first.** "don't limit yourself just to the clouds, make all scenes and trip 100% and show the result first
- THAT'S OUR GOAL for now", after "first provide me the best look you can create - like 100% without any care for
performance then we will discuss". Speed bars are suspended for this phase (not the 60 fps aim for later: it comes
back when the owner has the look); work goes world-wide levers first (clouds, light, atmosphere, water, ground and rock
detail), then place by place I → IX against the renders and his references, then the rides; results shown running.

**D70 · 2026-12-02 · (owner, s44) Beyond the renders: the bar is an AAA open world, for the whole world.** "renders were
initial idea of how we wanted it to be, obviously we have shifted and improved a lot because renders weren't perfect.
you must go beyond the renders, remember my talk about witcher and black myth wukong world and how they were so
impressive - go search the internet if you need", then "not just skies but the entire world". The renders keep only
their composition and mood intent; every place, ride and part (sky, light, atmosphere, land, rock, plants, water) is
judged against The Witcher 3 and Black Myth: Wukong (and real photography), "% of the AAA bar", not "% of the render".
Their methods may be used, never their assets (the no-game-assets rule, D58). Blacks stay `today` (D59/D63). Plan:
`plans/2026-12-01-looks-100.md` "The bar (D70)".

**D71 · 2026-12-02 · (owner, s44) The look's target machine is a strong desktop, not this laptop.** "my laptop isn't the
end goal - like looking good in my laptop isn't the end, my friend who has powerful cpu and 5060 gpu with 32gb ram would
be the perfect example for testing it when it's done". The 100 % look (D69, D70) is built for an RTX 5060-class desktop
(32 GB RAM), in a new top setting above ultra; this laptop (Intel UHD) only previews it: shots and stills are judged here
(slow frames are fine), the frame rate is judged on the friend's machine when the look is done. The lower tiers and the
phone come back after the look (D69). WebGPU's limits stand on any GPU: no hardware ray tracing and no Nanite, but
compute shaders, many shadow cascades, full-resolution volumetrics, dense scanned-texture detail and heavy screen-space
light (GTAO, SSGI) are within a 5060's reach.
Corrected the same day: "i would still prefer it to look good on my laptop but on more powerful ones it should look even
better - that's all i am saying". So: **it must look good on this laptop too; stronger machines look even better.** Every
upgrade is built to scale: a good version that this laptop draws well, and more of it (resolution, shadow cascades,
volumetric steps, plant density, texture detail) on the top setting for a 5060-class desktop. Nothing the laptop shows
may look broken or cheap; the extra is on top, never instead.

**D72 · 2026-12-02 · (owner, s44) A finish line: three sessions, then it ships and the look work stops.** After "man i
have been doing this for 44 sessions now, it's never going to end", Claude said plainly that D70's "every element at the
AAA bar" is a direction, not a finish line: honest scores move a few points a session and a browser by one person cannot
reach Witcher 3 / Wukong on all 20 elements. The owner chose "go with the 3 session plan":
- **s45:** the owner reviews the switches on the :4181 build (`?sky=vol`, `?w1=1` grade and contact shade, `?w2=1`
  scanned rock and ground, `?w1s=1` live shadows); kept ones become the default, the rest are dropped. Then grass and
  flowers at **Golden and Sunset only** (the first two stops a visitor sees).
- **s46:** one pass on the single weakest frame the owner names, nothing else.
- **s47:** the speed pass (smooth on this laptop and the owner's phone; D71's "better on strong machines" stays only where
  it is already built), push, **done**.
After s47, new work only for a real reason (a visitor's feedback, a bug), not from the audit list. The world audit
(`plans/2026-12-02-world-audit.md`) stays as a record, not a to-do list. D69/D70 are bounded by this; D71 stands.

**D73 · 2026-12-02 · (owner, s44) The switch review: what stays, what goes.** The owner judged the :4181 switches,
original beside new, at Golden, Sunset, the cave and Sunrise:
- **Golden:** "quality wise original wins but the sky looks amazing so new". **Sunset:** "original one had better color,
  new ones looks bland but clouds are better". So the `?w1=1` grade and contact shade are **dropped** (they made it bland).
- **Cave:** "new is better". So `?w2` (scanned rock and ground) and `?w1s` (live CSM shadows) are now **on by default**
  (`?w2=0` and `?w1s=0` turn them off for an A/B).
- **"these sunrays are awful"** (every shot, old and new): the sky's god rays are **off** (`RAYS[0] = 0` in sky.ts).
- **Clouds:** "the stule of : Old clouds stay at Sunrise - must be implemented in every scene - they look much better".
  Built at every sunlit hour first and compared at full size, old beside new: only Sunset was better for it (Golden,
  Blue hour, the cave and First light went flat; looking into the sun, every card turns its shade to the camera). Claude
  said so; the owner chose **"sunrise clouds at sunset only"**. Sunset now has Sunrise's cards (wider, flattened
  stratocumulus, cover 0.4, lit in Sunset's sun colour, the shade a little toward Sunset's sky); Sunset's own cloud look
  is off. Every other hour keeps its own clouds. `SR_STYLE` in skyClouds.ts, `?cst=0` the old Sunset clouds,
  `?sro=hue,ceil,litFloor` (0.3, 0.85, 0.35) tunes it.
- `?sky=vol` (volumetric clouds) stays opt-in, not default.

**D74 · 2026-12-02 · (owner, s44) The world is no longer the portfolio; a four-stop version to try.** "CHANGE OF PLAN -
this is no longer a PORTFOLIO site, moonlit stays as PORTFOLIO. what's the purpose of this one then". Claude proposed:
a short, shareable experience (one evening on one coast, about two minutes), the moonlit portfolio's lead project, with
a "how it was built" page; no About/Projects/Contact in the world, the project lanterns decoration only. And four held
stops instead of nine (the nine held nine sections of text): **Golden, Sunset, Night, Sunrise**; the other five hours still
turn in the light during the flights, the camera flying through their places without resting. Owner: "build the 4 stop
version". Built behind `?stops=4` (timeline.ts `HELD`): the passed places have no scroll of their own, flights touching
them get 0.6 of their scroll (40.8 → 23.2 screens), the camera keeps its speed through them (camera.ts `passSlopes`) and
at Blue hour and Midnight the gaze follows the travel instead of swinging to the place's view (`passGaze`); the rail
shows I–IV. Measured: no flight turns faster than in the nine-stop ride (worst 158°/s, Night → Midnight, was 189).
**Owner, after riding it:** "four steps definetely felt odd, long odd out of place". **Nine stops stay**; the `?stops=4`
code was removed (a rejected switch is dropped, D73's rule). **Purpose confirmed:** "yes if it is finished": the world is a
short shareable experience and the moonlit portfolio's lead project, linked from it once D72's three sessions finish it.
No About/Projects/Contact content is built into the world; the moonlit site stays the portfolio at the root.

**D75 · 2026-12-02 · (owner, s44) Looks first, then speed: all 12 items, plus the loading screen.** "let's plan everything so
we can make everything look good first then focus on optimization and smoothness"; Claude wrote
`docs/superpowers/plans/2026-12-02-looks-then-speed.md` (L1–L12 looks, S1–S4 speed) and said plainly it replaces D72's
three sessions with about 6–7, offering a core six instead; the owner: "yes go with all 12". The bound that keeps it
finite: **at most two review rounds per item**, then the better of old/new is kept and the item closes; after the last
batch the owner says "looks closed" and nothing reopens. Also "update the loading screen too - it's really bad": added as
**L13** (today a flat yellow sky and a floating box, then the land pops in). The owner asked whether a game while it
loads would be good: Claude advised no (it competes with the load for the GPU, adds bytes, delays people who came to see
the world) and yes to the instinct: compile every stop's shaders and finish the first stop behind a designed screen,
stream the rest while the visitor is at Golden (S1). Grass e (`?gm=`) is the new default: "new is better". Replaces D72's
session count; D72's rule after the end (new work only for a real reason) stands.

**D76 · 2026-12-05 · (owner, s45) Speed by device, measured as visitors use it; ship before the phone.** Looks closed
("looks closed for now, go ahead"). The scanned surfaces (`w2`) cost this laptop's Intel UHD two thirds of its frames:
on Claude's recommendation, "i agree", they load only on discrete NVIDIA/AMD graphics (WebGPU, not touch);
`?w2=1/0` force. The live sun shadow: "2 cascades as you say" off strong GPUs, four on them (`src/quality/gpu.ts`
holds the one strong-GPU rule; `?w1sk=,,n` forces). Measuring: "nobody would open site with nothing else open
realistically": speed runs need not close other apps; old and new still run back to back. Order: "push it now, phone
test after S4": the world shipped to /coast/ (noindex removed) before S3; moonlit's link waits for the owner's yes.

**D77 · 2026-12-06 · (owner, review after s45) Coast's purpose, and one carried flight instead of nine stops.** After a
cold first-visit review ("what's the purpose of this site, i see none"): **Coast is "a thing to share first, then proof of
skill"**; no Instagram reel is made: the owner's FPV reels (alex_uspk) are references for how Coast itself should move.
The owner asked to drop the nine-places mindset and design from what it does to a person; his answers to the three
open questions: **"1. cloud passes 2. yes remove the cave 3. try a moving sea"**, and the motion is one continuous flight
with no stops. Before any full spec, a **test flight** was built behind `?flight=1` (src/journey/testFlight.ts,
src/overlay/flightUi.ts): Sunset's meadow → along the headland's north edge at treetop height → dive onto Dusk's lantern
ribbon a few metres over the water, arch ahead → climb into a white veil; time-driven (Fly), steer with the pointer or
tilt, hold to slow, bank into turns. `?sea=waves` adds a wind sea of short waves on the swell. **Owner, after riding it:
"it was what i wanted/expected not the final product but the idea is amazing."** The idea is approved; the live site is
unchanged until the full spec is written and approved (Claude's open caution: the test covers the densest 400 m; >90 %
of today's travel is 1.2–2.3 km rides over open water, so a second short test over one long stretch comes before the
rebuild is committed).

**D78 · 2026-12-06 · (owner) The one-flight spec approved.** After the open-water test (`?flight=sea`: "ripples and
reflection were good but the journey itself felt long"), Claude wrote
`docs/superpowers/specs/2026-12-06-coast-one-flight-design.md`: one carried flight of ~2 min 40 s from Golden to Sunrise;
never more than ~5 s without something passing near the camera; the long crossings made inside four **cloud passes**
(which also hide streaming and the biggest light changes) instead of moving the places closer (the fallback if a pass
feels like a trick); the cave removed; the wind sea default; one name, Coast, share tags, end card linking to moonlit;
pause and a calm reduced-motion mode; clearance and dead-stretch checks; phases F1–F6, 9–10 sessions, the owner riding
each phase on laptop and phone. Claude's calls in its §11 (2:40 long, the hour name fading in, no scroll, Fly pressed,
the old journey deleted on approval, no mid-flight links): **owner: "all good, approved. go ahead".**

**D79 · 2026-12-06 · (owner) Coast shows skills, four scenes, the viewer in control; 5 sessions then ship and stop.**
A friend reviewed the live site ("so many views, too much camera movement, wasted movement, too much topology; plan
your vision properly") and then the one-flight preview (https://vaibhavmannq.github.io/coast/flight/, noindex): "looks
cool, but with no ability to stop it's forceful; holding is slow, not stop; count the scenes by what you want to
showcase, each scene should have a meaning; if you roam without a goal you will build nothing good". Claude agreed:
the goal had moved three times since D72's finish line, and Coast is the portfolio's lead project whatever we call it.
Owner chose: **Coast's goal is to show his skills** (over "something to share" and "finish and stop"), and a time box of
**5 sessions** (over 3 and no limit). Claude proposed four scenes, each showing one skill (the cove: light on water;
the arch: composition; the falls: effects; the inlet: time of day), each a short deliberate move that ends at rest,
the viewer choosing Go on / Back / Pause, three cloud passes between. Vision page:
`docs/superpowers/specs/2026-12-06-coast-four-scenes-vision.md` (awaiting approval). The one-flight F2 work stops at
Task 3 (fog, cards: kept); Task 4 (acts) stays off; D78's route and 2:40 are replaced.

**D80 · 2026-12-06 · (owner) The four-scenes vision approved, with two changes.** On the vision page's four questions:
the four scenes and their skills: **yes**; the rests: **yes, and "cloud need improvement too"** (the sky's clouds at each
rest join sessions 3–4, the passes' look stays in session 4); Back: **yes**; captions as direct skill labels ("Real-time
light on water"): first **no**, then, the same day, **"okay i want Direct skill captions"**: each rest's line names its
scene and the skill it shows (drafts in the vision page). Session 1 of the five (s47) starts from the vision page.

**D81 · 2026-12-06 · (owner) s47's agenda replaced by six items, after his first look at the route.** (1) the buttons
and the sound button changed to match the world; (2) Golden: "reduce the all black", and the way to Sunset crossed
"empty/plain area which wasn't earlier in scene": "account for each scene which comes in journey and make it look
good, not just empty, it should feel like a part of the scene"; (3) the cloud/mist "doesn't feel that good", not the
transition expected; (4) Blue hour → falls: the moon showed through the cloud and no aurora; (5) falls → sunrise "the
worst": aurora, black clouds, a green area unrelated to the scene, then the beach; (6) the last rest said Go on, then
Fly again. Claude's calls (s47 log, round 2): controls lit by the hour (`--hour`; `?ui=lantern` default, `glass`,
`line` to compare); the shell covers the sky (moon, peaks) from 0.55 and each pass has its own designed light (pink
at dusk, silver to aurora green, pale gold to dawn) with swirls and denser cards; pass 3 lifts over the wet sand;
Golden's sky fill 1.8 → 3; move 1 has a meadow of its own along the flight (drawn only in flight) and turns its gaze
to Sunset's view (the sea, the low sun) over its last 110 m; the last rest's button is Fly again from the start.

**D82 · 2026-12-06 · (owner) No cloud passes; a seamless ending; shorter last moves; ship to /coast/.** After riding
round 2: the passes "aren't smooth in clouds (bumpy, sudden fast then abrupt slow, no transition)" and "i don't like
the concept of clouds at all, they aren't working for me"; "waterfall to sunrise must have a seamless transition as
it's the biggest change so ending must feel good, add pebbles on beach in end also those straws look uneven in the
end"; "length between blue hour to waterfall and then sunrise can be shorten"; then check Session 1's status, commit,
push to Coast, "remove that coast/flight: we will directly update coast now"; he rides on the phone at the end.
Claude's calls (s47 log, round 3): the passes, their fog, shell and cards deleted; the three crossings flown in the
open; speed never changes faster than 40 m/s² (eased over ~1.2 s), the brake into a rest rises at the same rate (it
had braked at ~50 m/s²: the "abrupt slow"); the light runs evenly through every hour on the way (no plateau on a stop
passed); Blue hour → Night turns over [0.05, 0.85] of the ride (was [0.03, 0.38]); the last move climbs out over the
falls, crosses the high ground as the dawn comes up and glides down onto the wet sand; First light's pebbles back at the
last rest; the swash's lace softened in Sunrise's light. Moves 14.8 / 26.4 / 24.3 / 15.8 s (were 14.3 / 24.4 / 25.6 /
19.8): move 3's 1.9 km crossing can't go much faster without the surges he disliked.

**D83 (s47 round 4, owner):** the phone ride is good and stays without clouds. Smooth across the whole run (bounded in a
unit test: height accel < 60 m/s², turn < 60°/s, bank < 45°/s, speed change ≤ 41 m/s²); Dusk's lanterns light one by one
as the flight nears, never popping in; Golden's lantern ends the ride in the inlet's shallows, claimed or not; grass
among fewer pebbles on the end beach. Move 3 stays 25.5 s (was 24.3) for a loop that does not whip, pending the owner's
call. The laptop fps measure moves to session 2.

**D84 · 2026-12-06 · (owner, s48) Move 3 stays 25.5 s.** On s47's open question (move 3 smooth at 25.5 s, or a tighter
arch loop for < 25 s with a little whip back): "Move 3: keep it at 25.5 s." The wider, smooth loop stays; the route's
timing is settled (moves ~14.6 / 25.2 / 25.5 / 16.0 s).

**D85 · 2026-12-07 · (owner, s49) Scenes 1–2 kept, the controls icons only, /coast/ waits for session 5.** After riding:
Sunset and Blue hour with the high sheet and the sun road "Better" (`?hs`, `?ssr` defaults stay); Dusk's lanterns must
be lit before the water comes into view, not pop up on the way to the arch; "`?` doesn't work, remove it" (the keys
card, its button and `?` gone); the controls "as Apple does", then "minimalist, only icons": a frosted capsule of round
icons (Back, Go on / Fly again, Pause / Resume, Share at the end) with tooltips naming the key, page dots for the five
rests, the sound toggle a matching icon (`?ui=capsule` keeps Go on in words); in a move the bar, the dots and the sound
fade after 2.5 s with no pointer, touch or key ("as video players do"); a tap while loading must not skip a scene; no
flash of the bare page on load. The sound at Sunset and Blue hour: fine as is. Push `world`; "wait until session 5 to
push for coast".

**D86 · 2026-12-07 · (owner, s50 restart) The falls as before, the air rush kept, the cursor trail at Blue hour only.**
Shown s50's first run (`.superpowers/s50/show2/`, old top, new bottom): "Better - `?rest=3&s50=0`": R3's waterfall spray
and project lanterns stay as they were before s50 (the framed lanterns and softer spray removed with `?s50`). The air
rush by speed: "both sounded good so keep the air rush" (on every move, as built; `?rush` removed). Unasked, from his
ride: "in blue hour you can interact with water and create blue dots ... but the effect on mouse don't stop at blue
hour and continue to waterfall and sunrise": the night cursor (M8 Task 8, a glow and a dot trail at Blue hour to Before
dawn) now shows at Blue hour only, where the pointer stirs the sea. Push `world` on his word; /coast/ waits for
session 5 (D85).
Then, after riding the restart's build (Sunrise's sun, the rim trees, moves 3–4 without dark stretches, Night's
clouds): "better". The defaults stay (`?srsun`, `?srcg`, `?rimt`, `?bcn` only for A/B until session 5 removes them).

**D87 · 2026-12-07 · (owner, s51b) Ship it.** Shown nine old-top/new-bottom pairs of s51 (speed work, ~130 tuning
switches removed) against s50 and having ridden on the phone: "yes looks the same, feels smooth on phone - ship it".
`world` fast-forwarded to s51 and pushed; /coast/ redeployed. The first-visit wait (~44 s on this laptop) did not
block shipping. The D79/D80 plan (five sessions, s47–s51) is finished.
After the deploy the owner rode the live s51 build on his phone (his first check had been the old s48 one): "smooth".

**D88 · 2026-12-07 · (owner, s52) Is it really done? An audit, then preparation; nothing approved yet.** After the
ship: "Model says our work is done but is it really ... tear it apart as hard as you can ... use whatever resources
you need - internet, subagents, papers" (subagents allowed for this audit only; the rule against them for building and
judging stands). He then raised the land between the scenes himself ("the area that lives outside the scene but is
visible when the camera goes through it") and asked what else was left out. Last: prepare everything for the next
session "so it won't have to think itself". Result: `docs/handover/research/2026-12-07-s52-audit.md` and
`docs/superpowers/plans/2026-12-07-after-the-audit.md`. D79's "then ship and stop" is reopened by the owner's question;
what gets built is his to pick (the plan's Q1–Q8).

**D89 · 2026-12-07 · (owner, s52) The earlier decisions no longer bind; go outside the box; make it mean something.**
On the first preparation: "this works for just the next session, i want the findings ... to be so helpful that it helps
till the end and please forget about the rules i have imposed as decision - i give you permission to go outside the
box - let this work mean something and i mean something amazing and impactful with class." So: no earlier D-number
limits the direction (D79's on-rails four scenes and "then stop", D26's pace, D47/D48 on the water, D84's move times,
D86's cursor trail, D82 and the rest). What still holds, as working practice and not as design rules: his taste as the
baseline to beat (old-top/new-bottom), honest measuring and scoring, push and deploy on his word, care for his machine.
Proposed direction: `docs/superpowers/specs/2026-12-07-coast-north-star.md` ("you are the wind": the visitor steers a
low glide and the world answers; the night's hour in the visitor's hand at rests; the making shown; a floor of load,
picture and honesty). **Not yet approved:** Stage 0 builds a rough prototype for him to fly; his answer there decides.

**D90 · 2026-12-08 · (owner, s53) "Is this the piece?" Yes, with changes.** He flew Stage 0's wind prototype
(`?wind&wm=1,2`, moves 1 and 2) on the laptop: "sunset to blue hour was so long, the water below was good idea but
wasn't mending well with blue plankton - well planktons are the highlight, camera steering feels too fast/forced and
jerks back to the original path instantly, not sure about grass but sea wake was too much as i mentioned before with
blue hour". So the north star's "you are the wind" goes ahead (Stage 1 next), and its first work is his changes:
gentler steering with no snap back to the path, a shorter move 2, a much lighter sea wake that leaves Blue hour's
plankton the highlight, the grass answer made readable or dropped. Same day: the calm sun glints (P2) kept; licence
MIT for code, art and data all rights reserved; `world` pushed, /coast/ redeployed (coast-deploy db5fbe8), the
portfolio's `main` pushed (e412d4e), "Work in progress." removed from the coast repo's description. The phone ride
was not done (no phone on USB). Log: `docs/handover/sessions/2026-12-08-s53-stage-0.md`.

**D91 · 2026-12-09 · (s54, alone; the owner asleep and said "if you want to make a decision - do that yourself")
My calls, his to undo.** (1) Move 2 made shorter by a faster cruise over open water (0.6 × the rails' pace, 15-65 m/s),
not by re-routing: ~41 s; it costs 30 fps over the water on this laptop (the rails at speed cost the same). (2) The
grass answer does not read at 3-9 m on the low tier: the sheen was removed, the bend kept; Stage 2's corridor answers.
(3) At Blue hour the wake is plankton, not foam; elsewhere the wake is about a quarter of s53's. (4) A still pointer
keeps its offset; only a pointer leaving or a finger lifting eases home (~15 s). (5) One finger steers, two gust.
(6) Phase B: far parts compile after the loader; Go on waits up to 6 s for its next place, the arrow breathing.
(7) B5 as planned dropped (< 1 s); B3 for the sea reverted (unproven). Log:
`docs/handover/sessions/2026-12-09-s54-wind-round-and-load.md`.

**D92 · 2026-12-09 · (owner, s55) The wind's changes flown on the laptop and the phone: kept, with two of the owner's own.**
Laptop (`?wind&wm=1,2`): "steering feels better, yes the slow drift somewhat works" (later: "nah it's alright");
"distance from sunset to blue hour is too long"; "regarding the plankton i prefer the idea of it's interaction with
mouse, not it's just an aftereffect which isn't what i want"; the sea wake: "if the view then yes it's beautiful".
So: the plankton answers the pointer that steers (the wake sparks removed); move 2 at the faster cruise the owner picked from
three timed options ("c feels right": up to ~205 m/s over open water, ~26 s, was ~43 s); the wake kept as s54 made it.
Phone over USB: "everything felt good" (one finger steers, two gust, tilt, touch stirs the plankton). The `?wk`, `?wf`,
`?wl`, `?m2` hooks are out; the flown values are the source defaults. Load: Go on shows 0.9 s into the loader's exit
(a `?gx` prototype; the owner: "better"). The owner chose "fix the freeze now" for the hurried visitor's move-1 freezes; not fixed
this session (four fixes measured and dropped; carried). Log:
`docs/handover/sessions/2026-12-09-s55-wind-flown-and-load.md`.

**D93 · 2026-12-09 · (owner, s56) Work like a senior engineer; the freeze is the machine's saturation; Phase C begun.**
The owner asked whether the work is planned like a senior engineer's on a strong base: partly (no budgets, speed after
looks, patterns invented, base not paid down). His word: "update your working in docs so you always act in this pattern
and don't just say you are right and all, assess and do it", and "you can access the internet when you feel like it or
ask me to search and do as often as possible" → `docs/superpowers/specs/2026-12-09-technical-budget.md` (§1 the rule
for every task, §2 budgets with today's numbers, §3 root questions), read every session after the ritual. The move-1
freeze: traces and system counters show threads starved on a saturated 4-thread CPU (Defender on the fresh profile, the
status line's PowerShell, Chrome's own compiles), at different points per run; the shadow pre-build (26aac46) was kept
by the owner on a 3-run A/B that 5 more runs showed was noise (and its "0 shadow programs in moves" was my misread).
Open for the owner: revert 26aac46 (recommended), and the root lever (fewer shader variants / no live cascades on
low). Phase C: C1, C4 (part), C7 done; Biome 0 errors. The owner switched accounts mid-session and said to continue.
Log: `docs/handover/sessions/2026-12-09-s56-freeze-bar-and-phase-c.md`.

**D94 · 2026-12-09 · (owner, s57) The shadow pre-build reverted; live cascades only where the GPU has room; Phase C done
but C8's input split; Phase D keeps today's low picture.** Revert 26aac46: "Revert it". The root lever: "A now, B
later": live cascades off on Intel GPUs, decided at load (`liveShadowsFor`), with a shadow decal for the lanterns on
the sand ("Intel off + lantern blob"); move-1 frames > 100 ms median 9 → 0 and 11 → 1 over two batches (clearly
better), freezes and load likely better, not proven; material families (B) are their own stage later. The hurried
visitor's 6-10 s after Go on is the test driver on a saturated CPU, not the app (a press reaches the handler in
≤ 40 ms). Phase C: the spot glints were live in the flight; the owner: "Remove them". C2-C6 and C8's `build.ts` and
`reveal.ts` done with the look proof identical; `dist` 60 → 51 MB; main chunk 1,045 kB (+224 kB preloaded).
Phase D: "Keep (a), FSR1 in s58". The phone (Brave) keeps its live shadows and its frame rate; Brave hides the GPU
vendor everywhere, so the owner's Brave on this laptop keeps the cascades: "Second signal in s58". "continue and
finish all 12 and i will be present of D, Phone check at the end too"; at the close "update docs and push":
`world` = s57 pushed, /coast/ not redeployed. Log:
`docs/handover/sessions/2026-12-09-s57-shadows-phase-c.md`.

**D95 · 2026-12-09 · (owner, after s57) Everything stays in scope; heavy work first, then the small tasks.** Asked how
much is left (honest: Stage 0 done, Stage 1 ~60 %, Stage 2 ~15 %, Stages 3-5 not started, 1 of 8 finish checks met;
~11-12 planned sessions, 15-18 at the stages' track record), the owner: "we will still do everything but can we do
heavy tasks first and then that will leave us with smaller tasks". Order: (1) Stage B, material families (spec first,
his approval, one family at a time with the look proof); (2) Stage 2, the wind whole with the corridor and the land
between the rests (plan E); (3) Stage 3, the hour in hand; (4) Stage 1's rest re-measured (load ≤ 15 s, speed
checks). Then the small tasks: FSR1 (D), the Brave GPU rule, `input.ts`, plan G, Stage 4, the stranger test, Stage 5.
Accepted risks: the owner's Brave keeps the live cascades until the Brave rule lands; the low tier stays soft while
looks are judged (FSR1 can be pulled forward if that gets in the way).

**D96 · 2026-12-09 · (owner, s58) Stage B reordered by measurement: B1 → B2 → B3 (the noise) → B4; no land+rock
merge.** Measured before designing: land and rock were already one material each (6 of 78 programs, 4.6 s of 36-37 s
of cold compile on this laptop); the cost is a few noise-heavy shaders (three's MaterialX noise, inlined by the D3D
compiler: sea 6.6 s, aurora, lantern papers, rock, terrain, falls), two graphs compiled twice (a three r186
function-order quirk) and the post chain rebuilt at tier changes. Owner, shown the numbers: "Yes, this order". B1
(one WGSL text per graph, `render/prime.ts`): look proof identical, Go on about 3 s earlier at the median in two
5-run batches, freezes fewer, not proven. Then "Continue with B2": one RenderPipeline per post output, kept; a tier
change in a move no longer rebuilds (it cost one ~35-50 ms frame: small, said so). Push: "Not yet". B3 changes the
look: the patterns move, only their character stays; the owner judges each place and may keep today's noise where
it matters. Spec: `docs/superpowers/specs/2026-12-09-stage-b-shader-cost.md`. Log:
`docs/handover/sessions/2026-12-09-s58-stage-b-measured.md`.

**D97 · 2026-12-10 · (owner, s60) B3: the baked noise everywhere.** Shown the sea three ways (today, `l` lookup table,
`v` baked picture) with the seconds: "i would suggest V as all 3 look similar and it reduces the time the most". The
aurora (today over v, clip; the thinnest rays a little softer): "go with recommendation" (v). The lantern papers:
"go with v". Asked what all-v would give (~20 s less compile, Go on estimated 12-16 s): "go with v for all remaining
parts" (falls, rock, terrain; Midnight's cloud sea and peaks with them). A side agent's note relayed by the owner
(the sea alone read the picture straight, 16-cell period) was taken: every read is tilted, with gains to mx's
contrast; the approved straight sea had shown a speck grid. Then "do the load test again" once qBittorrent finished:
Go on median 20.9 → 16.2 s (5 pairs, new faster in all), world whole < 15 s, serial compile 38/32 → 15/16 s;
freezes no clear change. `?nz` removed. Push: not asked. Log: `docs/handover/sessions/2026-12-10-s60-b3-noise-done.md`. Viewed afterwards on the laptop (production build, WebGPU): "it felt good on laptop". Found
then, pre-existing (s59 too): on WebGL2 the near-field defocus pass does not compile (depth `.r` dropped) and the
screen stays dark: first item for s61. Then "push them": `s58`, `s59`, `s60` pushed as branches; `world` not moved, /coast/ not redeployed.

**D98 · 2026-12-10 · (owner, s61) WebGL2 fixed and shipped; CI green; JS guard 410 kB; r187 waits for r188; live
shadows WebGPU-only; B4 held until re-measured.** The WebGL2 dark screen (three r186 drops the `.x` of a depth read
with a level) fixed by reading without a level (ab0be6c); "push the latest build with all the updates": /coast/
redeployed (coast-deploy 03c94fe) and `world` fast-forwarded to s61; "check ci too": CI red on `world` since s57 for
stacked causes, fixed, green on 80043b0. Asked (s61): JS size guard: **"Keep 410 for good"** (407.7 kB gz, almost all
three.js); three r187: **"This session"**, then after r187's `compileAsync` race (three.js #35315, fixed in r188)
crashed the load: **"Stay on r186, wait for r188"**; B4: **"Hold until re-measured"**. A side note relayed by the
owner (WebGL2 always got the live cascades: no adapter info, vendor blank): measured 8-12 ms of GPU time a frame;
**"Baked only on WebGL2"** (2ac880f). The subagent's tests found the project lanterns' keyboard twins hidden by an old
test-flight CSS rule since s47 (fixed, 71a24de) and the cove over the draw budget on WebGL2 (to re-measure on
WebGPU). A second side note (the two fixes waited behind B4): **"Ship both now"**: `world` e445913 and /coast/
(coast-deploy 3152563) carry them without B4; CI green on e445913. Then, shown the re-measure (B4: −6 programs, no speed you would notice):
**"go ahead"**: `world` b9e91e7 (all of s61) and /coast/ coast-deploy bf5f143 (`index-G8TpHoZG.js`), live checked. Log:
`docs/handover/sessions/2026-12-10-s61-webgl-ci-b4.md`.

**D99 · 2026-12-10 · (owner, s61 late) Stages 1, 2 and 3 in parallel; both specs approved with every default; his
own tests in one batch at the end.** "cover 1 2 3 at the same time" (asked which: "Stages 1, 2, 3 in parallel"; how:
"3 lanes, specs first"). Two helpers wrote the specs (`docs/superpowers/specs/2026-12-10-stage2-wind-whole.md` on
`s62-wind`, `2026-12-10-stage3-hour-in-hand.md` on `s62-hour`); owner: "Approve both, all defaults": the wind on for
every visitor in all four moves (it was still behind `?wind`, move 1 only), Stage 2 split into 2a (the wind
everywhere, ~2 sessions) and 2b (the ground, ~3), the lantern ahead for everyone, plankton under the pointer in move 3,
a one-time hint, 73 programs accepted (+1, the GPU wake field); Stage 3: the hour bar plus the wheel, only hours he
calls fine (unbroken ranges, no drag under 3 hours), the project lanterns at every hour, stay ~6 min, the postcard
(to Stage 4 if Stage 3 runs long), the invisible place/hour split first. "to not make this tedious we will do it at
the end ... i meant the tests on laptop and phone": every look/feel choice waits behind a `?param` for one end batch
(`.superpowers/coord/END-TESTS-s62.md`). Lanes, ports, ownership and the browser lock:
`.superpowers/coord/BOARD-s62.md`; the main agent owns Stage 1 and every speed number and integrates.

**D100 · 2026-12-10 · (main agent, s61 late, from measurements; the owner may overturn) Stage 1's calls.** The early
compiles (`?early`, two levers) gave no gain on a quiet laptop (Go on median 17.46 vs 17.38 s, 5 pairs): reverted.
FSR 1 is not the low tier's default (56.8 vs 59.6 fps, p95 33 ms over the whole flight; the plan allowed ~2 fps); it
stays behind `?fsr` for the owner's look. The wind field draws every other frame by default (CPU 0.48 -> 0.22 ms
median, field unchanged; `?wf=1` for his A/B). `s61` carries the wind and is not shipped until 2b and his tests; on
"push the latest build", ask wind in or out. Move 3's draws (82 vs 75) are the owner's call: bigger terrain tiles
(phone cost at rests) or far tiles out of the mirror (hill reflections).

**D101 · 2026-12-11 · (owner, s63, Q&A on the phone) Back to the video: the s51 look plus the invisible fixes;
the north star's steering and the wind are out.** Shown his friend's RTX 5060 ride of the s51 build
(`reference/friend-laptop-2026-12-07/WhatsApp Video 2026-12-07 at 21.20.55.mp4`): "I liked this site as it was before we started; now it's
become a lot different and many things I don't like." Picked: the look of that video plus the fixes nobody sees (the
WebGL2 dark screen, the keyboard twins, the squash fix with an e2e test, the faster load); **no steering** beyond s51's
(the north star's "you are the wind", D88/D89, and Stage 2's wind, D99, reversed); **keep Stage 3** (the hour in
hand, its first part T2-T5 is in) and Stage 1's speed work, but **the aurora on live noise** ("live for aurora, baked
for the rest", from the live-vs-baked video pairs); **shadows by measured GPU speed, never by vendor** ("i have 11gen
i3 ... i5 or i7 or amd then it will be better"); fixes on top: move 3's barren land, the fireflies, the moon's path
(keep it), the inlet's stones ("add in all or remove": remove), the inlet's beach and green (all three: real sand,
sharper denser grass, a rocky shore), the arch's top ("if you can add something unique ... good, if not it's up to
you"). Trade-off: looks first everywhere. Reviews: before/after videos per fix for the phone. Ship: ask, then push.
Spec `docs/superpowers/specs/2026-12-11-s63-back-to-the-video-design.md` ("yes i approve, continue"); plan
`docs/superpowers/plans/2026-12-11-s63-back-to-the-video.md`.

**D102 · 2026-12-11 · (main agent, s63, from measurements; the owner may overturn) the calls inside D101.**
Live shadows where a 1.5 s WebGPU compute bench runs ≤ 5 ms (this laptop: 10-16 ms, baked); "strong GPU" ≤ 2 ms.
The moon: Night's disc kept at 140° (the sea road and the bake follow the key light), the s50 south curtains moved
clear of it instead; Midnight's drawn moon 145°/17°, its azimuth blended the short way (the swing on move 4). Move 3:
a burn from the plateau's high ground to the sea (not from the bowl: the land rises from the bowl's gap), woods,
boulders, heather, shown on that flight only. The inlet: far sand even (by distance, every hour; at the inlet only, 130-200 m from its centre, so no other beach changes), tussocks in the
turf (the colour map is 8 m a texel; plants are sub-pixel from the descent), a rock apron at the cliff toe; far stacks
deleted. The arch: the s51 scrub crest back, 0.7 as tall, with its own leaf cut so it reads at low (thrift and a lone
tree tried: unseen / merged). Speed, tier low, live vs s63: moves 1-3 the same within 1 fps; move 4 56.3 vs 57.7 fps,
p95 33 vs 17 ms, all from the aurora's live noise (aurora off: 57.8 / 17.2 ms), kept as D101 asks. The lantern errors
T0 brought (an eager resize under a compile) fixed by holding that resize while a part compiles. Open: the descent's
turf smear (not TAA, filtering, defocus or a blur pass).

**D103 · 2026-12-11 · (main agent, s64, from measurements; the owner may overturn) CI and Stage 3's second session.**
CI was red on the JS guard (411.5 kB gz over the owner's "keep 410 for good"): `?aa=smaa` removed, not the limit
raised (no tier used SMAA; its textures were ~37 kB), now 374.6 → 378.3 kB with the hour bar; `npm run size` joins the
gate. The hour bar is §4.3's option a with the wheel; options b (drag the world, look on two fingers or the right
button) and c (hold then drag, Shift + drag) built behind `?hd` for his phone round (first skipped as "all defaults",
then built: he picks feel by trying). Release `?hs` (default nearest), curve `?hc` (default soft, 0.6 linger). Ranges
provisional from the s62 sheet's marks (beach 0-3, cove 0-3, arch 0-4, falls 4-8, inlet none). An hour is offered once
its sky is decoded and its parts joined; the sky store keeps the range one decode at a time and never loads past it
mid-drag. The ease home runs whenever the flight leaves a rest, also under reduced motion (light, not motion); key
steps jump under reduced motion. The slider's label is "Time of day" (the spec's "Time of night" is wrong at the
beach). Measured: 71 programs at every rest through every hour; second sweeps clean but the cove's Dusk (~20 fps).

**D104 · 2026-12-11 · (owner, s64, on the phone over the LAN) The hour bar it is.** Shown `?hd=a|b|c` at the falls:
"this felt most natural - Hour bar (a) ... we can play with it's positioning though". Options b and c removed (the
world's look-around is s63's code again). Its place: `?hp=b` (a wide strip at the bottom edge, the controls lifted
14 px) and `?hp=c` (top centre over the sky) built beside today's (a, just above the controls); he picked a ("a, now
(just above the controls)"), `?hp` removed. Release and curve: "hs b and hc b feel right, keep defaults" (the nearest
named hour; the light lingers near each); `?hs`, `?hc` removed. "push the CI fix and s64": `world` fast-forwarded to 9effe5f (the CI fix only) and pushed; `s64` pushed
as a branch; /coast/ not redeployed.

**D105 · 2026-12-11 · (owner, s64, from hour sheet v3 on the phone) The ranges.** Sheet v3 shot from today's build
(`.superpowers/s64/hour-sheet-v3-r*.jpg`, marks `hour-marks-v3.md`; v2 predates s63). "your ranges, plankton ok,
sparkle ok": the beach Golden-Blue hour, the cove Golden-Blue hour, the arch Golden-Night, the falls Sunset-Sunrise
(Blue hour's plankton on the lagoon accepted), the inlet Before dawn-Sunrise (the sand's sparkle line accepted there).
Left out, for session 3's fixes: the beach's night aurora edge and shore line, the cove's day-green foliage at night,
the arch's deep-midnight moon blob, the falls' golden lanterns on glare, the inlet's night and deep midnight.

**D106 · 2026-12-11 · (main agent, s65, from measurements; the owner may overturn) The phone drag, the hours left out,
stay.** The phone's slow frames while dragging the hour were ours, not the GPU's: `--hour` restyled the whole page each
frame and two size reads forced style+layout passes; sizes now come from the resize observer/event and the tint goes on
the two subtrees that read it (falls: drag fps 46-53 → 55-59, p95 33 → 17 ms; press-time spikes no clear change). T12:
where the aurora comes only by the visitor's hand (beach, cove, inlet) it is Midnight's low curtains turned into the
view, never Night's overhead corona; the foam's key share follows the key's strength (0.7-1.7); the moon road lies under
the drawn moon; near crowns keep a fifth of the aurora's light only at those places (the flight keeps s50's lit crowns).
The falls' Golden stays out (a lantern daylight term for one hour). Ranges unchanged until the owner's word per cell.
Stay built as a dial mode with `?sp`/`?st` for his pick, untried in a browser. Log
`docs/handover/sessions/2026-12-11-s65-phone-drag-and-the-hours-left-out.md`.

**D107 · 2026-12-13 · (main agent, s66; the owner may overturn) Stay's waking tap, the postcard, steep ground.** While
stay has faded the controls, a tap only brings them back (no Go on, no lantern). The postcard is built as spec §4.10
(caption strip under the picture; the share sheet on touch, a download and the copied link on a laptop). A link's hour
opens with the hour bar. Steep ground reads its patch texture sideways everywhere (the inlet's streaks). **Owner, s66
("will do"): his yes to a T12 video is for the look only; an hour opens after the phone holds its speed there.** Log
`docs/handover/sessions/2026-12-13-s66-stay-postcard-and-the-streaks.md`.

**D108 · 2026-12-13 · (owner, s66, after the phone round) The hours open, stay as built.** The four T12 videos: "all yes";
the phone held about 60 fps at every new hour, so the beach, cove and arch offer Golden-Before dawn and the inlet
Night-Sunrise (the falls as before). Stay's pace and end: "go with your choice": 40 s an hour, the veil back to the start;
`?sp`, `?st`, `?fk` removed. Left as it is (main agent; the owner may overturn): on the phone the arch's picture goes softer
after Deep midnight and stays so for the visit, at 60 fps. Same log as D107, "The phone round".

**D109 · 2026-12-13 · (main agent, from the owner's recording; published on his yes, after a look through the live site: "all good") The sea in tiles; moor on the way into
the inlet.** One 16 km quad made the waterline jump on the phone; never draw the sea as a single quad. The land move 4 looks
over is moor with woods and boulders; plants only seen from afar use `farProto`. Log: s66's, "After shipping".
