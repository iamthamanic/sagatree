# UA-HF-STREAM Phase A/B — evidence

- **Date:** 2026-12-01
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Design:** [`.qa/design/ua-hf-stream-phase-ab.md`](../../design/ua-hf-stream-phase-ab.md)
- **Epic:** [`.qa/design/unified-atlas-epic-issue-breakdown.md`](../../design/unified-atlas-epic-issue-breakdown.md)

## Automated proof

```bash
node scripts/atlas-world-terrain-chunks.self-test.mjs
# → ✓ … 5/5 (… multi-region UA-HF-STREAM …)
```

Covers:

- Option A catalog (Terra Cona + synthetic Isle Nordlicht)
- Outside-region deep ocean (no invented land)
- Namespaced chunk IDs `R<regionId>:L…`
- Per-region keep-coarse
- Chunk dispose when focus leaves isle
- Height-tex API exposes real world bounds (not hard-coded 1000)

Fixture (test-only, not product world data):

- `.qa/fixtures/auenwelt-v1/synthetic/isle-nordlicht-heightfield.json`  
  origin `(1120, 180)`, extent `320`, east of Terra Cona `[0..1000]`

## Visual verification plan (browser)

Prerequisite: host auth healthy + Vite on product saga map URL.

| Shot | Camera | Expect |
| --- | --- | --- |
| OUT plate before→after | Terra Cona world span ≳1000, diorama pitch | No readable square HF plate / pale UV shelf; continuous ocean → horizon |
| Isle seam | Focus ≈ `(1280, 340)`, span ~200 | Isle Nordlicht land mounts; ocean gap to Terra Cona has no fake land bridge |
| Dispose | Pan west to Terra Cona interior | Isle GPU chunks leave (`terrain.activeRegionIds` / bridge stats) |

Prior spike OUT reference (pre Option A structural pass):  
`.qa/evidence/unified-atlas-integrations-spike/terra-cona-out-ben-fix.png` (PARTIAL plate).

Live captures (2026-12-01, host auth + Vite up, SA-7MX6Y):

- `terra-cona-out-plate-before-partial.png` — prior spike PARTIAL copy
- `terra-cona-out-plate-after.png` — Perspektive OUT span≈1149
- `terra-cona-out-plate-after-diorama.png` — Diorama OUT (Ben #1 comparable)
- `plate-visual-check.md` — verdict notes

Isle seam live shot still N/A in product scene (synthetic catalog is self-test / sibling-HF path).

## Visumaxx contract status

- Format still `sagatree-world-terrain-chunks-v1`
- **Ready, not integrated** (no Visumaxx package / GPU culler)
- Contract updated for multi-region IDs + non-fixed world span

## Remaining limits / next

- Live OUT screenshot after full Vite session still recommended for Ben sign-off
- Sibling-region product wiring only picks HFs whose origin lies outside root AABB (synthetic path)
- Phase C rivers/roads 3D; FoW separate; UA-537 later
- **Next continuum:** UA-SETTLE-GEN Vlonvhel — see [reconcile-1301-1319.md](reconcile-1301-1319.md) + [atlas-spatial-detail-after-ab.md](../../design/atlas-spatial-detail-after-ab.md)
