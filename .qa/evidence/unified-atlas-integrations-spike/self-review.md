# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01 (auth bridge + Ben PARTIAL polish)
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://127.0.0.1:3004/sagas/SA-7MX6Y/world/map (also `http://localhost:3004/…`)
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (ANGLE Metal) via Playwright `channel: 'chrome'`

## Auth (blocker fixed this pass)

| Check | Result | Evidence |
| --- | --- | --- |
| Host Better Auth mounted | PASS | Ready log `"auth":"better-auth"`; `GET /api/auth/get-session` → 200 |
| Vite `/api` proxy | PASS | Sign-in + whoami via `:3004` with Origin |
| `localhost` + `127.0.0.1` FE | PASS | Solo auto-trusts both `:3004` origins |
| DEV login `admin` / `1234` | PASS | UI maps to `admin@sagatree.local` |

Root cause of 404/`AUTH_NOT_CONFIGURED`: host was started **without** `SAGATREE_BETTER_AUTH_SECRET`. Durable: `npm run host:dev` loads gitignored `.env` via `--env-file-if-exists=.env`; ready JSON exposes `auth`.

## Path exercised

Weltkarte (3D/Diorama) → Principality of Rhauzelyrr → Vlonvhel / empty capital (Shulkrag)

## Screenshots (this pass)

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-ben-fix.png` |
| MID region | `terra-cona-mid-ben-fix.png` |
| NEAR settlement | `terra-cona-near-ben-fix.png` |
| Empty capital | `terra-cona-empty-capital-ben-fix.png` |
| FPS JSON | `terra-cona-world-region-fps.json` |

## Scorecard (honest vs Ben / Maps DoD)

| Check | Result | Evidence |
| --- | --- | --- |
| 3D-first open (no auto-2D) | PASS | Default 3D + Diorama |
| Kill square-world / HF diorama plate | PARTIAL→better | Wider rim + quintic bury, no water AABB moat, denser overview fog, lower shallow mix. OUT still shows a soft coastal square vs infinite deep — not full Earth continuity. |
| Label density by zoom (no sticker wall) | PASS→quieter | OUT density cap **5**; softer slate chips; stricter state gates; OUT evidence **0** pin chips. |
| Perf (world+region M4) | PASS | Metal OUT **120**, MID **120**, NEAR **120** fps |
| Settlement exterior stamps (Vlonvhel) | PARTIAL | Focus path activates settlement map `aw-4812b2ee0ee61502` + force-objects in multi-map. NEAR still often reads HF green (framing/span + prior revision-conflict from world-doc layer write — **removed**). |
| Honest empty Orte | PASS | Shulkrag empty notice `empty: true` |
| Continuous zoom / no hard teleport | PASS | SWS continuous path |

## FPS (M4 Pro Metal)

| Band | raf FPS | notes |
| --- | ---: | --- |
| OUT | 120.1 | pins 0 |
| MID | 120.2 | Rhauzelyrr |
| NEAR | 120.1 | Vlonvhel activeEditor |
| Empty capital | 120.7 | Shulkrag empty |

## Remaining gaps

1. OUT ocean square still perceptible (Visumaxx/HF coastal plate polish).
2. Vlonvhel NEAR stamps must dominate the frame every time (framing center still drifts ~630/380 vs town; force-objects is in renderer only).
3. Stamp towns for other capitals remain follow-up (empty-state clear).
