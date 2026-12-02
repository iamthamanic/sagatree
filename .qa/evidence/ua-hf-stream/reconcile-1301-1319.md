# Reconcile — UA-HF-STREAM A/B vs #1301 / #1319

- **Date:** 2026-12-01
- **A/B CLEAR SHA:** `5b6a958088c6cb12521212b2d5ad38ff6641dbaa`
- **Design:** [`.qa/design/atlas-spatial-detail-after-ab.md`](../../design/atlas-spatial-detail-after-ab.md)

## What A/B already shipped (code)

- Region catalog before planner (`atlas-world-terrain-regions.ts`)
- Per-region quadtree LOD / skirts / keep-coarse preserved
- Namespaced chunk IDs `R<regionId>:L…` + dispose across regions
- Plate kill (bounds-aware ocean UV / height-tex; no readable square OUT plate)
- Synthetic Isle Nordlicht self-test fixture (not product geography)
- Visumaxx `sagatree-world-terrain-chunks-v1` extended, **not** integrated

## #1301

Spike asked for Ist-vs-Ziel + GO/NO-GO without productive planet tiling. A/B implemented the **productive Option A** path the spike would have recommended for Terra Cona scale. Treat remaining `#1301` study paperwork as non-blocking for settle-gen; do not open a parallel streaming epic.

## #1319

Continuous zoom / tile streaming issue must **consume** A/B region streaming as the heightfield layer. Acceptance for `#1319` on this continuum = prove camera + world coords on the Vlonvhel enterable slice — **not** a second streaming stack or Visumaxx cutover.

## Explicit non-rebuild

No second atlas, no second productive renderer, no Visumaxx package as blocker, no 537 rollout in the settle-gen first slice.
