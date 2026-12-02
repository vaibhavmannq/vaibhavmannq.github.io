# The whole world against the AAA bar (D70): every element, its flaws, its fix, the order

> **Bounded by D72 (s44, 2026-12-02): three sessions, then ship.** s45 owner reviews the switches and keeps or drops
> them, then grass and flowers at Golden and Sunset; s46 the one weakest frame the owner names; s47 speed, push, done.
> This audit is now a record, not a to-do list.

Written s44 (2026-12-02) after the owner: "i said world but you are still fixated on just clouds, i want every little
aspect and detail to be 100%". Judged at 1920 × 1080 full size from `.superpowers/w100/s44/v5/` (all nine stops, high,
`?sky=vol`) and the crops `aud-*.png`, against The Witcher 3 / Black Myth: Wukong and real photography. Brutal; the
% is "of the AAA bar", not of the render. Methods from those games may be used, never their assets.

Machines (D71): it must look good on this laptop, and even better on stronger ones (an RTX 5060-class desktop with
32 GB RAM, the owner's friend, is the top). Every upgrade scales: a good base the laptop draws well, more of it on top. Honest limit: Wukong's look rests on
film-quality scanned meshes (Nanite) and ray-traced bounce light (Lumen); WebGPU has neither, but on a 5060 it has
compute shaders, many shadow cascades, full-resolution volumetrics, dense scanned-texture detail and heavy screen-space
light (GTAO, SSGI). I will aim for the closest a browser on that machine can draw and say where the gap stays.

## Every element (place-independent; each lifts all nine places)

| # | Element | Now | What a player of those games would notice first | The fix |
|---|---|---|---|---|
| 1 | **Light and shadow** | 35 | No contact darkening where things meet the ground; shaded sides one flat tone; no soft coloured bounce; land under trees not shadowed | Real-time key shadows on everything (high), GTAO (screen-space ambient occlusion), a bounce term from the ground colour, rim/back light on foliage edges |
| 2 | **Grade and post** | 40 | Golden and Sunset one orange wash (every hue pulled to amber), so flowers, grass and sand read the same | Per-hour grades rebuilt to keep hue and value range (filmic tone curve, split toning not a tint), mild lens: bloom on hot spots only, subtle vignette, depth of field only where the eye rests |
| 3 | **Ground: sand, beach, pebbles** | 25 | The sand is a smooth brown gradient; pebbles black beads; no wet band, no ripple marks, no footprints of the tide | Scanned CC0 sand/shingle textures, triplanar with detail normals at three scales; a wet dark glossy band at the swash; ripple marks; pebbles as real shaded stones of mixed size and colour, half sunk |
| 4 | **Rock: cliffs, stacks, arch, boulders** | 30 | Low-poly faces with stretched texture; blocky silhouettes up close; no strata, cracks, lichen, wet foot | Scanned rock textures triplanar, strata and crack detail normals, lichen/moss by slope and facing, wet dark foot by the tide, broken silhouettes (displaced edges) |
| 5 | **Grass** | 35 | Flat ribbons, one colour, no tip translucency, no variation, no clumping | Blades with curvature and width taper, colour variation by clump and age (green/straw/seed heads), translucency toward the sun, AO at the root, wind gusts as waves |
| 6 | **Flowers** | 30 | Flat pink/red sprites without form; one size; read as confetti | Real flower shapes (petals and stems, 3–4 species), sizes and heights mixed, clustered in drifts, lit with translucency |
| 7 | **Trees and shrubs** | 35 | Foliage blobs of one dark tone; trunks plain; no light through the canopy | Leaf cards with translucency and sky-lit edges, branch detail, bark texture, a darker interior and lit outer shell, wind sway by part |
| 8 | **Shore and surf** | 30 | The water meets land as a soft smudge; no foam line, no swash running up and back | Foam line and lace from the shore distance, swash animation, wet sand reflecting the sky, spray at rocks |
| 9 | **Sea** | 55 | Mirror good; glints are white decals; no swell shape at distance; colour flat in depth | Waves of several scales (Gerstner/FFT), glints as many sharp sparkles on a road, depth colour and shallow see-through near shore (D48: owner's call, shown behind a switch) |
| 10 | **Atmosphere** | 35 | Distance is one haze colour; no layers, no valley mist, rays painted | Physical aerial perspective (one atmosphere for sky, clouds, distance), height-fog layers in valleys and over the sea, volumetric fog with real shafts from cloud gaps and through trees |
| 11 | **Sky colour** | 55 | Painted gradients sometimes flat | The same physical atmosphere, tinted per hour so the loved colours stay |
| 12 | **Clouds** | 45 | Begun s44: low bank, high sheet, sunlight through air; shapes and cover still off | Finish per hour (s44 log Next) |
| 13 | **Sun, moon, stars, aurora** | 65 | Good; the sun disc and bloom over-strong at Golden | Tune with the grade |
| 14 | **Terrain far and mid** | 30 | Smooth bare hills; the moor a flat dark plain; Midnight's ridge a box | Scanned grass/heath/rock blend by slope, far detail (rocks, gullies), the ridge with real faces |
| 15 | **Waterfall, lagoon, cave** | 45 | Falls a striped sheet; mist puffs; cave walls flat | Falls with layered sheets, spray particles, wet rock; cave with scanned rock, drips, light |
| 16 | **Lanterns and props** | 40 | Golden's lantern a box with text-like stripes | Paper with fibres and folds, warm light through it, its glow on the sand |
| 17 | **Life** | 45 | Fireflies and plankton good; few birds, no insects, no fish | Gulls by day, moths and fireflies by night, a fish jumping, a crab on the sand |
| 18 | **Particles and wind** | 45 | Some motes; grass sways uniformly | Dust in light shafts, pollen, drifting leaves, spray; wind as travelling gusts across grass, trees, water |
| 19 | **Rides (camera)** | 55 | Dead stretches, V → VI over a box | After the world work (plan C) |
| 20 | **Sound** | 55 | Beds per hour | Spot sounds (gulls, surf on rock, wind in grass, falls), later |

## Order (what shows most, in most places, first)
1. **Light and shadow + grade** (1, 2): every pixel of every place.
2. **Ground and rock materials** (3, 4, 14): every foreground and every cliff.
3. **Plants** (5, 6, 7): every cove and meadow place.
4. **Shore and sea** (8, 9): every coast place (water as the owner's call, D48).
5. **Atmosphere and sky** (10, 11, 12, 13): depth everywhere.
6. **Set pieces, life, particles, wind** (15–18).
7. **Rides and sound** (19, 20).
Each item: built behind a switch, before/after at all nine stops at full size, my % vs the AAA bar, then shown running.
