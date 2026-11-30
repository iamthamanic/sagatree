# Composition Gate — auenwelt-test-saga

- Feature slug: `auenwelt-test-saga`
- HEAD_SHA: 8b9e7ec4d032f7f6152979b9ae110f2d1bf32442
- BASE_SHA: 291c2ff6e5662ab17767324a29c3b2a3cc56db10
- WORKTREE: `feat/auenwelt-test-saga` — Owner-scoped Auenwelt test-saga provision (Phase B): fixture slice, crosswalk table, opt-in Host route, Saga-list panel; Dornhain golden seeds untouched
- Date: 2026-11-30
- Verdict: CLEAR
- Acceptance tier: `scripts/auenwelt-provision.self-test.mjs`, `scripts/mig-308-project-adapter.self-test.mjs`, `npm run lint`, `npm run typecheck`, `npm run test-gate` (Composition Gate + prep contracts)
- Deferred integration: Full 124-building Auenwelt import; native door/stair gameplay; hardware WebGL journey polish after SWS on main (#1331 already merged)

## Event

1. Owner opens Saga list and opts into **Auenwelt test-saga provision** (never auto-seeded on host boot).
2. Host creates a separate Auenwelt World + Saga + Atlas hierarchy `Auenwelt → Brückefurt → Herberge am Fluss → Gastraum` with durable crosswalk IDs; Dornhain ensure-starter remains the default path.

## Hop chain

1. **Producer:** `POST /api/v1/projects/provision-auenwelt` (`server/src/api/project-routes.ts`) + `provision_auenwelt_test_saga` use-case + SQLite migration `0037_auenwelt_import_crosswalk.sql` — owner-scoped Host write hop.
2. **Domain:** `src/domains/world/auenwelt/**` (hierarchy plan, role placement, package constants) — pure TypeScript, zero React/Host.
3. **Infrastructure:** `src/infrastructure/project/host-project-adapter.ts` + `host-project-ports.contract.ts` + `host-project-http.ts` — credentialed Host HTTP only.
4. **UI/Workstation:** `AuenweltProvisionPanel.tsx` + `SagaListPanel.tsx` — opt-in Journey control; no `src/modules` / `src/components`.
5. **Consumer:** Owner-scoped Saga list / Atlas editor; Dornhain characters copied with new IDs; foreign actors get separate world/project IDs.

## Simulations

| Case | Intended | Composed | Result |
|---|---|---|---|
| N-actors | Concurrent owners provision independent Auenwelt worlds; no cross-owner FKs | Policy Service + owner-scoped project/world writes + crosswalk rows keyed by owner | **PASS** |
| Invalid/missing | Missing fixture / unauthorized actor fails closed without inventing IDs | Host route auth + fixture MANIFEST validation + idempotent second provision | **PASS** |
| Two consumers / crash | Reload mid-provision leaves SQLite clean; second call is idempotent (0 duplicates) | Crosswalk upsert + revisioned Host writes | **PASS** (`auenwelt-provision.self-test`) |

## Flags

| Tag | Severity | Hops | Status | Notes |
|---|---|---|---|---|
| (none) | — | — | — | Dornhain golden seeds not modified |
