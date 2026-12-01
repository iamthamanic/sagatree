# UA-HF-STREAM Phase A/B — Plate kill + multi-region streaming (Option A)

- **Status:** Verified implementation (2026-12-01) — self-test 5/5; evidence `.qa/evidence/ua-hf-stream/`; **commit pending**; owner OUT sign-off open
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Issue slug:** UA-HF-STREAM (replaces “Visumaxx LOD polish” wording)
- **Scope this run:** Phase A (inventory + plate) + Phase B (region-capable source + synthetic second region)
- **Out of scope:** FoW, UA-SETTLE-GEN, rivers/roads as 3D bodies, Visumaxx package/GPU, second renderer
- **After this CLEAR:** [`.qa/design/atlas-spatial-detail-after-ab.md`](atlas-spatial-detail-after-ab.md) · handoff [`.qa/runs/atlas-after-ab-handoff.md`](../runs/atlas-after-ab-handoff.md)

---

## 1. Inventory (concrete paths)

| Item | Status | Path / evidence |
| --- | --- | --- |
| Shared heightfield domain | **Vorhanden** | `src/domains/world/atlas/atlas-heightfield.ts` |
| Quadtree chunk planner + keep-coarse | **Vorhanden** | `src/domains/world/atlas/atlas-world-terrain-chunks.ts` (`planWorldTerrainChunks`) |
| Three chunk mount + skirts + dispose | **Vorhanden** | `src/infrastructure/world/atlas-three/atlas-three-world-terrain.ts` |
| MultiMap wires ONE root HF + overlays | **Vorhanden / Erweitern** | `atlas-three-multimap.ts` `ensureSharedWorldTerrainSource` |
| Visumaxx contract `sagatree-world-terrain-chunks-v1` | **Vorhanden / Erweitern** | `.qa/design/visumaxx-terrain-chunk-contract.md` |
| Hierarchy LOD / continuous zoom | **Nicht ändern** (consume only) | `atlas-hierarchy-lod.ts`, `atlas-continuous-zoom.ts` |
| Ocean plane + shoreline bathymetry tint | **Teilweise** — hardcodes `/1000` | `atlas-three-runtime.ts` WATER_FRAGMENT |
| Single `[0..1000]` world assumption | **Fehlend → Fix** | HF defaults, ocean UV, height-tex rebuild, Visumaxx table |
| Region layer before planner (Option A) | **Fehlend → Add** | new `atlas-world-terrain-regions.ts` |
| Multi-region streaming / dispose | **Teilweise** (chunk eviction) → **Erweitern** | namespaced chunk IDs + catalog sync |
| Synthetic second region fixture | **Fehlend → Add** | `.qa/fixtures/auenwelt-v1/synthetic/` |
| Square plate (visual) | **Teilweise** (rim/fog) → **Structural fix** | bury water verts + bounds-aware ocean UV + skip empty chunks |

---

## 2. Decision: Option A (Source/Region layer BEFORE planner)

**Chosen:** Option A — compose / select terrain **regions**, then call existing `planWorldTerrainChunks` **per active region**. Do **not** replace Quadtree LOD / skirts / keep-coarse.

### Why not Option B (planner rewrite on union AABB)

A union AABB of Terra Cona `[0..1000]` + a neighbor region recreates a larger rectangular planning plate and couples LOD grids across empty ocean. Per-region planning keeps L0 keep-coarse **inside each region’s own bounds**, which is the smallest change that both (1) kills a readable square world plate and (2) proves a second region can attach.

### Existence ≠ Generated ≠ Loaded ≠ Visible

- **Existence:** Places / Maps / Hierarchy remain SoT (no second World Store).
- **Generated:** Heightfields / canvas docs (fixtures or host assets).
- **Loaded:** Regions whose HF is in the runtime catalog.
- **Visible:** Chunks currently in the frustum plan (namespaced IDs).

Outside defined regions: sample deep ocean only — **no invented geography**, no walkable mesh without geometry.

---

## 3. Plate solution (structural + visual)

1. **Bounds-aware ocean UV** — replace `vWorld.xz / 1000.0` with uniforms `uWorldMin` / `uWorldExtent` from the active region (or primary region). Outside fade → deep bed (no pale square shelf).
2. **Height texture rebuild** samples `source.worldBounds`, not hardcoded `* 1000`.
3. **Chunk skip** — omit fine chunks whose sampled elevation max is below water (no submerged AABB mesh). Keep-coarse L0 retained for silhouette continuity under land.
4. **Existing rim taper** in `sampleWorldHeight` / fixture finalize stays (feathers HF AABB underwater).

Acceptance: OUT overview must not show a readable square HF plate; landmass silhouette may remain irregular.

---

## 4. Multi-region streaming contract

- Catalog: `AtlasTerrainRegionCatalog` with `regions[]` (`regionId`, heightfield, overlays, revisionKey).
- Planner wrapper: `planMultiRegionTerrainChunks` → select frustum-overlapping regions → per-region `planWorldTerrainChunks` → merge.
- Chunk ID: `R<regionId>:L<lod>:<gx>:<gz>` (Visumaxx-ready extension; local `L…` segment unchanged).
- Descriptor gains optional `regionId`.
- Eviction: unwanted IDs dispose GPU geometry (existing path); region leave-view drops all `R<id>:*` chunks.

Synthetic fixture **Isle Nordlicht** sits east of Terra Cona (`origin ≈ (1120, 180)`, extent ~280) — **test-only**, not product world data.

---

## 5. Visumaxx status

- Format remains `sagatree-world-terrain-chunks-v1`.
- Still **Visumaxx-ready, not Visumaxx-integrated** (no package, no GPU culler).
- Contract doc updated for multi-region IDs + non-fixed 1000 world size.

---

## 6. Follow-ups (do not implement here)

| Phase / issue | Content |
| --- | --- |
| Phase C | Rivers/roads as 3D bodies |
| UA-SETTLE-GEN | Deterministic settlement exteriors / 537 burgs detail |
| FoW | UNKNOWN / EXPLORED / VISIBLE |
| Visumaxx epic | Package, GPU culling, geomorphing |
| Planet tiling | Cube-sphere / second renderer — forbidden |
