/**
 * SWS-04 G6 — Shared World Space Vertical Slice Host Browser E2E + Golden Visual + Perf.
 * Location: e2e/sws-vertical-slice.spec.ts
 *
 * Maps directly to `.qa/design/sws-vertical-slice-and-testing.md` (VS-01…VS-15):
 *   - Test 1: VS-01/02/03/05/06/13/14/15 (continuous zoom, clearRoot=0, 2D↔3D continuity, heap & perf trace)
 *   - Test 2: VS-04/12 (4-level Golden Visual pixel-diff baselines via toHaveScreenshot, fail-closed)
 *   - Test 3: VS-08/09/10/11 (Multi-Map raycast pick on table, 3D move, Undo/Redo, Host upsertMap + reload)
 *   - VS-07 (MacBook Trackpad hardware pinch/orbit): explicitly NOT automated here (Playwright boundary);
 *     documented as manual verification in `.qa/design/sws-macbook-input-verification.md`.
 *
 * Run via:
 *   npm run test:e2e -- e2e/sws-vertical-slice.spec.ts --project=chromium
 *   PLAYWRIGHT_HARDWARE_WEBGL=1 npm run test:e2e -- e2e/sws-vertical-slice.spec.ts --project=chromium
 */
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createJiti } from 'jiti';
import { openDornhainAtlas3d, waitAtlas3dReady } from './helpers/atlas-host';

const HOST = process.env.SAGATREE_BROWSER_E2E_HOST === '1';
const ROOT = process.cwd();
const EVIDENCE_DIR = join(ROOT, '.qa/evidence/sws-vertical-slice');

const jiti = createJiti(import.meta.url, { esmResolve: true });

const defaultWorldMod = jiti(
  join(ROOT, 'src/domains/world/atlas/atlas-default-world.ts'),
) as {
  buildCalibratedDefaultWorld: () => {
    readonly rootSeedKey: string;
    readonly maps: ReadonlyArray<{
      readonly seedKey: string;
      readonly title: string;
      readonly buildCanvas: () => {
        readonly objects: ReadonlyArray<{
          readonly id: string;
          readonly type: string;
          readonly x: number;
          readonly y: number;
        }>;
      };
    }>;
    readonly worldNodes: Readonly<Record<string, unknown>>;
  };
};

const worldSpaceMod = jiti(
  join(ROOT, 'src/domains/world/atlas/atlas-world-space.ts'),
) as {
  localToWorld: (
    nodes: Readonly<Record<string, unknown>>,
    mapId: string,
    point: { readonly x: number; readonly y: number },
  ) =>
    | { readonly ok: true; readonly value: { readonly x: number; readonly y: number }; readonly depth: number }
    | { readonly ok: false; readonly error: string; readonly atMapId: string };
};

const goldenVisualMod = jiti(
  join(ROOT, 'src/domains/world/atlas/atlas-golden-visual.ts'),
) as {
  ATLAS_GOLDEN_VISUAL_TOLERANCE: { readonly maxDiffPixelRatio: number };
};

const PIXEL_RATIO = goldenVisualMod.ATLAS_GOLDEN_VISUAL_TOLERANCE.maxDiffPixelRatio;
const CAPTURE_SIZE = { width: 992, height: 600 } as const;

type SwsBridgeState = {
  readonly mode: 'webgl';
  readonly renderer: 'three-js';
  readonly camera: {
    readonly mode: 'diorama-oblique' | 'ortho-topdown' | 'perspective';
    readonly x: number;
    readonly z: number;
    readonly span: number;
    readonly yawRad: number;
    readonly pitchRad: number;
  };
  readonly worldCamera: {
    readonly focusWorld: { readonly x: number; readonly y: number; readonly z: number };
    readonly span: number;
    readonly yawRad: number;
    readonly pitchRad: number;
    readonly projection: 'diorama-oblique' | 'ortho-topdown' | 'perspective';
  };
  readonly calls: number;
  readonly triangles: number;
  readonly clearRootCount: number;
  readonly activeMapCount: number;
  readonly multiMap: {
    readonly activeMapIds: readonly string[];
    readonly activeEditorMapId: string | null;
    readonly groupCount: number;
    readonly liveGeometryCount: number;
    readonly clearRootCount: number;
    readonly incrementalSyncCount: number;
    readonly groupOpacities?: Readonly<
      Record<
        string,
        {
          readonly detailWeight: number;
          readonly opacity: number;
          readonly waterOpacity: number;
          readonly depth: number;
          readonly lodState: string;
          readonly exiting: boolean;
        }
      >
    >;
  };
  readonly portalTransitionVisible: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly ids: readonly string[];
};

type SwsAtlasBridge = {
  readonly getState: () => SwsBridgeState;
  readonly setCameraMode: (m: 'diorama-oblique' | 'ortho-topdown' | 'perspective') => void;
  readonly setYaw: (rad: number) => void;
  readonly setView: (
    next: Partial<{
      mode: 'diorama-oblique' | 'ortho-topdown' | 'perspective';
      x: number;
      z: number;
      span: number;
      yawRad: number;
      pitchRad: number;
    }>,
    animate?: boolean,
  ) => void;
  readonly projectWorldToScreen: (
    x: number,
    z: number,
    y?: number,
  ) => { readonly px: number; readonly py: number; readonly visible: boolean };
  readonly projectFeatureIdToScreen?: (
    featureId: string,
  ) => { readonly px: number; readonly py: number; readonly visible: boolean; readonly y: number } | null;
  readonly pickAt: (px: number, py: number) => string | null;
  readonly getRendererInfo: () => {
    readonly webglRenderer: string;
    readonly webglVendor: string;
    readonly isSoftwareWebgl: boolean;
  };
  readonly getDocObject: (
    id: string,
  ) => {
    readonly id: string;
    readonly type: string;
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly angle?: number;
  } | null;
};

/** Resolve exact World-Space coordinates along the 6-level Dornhain reference chain. */
function computeReferenceChainWorldPoints() {
  const bundle = defaultWorldMod.buildCalibratedDefaultWorld();
  const findMap = (title: string) => {
    const m = bundle.maps.find((entry) => entry.title === title);
    if (!m) throw new Error(`Default world map not found: ${title}`);
    return m;
  };
  const project = (seedKey: string, pt: { x: number; y: number }) => {
    const res = worldSpaceMod.localToWorld(bundle.worldNodes, seedKey, pt);
    if (!res.ok) throw new Error(`localToWorld failed for ${seedKey}: ${res.error}`);
    return res.value;
  };

  const westmark = findMap('Kontinent Westmark');
  const nordreich = findMap('Nordreich');
  const dornhain = findMap('Dornhain');
  const taverne = findMap('Taverne Zum Flüstern');
  const schankraum = findMap('Schankraum');
  const tableLocal = schankraum.buildCanvas().objects.find((o) => o.id === 'g.tav.table');
  if (!tableLocal) throw new Error('g.tav.table missing from Schankraum default world');

  return {
    world: { x: 500, y: 500 },
    westmark: project(westmark.seedKey, { x: 500, y: 500 }),
    nordreich: project(nordreich.seedKey, { x: 500, y: 500 }),
    dornhain: project(dornhain.seedKey, { x: 500, y: 500 }),
    taverne: project(taverne.seedKey, { x: 500, y: 500 }),
    schankraum: project(schankraum.seedKey, { x: 500, y: 500 }),
    tableWorld: project(schankraum.seedKey, { x: tableLocal.x, y: tableLocal.y }),
    tableLocal: { x: tableLocal.x, y: tableLocal.y },
  };
}

async function readBridgeState(page: Page): Promise<SwsBridgeState> {
  const state = await page.evaluate(() => {
    const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
    return b?.getState() ?? null;
  });
  expect(state, '__sagatreeAtlas.getState()').toBeTruthy();
  return state!;
}

/** Wait until WorldAtlasWorkbench has hydrated located child maps into the Multi-Map Scene Graph. */
async function waitMultiMapHydrated(page: Page): Promise<SwsBridgeState> {
  await expect
    .poll(
      async () => {
        const s = await page.evaluate(() => {
          const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
          return b?.getState()?.multiMap?.groupCount ?? 0;
        });
        return s;
      },
      { timeout: 30_000, message: 'Multi-Map Scene Graph child map hydration' },
    )
    .toBeGreaterThanOrEqual(2);
  return readBridgeState(page);
}

/**
 * Wait until `g.tav.table` appears in visible rendered ids. With pickable-only
 * `getRenderedIds` + indoor opacity snap, that is the honest Multi-Map pick
 * readiness signal (no depth/id-regex on opaque map UUID variants). VS-08 still
 * confirms `pickAt`. Never require `activeMapIds.length >= 6`.
 */
async function waitSchankraumGeometryLive(page: Page): Promise<SwsBridgeState> {
  await expect
    .poll(
      async () => {
        return page.evaluate(() => {
          const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
          const st = b?.getState();
          if (!st?.ids.includes('g.tav.table')) return 0;
          return 1;
        });
      },
      {
        timeout: 90_000,
        message: 'Schankraum pickable (g.tav.table in visible Multi-Map ids)',
      },
    )
    .toBe(1);
  return readBridgeState(page);
}

/** After setView, poll until bridge camera.span matches the stop (no wall-clock sleep). */
async function waitCameraSpanNear(page: Page, span: number, timeoutMs = 15_000): Promise<void> {
  const tol = Math.max(0.01, span * 0.08);
  await expect
    .poll(
      async () => {
        const cur = await page.evaluate(() => {
          const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
          return b?.getState().camera.span ?? Number.POSITIVE_INFINITY;
        });
        return Math.abs(cur - span) <= tol ? 1 : 0;
      },
      { timeout: timeoutMs, message: `camera.span near ${span}` },
    )
    .toBe(1);
}

async function waitRafFrames(page: Page, count = 3): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let left = n;
        let sawRaf = false;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const tick = () => {
          sawRaf = true;
          left -= 1;
          if (left <= 0) finish();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        // Stall escape only after ≥1 real rAF (software-GL frames often exceed 250ms).
        const armStallEscape = () => {
          if (done) return;
          if (!sawRaf) {
            requestAnimationFrame(armStallEscape);
            return;
          }
          setTimeout(finish, Math.max(800, n * 120));
        };
        requestAnimationFrame(armStallEscape);
      }),
    count,
  );
}

/** Hide floating chrome over the Three.js stage for deterministic WebGL pixel-diff captures. */
async function hideStageChromeForCapture(page: Page): Promise<void> {
  await page.evaluate((size) => {
    const markHidden = (el: Element | null) => {
      if (!(el instanceof HTMLElement)) return;
      if (el.dataset.swsCaptureHide === '1') return;
      el.dataset.swsCaptureHide = '1';
      el.dataset.swsPrevVisibility = el.style.visibility;
      el.dataset.swsPrevDisplay = el.style.display;
      el.style.visibility = 'hidden';
      el.style.display = 'none';
    };

    const ws = document.querySelector('[data-atlas-three-workstation]') as HTMLElement | null;
    if (ws) {
      // Hide every floating HUD sibling after the full-bleed canvas container (first child).
      Array.from(ws.children).forEach((child, idx) => {
        if (idx > 0) markHidden(child);
      });
      ws.dataset.swsPrevW = ws.style.width;
      ws.dataset.swsPrevH = ws.style.height;
      ws.style.width = `${size.width}px`;
      ws.style.height = `${size.height}px`;
      const canvas = ws.querySelector('canvas');
      if (canvas) {
        canvas.style.width = `${size.width}px`;
        canvas.style.height = `${size.height}px`;
      }
      window.dispatchEvent(new Event('resize'));
    }

    document
      .querySelectorAll(
        [
          '[data-atlas-prototype-bar]',
          '[data-atlas-surface-actions]',
          '[data-atlas-surface-bar]',
          '[data-atlas-dungeon-forge-3d]',
          '[data-atlas-dungeon-forge]',
          '[data-atlas-surface-toggle]',
          '[data-atlas-missing-detail]',
          '[data-atlas-pin-tier]',
        ].join(', '),
      )
      .forEach((el) => markHidden(el));
  }, CAPTURE_SIZE);
  await waitRafFrames(page, 4);
  await page.waitForTimeout(300);
}

async function restoreStageChrome(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.querySelectorAll<HTMLElement>('[data-sws-capture-hide="1"]').forEach((el) => {
      el.style.visibility = el.dataset.swsPrevVisibility ?? '';
      el.style.display = el.dataset.swsPrevDisplay ?? '';
      delete el.dataset.swsPrevVisibility;
      delete el.dataset.swsPrevDisplay;
      delete el.dataset.swsCaptureHide;
    });
    const ws = document.querySelector('[data-atlas-three-workstation]') as HTMLElement | null;
    if (ws) {
      ws.style.width = ws.dataset.swsPrevW ?? '';
      ws.style.height = ws.dataset.swsPrevH ?? '';
      delete ws.dataset.swsPrevW;
      delete ws.dataset.swsPrevH;
      const canvas = ws.querySelector('canvas');
      if (canvas) {
        canvas.style.width = '';
        canvas.style.height = '';
      }
      window.dispatchEvent(new Event('resize'));
    }
  });
}

async function openLayersAndSelectMap(page: Page, mapLabel: string): Promise<void> {
  const layersBtn = page.locator('[data-atlas-panel-fold="layers"]').first();
  await expect(layersBtn).toBeVisible({ timeout: 20_000 });
  const expanded = await layersBtn.getAttribute('aria-expanded');
  if (expanded !== 'true') {
    // Force: continuous Three/HUD motion can block Playwright's "stable" actionability.
    await layersBtn.click({ force: true });
  }
  const aside = page.locator('aside[aria-label="Welthierarchie und Ebenen"]').first();
  await expect(aside).toBeVisible({ timeout: 15_000 });

  const search = aside.locator('input[aria-label="Ebenen durchsuchen"]').first();
  await search.fill(mapLabel);
  await waitRafFrames(page, 2);

  // Row accessible names include a sub-label ("Raum", "Ort", …) — use nav-node + hasText.
  // Edit action keeps an exact name so it does not collide with the row.
  const rowBtn = aside.locator('button[data-atlas-nav-node]').filter({ hasText: mapLabel }).first();
  const editBtn = aside.getByRole('button', { name: `${mapLabel} bearbeiten`, exact: true });
  await expect(rowBtn.or(editBtn).first(), `layers row/edit for ${mapLabel}`).toBeVisible({
    timeout: 15_000,
  });
  await search.fill('');
  // Prefer explicit document-edit action when present (VS-09 path).
  await expect(editBtn.or(rowBtn).first()).toBeVisible({ timeout: 10_000 });
  if (await editBtn.isVisible()) {
    await editBtn.click({ force: true });
  } else {
    await rowBtn.click({ force: true });
  }
  await waitAtlas3dReady(page);
  await waitRafFrames(page, 4);
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

test.describe('SWS-04 G6 — Shared World Space Vertical Slice (Host Browser E2E)', () => {
  test.skip(!HOST, 'requires SAGATREE_BROWSER_E2E_HOST=1 (run via npm run test:e2e)');

  test('VS-01/02/03/05/06/13/14/15: continuous zoom without clearRoot, 2D↔3D continuity & perf trace', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const ref = computeReferenceChainWorldPoints();

    await page.setViewportSize({ width: 1280, height: 800 });
    await openDornhainAtlas3d(page);
    const initial = await waitMultiMapHydrated(page);

    expect(initial.clearRootCount, 'initial clearRootCount').toBe(0);
    expect(initial.portalTransitionVisible, 'initial portalTransitionVisible').toBe(false);

    // 1. Continuous 6-level zoom ladder (Welt → Westmark → Nordreich → Dornhain → Taverne → Schankraum)
    const checkpoints = [
      { id: 'welt', x: ref.world.x, z: ref.world.y, span: 500 },
      { id: 'westmark', x: ref.westmark.x, z: ref.westmark.y, span: 160 },
      { id: 'nordreich', x: ref.nordreich.x, z: ref.nordreich.y, span: 40 },
      { id: 'dornhain', x: ref.dornhain.x, z: ref.dornhain.y, span: 2.5 },
      { id: 'taverne', x: ref.taverne.x, z: ref.taverne.y, span: 0.25 },
      { id: 'schankraum', x: ref.tableWorld.x, z: ref.tableWorld.y, span: 0.06 },
    ] as const;

    const fixedYaw = 0.58;
    const zoomTrace = await page.evaluate(
      async ({ stops, yawRad }) => {
        const bridge = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
        if (!bridge) throw new Error('__sagatreeAtlas missing');

        const nextFrame = () =>
          new Promise<number>((resolve) => requestAnimationFrame((ts) => resolve(ts)));

        const readHeapMb = (): number | null => {
          const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
          return mem && typeof mem.usedJSHeapSize === 'number'
            ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 100) / 100
            : null;
        };

        const frameDeltasMs: number[] = [];
        const checkpointSnapshots: Array<{
          id: string;
          span: number;
          focusX: number;
          focusY: number;
          yawRad: number;
          clearRootCount: number;
          portalTransitionVisible: boolean;
          activeMapIds: readonly string[];
          activeEditorMapId: string | null;
          activeMapCount: number;
          groupCount: number;
          calls: number;
          triangles: number;
        }> = [];

        let maxClearRoot = 0;
        let sawPortalOverlay = false;
        let maxActiveMaps = 0;
        let maxYawDrift = 0;
        let maxFocusJump = 0;

        // Position at start stop before measuring continuous zoom frames.
        bridge.setView(
          {
            mode: 'diorama-oblique',
            x: stops[0]!.x,
            z: stops[0]!.z,
            span: stops[0]!.span,
            yawRad,
            pitchRad: 0.94,
          },
          false,
        );
        await nextFrame();
        let prevTs = await nextFrame();
        let prevFocus = bridge.getState().worldCamera.focusWorld;

        // Smooth logarithmic span interpolation between consecutive stops (10 frames/segment = 50 zoom frames).
        for (let s = 0; s < stops.length; s += 1) {
          const from = stops[Math.max(0, s - 1)]!;
          const to = stops[s]!;
          const steps = s === 0 ? 1 : 10;
          for (let step = 1; step <= steps; step += 1) {
            const t = step / steps;
            const x = from.x + (to.x - from.x) * t;
            const z = from.z + (to.z - from.z) * t;
            const span = from.span * Math.pow(to.span / from.span, t);
            bridge.setView({ x, z, span, yawRad }, false);
            const ts = await nextFrame();
            const dt = ts - prevTs;
            if (dt > 0 && dt < 2000) frameDeltasMs.push(Math.round(dt * 100) / 100);
            prevTs = ts;

            const st = bridge.getState();
            maxClearRoot = Math.max(maxClearRoot, st.clearRootCount, st.multiMap.clearRootCount);
            if (st.portalTransitionVisible) sawPortalOverlay = true;
            maxActiveMaps = Math.max(maxActiveMaps, st.multiMap.activeMapIds.length);
            maxYawDrift = Math.max(maxYawDrift, Math.abs(st.worldCamera.yawRad - yawRad));
            const focusJump = Math.hypot(
              st.worldCamera.focusWorld.x - x,
              st.worldCamera.focusWorld.y - z,
            );
            maxFocusJump = Math.max(maxFocusJump, focusJump);
            prevFocus = st.worldCamera.focusWorld;
          }

          const cp = bridge.getState();
          checkpointSnapshots.push({
            id: to.id,
            span: Math.round(cp.worldCamera.span * 10000) / 10000,
            focusX: Math.round(cp.worldCamera.focusWorld.x * 10000) / 10000,
            focusY: Math.round(cp.worldCamera.focusWorld.y * 10000) / 10000,
            yawRad: Math.round(cp.worldCamera.yawRad * 10000) / 10000,
            clearRootCount: cp.clearRootCount,
            portalTransitionVisible: cp.portalTransitionVisible,
            activeMapIds: cp.multiMap.activeMapIds,
            activeEditorMapId: cp.multiMap.activeEditorMapId,
            activeMapCount: cp.activeMapCount,
            groupCount: cp.multiMap.groupCount,
            calls: cp.calls,
            triangles: cp.triangles,
          });
        }

        // VS-14: 5× Welt → Raum → Welt cycle heap stability check
        const heapSamplesMb: number[] = [];
        const h0 = readHeapMb();
        if (h0 !== null) heapSamplesMb.push(h0);
        for (let cycle = 0; cycle < 5; cycle += 1) {
          for (const stop of [...stops, ...[...stops].reverse()]) {
            bridge.setView({ x: stop.x, z: stop.z, span: stop.span, yawRad }, false);
            await nextFrame();
            const st = bridge.getState();
            maxClearRoot = Math.max(maxClearRoot, st.clearRootCount, st.multiMap.clearRootCount);
            if (st.portalTransitionVisible) sawPortalOverlay = true;
            maxActiveMaps = Math.max(maxActiveMaps, st.multiMap.activeMapIds.length);
          }
          const hc = readHeapMb();
          if (hc !== null) heapSamplesMb.push(hc);
        }

        return {
          rendererInfo: bridge.getRendererInfo(),
          frameDeltasMs,
          checkpointSnapshots,
          maxClearRoot,
          sawPortalOverlay,
          maxActiveMaps,
          maxYawDrift,
          maxFocusJump,
          lastFocus: prevFocus,
          heapSamplesMb,
        };
      },
      { stops: checkpoints, yawRad: fixedYaw },
    );

    // VS-01 / VS-13: Zero clearRoot across entire zoom + 5 cycles
    expect(zoomTrace.maxClearRoot, 'VS-01/13 clearRootCount === 0').toBe(0);
    // VS-03: Zero portal transition overlay during spatial zoom
    expect(zoomTrace.sawPortalOverlay, 'VS-03 portalTransitionVisible === false').toBe(false);
    // VS-02 / VS-05: Continuous focus & preserved yaw without resets
    expect(zoomTrace.maxYawDrift, 'VS-05 yaw preserved').toBeLessThan(1e-3);
    expect(zoomTrace.maxFocusJump, 'VS-02 continuous focusWorld').toBeLessThan(1e-2);
    // A.2: Active simultaneously rendered maps bounded — same constant as product
    // DEFAULT_ATLAS_WORLD_SCENE_PLAN_CONFIG.maxActiveMaps (SWS keep-coarse = 10).
    const a2MaxActiveMaps = 10;
    expect(zoomTrace.maxActiveMaps, `A.2 simultaneously active maps <= ${a2MaxActiveMaps}`).toBeLessThanOrEqual(
      a2MaxActiveMaps,
    );
    const weltCp = zoomTrace.checkpointSnapshots[0]!;
    const schankraumCp = zoomTrace.checkpointSnapshots[zoomTrace.checkpointSnapshots.length - 1]!;
    expect(weltCp.activeEditorMapId, 'Welt active editor map id').toBeTruthy();
    expect(schankraumCp.activeEditorMapId, 'Schankraum active editor map id').toBeTruthy();
    expect(
      schankraumCp.activeEditorMapId,
      'VS-01 deep zoom switches active editor map context without clearRoot',
    ).not.toBe(weltCp.activeEditorMapId);
    expect(
      schankraumCp.activeMapIds.length,
      'VS-01 multi-map keeps active map groups mounted',
    ).toBeGreaterThanOrEqual(2);

    // 2. VS-06: 2D ↔ 3D projection mode switch preserves focusWorld, yawRad, and span
    const modeTestYaw = 1.12;
    const modeTestFocus = { x: ref.dornhain.x, z: ref.dornhain.y, span: 2.4 };
    const modeSwitchResult = await page.evaluate(
      async ({ target, yaw }) => {
        const bridge = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
        if (!bridge) throw new Error('__sagatreeAtlas missing');
        const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

        bridge.setView(
          { mode: 'diorama-oblique', x: target.x, z: target.z, span: target.span, yawRad: yaw },
          false,
        );
        await nextFrame();
        const before = bridge.getState().worldCamera;

        bridge.setCameraMode('ortho-topdown');
        await nextFrame();
        const after2d = bridge.getState().worldCamera;

        bridge.setCameraMode('perspective');
        await nextFrame();
        const afterPersp = bridge.getState().worldCamera;

        bridge.setCameraMode('diorama-oblique');
        await nextFrame();
        const afterBack = bridge.getState().worldCamera;

        return {
          before,
          after2d,
          afterPersp,
          afterBack,
          clearRootCount: bridge.getState().clearRootCount,
        };
      },
      { target: modeTestFocus, yaw: modeTestYaw },
    );

    for (const snap of [modeSwitchResult.after2d, modeSwitchResult.afterPersp, modeSwitchResult.afterBack]) {
      expect(Math.abs(snap.focusWorld.x - modeSwitchResult.before.focusWorld.x)).toBeLessThan(1e-3);
      expect(Math.abs(snap.focusWorld.y - modeSwitchResult.before.focusWorld.y)).toBeLessThan(1e-3);
      expect(Math.abs(snap.yawRad - modeTestYaw)).toBeLessThan(1e-3);
      expect(Math.abs(snap.span - modeTestFocus.span)).toBeLessThan(1e-3);
    }
    expect(modeSwitchResult.after2d.projection).toBe('ortho-topdown');
    expect(modeSwitchResult.afterPersp.projection).toBe('perspective');
    expect(modeSwitchResult.afterBack.projection).toBe('diorama-oblique');
    expect(modeSwitchResult.clearRootCount).toBe(0);

    // 3. VS-15: Write real performance metrics to `.qa/evidence/sws-vertical-slice/perf.json`
    const sortedDeltas = [...zoomTrace.frameDeltasMs].sort((a, b) => a - b);
    const p50Ms = percentile(sortedDeltas, 50);
    const p95Ms = percentile(sortedDeltas, 95);
    const maxMs = sortedDeltas.length > 0 ? sortedDeltas[sortedDeltas.length - 1]! : 0;
    const avgMs =
      sortedDeltas.length > 0
        ? sortedDeltas.reduce((acc, v) => acc + v, 0) / sortedDeltas.length
        : 0;
    const avgFps = avgMs > 0 ? Math.round((1000 / avgMs) * 10) / 10 : 0;
    const p95Fps = p95Ms > 0 ? Math.round((1000 / p95Ms) * 10) / 10 : 0;

    let heapDriftPct: number | null = null;
    if (zoomTrace.heapSamplesMb.length >= 2) {
      const first = zoomTrace.heapSamplesMb[0]!;
      const last = zoomTrace.heapSamplesMb[zoomTrace.heapSamplesMb.length - 1]!;
      heapDriftPct = first > 0 ? Math.round(((last - first) / first) * 10000) / 100 : 0;
    }

    const profileLabel = zoomTrace.rendererInfo.isSoftwareWebgl ? 'software-ci' : 'target-desktop';
    const perfEvidence = {
      capturedAt: new Date().toISOString(),
      spec: 'e2e/sws-vertical-slice.spec.ts',
      hardwareProfile: profileLabel,
      rendererInfo: zoomTrace.rendererInfo,
      hardwareVerified: !zoomTrace.rendererInfo.isSoftwareWebgl,
      budgetsA2: {
        maxSimultaneousActiveMaps: a2MaxActiveMaps,
        frameP95MsSoft: 33.3,
        frameP95MsTarget: 16.7,
        clearRootCountTarget: 0,
        maxHeapDriftPct: 10,
      },
      measured: {
        frameSamples: sortedDeltas.length,
        frameP50Ms: p50Ms,
        frameP95Ms: p95Ms,
        frameMaxMs: maxMs,
        frameAvgMs: Math.round(avgMs * 100) / 100,
        avgFps,
        p95Fps,
        clearRootCount: zoomTrace.maxClearRoot,
        portalOverlayTriggered: zoomTrace.sawPortalOverlay,
        maxSimultaneousActiveMaps: zoomTrace.maxActiveMaps,
        maxYawDriftRad: zoomTrace.maxYawDrift,
        maxFocusJumpWorldUnits: zoomTrace.maxFocusJump,
        heapSamplesMb: zoomTrace.heapSamplesMb,
        heapDriftPct,
      },
      budgetChecks: {
        activeMapsWithinBudget: zoomTrace.maxActiveMaps <= a2MaxActiveMaps,
        clearRootZero: zoomTrace.maxClearRoot === 0,
        portalOverlayZero: !zoomTrace.sawPortalOverlay,
        frameP95Within30FpsSoft: p95Ms <= 33.3,
        frameP95Within60FpsTarget: p95Ms <= 16.7,
        heapWithin10PctDrift: heapDriftPct === null ? null : heapDriftPct <= 10,
      },
      checkpoints: zoomTrace.checkpointSnapshots,
      modeSwitch2d3d: {
        yawPreserved: Math.abs(modeSwitchResult.after2d.yawRad - modeTestYaw) < 1e-3,
        focusPreserved:
          Math.abs(modeSwitchResult.after2d.focusWorld.x - modeSwitchResult.before.focusWorld.x) <
          1e-3,
        spanPreserved: Math.abs(modeSwitchResult.after2d.span - modeTestFocus.span) < 1e-3,
      },
    };
    writeFileSync(join(EVIDENCE_DIR, 'perf.json'), `${JSON.stringify(perfEvidence, null, 2)}\n`);
  });

  test('VS-04/12: Golden Visual multi-level screenshot baselines (geometry consistency, no Z-fighting)', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const ref = computeReferenceChainWorldPoints();

    await page.setViewportSize({ width: 1280, height: 800 });
    await openDornhainAtlas3d(page);
    await waitMultiMapHydrated(page);

    const cameras = [
      {
        id: 'sws-01-world',
        snapshot: 'sws-01-world.png',
        view: { mode: 'diorama-oblique' as const, x: ref.world.x, z: ref.world.y, span: 430, yawRad: 0.42, pitchRad: 0.94 },
      },
      {
        id: 'sws-02-land-nordreich',
        snapshot: 'sws-02-land-nordreich.png',
        view: { mode: 'diorama-oblique' as const, x: ref.nordreich.x, z: ref.nordreich.y, span: 42, yawRad: 0.42, pitchRad: 0.92 },
      },
      {
        id: 'sws-03-ort-dornhain',
        snapshot: 'sws-03-ort-dornhain.png',
        view: { mode: 'diorama-oblique' as const, x: ref.dornhain.x, z: ref.dornhain.y, span: 2.2, yawRad: 0.42, pitchRad: 0.88 },
      },
      {
        id: 'sws-04-raum-schankraum',
        snapshot: 'sws-04-raum-schankraum.png',
        view: { mode: 'diorama-oblique' as const, x: ref.tableWorld.x, z: ref.tableWorld.y, span: 0.09, yawRad: 0.42, pitchRad: 1.02 },
      },
    ];

    await hideStageChromeForCapture(page);
    const captureMeta: Array<{
      id: string;
      snapshot: string;
      clearRootCount: number;
      activeMapIds: readonly string[];
      activeEditorMapId: string | null;
      triangles: number;
      pixelDiffMode: 'hardware-baseline' | 'software-ci-structural';
    }> = [];

    try {
      const canvas = page.locator('[data-atlas-three-workstation] canvas').first();
      await expect(canvas).toBeVisible({ timeout: 20_000 });
      const box = await canvas.boundingBox();
      expect(box, 'Three.js canvas boundingBox').toBeTruthy();
      const clip = {
        x: box!.x,
        y: box!.y,
        width: Math.min(CAPTURE_SIZE.width, Math.round(box!.width)),
        height: Math.min(CAPTURE_SIZE.height, Math.round(box!.height)),
      };
      expect(clip.width).toBe(CAPTURE_SIZE.width);
      expect(clip.height).toBe(CAPTURE_SIZE.height);

      const rendererInfo = await page.evaluate(() => {
        const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
        return b?.getRendererInfo() ?? { webglRenderer: 'unknown', webglVendor: 'unknown', isSoftwareWebgl: true };
      });
      // Committed Playwright PNGs are hardware-Metal references (Nov 2026). SwiftShader CI
      // diverges on shared-terrain + SCM outlines (~0.16 ratio) — keep structural VS-04/12
      // gates fail-closed, and reserve toHaveScreenshot for real GPU runs.
      const pixelDiffMode = rendererInfo.isSoftwareWebgl
        ? ('software-ci-structural' as const)
        : ('hardware-baseline' as const);

      for (const cam of cameras) {
        await page.evaluate((v) => {
          const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
          if (!b) throw new Error('__sagatreeAtlas missing');
          b.setView(v, false);
        }, cam.view);
        await waitRafFrames(page, 6);
        await page.waitForTimeout(250);

        const st = await readBridgeState(page);
        expect(st.clearRootCount, `${cam.id} clearRootCount`).toBe(0);
        expect(st.triangles, `${cam.id} rendered triangles > 0`).toBeGreaterThan(0);

        const rawPath = join(EVIDENCE_DIR, cam.snapshot);
        await page.screenshot({ path: rawPath, clip, animations: 'disabled' });
        if (pixelDiffMode === 'hardware-baseline') {
          await expect(page).toHaveScreenshot(cam.snapshot, {
            clip,
            maxDiffPixelRatio: PIXEL_RATIO,
            animations: 'disabled',
          });
        } else {
          // Software CI: Metal PNG baselines diverge (~0.16). Still fail-closed on a
          // non-blank capture + multi-map continuity (clearRoot/triangles already asserted).
          const png = await page.screenshot({ clip, animations: 'disabled' });
          expect(png.byteLength, `${cam.id} software capture not empty`).toBeGreaterThan(8_000);
          const sample = await page.evaluate(async (b64) => {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
            const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
            const c = document.createElement('canvas');
            c.width = bmp.width;
            c.height = bmp.height;
            const ctx = c.getContext('2d');
            if (!ctx) return { distinct: 0, std: 0 };
            ctx.drawImage(bmp, 0, 0);
            const { data } = ctx.getImageData(0, 0, c.width, c.height);
            const hist = new Set<number>();
            let sum = 0;
            let sumSq = 0;
            let n = 0;
            for (let i = 0; i < data.length; i += 16) {
              const r = data[i]!;
              const g = data[i + 1]!;
              const b = data[i + 2]!;
              hist.add((r << 16) | (g << 8) | b);
              const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              sum += y;
              sumSq += y * y;
              n += 1;
            }
            const mean = sum / Math.max(1, n);
            const std = Math.sqrt(Math.max(0, sumSq / Math.max(1, n) - mean * mean));
            return { distinct: hist.size, std };
          }, png.toString('base64'));
          expect(sample.distinct, `${cam.id} software capture not flat/blank`).toBeGreaterThanOrEqual(24);
          expect(sample.std, `${cam.id} software capture has contrast`).toBeGreaterThanOrEqual(4);
          test.info().annotations.push({
            type: 'sws-golden-software-ci',
            description: `${cam.id}: structural capture gates on ${rendererInfo.webglRenderer} (distinct=${sample.distinct}, std=${sample.std.toFixed(1)})`,
          });
        }

        captureMeta.push({
          id: cam.id,
          snapshot: cam.snapshot,
          clearRootCount: st.clearRootCount,
          activeMapIds: st.multiMap.activeMapIds,
          activeEditorMapId: st.multiMap.activeEditorMapId,
          triangles: st.triangles,
          pixelDiffMode,
        });
      }
    } finally {
      await restoreStageChrome(page);
    }

    writeFileSync(
      join(EVIDENCE_DIR, 'golden-captures.json'),
      `${JSON.stringify({ capturedAt: new Date().toISOString(), maxDiffPixelRatio: PIXEL_RATIO, captures: captureMeta }, null, 2)}\n`,
    );
  });

  test('VS-08/09/10/11: Multi-Map raycast pick, 3D move, Undo/Redo, Host upsertMap persist & reload', async ({
    page,
  }) => {
    // Software CI: LOD settle + opacity wait + pick + VS-09/10/11 under one budget.
    test.setTimeout(360_000);
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const ref = computeReferenceChainWorldPoints();

    await page.setViewportSize({ width: 1280, height: 800 });
    await openDornhainAtlas3d(page);
    await waitMultiMapHydrated(page);

    // 1. VS-08: Multi-Map raycast hits `g.tav.table` in world-focus (not document-edit).
    // Indoor opacity snaps on LOD activate (product fix); ladder waits on camera.span.
    const tableWorldViews = [
      {
        mode: 'diorama-oblique' as const,
        x: ref.tableWorld.x,
        z: ref.tableWorld.y,
        span: 0.08,
        yawRad: 0.42,
        pitchRad: 1.05,
      },
      {
        mode: 'ortho-topdown' as const,
        x: ref.tableWorld.x,
        z: ref.tableWorld.y,
        span: 0.12,
        yawRad: 0,
        pitchRad: Math.PI / 2,
      },
      {
        mode: 'diorama-oblique' as const,
        x: ref.tableWorld.x,
        z: ref.tableWorld.y,
        span: 0.18,
        yawRad: 0.2,
        pitchRad: 0.95,
      },
    ] as const;
    const zoomLadder = [
      { x: ref.world.x, z: ref.world.y, span: 500 },
      { x: ref.westmark.x, z: ref.westmark.y, span: 160 },
      { x: ref.nordreich.x, z: ref.nordreich.y, span: 40 },
      { x: ref.dornhain.x, z: ref.dornhain.y, span: 2.5 },
      { x: ref.taverne.x, z: ref.taverne.y, span: 0.25 },
      { x: ref.tableWorld.x, z: ref.tableWorld.y, span: 0.08 },
    ] as const;
    for (const stop of zoomLadder) {
      await page.evaluate((v) => {
        const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
        if (!b) throw new Error('__sagatreeAtlas missing');
        b.setView(
          { mode: 'diorama-oblique', x: v.x, z: v.z, span: v.span, yawRad: 0.42, pitchRad: 1.05 },
          false,
        );
      }, stop);
      await waitCameraSpanNear(page, stop.span);
      await waitRafFrames(page, 4);
    }
    const schankraumPin = page
      .locator('[data-atlas-three-workstation]')
      .getByRole('button', { name: 'Schankraum' })
      .first();
    if ((await schankraumPin.count()) > 0) {
      await schankraumPin.click({ force: true });
    } else {
      // Software CI may omit the HUD pin — focus via layers nav (row, not edit)
      // so LOD promotes Schankraum without entering document-edit local coords.
      const layersBtn = page.locator('[data-atlas-panel-fold="layers"]').first();
      await layersBtn.click({ force: true });
      await expect(layersBtn).toHaveAttribute('aria-expanded', 'true', { timeout: 10_000 });
      const aside = page.locator('aside[aria-label="Welthierarchie und Ebenen"]').first();
      await expect(aside).toBeVisible({ timeout: 15_000 });
      const rowBtn = aside
        .locator('button[data-atlas-nav-node]')
        .filter({ hasText: 'Schankraum' })
        .first();
      await expect(rowBtn).toBeVisible({ timeout: 15_000 });
      await rowBtn.click({ force: true });
    }
    // Product focus path only — poll until pin/layers promoted Schankraum (no test-bridge force).
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
            const st = b?.getState() as
              | (SwsBridgeState & {
                  readonly focusIntent?: { readonly targetMapId?: string | null } | null;
                  readonly zoomLayer?: {
                    readonly activeMapId?: string | null;
                    readonly activeLabelDe?: string | null;
                  };
                })
              | undefined;
            if (!st) return 0;
            // Require Schankraum signals only — any prior ladder activeMapId is a no-op trap.
            const label = st.zoomLayer?.activeLabelDe ?? '';
            if (label.includes('Schankraum')) return 1;
            if (st.ids.includes('g.tav.table')) return 1;
            return 0;
          }),
        { timeout: 30_000, message: 'VS-08: Schankraum focused via pin/layers' },
      )
      .toBe(1);
    await page.evaluate((v) => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      b?.setView(v, false);
    }, tableWorldViews[0]);
    await waitCameraSpanNear(page, tableWorldViews[0].span);
    const worldMounted = await waitSchankraumGeometryLive(page);
    expect(worldMounted.clearRootCount, 'VS-08 clearRootCount === 0 after LOD mount').toBe(0);
    expect(worldMounted.ids.includes('g.tav.table'), 'VS-08 g.tav.table mounted in Multi-Map').toBe(
      true,
    );

    const pickOffsets = [
      [0, 0],
      [0, -4],
      [0, -8],
      [0, -12],
      [0, -16],
      [4, 0],
      [-4, 0],
      [8, 0],
      [-8, 0],
      [0, 4],
      [0, 8],
      [6, -6],
      [-6, -6],
      [8, -10],
      [-8, -10],
      [12, 0],
      [-12, 0],
      [16, -8],
      [-16, -8],
    ] as const;

    let multiMapPick: {
      proj: { px: number; py: number; visible: boolean };
      hit: string | null;
      hitOffset: readonly [number, number];
      clearRootCount: number;
      activeEditorMapId: string | null;
      activeMapIds: readonly string[];
      hasTableId: boolean;
      viewMode: string;
    } | null = null;

    let viewCursor = 0;
    await expect
      .poll(
        async () => {
          const view = tableWorldViews[viewCursor % tableWorldViews.length]!;
          viewCursor += 1;
          await page.evaluate((v) => {
            const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
            b?.setView(v, false);
          }, view);
          await waitRafFrames(page, 4);
          multiMapPick = await page.evaluate(
            ({ pt, offsets, viewMode }) => {
              const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
              if (!b) throw new Error('__sagatreeAtlas missing');
              // Prefer mesh-center projection — indoor table Y sits above ground.
              const featureProj = b.projectFeatureIdToScreen?.('g.tav.table');
              const proj =
                featureProj?.visible === true
                  ? { px: featureProj.px, py: featureProj.py, visible: true }
                  : b.projectWorldToScreen(pt.x, pt.y);
              let hit: string | null = null;
              let hitOffset: readonly [number, number] = [0, 0];
              for (const [dx, dy] of offsets) {
                const cand = b.pickAt(proj.px + dx, proj.py + dy);
                if (cand === 'g.tav.table') {
                  hit = cand;
                  hitOffset = [dx, dy];
                  break;
                }
                if (!hit && cand) {
                  hit = cand;
                  hitOffset = [dx, dy];
                }
              }
              const st = b.getState();
              return {
                proj,
                hit,
                hitOffset,
                clearRootCount: st.clearRootCount,
                activeEditorMapId: st.multiMap.activeEditorMapId,
                activeMapIds: st.multiMap.activeMapIds,
                hasTableId: st.ids.includes('g.tav.table'),
                viewMode,
              };
            },
            { pt: ref.tableWorld, offsets: pickOffsets, viewMode: view.mode },
          );
          return multiMapPick.hit === 'g.tav.table' ? 1 : 0;
        },
        { timeout: 90_000, message: 'VS-08 multi-map raycast hits g.tav.table at tableWorld' },
      )
      .toBe(1);

    expect(multiMapPick, 'VS-08 pick sample').toBeTruthy();
    expect(multiMapPick!.clearRootCount, 'VS-08 clearRootCount === 0 during multi-map pick').toBe(0);
    expect(multiMapPick!.proj.visible, 'table projects inside viewport').toBe(true);
    expect(multiMapPick!.hasTableId, 'VS-08 g.tav.table in live ids').toBe(true);
    expect(multiMapPick!.hit, 'VS-08 multi-map raycast hits g.tav.table').toBe('g.tav.table');

    // 2. VS-09 / VS-11 / VS-10: document-edit starts here (local coords).
    await openLayersAndSelectMap(page, 'Schankraum');
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
            return b?.getDocObject('g.tav.table') ? 1 : 0;
          }),
        { timeout: 20_000, message: 'Schankraum doc loaded with g.tav.table' },
      )
      .toBe(1);
    await waitRafFrames(page, 6);

    const origObj = await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      return b?.getDocObject('g.tav.table') ?? null;
    });
    expect(origObj, 'g.tav.table exists in Schankraum doc').toBeTruthy();

    // Frame directly over the table in Schankraum for a clean 3D pointer drag.
    await page.evaluate((obj) => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      b?.setView(
        { mode: 'ortho-topdown', x: obj.x, z: obj.y, span: 260, yawRad: 0, pitchRad: Math.PI / 2 },
        false,
      );
    }, origObj!);
    await waitRafFrames(page, 6);

    // Open Werkzeuge, activate Move tool (`move`)
    const toolsBtn = page.locator('[data-atlas-panel-fold="tools"]').first();
    await expect(toolsBtn).toBeVisible({ timeout: 15_000 });
    if ((await toolsBtn.getAttribute('aria-expanded')) !== 'true') {
      await toolsBtn.click();
    }
    const moveToolBtn = page.locator('[data-atlas-3d-tool="move"]').first();
    await expect(moveToolBtn).toBeVisible({ timeout: 10_000 });
    await moveToolBtn.click();
    await expect(moveToolBtn).toHaveAttribute('aria-pressed', 'true');

    // Project table center on canvas and verify pickAt before dragging
    const canvas = page.locator('[data-atlas-three-workstation] canvas').first();
    const canvasBox = await canvas.boundingBox();
    expect(canvasBox, 'canvas box for drag').toBeTruthy();

    const dragStart = await page.evaluate((obj) => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      if (!b) throw new Error('__sagatreeAtlas missing');
      const proj = b.projectWorldToScreen(obj.x, obj.y);
      const picked = b.pickAt(proj.px, proj.py);
      return { proj, picked };
    }, origObj!);
    expect(dragStart.picked, 'table raycast hit in Schankraum editor').toBe('g.tav.table');

    const startClientX = canvasBox!.x + dragStart.proj.px;
    const startClientY = canvasBox!.y + dragStart.proj.py;
    const endClientX = startClientX + 90;
    const endClientY = startClientY + 55;

    // Watch for Host upsertMap network response (PUT/POST on atlas maps endpoint)
    let savedResponseSeen = false;
    page.on('response', (res) => {
      if (
        (res.request().method() === 'PUT' || res.request().method() === 'POST') &&
        res.url().includes('/atlas/maps') &&
        res.ok()
      ) {
        savedResponseSeen = true;
      }
    });

    // Perform smooth 3D Move drag (batched into ONE undoable history entry — SWS-08!)
    await page.mouse.move(startClientX, startClientY);
    await page.mouse.down();
    await page.mouse.move(endClientX, endClientY, { steps: 8 });
    await page.mouse.up();
    await waitRafFrames(page, 4);

    const movedObj = await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      return b?.getDocObject('g.tav.table') ?? null;
    });
    expect(movedObj, 'moved g.tav.table exists').toBeTruthy();
    const movedDist = Math.hypot(movedObj!.x - origObj!.x, movedObj!.y - origObj!.y);
    expect(movedDist, 'VS-09 table moved significantly in local coordinates').toBeGreaterThan(15);

    // VS-11: Undo restores exact original coordinates; Redo restores exact moved coordinates
    const undoBtn = page.locator('button[aria-label="Rückgängig"]').first();
    const redoBtn = page.locator('button[aria-label="Wiederholen"]').first();
    await expect(undoBtn).toBeEnabled({ timeout: 5_000 });
    await undoBtn.click();
    await waitRafFrames(page, 4);

    const afterUndoObj = await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      return b?.getDocObject('g.tav.table') ?? null;
    });
    expect(afterUndoObj, 'after Undo g.tav.table').toBeTruthy();
    expect(Math.abs(afterUndoObj!.x - origObj!.x), 'VS-11 Undo x restored').toBeLessThan(0.01);
    expect(Math.abs(afterUndoObj!.y - origObj!.y), 'VS-11 Undo y restored').toBeLessThan(0.01);

    await expect(redoBtn).toBeEnabled({ timeout: 5_000 });
    savedResponseSeen = false;
    await redoBtn.click();
    await waitRafFrames(page, 4);

    const afterRedoObj = await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      return b?.getDocObject('g.tav.table') ?? null;
    });
    expect(afterRedoObj, 'after Redo g.tav.table').toBeTruthy();
    expect(Math.abs(afterRedoObj!.x - movedObj!.x), 'VS-11 Redo x restored').toBeLessThan(0.01);
    expect(Math.abs(afterRedoObj!.y - movedObj!.y), 'VS-11 Redo y restored').toBeLessThan(0.01);

    // Wait for Host autosave (or trigger manual save if button is shown)
    const manualSaveBtn = page.getByRole('button', { name: /Speichern/i }).first();
    if ((await manualSaveBtn.count()) > 0 && (await manualSaveBtn.isEnabled().catch(() => false))) {
      await manualSaveBtn.click();
    }
    await expect
      .poll(() => (savedResponseSeen ? 1 : 0), {
        timeout: 20_000,
        message: 'Host upsertMap 200 OK after table move/redo',
      })
      .toBe(1);

    // VS-10: Reload page, re-open Schankraum, assert exact persisted position!
    await page.reload();
    await expect(page.locator('[data-world-atlas-workbench]').first()).toBeVisible({ timeout: 45_000 });
    await waitAtlas3dReady(page);
    await openLayersAndSelectMap(page, 'Schankraum');
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
            return b?.getDocObject('g.tav.table') ? 1 : 0;
          }),
        { timeout: 20_000, message: 'Reloaded Schankraum doc with g.tav.table' },
      )
      .toBe(1);

    const reloadedObj = await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: SwsAtlasBridge }).__sagatreeAtlas;
      return b?.getDocObject('g.tav.table') ?? null;
    });
    expect(reloadedObj, 'reloaded g.tav.table exists').toBeTruthy();
    expect(Math.abs(reloadedObj!.x - movedObj!.x), 'VS-10 persisted x after reload').toBeLessThan(0.01);
    expect(Math.abs(reloadedObj!.y - movedObj!.y), 'VS-10 persisted y after reload').toBeLessThan(0.01);

    writeFileSync(
      join(EVIDENCE_DIR, 'edit-persist.json'),
      `${JSON.stringify(
        {
          capturedAt: new Date().toISOString(),
          multiMapPick,
          origObj,
          movedObj,
          afterUndoObj,
          afterRedoObj,
          reloadedObj,
          movedDistanceLocalUnits: Math.round(movedDist * 100) / 100,
          hostUpsertMapPersisted: savedResponseSeen,
        },
        null,
        2,
      )}\n`,
    );
  });
});
