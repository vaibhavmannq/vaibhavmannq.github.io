# s64: CI green again; Stage 3 session 2 (the hand on the hour)

2026-12-11, the owner away (Remote Control). Branch `s64` in `.claude\worktrees\s63`, from `s63` (dd42e0b = live
`world`). Spec `docs/superpowers/specs/2026-12-10-stage3-hour-in-hand.md` §9 session 2. Tools and outputs:
`.superpowers/s64/`. Decision: D103 (my calls). Executed inline (no subagents).

## Commits on `s64`

| commit | what |
|---|---|
| 9effe5f | CI: the JS guard was red (411.5 kB gz over 410; s63's fixes +3.7 kB). `?aa=smaa` removed: no tier used it and SMAANode's lookup textures were ~37 kB. Now 374.6 kB |
| 28ccbc8 | T6: the dial model, pure (`journey/hourDial.ts`), 16 unit tests |
| 048bd88 | T7-T8: the hour bar (`overlay/hourUi.ts`), the wheel, Shift + arrows; `?hd=b` and `?hd=c` on the world; readiness (sky store `keep`/`has`, parts `missingAt`) |
| b6b7524 | T11: the slider for assistive tech; words in `scenes.ts`; the hint names the gesture |
| 5cbd5d8 | a second press on the thumb started a text selection and the browser cancelled the drag; fixed |

## What a visitor gets

At a calm rest (camera still, line shown, `CAPTION_DELAY`), the page dots give way to a thin bar just above the
controls: a tick per named hour the place offers (its own brighter), a thumb lit by the hour (a crescent at night), the
hour's word over the thumb while it turns (the rest's line steps aside and up 22 px). Drag or tap the bar; the wheel or
a trackpad over the world (~260 px an hour, so ~3 notches); Shift + ← / → anywhere; on the focused bar ← → ↑ ↓,
Page Up/Down, Home, End. On release it settles on the nearest named hour (`?hs=b`) in ~0.6 s. Go on, Back, Fly again:
the hour eases home in ≤ 1 s as the flight leaves. Light between named hours lingers near each (`?hc=b`, soft curve).
Ranges (first provisional from sheet v2; then set by the owner from sheet v3, D105): beach 0-3, cove 0-3, arch 0-4,
falls 1-8, inlet 6-8. `?hr=all` offers every hour everywhere (review only).

## Proof

- Gate on `s64`: vitest 631/631, tsc, Biome 0 errors, `npm run build`, **`npm run size` 378.3 kB / 410** (now part of
  the gate: s63 never ran it and CI went red).
- Laptop (quiet Chrome, `?tier=low`, all after stage B): programs stay 71 at every rest through two full sweeps, also
  with `?hr=all` (budget 72): no drag compiles anything. Second sweeps: 0 frames > 50 ms at the beach, arch, falls,
  inlet (all hours); the cove has 4 frames of 50-51 ms around Dusk (its steady cost there, ~20 fps, not a hitch).
  Slow frames seen in early runs were the load's tail (the far wave), not the hour.
- Keyboard only at all five rests (`keys.mjs`): Tab from Go on lands on the bar, values settle ("Deep midnight at the
  falls"), Enter on the bar does not go on, Shift + → is said once in the live region, the slider's own keys are not
  said twice; the inlet shows no bar.
- `?hd=b`: a world drag turns the hour (2 hours across half the width), look-around off, a click still goes on.
  `?hd=c`: a plain drag looks, hold 0.5 s then drag turns the hour, Shift + drag at once. Mouse only.
- Clip sent to the phone: `.superpowers/s64/hour-bar-falls.mp4` (the falls, Night to Sunrise and back).

## Not checked

- **The phone** (not on USB): touch on the bar, `?hd=b` two-finger look, `?hd=c` long press, fps while dragging.
- NVDA itself (the ARIA was read back by script, not heard). TalkBack.
- A pixel look proof with no drag: not run. By construction the frame is unchanged (with the hour home `whenFor` is
  `whenOf`, and the sky hold list at a rest is the same list), but nothing measured it.
- e2e locally (CI runs it on push).
- Sky memory with the range kept: up to 6 skies (48 MiB) at the falls and arch, not measured on the phone.

## After the close (D104)

The owner tried `?hd` on his phone over the LAN: the bar (a) "felt most natural"; b and c removed. He wants to play
with its place: `?hp=b|c` built, he kept a (just above the controls), `?hp` removed. `world` = 9effe5f (the CI fix only), pushed; `s64` pushed as a branch.

Then hour sheet v3 from today's build (`.superpowers/s64/hour-sheet-v3-r*.jpg`, `sheet3.mjs`, marks
`hour-marks-v3.md`) and the owner's ranges (D105): beach 0-3, cove 0-3, arch 0-4, falls 1-8, inlet 6-8 (now has a bar).
Checked live by keyboard at the falls and inlet.

## Open (carry)

- T10's rest: `?hs`/`?hc` kept at their defaults by the owner (D104), params out; still the phone fps. Also his word on
  the ranges (look at sheet v2 at full size; s63 changed the arch, inlet and move 3 after it, so a sheet v3 at the
  changed rests may be needed first).
- Session 3 (T12-T16): the fixable cells, stay, postcard, gate, close.
- From s63: the inlet descent's turf smear; the phone unmeasured.
- Nits seen: at the falls at Night the thumb's word sits over the near lantern; the project lanterns by day still read
  as orange boxes (sheet v2 fault 6).
