# Composition Gate — atlas-slice1-settlements-interiors
- HEAD_SHA: 287d1eaba8e0ca04d13470622ac825da7ed65c45
- BASE_SHA: 89301d7b53b51e9ef228935513671d0fa8c29d7e
- HOP_DIGEST: 0e297b034775031b8fa5cd2d32ff44539402236a3ecc10c924b46c5a357409be
- Date: 2026-12-02
- Verdict: CLEAR
- Acceptance tier: product-runtime (`npm run test-gate` + Host Browser E2E `e2e/atlas-slice1-settlement-interior.spec.ts`, `e2e/sws-vertical-slice.spec.ts`, `e2e/atlas-world-zoom-journey.spec.ts`)
- Deferred integration: None for Slice 1 (#1314/#1315); Slices 2–7 proceed per Atlas roadmap

## Event
GM generates and reforges procedural settlements (`hamlet`/`village`/`town`/`city`/`port`/`fortress`/`vlonvhel`) and multi-floor building/room interiors (`floors`, `floorLevel`, `openingKind`, `treppe` stairs) on the canonical `UnifiedCanvasDoc` and `generator_meta.settlement`, persists via Host `upsertWorldAtlasMap`, and projects party views via server redaction (`party-map-projection.ts`).

## Hop chain
UnifiedAtlasEditor / AtlasThreeWorkstation → domain (`settlement-generator.ts`, `settlement-forge-workflow.ts`, `atlas-building-interior.ts`, `unified-canvas-doc.ts`) → useWorldAtlasEditor / WorldAtlasWorkbench → worldAtlasService (`upsertWorldAtlasMap` / `getWorldAtlasMap`) → Host SQLite (`server/src/modules/world/`) + redaction (`server/src/modules/world/internal/party-map-projection.ts`) → AtlasThreeScene / AtlasThreeMultiMap.

## Simulations
| Case | Intended | Composed | Result |
|------|----------|----------|--------|
| N-actors / Party redaction | Player view strips secret floors, floor items on secret floors, orphan doors on stripped walls, and `meta.settlement` | Symmetric FE + Host `redactUnifiedCanvasForParty` & `redactPartyGeneratorMeta`, verified by `atl2-g01-scopes` + `atlas-building-interior` self-tests | pass |
| Invalid/missing / Selective Reforge | Non-digit seed rejected with German error; reforge with new seed updates generated streets/buildings while keeping manual stamps & modified settlement entities intact | `runSettlementPreview` validation + `commitSettlementToDoc` preservation of non-`settle-`/`v.` IDs & modified baseline entities + save/reload E2E | pass |
| Two consumers / crash (Cutaway + Reload) | Adding `1. OG` preserves all EG IDs, elevates 3D upper story by `floorElevationY`, hides upper story in EG cutaway, and persists across Host reload | `buildHerbergeMultiFloorTemplate` + `AtlasThreeScene` + real Host SQLite E2E (`e2e/atlas-slice1-settlement-interior.spec.ts`) | pass |

## Flags
| Tag | Severity | Hops | Why | Fix |
|-----|----------|------|-----|-----|
| (none) | | | | |
