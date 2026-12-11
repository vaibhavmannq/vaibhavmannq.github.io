# s63: back to the video (the s51 look, the invisible fixes, six fixes on top)

2026-12-11, the owner on the phone (Remote Control). Branch `s63` in `.claude\worktrees\s63`, from `s61`'s line
(base 9b07da7; live `world` = de07991). Spec `docs/superpowers/specs/2026-12-11-s63-back-to-the-video-design.md`,
plan `docs/superpowers/plans/2026-12-11-s63-back-to-the-video.md`, ledger
`.superpowers/sdd/2026-12-11-s63-back-to-the-video/progress.md` (every ruling). Tools and outputs: `.superpowers/s63/`
(`NOTES.md`). Decisions: D101 (owner), D102 (my calls). Executed inline (no subagents, owner rule).

## Commits on `s63`

| commit | what |
|---|---|
| 70f7543 | T0: the squash can never return; e2e `tests/e2e/aspect.spec.ts` |
| 96891cf | T1: the wind out; the ride plays itself at the s51 pace |
| 666f146 | T2: the aurora on live MaterialX noise (the rest stays baked) |
| af7ba2c | T3: live shadows by a measured GPU bench (≤ 5 ms), never by vendor |
| 541f602 | T4: the moon back, on a slow path clear of the aurora |
| 8e4a6db, b06e4a2 | T5: fireflies small, spread, blinking, seen |
| 78e485d | T6: move 3's land: a burn to the sea, woods, boulders, heather; the boxy clumps gone |
| cf0003a | T7: the inlet: far stacks gone, sand with a wet band and wrack, tussocks, a rock apron |
| caae800 | T8: the arch's s51 scrub crest back (wind-clipped), readable at low |
| 2aea2b0 | T9: Golden's lantern without pipeline errors (T0's eager resize waits for compiles); the build passes again |
| b283adf | T9: the new sand at the inlet only |

## Proof

- Videos (old/video top, new bottom), sent to the phone: `.superpowers/s63/out/move1-4-video-vs-s63.mp4` (T1),
  `moon-move3.mp4`, `moon-move4.mp4` (T4), `fireflies-falls.mp4` (T5), `move3-land.mp4` (T6), `move2-arch.mp4` (T8),
  `move4-inlet.mp4` (T7).
- Ride timings unchanged: moves 14.27 / 25.13 / 25.53 / 15.97 s (the friend's recording runs 20-30 % fast).
- D47: 21 places, live de07991 vs s63 (`.superpowers/s63/d47pair/`): differences only where meant (the s51 path's
  framing, the arch crest, the moon clear of the aurora); Night shows two project lanterns, as in the owner's video;
  0 page errors on both.
- Speed, tier low, real time, one page at a time (`.superpowers/s63/movefps1.mjs`), live de07991 vs s63, fps / p95:

  | move | live | s63 | note |
  |---|---|---|---|
  | 1 | 51.0, 51.8 / 33.5 ms | 50.6, 50.2 / 33.4 ms | about the same |
  | 2 | 56.0, 56.2 / 33.3 ms | 55.6, 55.3 / 33.3 ms | about the same |
  | 3 | 52.0, 54.9 / 33.4 ms | 55.1, 55.0 / 33.3 ms | about the same or better |
  | 4 | 57.7, 57.8 / 17.2 ms | 56.3, 56.3 / 33.3 ms | worse: the aurora's live noise (T2, owner's call); aurora off: 57.8 / 17.2 ms |

  No frame over 50 ms anywhere; 0 console errors on s63 after the lantern fix. Move 4's cost: about 1 in 20 frames
  takes two screen refreshes instead of one while the aurora is up (the owner chose live noise from the video pairs;
  baked noise for it is one switch away if he wants the smoothness back).
- Gate: vitest 90 files / 604 tests; tsc; Biome 0 errors; `npm run build` passes; aspect e2e passes.

## Found and fixed late

- **`npm run build` failed since T1**: the wind's bake tool (`tools/journey/bake_clear_report.test.ts`) imported the
  deleted `src/journey/clear.ts`, and my gate ran only `tsc -p .` (not `tsconfig.node.json`). Tool deleted. Gate now
  includes `npm run build`.
- **Lantern pipeline errors** (one per load; live had none): bisected to T0's eager scene-pass resize, which rebuilt
  the target under the lantern's compile at boot. The resize now waits while any part compiles.

## Shipped

Owner, at the end: aurora "Keep live"; ship "Push and redeploy". `world` fast-forwarded to s63 (de07991..dce1f40) and
pushed; /coast/ redeployed (coast-deploy 45a6410, `index-Ckhi0crL.js`, live after ~90 s). Checked: the live site loads
to Go on with 0 console errors on WebGPU and on `?webgl`. Not checked live: the ride past Golden (live https stills
come back blank past Golden), the phone.

## Open (carry)

- The inlet descent's turf still smears along the fall line (not TAA, filtering, defocus or a blur pass).
- Stage 3 T6-T16 (the hour bar, gestures, ranges, postcard) need about three sessions and the owner's phone rounds;
  not in this push (owner told).
- The phone is not measured (not plugged in).
- `wt-head` is at de07991 (live), not where it was.
