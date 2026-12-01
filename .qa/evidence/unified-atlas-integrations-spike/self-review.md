# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01 (focused OUT plate pass)
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **URL:** http://127.0.0.1:3004/sagas/SA-7MX6Y/world/map
- **Host:** `GET /health` → `"auth":"better-auth"` (left running; not killed)

## Plate (Ben #1) — honest

| | |
| --- | --- |
| **Verdict** | **PARTIAL** (best-effort stop) |
| **Improved** | Overview kills pale coastal shelf; water deep/shallow lerp toward horizon; stronger FogExp2; beach-only coastal at span>700; wider HF rim |
| **Still visible** | Soft lighter square footprint around the HF UV domain (0…1000) at extreme diorama OUT — landmass + bathymetry still bound to a rectangular world tile |
| **Blocked without** | Visumaxx / unbounded ocean tiling (or non-square world bounds) — not a shader-only finish. **Stop here; no thrash.** |

Evidence: `terra-cona-out-ben-fix.png` (Metal, span 1149, ~120 fps, 0 chips).

## Other PARTIALs (unchanged this pass)

| Check | Status |
| --- | --- |
| OUT chips | Quieter / often 0 pins |
| Vlonvhel NEAR stamps | Better (settlement active + Gebäude on) |

## FPS OUT

~119.6 raf (Chrome Metal)
