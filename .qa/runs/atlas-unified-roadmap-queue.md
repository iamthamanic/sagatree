# SagaTree Unified Atlas — dependency-ordered product queue

- **paused:** false
- **owner:** `@ecc-runner-loop` (full Unified Atlas roadmap → manual product acceptance)
- **base main:** `51c58ff04` (#1332 Auenwelt test-saga)
- **active branch:** `feat/auenwelt-terra-cona-atlas`
- **product goal:** Azgaar existence → SagaTree spatial reality → Three render; one continuous world
  (Terra Cona → region detail → generated settlement → enterable building → dungeon link),
  Google-Maps-style exploration. Reuse Three/SWS/UnifiedCanvas/Places/Hierarchy/Host SQLite/
  stamps/terrain/DungeonForge/zoom-LOD. **No** second renderer / planet globe / MMO / Visumaxx
  product unless a separate approved issue exists.

## Hard GO gates (NOT autonomous — owner approval + hardware evidence required)

- **ADR-ST-11 (#1296) R02–R05** conditional GO is **not in force**. `#1298` (ATL3-G01 procedural
  multi-LOD meshes) and `#1312`/`#1313` (ATL4-P01/P02 prefab core + 3D placement editor) stay
  **deferred** until explicit owner GO. A/B region streaming is **not** a silent `#1301` GO.
- A minimal in-domain enabler (`SETTLEMENT_PREFAB_CATALOG` → existing stamp types) already ships
  inside settle-gen; it does **not** open the ATL4 prefab product cutover.

## Queue (dependency order)

| # | Unit | Issue(s) | State | Depends on | Notes |
|---|------|----------|-------|------------|-------|
| 0 | Atlas foundation slice: Terra Cona heightfield + UA-HF-STREAM A/B region streaming + plate kill + UA-SETTLE-GEN Vlonvhel + indoor FPS | advances `#1314` (first slice); partial/reconciled `#1301`/`#1319` | **IN PR** (test-gate + composition green) | main `51c58ff04` | This branch. Extends existing Three/SWS/stamps; no parallel architecture. |
| 1 | Indoor wired to Vlonvhel Herberge (shared footprint, doors, floors, room IDs) | `#1315` (ATL4-I01) | queued | #0 on main | Exterior/interior share footprint. |
| 2 | Continuous world-zoom integration proof on Vlonvhel slice (same world coords + camera continuity) | `#1319` (ATL4-S02) | queued | #0, #1 | **Integration proof only** — consumes A/B region streaming; not a second tile service. |
| 3 | FoW + token interaction; atlas exploration knowledge ≠ local LOS | `#1316` (ATL4-X01) (+ new atlas-exploration issue if needed) | queued | #1 | Player payloads strip GM secrets **server-side**; no secret leak via meshes/tiles/caches/workers. |
| 4 | Dungeon link under ruin/cave/building (reuse `dungeon-generator.ts` + world anchor) | reuse; create gameplay issue if missing | queued | #1, #3 | Full combat/loot/AI-GM dungeon = **separate** gameplay epic. |
| 5 | Lazy scale to Terra Cona 537 burgs (persisted overrides; never generate all at boot) | UA-537-PLACES | queued | #0–#4 CLEAR | Lazy generation + persistence tiers. |
| 6 | Biome painting + advanced landscape brushes (veg/material budgets by SSE) | `#1310`/`#1311` (ATL4-B01/B02) | parallelizable | #0 | Landscape continuity; does not replace settle-gen. |
| 7 | Final product quality + worldbuilding gate: Golden Journey 1–20, data, AuthZ, perf, adaptive bands, E2E + screenshots | `#1300` (ATL3-Q01) / `#1318` (ATL4-Q01) | queued | all above | Renderer retirement independent per ADR-ST-10/11 gates. |

## Golden Journey Definition-of-Done (product proof, Dornhain stays regression golden)

1. Open Terra Cona — continuous 3D world, no readable square plate at OUT.
2. Zoom region — rivers/roads/veg gain real detail at fixed geography.
3. Select Vlonvhel — generated street network, parcels, buildings (same seed → same town).
4. Enter an inn — exterior/interior share footprint; doors/rooms/floors consistent.
5. Reach a ruin — geographic position correct; dungeon spatially linked.
6. Explore dungeon — topology coherent; persisted changes survive reload.
7. Zoom back to world — identities/positions stable; no second world / second renderer.
8. GM/player FoW — player payloads carry no GM-only geometry/labels/caches.

## Loop contract per unit

Implement → Verify → Fix → Review → Fix → ECC → PR → CI → Kodus complete on HEAD (or credits
skip per AGENTS.md) → Merge → sync main + update this queue + handoff → next unblocked unit.
Never disable tests / weaken asserts / bypass merge protection.
