# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01 (Ben FAIL continue — plate / OUT chips / Vlonvhel NEAR)
- **Branch:** `feat/auenwelt-terra-cona-atlas`
- **Verify URL:** http://127.0.0.1:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (ANGLE Metal) via Playwright `channel: 'chrome'`

## Path exercised

Weltkarte (3D/Diorama) → Principality of Rhauzelyrr → Vlonvhel → empty capital (Shulkrag)  
Same 3D surface throughout. No auto-2D. Host restarted only when dead (no SIGTERM loop).

## Screenshots (this pass)

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-ben-fix.png` |
| MID region | `terra-cona-mid-ben-fix.png` |
| NEAR settlement | `terra-cona-near-ben-fix.png` |
| Empty capital honesty | `terra-cona-empty-capital-ben-fix.png` |
| FPS JSON | `terra-cona-world-region-fps.json` |

## Scorecard (honest vs Ben / Maps DoD)

| Check | Before (prior Ben pass) | After (this pass) | Result |
| --- | --- | --- | --- |
| Kill square-world / HF diorama plate | PARTIAL — rim + bury + soft AABB still plate-like at extreme OUT diorama | Wider quintic rim, underwater bury at waterline, water shader without rectangular moat, denser overview fog | **PARTIAL** (MID continuous; OUT still readable plate vs infinite ocean at diorama pitch) |
| OUT state chips quiet | PARTIAL — ≤10–14 amber sticker chips | Cap OUT≤5, softer slate chips (no amber pills / MapPin), stricter country opacity | **PARTIAL→better** (OUT often 0 text pins at ~1149 WE; Maps-quiet) |
| Vlonvhel NEAR settlement stamps | FAIL→PARTIAL — often world-HF green; Gebäude off / wrong framing | Force settlement `objects` on; snap opacity; wider town span; focus re-snap; Gebäude panel forced-on at settlement | **PARTIAL→better** (activeEditor=`Vlonvhel` settlement, opacity 1, stamps/trees/rivers visible; still soft HF ground, not Dornhain-class density) |
| Perf (world+region M4 Metal) | OUT 121 / MID 120 / NEAR 106 | OUT ~100 / MID ~100 / NEAR ~100 (focused window) | **PASS** |
| Honest empty Orte | PASS | Shulkrag `empty: true` notice | **PASS** |

## What landed this pass

1. **Ocean / plate:** wider `worldHeightfieldOceanRimWidth`, quintic rim sink, bury at waterline, water shader drops AABB moat + earlier overview fog melt.
2. **OUT labels:** density cap 5; softer tier-1 chips; stricter country `showText`; no OUT stems.
3. **Vlonvhel NEAR:** multimap forces settlement outdoor layers; snap fade-in; focus arrival re-snap; layer panel Gebäude forced-on while settlement active; framing via `__sagatreeAtlas` + nav.
4. **Ops:** host restarted only when `:8787` dead (`nohup`); Vite `:3004` left alone.

## FPS (M4 Pro Metal, this capture)

| Band | raf FPS | Bridge span | Notes |
| --- | ---: | --- | --- |
| OUT | 100.2 | 1149 WE | quiet labels |
| MID | 100.0 | 185 WE | Rhauzelyrr |
| NEAR | 100.3 | ~8–18 WE | Vlonvhel active |
| Empty capital | 100.6 | ~8 WE | Shulkrag empty notice |

## Remaining gaps vs Ben’s full vision

1. OUT diorama can still read as a floating plate against patterned ocean — needs Visumaxx / atmosphere polish.
2. Vlonvhel stamps present but soft world-HF ground + not full Dornhain facade density.
3. Stamp towns for all capitals remain follow-up (empty-state clear).

## Inventory reuse (unchanged)

Heightfield, Visumaxx chunks, water shader, stamps, SWS multi-map, cartography LOD, Vlonvhel/Herberge/Gastraum fixtures.
