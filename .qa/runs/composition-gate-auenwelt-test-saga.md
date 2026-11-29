# Composition Gate — auenwelt-test-saga

**Verdict:** CLEAR (for current HEAD of `feat/auenwelt-test-saga`)

## Producer → consumer hops

| Producer | Consumer | Contract |
| --- | --- | --- |
| `.qa/fixtures/auenwelt-v1` | `provision_auenwelt_test_saga` | Fixture MANIFEST + slice canvases |
| `auenwelt_import_crosswalk` | provision use-case | Durable sourceId → runtimeId |
| `POST /api/v1/projects/provision-auenwelt` | `projectService.provisionAuenweltTestSaga` | Host HTTP credentials cookie |
| Domain `src/domains/world/auenwelt` | `AuenweltProvisionPanel` | Journey labels / package id |

## Notes

- No new FE `src/modules` / `src/components`.
- Dornhain bootstrap path not wired to Auenwelt (opt-in only).
- Full Auenwelt world.json remains outside product tree (4.5MB); slice is vendored.
