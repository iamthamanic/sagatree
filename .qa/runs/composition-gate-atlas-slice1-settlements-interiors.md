# Composition Gate — atlas-slice1-settlements-interiors
- HEAD_SHA: 337d80eb6d249c9b1356edf2cba8b253c03954d6
- BASE_SHA: 89301d7b53b51e9ef228935513671d0fa8c29d7e
- HOP_DIGEST: 5bdeef9a9baa099155b300cb95f1984602dff661ad4506a4d9d473050e09d38d
- Date: 2026-12-02
- Verdict: CLEAR
- Acceptance tier: product-runtime (`npm run test-gate` + sequential shared-DB Host Browser E2Es: `e2e/atlas-slice1-settlement-interior.spec.ts`, `e2e/atl3-r01b-three-poc.spec.ts`, `e2e/scm-spatial-containment.spec.ts`)
- Deferred integration: None for Slice 1 (#1314/#1315); Slices 2–7 proceed per Atlas roadmap

## Event
GM generates and reforges procedural settlements (`hamlet`/`village`/`town`/`city`/`port`/`fortress`/`vlonvhel`) with tombstone protection for manual edits/deletions and multi-floor building/room interiors (`floors`, `floorLevel`, `openingKind`, `treppe` stairs, active-floor 2D hit-testing) on the canonical `UnifiedCanvasDoc` and `generator_meta.settlement`, persists via Host `upsertWorldAtlasMap`, and projects party views via server redaction (`party-map-projection.ts` incl. secret floor 0 absent-`floorLevel` defaulting).

## Hop chain
UnifiedAtlasEditor / AtlasThreeWorkstation → domain (`settlement-generator.ts`, `settlement-forge-workflow.ts`, `atlas-building-interior.ts`, `unified-canvas-doc.ts`) → useWorldAtlasEditor / WorldAtlasWorkbench → worldAtlasService (`upsertWorldAtlasMap` / `getWorldAtlasMap`) → Host SQLite (`server/src/modules/world/`) + redaction (`server/src/modules/world/internal/party-map-projection.ts`) → AtlasThreeScene / AtlasThreeMultiMap.

## Simulations
| Case | Intended | Composed | Result |
|------|----------|----------|--------|
| N-actors / Party redaction | Player view strips secret floors (incl. floor 0 where entities omit `floorLevel`), floor items on secret floors, orphan doors on stripped walls, and `meta.settlement` | Symmetric FE + Host `redactUnifiedCanvasForParty` & `redactPartyGeneratorMeta`, verified by `atl2-g01-scopes` + `atlas-building-interior` self-tests | pass |
| Invalid/missing / Selective Reforge | Non-digit seed rejected with German error; reforge protects manual edits, user objects, and manually deleted generated IDs (tombstones) | `runSettlementPreview` validation + `commitSettlementToDoc` preservation + `atlas-settlement-generator.self-test.mjs` + save/reload E2E | pass |
| Two consumers / crash (Cutaway + Reload) | 2D pointer hit-testing/snapping/marquee obey `activeFloorLevel`; 3D cutaway hides upper stories; Host save/reload & sequential shared-DB E2Es stay clean | `activeFloorWorkingDoc` + `AtlasThreeScene` + 7-test shared-host E2E run (`atlas-slice1-settlement-interior` + `atl3-r01b-three-poc` + `scm-spatial-containment`) | pass |

## Flags
| Tag | Severity | Hops | Why | Fix |
|-----|----------|------|-----|-----|
| (none) | | | | |
