# Auenwelt test saga (Phase B)

## Goal

Owner-scoped, selectable **Auenwelt** World + Saga + Test adventure with Atlas vertical slice
`Auenwelt → Brückefurt → Herberge am Fluss → Gastraum`. Dornhain remains default and untouched.

## Acceptance

- [ ] Opt-in provision via `POST /api/v1/projects/provision-auenwelt` (no host-boot auto-seed)
- [ ] Durable crosswalk `auenwelt_import_crosswalk` (sourceId → runtimeId)
- [ ] Idempotent second provision: 0 duplicate places/maps/projects
- [ ] Foreign actor gets separate world/project IDs (owner-scoped)
- [ ] Hierarchy kinds: continent → country → place → building → room (no illegal floor nodes)
- [ ] Gastraum scene uses fixture `unified-canvas/p01-b01-f0.json` (`demoSeed: false`)
- [ ] Dornhain characters/NPCs copied with new IDs; Mara → Gastraum; bandits unlocated
- [ ] UI: Auenwelt panel on Saga list; Dornhain ensure-starter still default
- [ ] Self-test: `scripts/auenwelt-provision.self-test.mjs`
- [ ] `ensure-dornhain-default.ts` / golden seeds unchanged

## Out of scope / follow-up

- Full 124-building import (fixture vendors vertical slice; full zip remains source)
- Native door lock / stair gameplay (`PRESERVED_SOURCE`)
- Hardware WebGL E2E journey (blocked until PR #1331 SWS APIs land on main if needed)
- Rebase after #1331 merge for Shared World Space camera polish
