# Atlas continuum handoff — after UA-HF-STREAM A/B

- **paused:** false
- **branch:** `feat/auenwelt-terra-cona-atlas`
- **current:** Atlas foundation slice is in **PR #1333** (queue unit #0). Two real Browser-E2E regressions from the branch's own features are now fixed on HEAD `51c375ece`:
  (1) `computeAtlasPinZoomPresentation` scoped the `camSpan<85` close-up hide to buildings/micro-POIs only, so navigational burg pins (e.g. Moorbrück) stay visible at regional zoom (Golden Journey 3B) — sticker-wall kill preserved;
  (2) `scm-spatial-containment` E2E accepts the Visumaxx-ready multi-region chunk id namespace `R<regionId>:L<lod>:<gx>:<gz>`.
  Remaining blocker is **ambient GATE-01 npm-audit** (not atlas-caused), fixed by **PR #1330**.
- **unblock sequence:** merge **PR #1330** (gate-01: hono/@hono/node-server/cross-spawn override → 0 vulns + hardened `proxy-smoke` for 2 Kody mediums, HEAD `a3d1b10f2`) → sync `main` → merge `main` into `#1333` (picks up gate-01 fix) → regenerate composition-gate CLEAR proof as final commit → fresh CI + Kody → merge `#1333`.
- **green evidence (local, atlas HEAD `51c375ece`):** atlas self-tests PASS (camera-anchor 10/10, map-pins, world-terrain-chunks 5/5); Moorbrück visible@span48 verified; `tsc` clean for changed files. gate-01 (`a3d1b10f2`): `npm run check` 13/13 + proxy-smoke PASS, `npm audit --audit-level=high` = 0 vulns.
- **prev current:** UA-SETTLE-GEN Vlonvhel CLEAR — wait for continue before `#1315` / zoom proof
- **owner OUT sign-off:** open (near-PASS) for A/B plate visuals
- **last CLEAR:** `ba2cb30666e2168b82f85b6180f7e4dc70ebe1cb` (UA-SETTLE-GEN Vlonvhel + Scope-Reconcile)
- **prior CLEAR:** `5b6a958088c6cb12521212b2d5ad38ff6641dbaa` (UA-HF-STREAM A/B)
- **next after CLEAR:** Indoor `#1315` wired to Vlonvhel Herberge **or** settle-gen visual polish / `#1319` zoom integration proof — **not** 537 / FoW / Phase C / Visumaxx
- **resume:** Read [`.qa/design/atlas-spatial-detail-after-ab.md`](../design/atlas-spatial-detail-after-ab.md) + this handoff. Hard OOS: 537 rollout, FoW, dungeon gameplay epic, second renderer, Visumaxx package, new master epic.
- **reconcile note:** [`.qa/evidence/ua-hf-stream/reconcile-1301-1319.md`](../evidence/ua-hf-stream/reconcile-1301-1319.md)
- **deferred enablers:** full `#1298` / `#1312` / `#1313` (GO-gated) — stamp prefab catalog lite shipped inside settle-gen
