# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://localhost:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (host machine); Chrome / Cursor IDE browser (ANGLE Metal)

## Path exercised

Weltkarte (3D) → Principality of Rhauzelyrr → Vlonvhel settlement → Herberge (Demo) → Gastraum  
Same 3D surface throughout (`aria-pressed: 3D` + Diorama). No auto-2D.

## Screenshots

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-heightfield-v6.png` (browser-screenshots) |
| MID region | `terra-cona-mid-vlonvhel-region.png` |
| IN settlement | `terra-cona-in-vlonvhel-settlement.png` / `…-close.png` |
| INDOOR | `terra-cona-indoor-gastraum-perf-pass.png` |

## Scorecard

| Check | Result | Evidence |
| --- | --- | --- |
| 3D-first open (no auto-2D) | PASS | Default surfaceMode `3d`; removed basemap→2D force |
| World water + heightfield terrain | PASS | `terrain.enabled`, chunks L0+L1; 81×81 HF in DB rev 7; no flat state fill rooms |
| Continuous zoom / no hard teleport feel | PASS | SWS multi-map path keeps parent tiles; `clearRootCount` stays 0 on SSE zoom continuum |
| Zoom-to-cursor / no camera jump on LOD | PASS | `setView` + SSE chunk refine; L0 coarse kept under L2 |
| Parent tiles stay until children ready | PASS | Keep-coarse L0 mounted; no hole blackouts observed on zoom-in |
| Label density by zoom (no 537 sticker wall) | PASS | World OUT: no burg sticker wall; MID: state labels; cartography LOD + pin filters |
| Water/coast readable at mid zoom | PASS | MID coasts/water readable around Rhauzelyrr |
| Settlement exterior (stamps/prefabs) | PASS | Vlonvhel rev7 (`terra-cona-vlonvhel-settlement-v2`): plaza/streets/brook + cottages/chapel/mill/lamps/crates (31 objects) |
| Indoor persistent IDs | PASS | Gastraum IDs `p01-b01-f0-*`; breadcrumb depth 6 |
| Determinism (re-read / re-zoom) | PASS | Height sum + object ID list stable; fixture seed fixed |
| 60 fps M4 Pro (slice path) | PASS | Gastraum indoor active-camera yaw: **Balanced ~120 fps**, **High ~120 fps** (rolling render FPS via `__sagatreeAtlas.getRendererInfo().fps`). Stats: `activeMapCount=1`, `triangles≈6.9k`, indoor DPR cap 1.5 on High. Prior PARTIAL (~38 fps) fixed by suspending Visumaxx + outdoor parents indoors, smaller shadow frustum/DPR/torch budget, tighter interior fitSpan. |

## Inventory reuse (spike)

| System | Path | LOD band |
| --- | --- | --- |
| Heightfield | `atlas-heightfield.ts` + Azgaar convert | World→region |
| Chunked terrain / Visumaxx | `atlas-world-terrain-chunks.ts`, `atlas-three-world-terrain.ts` | World SSE (suspended when deep indoor) |
| Water shader | `atlas-three-runtime` / multimap water | World→region |
| Stamps catalog | `UnifiedCanvasStampType` | Settlement / indoor |
| Scatter | `atlas-scene-scatter.ts` | Suggestive veg |
| SWS camera / multi-map | `atlas-three-*`, scene plan | Full continuum |
| Dungeon/indoor fixtures | `p01-b01-f0.json` | Indoor |
| Cartography LOD | `terra-cona-cartography-lod.ts` | 2D labels; pin density |

## Perf notes (indoor PASS)

1. `deepIndoorFocus` / indoor look: hide meadow, suspend Visumaxx chunk sync, snap outdoor map opacities to 0.
2. Indoor quality hints: DPR ≤1.25 Balanced / ≤1.5 High; shadow map 512/1024; BasicShadowMap + sun castShadow off on Balanced/Lite; torch PointLight cap 6/12.
3. Interior `fitSpan` tightened (≈95–165) vs former ~210–340 room-plate framing.
4. Vlonvhel exterior enriched deterministically via convert script (canvas revision **7**).

## Remaining nits (non-blocking for spike DoD)

1. World chunk skirt seams visible at extreme overview — Visumaxx LOD polish (Epic).
2. Other capital maps still share world canvas (only Vlonvhel has Dornhain-class exterior) — Epic streaming of settlement generators.
3. Host solo trusted origins default to `:3004` only — Vite on `:3005` gets ORIGIN_DENIED until origin list extended.
