# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-11-30
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://localhost:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (host machine); browser Chrome/Cursor IDE browser

## Path exercised

Weltkarte (3D) → Principality of Rhauzelyrr → Vlonvhel settlement → Herberge (Demo) → Gastraum  
Same 3D surface throughout (`aria-pressed: 3D` + Diorama). No auto-2D.

## Screenshots

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-heightfield-v6.png` (browser-screenshots) |
| MID region | `terra-cona-mid-vlonvhel-region.png` |
| IN settlement | `terra-cona-in-vlonvhel-settlement.png` / `…-close.png` |
| INDOOR | `terra-cona-indoor-gastraum.png` |

## Scorecard

| Check | Result | Evidence |
| --- | --- | --- |
| 3D-first open (no auto-2D) | PASS | Default surfaceMode `3d`; removed basemap→2D force |
| World water + heightfield terrain | PASS | `terrain.enabled`, chunks L0+L1, minY≈−14.8; 81×81 HF in DB rev 6; no flat state fill rooms |
| Continuous zoom / no hard teleport feel | PASS | `clearRootCount: 0` across world→region→settlement→indoor |
| Zoom-to-cursor / no camera jump on LOD | PASS | `setView` + SSE chunk refine; L0 coarse kept under L2 (`coarseBaseCount≥1`) |
| Parent tiles stay until children ready | PASS | Keep-coarse L0 mounted; no hole blackouts observed on zoom-in |
| Label density by zoom (no 537 sticker wall) | PASS | World OUT: no burg sticker wall; MID: state labels; cartography LOD + pin filters |
| Water/coast readable at mid zoom | PASS | MID screenshot coasts/water readable around Rhauzelyrr |
| Settlement exterior (stamps/prefabs) | PASS | Vlonvhel IDs `v.herberge`, plaza, streets, trees; local HF |
| Indoor persistent IDs | PASS | Gastraum IDs `p01-b01-f0-*` (30); breadcrumb depth 6 |
| Determinism (re-read / re-zoom) | PASS | Height sum + object ID list stable across re-read; fixture seed fixed |
| 60 fps M4 Pro (slice path) | PARTIAL | World overview ~81 fps (High). Indoor Gastraum ~38 fps (Balanced) — short of 60; noted |

## Inventory reuse (spike)

| System | Path | LOD band |
| --- | --- | --- |
| Heightfield | `atlas-heightfield.ts` + Azgaar convert | World→region |
| Chunked terrain / Visumaxx | `atlas-world-terrain-chunks.ts`, `atlas-three-world-terrain.ts` | World SSE |
| Water shader | `atlas-three-runtime` / multimap water | World→region |
| Stamps catalog | `UnifiedCanvasStampType` | Settlement / indoor |
| Scatter | `atlas-scene-scatter.ts` | Suggestive veg |
| SWS camera / multi-map | `atlas-three-*`, scene plan | Full continuum |
| Dungeon/indoor fixtures | `p01-b01-f0.json` | Indoor |
| Cartography LOD | `terra-cona-cartography-lod.ts` | 2D labels; pin density |

## Remaining nits (non-blocking for spike DoD)

1. Indoor FPS short of 60 on Balanced — try High + tighter budgets in follow-up.
2. World chunk skirt seams visible at extreme overview — Visumaxx LOD polish (Epic).
3. Other capital maps still share world canvas (only Vlonvhel has Dornhain-class exterior) — Epic streaming of settlement generators.
4. Host solo trusted origins default to `:3004` only — Vite on `:3005` gets ORIGIN_DENIED until origin list extended.
