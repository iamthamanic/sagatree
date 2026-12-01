# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01 (Ben continue — host auth + plate/OUT/NEAR)
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://127.0.0.1:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware:** Apple M4 Pro · Chrome Metal
- **Host:** `GET /health` → `"auth":"better-auth"` (python `os.setsid` double-fork; macOS has no CLI `setsid`)

## Before → After (three PARTIALs)

| Check | Before | After | Honest |
| --- | --- | --- | --- |
| Square/plate OUT ocean | Rect HF shelf + pale coastal moat at diorama | Wider rim, waterline bury, overview coastal crush + denser fog | **PARTIAL** — quieter ocean; plate still perceptible at extreme OUT diorama |
| OUT state chips | Loud amber ≤10–14 stickers | Cap ≤5, soft slate chips, often **0** pins @ 1149 WE | **PARTIAL→better** (Maps-quiet) |
| Vlonvhel NEAR stamps | World-HF green; Gebäude off; wrong activeMap | Settlement `activeEditor`, opacity 1, Gebäude forced-on, fullDetail + stamp boost; houses/tower visible | **PARTIAL→better** (stamps reliable; ground still soft HF) |

## FPS (Metal)

| Band | raf FPS | Bridge span | activeEditor |
| --- | ---: | ---: | --- |
| OUT | 120.1 | 1149 | continent |
| MID | 120.2 | 185 | Rhauzelyrr |
| NEAR | 120.8 | 18 | Vlonvhel settlement |

## Evidence

- `terra-cona-out-ben-fix.png` / `mid` / `near` / `empty-capital`
- `terra-cona-world-region-fps.json`

## Gaps left

1. OUT plate vs continuous Earth ocean (atmosphere / Visumaxx).
2. Vlonvhel not yet Dornhain facade density.
3. Other capital stamp towns = follow-up (empty-state clear).
