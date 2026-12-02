# Atlas Spatial Detail — after UA-HF-STREAM A/B

- **Status:** in progress — A/B CLEAR committed; Scope-Reconcile done; **UA-SETTLE-GEN Vlonvhel** first slice
- **Depends on:** [`.qa/design/ua-hf-stream-phase-ab.md`](ua-hf-stream-phase-ab.md) CLEAR + [`.qa/evidence/ua-hf-stream/`](../evidence/ua-hf-stream/)
- **Handoff pointer:** [`.qa/runs/atlas-after-ab-handoff.md`](../runs/atlas-after-ab-handoff.md)
- **Parent queue:** [`.qa/design/unified-atlas-epic-issue-breakdown.md`](unified-atlas-epic-issue-breakdown.md)
- **Do not open a new master epic.** Claim / sequence existing UA + ATL4 issues. Write against canonical world model (`UnifiedCanvasDoc` / Places / Heightfield / SWS) — no second atlas or second productive renderer.

## Scope reconcile (A/B vs #1301 / #1319 / enablers)

**Code truth (prefer over issue prose):** UA-HF-STREAM A/B shipped region-capable heightfield streaming + plate kill on the existing Three/SWS path (`atlas-world-terrain-regions.ts`, multi-region `planWorldTerrainChunks`, namespaced chunk IDs). Visumaxx remains contract-ready only.

| Issue | Reconcile |
| --- | --- |
| `#1301` (streaming spike / study) | **Partially satisfied by product work** — Option A region catalog + dispose proven in self-tests/evidence. Remaining `#1301` AC is study/GO wording; do **not** rebuild a second streaming stack. |
| `#1319` (continuous world zoom tiles) | **Streaming deps partially satisfied** by A/B. `#1319` stays an **integration proof** on the Vlonvhel slice (same world coords + camera continuity) — not a second tile service. |
| `#1298` (ATL3-G01 procedural LOD meshes) | **Deferred** — hard GO gate (ADR-ST-11 / `#1296` explicit GO). Not required to unblock stamp-based settle-gen. |
| `#1312` / `#1313` (ATL4 prefab core + UI placement) | **Deferred** — same GO / quality gates. Minimal enabler shipped in-domain: `SETTLEMENT_PREFAB_CATALOG` mapping roles → existing stamp types (no marketplace, no placement UI epic). |
| `#1314` / **UA-SETTLE-GEN** | **Claimed first product slice: Vlonvhel only** — layout → parcels → buildings via `settlement-generator.ts`; fixture + convert use generator SoT. |
| Phase C / `#1316` FoW / UA-537 / Visumaxx / second renderer | **Hard out of scope** this continuum block. |

**Conflict note:** Continuum “hard order” listed `#1298`+`#1312`/`#1313` before `#1314`. GitHub issue gates block those as full ATL3/ATL4 product cutovers. Code path extends existing stamps/Three/SWS instead of inventing parallel prefab/LOD architecture — documented here deliberately.

## Goal

One continuous world: Terra Cona → region landscape detail → generated settlement → enterable building → dungeon link — Google-Maps-style exploration of an Azgaar-based fantasy world. Generators fill detail; Terra Cona stays the blueprint.

## After A/B CLEAR — next block

**Procedural Spatial Detail Vertical Slice** = acceptance gate across issues (not one mega-PR).

1. **Scope reconcile** — Document what A/B already shipped vs `#1301` / `#1319` (no double-building terrain streaming).
2. **Enablers** — `#1298` (procedural geometry/LOD) + `#1312` / `#1313` (prefab core + placement). `#1310` / `#1311` (biome / terrain sculpt) may run in parallel.
3. **One settlement** — `#1314` / **UA-SETTLE-GEN** on **Vlonvhel only** (layout → parcels → buildings; not random house clusters).
4. **One indoor** — `#1315` wired to that building (shared footprint, doors, floors, room IDs).
5. **Dungeon link** — Reuse `src/domains/world/atlas/dungeon-generator.ts` + world anchor under ruin/cave/building. Full combat/loot/AI-GM = **separate issue**.
6. **Zoom acceptance** — Prove continuous camera + same world coords on that slice (`#1319` as integration proof, not a second streaming stack).
7. **FoW** — `#1316` / **UA-FOW** after the slice works (world exploration knowledge ≠ local LOS; player payloads strip secrets server-side).
8. **537 rollout** — **UA-537-PLACES** only after slice CLEAR. Lazy generation + persisted overrides.

## Hard issue order

| Before | After |
| --- | --- |
| `#1298` + `#1312` / `#1313` | `#1314` / UA-SETTLE-GEN |
| `#1314` quality on one burg | UA-537-PLACES |
| `#1315` + Forge layout + world anchor | Dungeon gameplay epic |
| A/B commit + reconcile note | Treat `#1319` streaming deps as partially satisfied |

Local UA labels still apply for carriers / FoW / biome polish:

- **UA-RIVER-ROAD-3D** (Phase C carriers) — useful landscape continuity; does not replace settle-gen.
- **UA-BIOME-BANDS** — veg/material budgets by SSE.
- **UA-FOW** — after enterable slice, not before A/B commit.

## Non-goals until slice CLEAR

- Generating all 537 burgs as full 3D cities
- Visumaxx package / GPU geomorphing as blocker
- Second productive 3D renderer (ADR-ST-11 GO ≠ cutover; Custom WebGL remains productive until R04/Q01)
- Inventing walkable ocean geography outside defined regions
- Full Dynamic Dungeon combat / traps / AI-GM epic

## Persistence tiers (lazy generation)

| Content | Treatment |
| --- | --- |
| Terra Cona geography | Persistent world base |
| Generated settlement layout | Deterministic; canonical when committed |
| Scatter deco (trees/rocks) | Regenerable from seed |
| Manually moved building | Persistent override |
| Opened dungeon door / loot taken | Persistent play state |
| Far unloaded region | Geometry disposable; world identity kept |

Aligns with Imagination-First (`canonical` / `suggestive` / `atmospheric`).

## Golden Journey DoD (product proof)

1. Open Terra Cona — continuous 3D world, no readable square plate at OUT.
2. Zoom region — rivers/roads/veg gain real detail at fixed geography.
3. Select Vlonvhel — generated street network, parcels, buildings (same seed → same town).
4. Enter an inn — exterior/interior share footprint; doors/rooms/floors consistent.
5. Reach a ruin — geographic position correct; dungeon spatially linked.
6. Explore dungeon — topology coherent; persisted changes survive reload.
7. Zoom back to world — identities/positions stable; no second world / second renderer.

Dornhain remains regression golden. Terra Cona / Vlonvhel is the import-scale proof.

## First implementation step after A/B commit

1. ~~Update handoff + reconcile `#1301` / `#1319`~~ — done (see Scope reconcile + evidence note).
2. ~~UA-SETTLE-GEN Vlonvhel~~ — domain generator + fixture SoT (`settlement-generator.ts`); full `#1298`/`#1312`/`#1313` deferred (GO-gated).
3. Next: `#1315` indoor link to Herberge **or** settle-gen visual polish / `#1319` zoom proof — still **not** Phase C + 537 + FoW in one PR.
