# Atlas continuum handoff — after UA-HF-STREAM A/B

- **paused:** false
- **branch:** `feat/auenwelt-terra-cona-atlas`
- **current:** Atlas foundation slice **PR #1333**. Addressing CI red + Codex/Kodus findings before merge.
- **CI diagnosis (fresh):**
  - Browser E2E: fixed on local commits (`51c375ece` + review-fix push) — Moorbrück pin at regional span; region-namespaced chunk ids.
  - GATE-01 npm-audit: ambient, fixed by **PR #1330** (GATE-01 green; ECC Merge Gate PASS; waiting Test Gate then merge).
  - ECC #1333: prior FAIL = Kodus still pending + 4 Codex P1/P2; Kodus later completed with additional medium/high findings — code fixes applied this session.
- **unblock sequence:** merge **#1330** → sync `main` into `#1333` → wait fresh CI + Kody Complete on new HEAD → resolve/dismiss remaining findings → merge `#1333`.
- **next after #1333 on main:** queue unit #1 — Indoor wired to Vlonvhel Herberge (`#1315`).
- **last CLEAR:** `ba2cb30666e2168b82f85b6180f7e4dc70ebe1cb` (UA-SETTLE-GEN Vlonvhel)
- **prior CLEAR:** `5b6a958088c6cb12521212b2d5ad38ff6641dbaa` (UA-HF-STREAM A/B)
- **resume:** [`.qa/design/atlas-spatial-detail-after-ab.md`](../design/atlas-spatial-detail-after-ab.md) + [`.qa/runs/atlas-unified-roadmap-queue.md`](atlas-unified-roadmap-queue.md). Hard OOS: 537 rollout, FoW, dungeon gameplay epic, second renderer, Visumaxx package, new master epic.
- **reconcile note:** [`.qa/evidence/ua-hf-stream/reconcile-1301-1319.md`](../evidence/ua-hf-stream/reconcile-1301-1319.md)
- **deferred enablers:** full `#1298` / `#1312` / `#1313` (GO-gated)
