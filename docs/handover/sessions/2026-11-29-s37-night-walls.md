# Session s37 · 2026-11-29 · V · Night: the walls as layered stone

Opus 5.5, main account, inline on `world` (main checkout), no subagents (D63). Plan:
`docs/superpowers/plans/2026-11-29-phase3-finish.md` §3 Night. Ledger R276. Working files `.superpowers/w100/s37/`
(`shots.mjs`, `ride.mjs`, `iso.sh`, `sweepab.sh`, `abstop.sh` (stops × builds × queries, alternating, best of N),
`cdp-eval.mjs`, `cdp-blank.mjs` (the phone's tab to about:blank to cool), `shellstat.ts`). Before build: `../wt-head` at
eb68bdc on :4187.

## Done
1. **Walls rebuilt** (`src/world/wallShell.ts`, default; `?wall=columns` the prisms): one cliff of wide blocks, deep
   uneven grooves, horizontal strata, stepped tiers with ledge shrubs, a lumpy rim, the falls in a slot. The shared rock
   material is untouched; its cell pattern is laid on the face so the joints read as bedding. The buttress at the eye's
   left stands 5.2 m back; no drums within 24 m of the eye.
2. **Corona** lowered into the upper third (plus a lower curtain behind the falls); **reeds** darker, thinner, half as
   many; **fireflies** warm with a halo; **`?lr=0`** keeps the aurora out of the lagoon's mirror (owner's call).
3. Checks: five views low/high at 1920 (`final/`), rides in and out (`rides*/`), whole-night low sweep, Night ×6 A/B,
   cold rides IV → V → VI, phone held at Night, vitest 603/603, world:test (see the close).

## Learned
- **A fine grid costs, not its pixels:** 185 k triangles of wall cost +2.0 ms at low; 59 k were level. The cell pattern
  carries the fine detail, so the coarse grid looks the same at 1920.
- **The near buttress was the left view's "flat green wall":** at 3.4 m no shading gives it form; standing it back
  exposes the baked crater ground (a dotted foam line) — fixing that needs coast.py's crater to follow the new wall line.
- Night has no light on the walls but haze and the aurora's emissive moss: form had to be baked (moon side, aurora side).
- The phone's HUD reads a stale 30 fps right after load; `phone-hold.mjs` is the number.
- The aurora's reflection in the still lagoon is physically right but reads as a green island; the render shows none.

## My % (brutal, full size)
Straight ~70 (low ~68; ~75 with `?lr=0`), left ~58, right ~62, up ~74, down ~50 → **Night ~63** (was ~48). Not 85.

## Carry list (Night, moved to s44's buffer or the owner's call)
- The left view's foam line: re-bake the crater ground to the new wall line (coast.py `bowl_wall_radius` + spur back
  5.2 m, export, `bake_base`, `bake_light`), then shoot L.
- The falls' spray puffs (cartoon), the falls right of centre (composition: the stop's yaw would crowd the lanterns).
- The curtain's hard top edge in the up view (aurora.ts, shared with Midnight: check both).
- Lichen's yellow stains on the walls (shared rock material: D47 nine-stop check if touched).
- The rim's tree fringe sparser than the render's.
- Phone rides IV → V and V → VI old vs new (the phone disconnected after the held run).

## Next
s38 = VI · Midnight per the plan (§3, Task 21 detail). The owner's test of Night first if he wants: `?lr=0`, `?wall=columns`.

## After the close (D64)
Owner: "i like the reflection and new walls" — both kept; the lagoon item closed. He saw no change from `?lr=0`
(most likely the query after the `#`; it must be `/?lr=0#night`); the switch stays until Phase 4 tidies switches.
