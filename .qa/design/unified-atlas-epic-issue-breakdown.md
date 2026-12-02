# Unified Atlas Epic — sequenced issues (draft; not opened on GitHub)

After Integrations-Spike CLEAR. Terra Cona remains blueprint; generators fill detail.
Design for streaming/plate: [`.qa/design/ua-hf-stream-phase-ab.md`](ua-hf-stream-phase-ab.md).

**After A/B CLEAR (commit + evidence):** do **not** improvise Phase C vs Settle — follow
[`.qa/design/atlas-spatial-detail-after-ab.md`](atlas-spatial-detail-after-ab.md)
and [`.qa/runs/atlas-after-ab-handoff.md`](../runs/atlas-after-ab-handoff.md).

## Phases A–F (implementation lanes)

| Phase | Issue | Depends on | Implement now? | Acceptance (summary) |
| --- | --- | --- | --- | --- |
| **A** | Architecture validate + square-plate kill | UA-SPIKE | **DONE (commit pending)** | Inventory with paths; OUT overview has no readable square HF plate; ocean UV/height-tex use real bounds; submerged fine chunks skipped |
| **B** | UA-HF-STREAM multi-region source + streaming | Phase A | **DONE (commit pending)** | Option A region layer before planner; per-region quadtree unchanged; synthetic second region streams/disposes; Visumaxx `v1` IDs namespaced `R<id>:L…`; focused self-tests green |
| **C** | Rivers/roads as 3D carrier bodies | Phase B | No — after A/B commit; see after-ab roadmap | River/road strokes extrude/mesh as spatial carriers without replacing Places SoT |
| **D** | UA-SETTLE-GEN settlement exteriors | Phase B + enablers | **In progress — Vlonvhel only** | Deterministic layout→parcels→buildings via `settlement-generator.ts`; other capitals stay empty stubs until UA-537 |
| **E** | Fog of War UNKNOWN/EXPLORED/VISIBLE | Slice | No | Visibility layer separate from existence/generated/loaded |
| **F** | UA-BIOME-BANDS + indoor perf polish | D/UA-INDOOR-PERF | No | Biome→material budgets; Gastraum High/Balanced 60 fps retained |

## Issue list (product queue)

1. **UA-SPIKE** — Integrations vertical slice (heightfield + Vlonvhel path) — **done on branch**
2. **UA-HF-STREAM** — **Region-capable heightfield streaming + plate kill on Three/SWS** (Phases A+B).  
   *Not* “Visumaxx LOD seams polish”. Visumaxx stays contract-ready only (`sagatree-world-terrain-chunks-v1`).  
   - AC-A1: Inventory Vorhanden/Teilweise/Fehlend with concrete paths (see ua-hf-stream-phase-ab.md §1)  
   - AC-A2: No single hard dependency on world ≡ `[0..1000]` in terrain sample / ocean UV / height-tex  
   - AC-A3: Structural + visual plate kill (no readable square AABB plate at OUT)  
   - AC-B1: Option A source/region layer before `planWorldTerrainChunks`  
   - AC-B2: Extend chunk system (LOD/skirts/keep-coarse preserved)  
   - AC-B3: Streaming + dispose across regions (namespaced chunk IDs)  
   - AC-B4: Synthetic second test region fixture next to Terra Cona (not product data)  
   - AC-B5: Focused self-tests + evidence under `.qa/evidence/ua-hf-stream/`
3. **UA-SETTLE-GEN** — Deterministic settlement exterior generator for capital burgs (reuse stamps/scatter)
4. **UA-BIOME-BANDS** — Biome→material/veg band rules (Azgaar biome → stamp/scatter budgets by SSE)
5. **UA-INDOOR-PERF** — Indoor 60 fps High/Balanced budgets on M4 Pro; lite tablet best-effort
6. **UA-537-PLACES** — Stream detail for non-capital burgs on demand (persistent Places already provisioned)
7. **UA-R04-ALIGN** — Align with ATL3-R04 (#1269) product Three switch only when R03 ready — no parallel atlas
8. **UA-AUTHOR-2D** — Keep Canvas2D authoring parity on identical world data (optional basemap Draufsicht)
9. **UA-FOW** — Fog of War UNKNOWN/EXPLORED/VISIBLE (follow-up; not Phase A/B)
10. **UA-RIVER-ROAD-3D** — Phase C carriers (follow-up)

## Explicit non-goals (until separate issues)

- Visumaxx package / GPU culling / geomorphing / streaming module
- Second renderer, planet tiling, cube-sphere
- Inventing infinite walkable ocean geography outside defined regions
