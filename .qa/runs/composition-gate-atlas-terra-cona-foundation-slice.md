# Composition Gate — atlas-terra-cona-foundation-slice

- Feature slug: `atlas-terra-cona-foundation-slice`
- HEAD_SHA: 9e21e185ab9a664a873f1b692bbf4d6bef90386c
- BASE_SHA: 011ab4307cc8c83f4fbb7519c195986d9ff2a8cb
- WORKTREE: `feat/auenwelt-terra-cona-atlas` — Terra Cona heightfield vertical slice + UA-HF-STREAM A/B multi-region streaming / plate kill + UA-SETTLE-GEN Vlonvhel exteriors + Gastraum indoor FPS, on the existing Three/SWS/stamps path (no second renderer, no parallel atlas)
- Date: 2026-12-01
- Verdict: CLEAR
- Acceptance tier: `scripts/atlas-map-pins.self-test.mjs`, `scripts/atlas-camera-anchor.self-test.mjs`, `scripts/atlas-world-terrain-chunks.self-test.mjs`, `scripts/atlas-settlement-generator.self-test.mjs`, `scripts/terra-cona-cartography-lod.self-test.mjs`, `scripts/auenwelt-provision.self-test.mjs`, `npm run test-gate` (incl. Composition Gate + stack-migration-prep contracts), `npm run composition-gate`
- Deferred integration: `#1315` indoor wiring to the Herberge footprint; `#1319` continuous-zoom integration proof; `#1316` FoW; UA-537 lazy rollout; `#1298`/`#1312`/`#1313` procedural-mesh/prefab product cutover remain **GO-gated** (ADR-ST-11 / `#1296` owner GO + hardware evidence). Visumaxx stays contract-ready only.

## Event

1. Owner opens the Unified Atlas on the Auenwelt/Terra Cona test world and views the continuous 3D world at OUT: a streamed multi-region heightfield with no readable square ocean plate.
2. Owner zooms toward Vlonvhel: region landscape detail resolves at fixed geography, burg pins fade in progressively (Google-Maps style, no sticker wall), and the deterministic settlement (street network, parcels, buildings) renders from the same seed.

## Hop chain

1. **Domain (pure, no React/Host):** `src/domains/world/atlas/atlas-world-terrain-regions.ts` (region catalog + `planWorldTerrainChunks` multi-region + namespaced chunk IDs), `settlement-generator.ts` (layout → parcels → buildings SoT), `atlas-map-pins.ts` / `atlas-label-hierarchy.ts` (camera-span LOD pin disclosure), `src/domains/world/auenwelt/terra-cona-tiles.ts` + `terra-cona-cartography-lod.ts`.
2. **Infrastructure (Three/SWS adapters only):** `src/infrastructure/world/atlas-three/*` (runtime, scene, world-terrain, multimap, camera) consume domain plans; dispose across regions; no host/ORM/SDK in domain.
3. **Host (owner-scoped Node/Hono + SQLite):** `provision_auenwelt_test_saga` use-case, `/health` auth exposure, Terra Cona tile linking script; owner-scoped writes, Policy Service unchanged.
4. **UI/Workstation:** `UnifiedAtlasEditor.tsx` / `AtlasThreeWorkstation.tsx` / `WorldAtlasWorkbench.tsx` — Journey/Workstation surface; no `src/modules` / `src/components`.
5. **Consumer:** Owner-scoped Atlas viewer; Dornhain golden hierarchy untouched (regression golden); Terra Cona/Vlonvhel is the import-scale proof.

## Simulations

| Case | Intended | Composed | Result |
|---|---|---|---|
| N-actors | Concurrent owners open independent Terra Cona worlds; burg/region streaming stays owner-scoped with no cross-owner FKs | Owner-scoped host reads + deterministic seed per world + per-region dispose | **PASS** |
| Invalid/missing | Missing region fixture / far-unloaded region fails closed without inventing geography; world identity kept when geometry disposed | Region catalog bounds + keep-coarse + namespaced chunk IDs | **PASS** (`atlas-world-terrain-chunks.self-test`) |
| Two consumers / crash | Reload mid-zoom keeps deterministic town (same seed → same Vlonvhel); no duplicate buildings | Deterministic `settlement-generator` + persisted overrides tier | **PASS** (`atlas-settlement-generator.self-test`, fingerprint stable) |

## Flags

| Tag | Severity | Hops | Status | Notes |
|---|---|---|---|---|
| GM-secret-leak | Info | domain→infra→ui | N/A this slice | No FoW/player payload yet; secrets handled server-side in `#1316` (queued). No GM-only data serialized into meshes/tiles/caches here. |
| GO-gate | Low | domain | Respected | No ADR-ST-11 R02–R05 GO reinterpretation; procedural-mesh/prefab cutover deferred. |
| (none) | — | — | — | Dornhain golden seeds not modified. |
