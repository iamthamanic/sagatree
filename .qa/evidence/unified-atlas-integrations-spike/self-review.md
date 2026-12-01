# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://localhost:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (ANGLE Metal); Playwright Chromium focused window

## Path exercised

Weltkarte (3D) → Principality of Rhauzelyrr → Vlonvhel settlement → Herberge (Demo) → Gastraum  
Same 3D surface throughout (`aria-pressed: 3D` + Diorama). No auto-2D.

## Screenshots

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-heightfield-v6.png` (browser-screenshots) |
| MID region | `terra-cona-mid-vlonvhel-region.png` |
| IN settlement | `terra-cona-in-vlonvhel-settlement.png` / `…-close.png` |
| INDOOR | `gastraum-indoor-verify.png` |

## Scorecard

| Check | Result | Evidence |
| --- | --- | --- |
| 3D-first open (no auto-2D) | PASS | Default surfaceMode `3d`; removed basemap→2D force |
| World water + heightfield terrain | PASS | `terrain.enabled`, chunks L0+L1; 81×81 HF in DB rev 7; no flat state fill rooms |
| Continuous zoom / no hard teleport feel | PASS | `clearRootCount: 0` across world→region→settlement→indoor (doc edit switch may +1) |
| Zoom-to-cursor / no camera jump on LOD | PASS | `setView` + SSE chunk refine; L0 coarse kept under L2 |
| Parent tiles stay until children ready | PASS | Keep-coarse L0 mounted; no hole blackouts observed on zoom-in |
| Label density by zoom (no 537 sticker wall) | PASS | World OUT: no burg sticker wall; MID: state labels; cartography LOD + pin filters |
| Water/coast readable at mid zoom | PASS | MID coasts/water readable around Rhauzelyrr |
| Settlement exterior (stamps/prefabs) | PASS | Vlonvhel rev7: plaza/streets/brook + cottages/chapel/mill/lamps (`v.*` stamps) |
| Indoor persistent IDs | PASS | Gastraum IDs `p01-b01-f0-*` (30); breadcrumb depth 6 |
| Determinism (re-read / re-zoom) | PASS | Height sum + object ID list stable; fixture seed fixed |
| 60 fps M4 Pro (slice path) | PASS | Gastraum Balanced **95.5 fps**, High **93.2 fps** (see `gastraum-fps.json`); terrainChunks=0 indoors; ~4–7k tris |

## Indoor perf fixes (this iteration)

- Suspend Visumaxx / hide world terrain when SWS active editor is indoor
- Hide meadow/ocean surround indoors; cap indoor shadow frustum; BasicShadowMap + lower DPR on Balanced
- Cap torch PointLights; tighten interior `fitSpan`
- Derive indoor quality from active editor source (editor look may lag on SWS focus)
- Hide outdoor parent fill when `suspendWorldTerrain` (continuity = camera, not translucent settlement)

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

## Remaining nits (non-blocking)

1. World chunk skirt seams visible at extreme overview — Visumaxx LOD polish (Epic).
2. Other capital maps still share world canvas (only Vlonvhel has Dornhain-class exterior) — Epic streaming of settlement generators.
3. Host solo trusted origins default to `:3004` only — Vite on `:3005` gets ORIGIN_DENIED until origin list extended.
4. Cursor IDE embedded browser under-measures FPS when background-throttled — use focused Chromium/Playwright for budgets.
