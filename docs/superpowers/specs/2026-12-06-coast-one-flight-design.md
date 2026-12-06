# Coast, one flight: design spec

**Date:** 2026-12-06 · **Status:** draft for the owner's approval · **Decision:** D77 (idea approved after two test flights)

## 1. What Coast is for, and what it should do to a person

Coast is **a thing to share first, then proof of skill** (D77). Someone opens a link a friend sent. In the first second
they see something beautiful. Within three seconds they are moving. For the next two to three minutes they are carried
through one evening, from golden hour to sunrise, low over grass and water, through cloud, past an arch, under an
aurora, along a ridge above a sea of cloud, down to a beach at first light. At the end they want to send it to someone.

The reels the owner shared (alex_uspk) are the reference for *how it moves*: a drone that is always moving, low, close
to things, banking into turns, diving off edges, bursting through cloud. Not a slideshow of nine places.

What the two test flights proved (2026-12-06):

| Test | What it showed | Owner |
|---|---|---|
| `?flight=1` meadow → headland → dive → lanterns → cloud, 26 s | The idea works where the world is dense: something passes close every 2–4 s. The dive and the bank feel right. | "the idea is amazing" |
| `?flight=sea` lanterns → 1.4 km open sea → through the arch, 66 s | 30 s of near-identical frames: the arch a dot on the horizon. The last 20 s (the arch growing, threading its opening) were the best frames of both tests. The moving sea worked. | "ripples and reflection were good but the journey itself felt long" |

**The rule this gives:** never more than about **5 seconds without something passing near the camera** (rock, tree,
lantern, cloud, bird, the ground itself). Long distances are crossed **through cloud**, never across empty sea.

## 2. The experience, second by second

Total about **2 min 40 s** at full speed (hold to slow stretches it). Times are approximate and set in tuning.

| # | Time | Hour (light) | What happens | What passes near |
|---|---|---|---|---|
| 1 | 0:00 | Golden | The first frame is Golden's composition, alive (grass moving, the sea glittering). One word on screen: **Fly**. | — |
| 2 | 0:00–0:20 | Golden → Sunset | Low along the beach (~1 m), up the slope, over the clifftop meadow into the sun. | sand, surf, grass, flowers |
| 3 | 0:20–0:35 | Sunset → Dusk | Along the headland's north edge at treetop height, the grove close on the left, the golden sea on the right. | trees, cliff edge |
| 4 | 0:35–0:50 | Dusk | Off the north-west corner: the **dive**, bank onto the lantern ribbon at 2–3 m. | lanterns, ripples |
| 5 | 0:50–1:00 | Dusk → Blue hour | **Cloud pass 1**: climb off the lantern line into cloud; ~1.1 km inside cloud; break out low ~300 m from the arch. | cloud |
| 6 | 1:00–1:15 | Blue hour | The arch and stacks grow ahead over the flats; **through the arch's opening**; out over the flats. | stacks, the arch, flats |
| 7 | 1:15–1:30 | Blue hour → Night | **Cloud pass 2**: up into cloud, ~2 km south inside it, out above the lagoon as night falls. | cloud |
| 8 | 1:30–1:45 | Night | Down into the crater: over the rim trees, along the falls, low over the lagoon under the aurora. | rim trees, falls, lagoon |
| 9 | 1:45–2:00 | Night → Deep midnight | Out of the crater and up; **cloud pass 3** climbs through the deck and breaks out *above* it: the ridge and the sea of cloud under the moon. | cloud, then the ridge |
| 10 | 2:00–2:15 | Deep midnight → Before dawn | Along the ridge crest above the deck, then **down through the deck** (cloud pass 4) as the sky starts to pale. | ridge rocks, cloud |
| 11 | 2:15–2:30 | First light | Out of the cloud low over the sea, onto the far end of the beach at 1 m. | surf, sand |
| 12 | 2:30–2:40 | Sunrise | Up the rise as the sun clears the horizon; slow, a long climb into the light. | grass, then sky |
| 13 | 2:40 | — | The **end card** (section 5). | — |

The **cave is removed** (D77). Before dawn stays as an hour in the light (during 10); it no longer has a place.

**Hours turn continuously** with position along the flight, as they do today across the rides. A cloud pass is where
the biggest light change can hide: the visitor enters cloud in one hour and leaves it in the next.

## 3. How it moves (the camera)

From the test flight's camera (src/journey/testFlight.ts), made production-grade:

- **Carried, not scrolled.** Time moves the camera; scroll does nothing. Lenis, the rail, the place labels, Next,
  look-around drag, spots and walks, the stills at stops and the touch snap all go.
- **Path:** a spline through authored keys in coast coordinates, each with height above ground (or a floor above sea
  level), speed, and the journey position that sets the light. Height follows the ground through a smoothed table
  (the highest of three points across the path, smoothed over ~8 m, never closer than 0.45 m).
- **Speed:** set per key. Near things 8–22 m/s (feels fast at 1–3 m). Inside cloud as fast as the pass needs
  (100–250 m/s; speed is unreadable in cloud, only the wisps rushing past show it). Eased at launch (~2 s).
- **Gaze:** looks a little ahead along the path (further the faster), smoothed like a chase camera; pitch follows climbs
  and dives, held between −28° and +32°.
- **Bank:** rolls into turns like a coordinated turn (atan(v·ω/g)), softened ×0.5, capped at ±15°.
- **Lens:** 18 mm, widening ~2.5 mm at top speed.
- **Steer:** pointer (desktop), phone tilt, or a finger held on the screen moves the camera up to ~3 m sideways and
  ~1.2 m up or down, and adds a little bank. Never into the ground.
- **Hold to slow:** mouse button, a finger held, or Space: a quarter speed while held.
- **Pause:** a pause button (and P, or Esc) stops the flight; the world keeps living around a still camera.

## 4. Cloud passes

The device that removes the empty crossings and hides every swap of the world's parts.

- **What it looks like:** the camera climbs; wisps start passing (near cloud cards, our own, D58); then the fog thickens
  to near white with soft brighter and darker billows rushing past for 3–6 s; then it thins, and the next place is
  revealed below or ahead. Never the CSS white veil of the test (that is a stand-in).
- **How:** a fog density ramp along the pass (scene fog, so the world dims into it), plus 40–80 camera-facing cloud cards
  placed along the pass's path in a loose tunnel (sizes 20–80 m, the hour's light on them), streaming past. The sky and
  the sun's glow carry through the fog, so it brightens toward the sun.
- **What it hides:** inside a pass, the next place's parts finish loading and compiling, the previous place's are
  dropped, and the light changes the most. A first-time visitor's hitches (today's 16–29 fps first seconds) move inside
  the cloud too, where a dropped frame barely shows.
- Four passes: Dusk → Blue hour, Blue hour → Night, Night → Midnight (break out above the deck), Midnight → First light
  (down through the deck).

**Why cloud passes and not moving the places closer.** I suggested re-laying out the map after the open-water test. On
reflection the owner's own pick, cloud passes, does the same job far cheaper: moving places means regenerating the
terrain, the bakes and every placement (several sessions, and risk to everything already approved). Cloud passes
shorten no distance but make the time between places short and full. If a pass feels like a trick when ridden, moving
places is the fallback, decided then.

## 5. Start, end, and sharing

- **Loading:** the existing loading screen (L13), then the first frame (Golden, alive) with **Fly**. No text but the
  name **Coast** and Fly. Pressing Fly also turns sound on (it is the first gesture).
- **End card** over the sunrise as the camera rests: **Coast** · one line ("One evening on a coast that doesn't exist,
  drawn live in your browser") · **Fly again** · **Share** (the Web Share API; copy link where missing) · "Made by Vaibhav
  Mann" linking to the moonlit portfolio.
- **One name:** Coast. The title, the loader's "Where the Light Goes" and the meta description all become Coast.
- **Share tags:** og:title, og:description, og:image (a 1200×630 still of the arch pass), twitter:card. Today there are
  none, so a shared link shows nothing.
- No About/Projects/Contact in the world (D74 stands: moonlit is the portfolio).

## 6. Motion comfort and accessibility

- **Reduce motion** (the system setting): the camera never flies. Coast shows the places as today's reduced-motion
  mode does: each place's composition held, cross-fading to the next, the light turning. A small "Fly anyway" offers the
  flight. Without the setting, a small "Calm" button on the first screen gives the same calm version.
- **Pause** everywhere, always reachable (section 3).
- Keyboard: Space hold to slow, P/Esc pause, Enter starts or restarts. Buttons are real buttons with labels.
- Bank and dive limits (±15° roll, −28° pitch) stay; no camera shake, no flashes.

## 7. The world: what changes

| Part | Change |
|---|---|
| Sea | The wind sea of short waves (`?sea=waves`) becomes the default, scaled by each hour's chop. |
| Cave | Removed: the stop, its parts (cave, cave floor, fungi, lure), its sound, its ride. Before dawn stays an hour. |
| Near plants | Flowers looked crude passing at 1 m: the flight stays ≥2 m over flower beds, ≥1 m over grass, or their near detail is raised where the path insists. |
| Places | Each place gets its low pass composed for the camera going *through* it, not a still from one point: clearances checked against every mesh (trees, rocks, the arch, stacks, rim). |
| Sets and streaming | Parts load by position along the flight, the next place's ahead of time, and swap inside cloud passes. |
| Lanterns | Lit when the flight reaches them (no lighting wave needed). |
| Sound | The hours' sound beds follow the flight; a soft wind rush that rises with speed, muffled inside cloud. |
| Old journey | The scroll journey and its UI are deleted when the flight is approved (D73: a rejected path is dropped, not switched). |

## 8. Technical design

- **`src/journey/flight.ts`** (from testFlight.ts): keys → table (built once the ground loads), the flight clock
  (start, pause, hold, end), pose with roll, steering. Pure where it can be, unit-tested.
- **`src/journey/flightPath.ts`**: the authored keys for the whole flight, in segments with names (beach, meadow,
  headland, dive, pass1, arch, pass2, lagoon, pass3, ridge, pass4, beach2, rise).
- **Journey position:** each key's `at` maps to today's track position, so the light, sky, sets and sound keep working
  through `frameAt` unchanged at first. Later, once the stops are gone from the code, the track becomes a plain 0..1
  of the flight.
- **`src/world/cloudPass.ts`**: fog ramp + card tunnel per pass; tells the streamer when a pass starts and ends.
- **Clearance check** (`tools/flight-clearance.mjs`, run in tests): samples the path every 0.5 m against the
  heights and every mesh's bounding data (grove instances, arch, stacks, cliffs, crags, bowl rim, ridge) and fails on
  any point closer than 1.5 m (0.45 m over open ground).
- **Dead-stretch check** (`tools/dead-stretch.mjs`): records the flight off-screen, and flags any window over 5 s where
  frames 1 s apart barely differ. This turns the "never more than 5 s without something passing" rule into a test.
- **Boot:** `?flight=` test switches go; the flight is the page. `app.override` stays as the hook that drives the world.
- **Kept:** the governor and tiers, the loading screen, the sky and light, every place's parts, the moving sea.

## 9. Speed targets

Measured on the test flights: phone (OnePlus, WebGPU) 57–58 fps across both; laptop (Intel UHD) 45–62, dropping to
16–29 for the first 3–4 s and ~28 near the arch.

- Phone: ≥55 fps median across the flight, no frame over 50 ms outside cloud passes.
- Laptop: ≥45 fps median, no frame over 50 ms outside cloud passes; the first seconds no worse than 40 fps (compile
  before Fly is offered).
- Strong GPUs: every upgrade on (D71).
- Speed is judged on the whole flight, old vs new back to back (D76).

## 10. Phases and sessions

| Phase | What | Sessions |
|---|---|---|
| F1 | Flight engine (flight.ts), the whole path through every place without cloud yet (straight low crossings as placeholders), clearance check, old journey UI hidden. Owner rides the full route. | 2 |
| F2 | Cloud passes: fog + card tunnel, the four passes, streaming and swaps inside them, dead-stretch check. Owner rides. | 2 |
| F3 | Each place's low pass composed and checked at full size (beach, meadow, headland, dive, arch, lagoon, ridge, beach 2, rise); cave removed; near plants. | 2 |
| F4 | Sea and sound: waves default and tuned per hour, wind rush, beds along the flight. | 1 |
| F5 | Start, end card, share tags, name, pause, reduced-motion calm mode, keyboard. | 1 |
| F6 | Speed on laptop and phone, first-visit hitches, delete the old journey, push. | 1–2 |
|  | **Total** | **9–10** |

Each phase ends with the owner riding it on laptop and phone. Two review rounds per item, then the better is kept
(D75's bound).

## 11. My calls (change any)

1. **Cloud passes instead of moving places** (section 4), with moving places as the fallback.
2. **About 2 min 40 s**, not 30–60 s like a reel: the evening needs its hours; nothing in it should feel long.
3. **The hour name** fades in small for ~2 s when each hour begins ("Blue hour"), nothing else on screen while flying.
4. **No scroll control at all.** Hold to slow and pause are the only time controls.
5. **Fly is pressed, not automatic:** it unlocks sound and asks before moving anyone's view.
6. **The old scroll journey is deleted** once the flight is approved, not kept behind a switch.
7. **Sharing a moment** (a link that starts mid-flight) is left out for now.

## 12. Not in this spec

A reel or video; new places; volumetric clouds for the passes (`?sky=vol` stays an experiment); a free-flight mode;
mobile app packaging.
