# s64: CI green again; Stage 3 session 2 (the hour bar, settled by the owner)

2026-12-11, the owner on the phone (Remote Control, and the dev server over the LAN). Branch `s64` in
`.claude\worktrees\s63`, from `s63` (dd42e0b). Spec `docs/superpowers/specs/2026-12-10-stage3-hour-in-hand.md` §9
session 2. Tools and outputs: `.superpowers/s64/`. Decisions: D103 (my calls), D104 and D105 (owner). Executed inline
(no subagents).

**State at the close:** `world` = 9effe5f (the CI fix only), pushed, CI green (check + e2e); `s64` = 54c2a66 + this
close, pushed as a branch; /coast/ not redeployed (still s63). The hour bar is on `s64` only.

## Commits on `s64`

| commit | what |
|---|---|
| 9effe5f | CI: the JS guard was red (411.5 kB gz over the owner's 410; s63's fixes +3.7 kB). `?aa=smaa` removed (no tier used it; SMAANode's lookup textures ~37 kB). 374.6 kB. **On `world`** |
| 28ccbc8 | T6: the hour dial, pure (`journey/hourDial.ts`) |
| 048bd88 | T7-T8: the hour bar (`overlay/hourUi.ts`), wheel, Shift + arrows, readiness (sky store `keep`/`has`, `missingAt`), `?hd=b|c` |
| b6b7524 | T11: the slider for assistive tech; the words in `scenes.ts` |
| 5cbd5d8 | a second press on the thumb started a text selection; the browser cancelled the drag. Fixed |
| e8a58c8 | docs: log, D103, HANDOVER |
| 1757bf9, 77dff59, 38dab12 | D104: the bar won (`?hd=b|c` out), its place kept (`?hp` tried, out), release and curve kept (`?hs`, `?hc` out) |
| 16a5c25 | D105: the owner's ranges from hour sheet v3; the inlet gets a bar |
| 54c2a66 | docs |

## What a visitor gets (on `s64`)

At a calm rest (camera still, the line shown, `CAPTION_DELAY`) the page dots give way to a thin bar just above the
controls: a tick per named hour the place offers (its own brighter), a thumb lit by the hour (a crescent at night), the
hour's word over the thumb while it turns (the rest's line steps aside, and up 22 px while the bar shows). Drag or tap
the bar; the wheel or a trackpad over the world (260 px an hour, ~3 notches); Shift + ← / → anywhere at a rest; on the
focused bar ← → ↑ ↓, Page Up/Down, Home, End. On release the hour settles on the nearest named hour in ~0.6 s; the light
lingers near each named hour (`softHour`, linger 0.6). Go on, Back, Fly again: the hour eases home in ≤ 1 s as the
flight leaves. Rest 0's hint: "… drag to look around · scroll to turn the hour" (phone: "slide the bar to turn the
hour"). `?hr=all` offers every hour everywhere (review and sheet tools only; the one prototype switch left).

Ranges (D105): beach Golden-Blue hour (0-3), cove Golden-Blue hour (0-3), arch Golden-Night (0-4), falls Sunset-Sunrise
(1-8), inlet Before dawn-Sunrise (6-8).

## Proof

- Gate at the close: vitest 627/627, tsc, Biome 0 errors, `npm run build`, **`npm run size` 377.7 kB / 410** (size is
  in the gate from now: s63 never ran it and CI went red).
- CI on `world` 9effe5f: green, both jobs (run 48822301055).
- Laptop (quiet Chrome, `?tier=low`, after stage B): programs stay 71 at every rest through two full sweeps, also with
  `?hr=all` (budget 72): no drag compiles anything. Second sweeps: 0 frames > 50 ms at the beach, arch, falls, inlet;
  the cove has 4 frames of 50-51 ms around Dusk (its steady cost there, ~20 fps, not a hitch). Slow frames in early
  runs were the load's tail (the far wave), not the hour (`hourcensus.mjs`, `prof.mjs`).
- Keyboard only at all five rests (`keys.mjs`): Tab reaches the bar after the controls (two Tabs at the last rest,
  Share is between), values settle ("Deep midnight at the falls"), Enter on the bar does not go on, Shift + → is said
  once in the live region, the slider's own keys are not said twice. Rechecked at the falls and the inlet after D105.
- Clip sent to the phone: `.superpowers/s64/hour-bar-falls.mp4`. Hour sheet v3: `.superpowers/s64/hour-sheet-v3-r*.jpg`
  (one per place), `hour-sheet-v3.jpg` (overview), marks `hour-marks-v3.md`, tool `sheet3.mjs` + `sheet3.py`.
- The owner tried `?hd`, `?hp`, `?hs`, `?hc` on his phone over the LAN (WebGL2 there, not WebGPU) and picked (D104).

## Not checked

- **Phone fps while dragging** (the phone was never on USB; his LAN tries were WebGL2). Sky memory with the range kept
  (up to 6 skies, 48 MiB at the falls) not measured on the phone.
- NVDA and TalkBack themselves (the ARIA was read back by script, not heard).
- A pixel look proof with no drag. By construction the frame is unchanged (with the hour home `whenFor` is `whenOf`;
  the sky hold list at a rest is the same list), but nothing measured it.
- e2e locally for `s64` (CI ran it for `world` 9effe5f only; `s64` runs it when it reaches `world`).

## Open (carry to s65)

- Phone round on USB: fps while dragging at each rest (§7 budgets), sky memory, TalkBack.
- Session 3 (T12-T16): the hours left out (D105: the beach's night aurora edge and shore line, the cove's day-green
  foliage at night, the arch's deep-midnight moon blob, the falls' golden lanterns on glare, the inlet's night and deep
  midnight); each fix may open a range, the owner's word per cell. Then stay, postcard, gate, close.
- From s63: the inlet descent's turf smear.
- Nits: at the falls at Night the thumb's word sits over the near lantern; the project lanterns by day read as orange
  boxes; the beach at Sunrise shows no sun (reads as first light).
- `hourDial.ts` keeps `stay` and `flick` releases (tested, unused by the bar since D104); drop them if stay (T13) does
  not need them.
