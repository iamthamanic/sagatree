# Composition Gate — atlas-slice1-settlements-interiors
- HEAD_SHA: 2a75cfd6a107b39f8ca9477df1612ac68b932389
- BASE_SHA: 89301d7b53b51e9ef228935513671d0fa8c29d7e
- HOP_DIGEST: 5bdeef9a9baa099155b300cb95f1984602dff661ad4506a4d9d473050e09d38d
- Date: 2026-12-02
- Verdict: CLEAR
- Acceptance tier: product-runtime (`npm run test-gate` + Host Browser E2Es: `e2e/atlas-slice1-settlement-interior.spec.ts`, `e2e/atl3-r01b-three-poc.spec.ts`, `e2e/scm-spatial-containment.spec.ts`)
- Deferred integration: None for Slice 1 (#1314/#1315); Slices 2–7 proceed per Atlas roadmap

## Event
GM generates and reforges procedural settlements (`hamlet`/`village`/`town`/`city`/`port`/`fortress`/`vlonvhel`, heightfield-aware baseline, population-scaled preview, synchronized `settlementMeta` Undo/Redo/clear) and multi-floor building/room interiors (`floors`, `floorLevel` across rooms/walls/doors/objects/strokes, `openingKind`, `treppe` stairs, active-floor 2D hit-testing, Herberge gate, level-10 cap) persisted via Host `upsertWorldAtlasMap` and redacted for party view (`party-map-projection.ts`).

## Hop chain
UnifiedAtlasEditor / AtlasThreeWorkstation → domain (`settlement-generator.ts`, `settlement-forge-workflow.ts`, `atlas-building-interior.ts`, `unified-canvas-doc.ts`, `atlas-product-geometry-plan.ts`) → useWorldAtlasEditor / WorldAtlasWorkbench → worldAtlasService (`upsertWorldAtlasMap` / `getWorldAtlasMap`) → Host SQLite (`server/src/modules/world/`) + redaction (`server/src/modules/world/internal/party-map-projection.ts`) → AtlasThreeScene / AtlasThreeMultiMap.

## Simulations
| Case | Intended | Composed | Result |
|------|----------|----------|--------|
| N-actors / Party redaction | Player view strips secret floors (incl. floor 0 absent-`floorLevel`), secret/floor strokes, orphan doors on stripped walls, and `meta.settlement` | Symmetric FE + Host `redactUnifiedCanvasForParty` & `redactPartyGeneratorMeta`, verified by `atl2-g01-scopes` + `atlas-building-interior` self-tests | pass |
| Invalid/missing / Undo & Heightfield Reforge | Undoing settlement forge restores previous `settlementMeta` (and deletes persisted key when null); heightfield baseline avoids false tombstones; `runSettlementPreview` preserves `population` | `settlementMetaHistoryRef` undo/redo + `useWorldAtlasEditor` delete-when-null + heightfield/population forwarding + `atlas-settlement-generator.self-test.mjs` | pass |
| Two consumers / crash (Floor Strokes + Cutaway) | Drawings/strokes persist `floorLevel`, filter cleanly in 2D/3D cutaway, elevate by `floorElevationY` in Three.js, and survive Host save/reload | `UnifiedCanvasStroke.floorLevel` + `filterDocForActiveFloor` + `AtlasThreeScene` + `atlas-building-interior.self-test.mjs` + `e2e/atlas-slice1-settlement-interior.spec.ts` | pass |

## Flags
| Tag | Severity | Hops | Why | Fix |
|-----|----------|------|-----|-----|
| (none) | | | | |
