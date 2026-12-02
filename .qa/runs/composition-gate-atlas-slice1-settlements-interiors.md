# Composition Gate — atlas-slice1-settlements-interiors
- HEAD_SHA: f9c6ef2e88d5357999ca7399164ceddaf7f38a19
- BASE_SHA: 89301d7b53b51e9ef228935513671d0fa8c29d7e
- HOP_DIGEST: 5bdeef9a9baa099155b300cb95f1984602dff661ad4506a4d9d473050e09d38d
- Date: 2026-12-02
- Verdict: CLEAR
- Acceptance tier: product-runtime (`npm run test-gate` + Host Browser E2Es: `e2e/atlas-slice1-settlement-interior.spec.ts`, `e2e/atl3-r01b-three-poc.spec.ts`, `e2e/scm-spatial-containment.spec.ts`)
- Deferred integration: None for Slice 1 (#1314/#1315); Slices 2–7 proceed per Atlas roadmap

## Event
GM generates and reforges procedural settlements (`hamlet`/`village`/`town`/`city`/`port`/`fortress`/`vlonvhel`, population-scaled density, biome-aware preview key) with tombstone protection in both preview and commit, plus multi-floor building/room interiors (`floors`, `floorLevel`, `openingKind`, `treppe` stairs, active-floor 2D hit-testing, Herberge context gating, level-10 cap) persisted via Host `upsertWorldAtlasMap` and redacted for party view (`party-map-projection.ts`).

## Hop chain
UnifiedAtlasEditor / AtlasThreeWorkstation → domain (`settlement-generator.ts`, `settlement-forge-workflow.ts`, `atlas-building-interior.ts`, `unified-canvas-doc.ts`) → useWorldAtlasEditor / WorldAtlasWorkbench → worldAtlasService (`upsertWorldAtlasMap` / `getWorldAtlasMap`) → Host SQLite (`server/src/modules/world/`) + redaction (`server/src/modules/world/internal/party-map-projection.ts`) → AtlasThreeScene / AtlasThreeMultiMap.

## Simulations
| Case | Intended | Composed | Result |
|------|----------|----------|--------|
| N-actors / Party redaction | Player view strips secret floors (incl. floor 0 where entities omit `floorLevel`), floor items on secret floors, orphan doors on stripped walls, and `meta.settlement` | Symmetric FE + Host `redactUnifiedCanvasForParty` & `redactPartyGeneratorMeta`, verified by `atl2-g01-scopes` + `atlas-building-interior` self-tests | pass |
| Invalid/missing / Selective Reforge | Non-digit seed rejected; population scales target count; preview and reforge protect manual edits, user objects, and manually deleted generated IDs | `runSettlementPreview` validation + `mergeSettlementPreviewIntoDoc` / `commitSettlementToDoc` baseline preservation + `atlas-settlement-generator.self-test.mjs` | pass |
| Two consumers / crash (Cutaway + Herberge Gate + Cap) | 2D pointer hit-testing obeys `activeFloorLevel`; Herberge preset gated to tavern/herberge context; `MAX_BUILDING_FLOOR_LEVEL = 10` enforced without duplicating level 10; biome changes remount preview; Host save/reload clean | `activeFloorWorkingDoc` + `isHerbergeInteriorContext` + `addFloorToDoc` + `atlas-building-interior.self-test.mjs` + `e2e/atlas-slice1-settlement-interior.spec.ts` | pass |

## Flags
| Tag | Severity | Hops | Why | Fix |
|-----|----------|------|-----|-----|
| (none) | | | | |
