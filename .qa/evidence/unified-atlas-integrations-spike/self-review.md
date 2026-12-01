# Unified Atlas Integrations-Spike — Self-Review (Maps/Earth standards)

- **Date:** 2026-12-01 (Ben FAIL feedback pass)
- **Branch:** `feat/auenwelt-terra-cona-atlas` @ `7077d27a9`+
- **Verify URL:** http://localhost:3004/sagas/SA-7MX6Y/world/map
- **Project:** SA-7MX6Y · Terra Cona — Testabenteuer
- **Hardware note:** Apple M4 Pro (ANGLE Metal) via Playwright `channel: 'chrome'` focused window

## Path exercised

Weltkarte (3D/Diorama) → Principality of Rhauzelyrr → Vlonvhel / empty capital (Shulkrag)  
Same 3D surface throughout. No auto-2D.

## Screenshots (this pass)

| Band | File |
| --- | --- |
| OUT world | `terra-cona-out-ben-fix.png` |
| MID region | `terra-cona-mid-ben-fix.png` |
| NEAR settlement attempt | `terra-cona-near-ben-fix.png` |
| Empty capital honesty | `terra-cona-empty-capital-ben-fix.png` |
| FPS JSON | `terra-cona-world-region-fps.json` |

## Scorecard (honest vs Ben / Maps DoD)

| Check | Result | Evidence |
| --- | --- | --- |
| 3D-first open (no auto-2D) | PASS | Default 3D + Diorama |
| Kill square-world / HF diorama plate | PARTIAL | Ocean-rim sink + underwater mesh bury + soft water AABB + deep world-edge skirts. OUT still can read plate-like at extreme diorama pitch (atmosphere/frustum). Not full Google-Earth continuous ocean yet. |
| Label density by zoom (no sticker wall) | PARTIAL | 3D path now uses span gates + density cap (OUT≤10–14 state chips; settle hides HTML). OUT still heavy for Maps taste; orange pin-dot soup reduced (stems only when `showText`). |
| Perf / streaming budgets (world+region M4) | PASS | Metal: OUT **121 fps**, MID **120 fps**, NEAR **106 fps** (`terra-cona-world-region-fps.json`). Budgets: `maxActiveMaps=7`, higher SSE refine. |
| Settlement exterior stamps | FAIL→PARTIAL | Vlonvhel fixture still Dornhain-class when correctly framed; probe NEAR often stayed on world HF green (`Gebäude` off / focus framing). **Not** Maps-ready for all capitals. |
| Honest empty Orte (no fake city green) | PASS | Non-demo capitals → `stamp-settlement-empty` + German notice (`data-atlas-empty-settlement-notice`). Shulkrag screenshot shows banner. |
| Enterable vertical slice (Vlonvhel/Herberge) | PASS (prior) | Gastraum path previously 95/93 fps; not re-walked this Ben pass. Other burgs not enterable (by design until generated). |
| Hide debug/path wire clutter in play | PARTIAL | Hand/play hides road ribbons; hairlines + world stein borders skipped. Edit mode still shows road ribbons. |
| Continuous zoom / no hard teleport | PASS | SWS continuous path unchanged |
| Determinism | PASS | Fixture seed + rev 8 provision refresh |

## What landed this pass

1. **Ocean rim / plate:** `sampleWorldHeight` rim taper; fixture HF edge re-sink; underwater verts buried under opaque ocean; soft water coastal AABB; deep skirts on world AABB.
2. **3D label LOD:** span gates in `computeAtlasPinZoomPresentation` (world scene graph); density cap; hide stems without text; settle `<85 WE` hides HTML stickers.
3. **Perf streaming:** tighter multi-map budget + SSE refine thresholds.
4. **Honest empties:** capital canvases no longer reuse world HF; empty stub + UI notice; canvas revision **8**.
5. **Play wires:** `hideRoads` when Hand / non-edit.

## FPS (M4 Pro Metal)

| Band | raf FPS | HUD span | Pins |
| --- | ---: | --- | ---: |
| OUT | 121.1 | ~1149 WE | 14 |
| MID | 120.5 | ~185 WE | 1 |
| NEAR | 105.7 | ~15.4 WE | 0 |
| Empty capital | 120.2 | ~15.4 WE | 0 |

SwiftShader/headless under-measures (~20–44) — ignore for budgets.

## Remaining gaps vs Ben’s full vision

1. **Square world still perceptible** at overview diorama — need stronger coastal blend / infinite ocean visual continuity (Epic Visumaxx polish).
2. **OUT labels still too loud** — want fewer / softer state names + true province mid-tier (not only HTML chips).
3. **Vlonvhel NEAR reliability** — ensure settlement map SSE + `objects` layer on focus; stamp towns for other capitals (not only empty stub).
4. **Zoom-in texture quality** — HLOD / streaming ground materials still Epic (`UA-HF-STREAM`).
5. **Enterable only on vertical slice** — rest must stay non-enterable until generated (already product rule).

## Inventory reuse (unchanged)

Heightfield, Visumaxx chunks, water shader, stamps, SWS multi-map, cartography LOD domain, Vlonvhel/Herberge/Gastraum fixtures.
