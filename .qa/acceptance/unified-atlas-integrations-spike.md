# Unified Atlas — Integrations-Spike (Terra Cona vertical slice)

- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Blueprint:** Terra Cona Azgaar (not final 3D art) → SagaTree generators / stamps / heightfield / SWS Three path
- **Dornhain:** untouched golden seed
- **Evidence:** `.qa/evidence/unified-atlas-integrations-spike/self-review.md`
- **Verify URL:** http://localhost:3004/sagas/SA-7MX6Y/world/map

## Acceptance (DoD)

- [x] Open Terra Cona (SA-7MX6Y) in **3D first** (no auto-2D)
- [x] World overview shows Dornhain-class **water + heightfield terrain** (not flat grass stub / not state fill slabs)
- [x] Continuous zoom toward region: rivers/roads/forest stamps readable; label density by cartography LOD
- [x] Zoom into **Vlonvhel** settlement exterior (buildings/paths/veg + local heightfield)
- [x] Continue into **Herberge → Gastraum** with persistent IDs / coords
- [x] Same SWS camera continuum — no hard teleports / product-swap feel (`clearRootCount: 0`)
- [x] Re-zoom twice → same procedural content (determinism)
- [x] Self-review Maps/Earth checklist documented with evidence (indoor FPS PARTIAL vs 60)

## Non-goals

- No MapLibre/Cesium product path
- No second atlas / parallel renderer
- No committing 525MB tile packs
- No Dornhain golden mutation
