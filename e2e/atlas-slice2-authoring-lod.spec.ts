/**
 * Slice 2 Host Browser E2E — #1309 Three.js Authoring Parity & #1298 Multi-LOD Procedural Meshes.
 * Location: e2e/atlas-slice2-authoring-lod.spec.ts
 *
 * Runs against real Host SQLite + Better Auth + Vite proxy (`openDornhainAtlas3d`).
 * Restores Dornhain map snapshot via `about:blank` + 3x retry in `finally` so shared-DB CI
 * stays completely isolated for subsequent specs.
 */

import { expect, test, type Page } from '@playwright/test';
import { openDornhainAtlas3d, waitAtlas3dReady } from './helpers/atlas-host';

const HOST = process.env.SAGATREE_BROWSER_E2E_HOST === '1';

type AtlasBridgeState = {
  readonly mode: string;
  readonly renderer: string;
  readonly editMode: 'world-focus' | 'document-edit';
  readonly clearRootCount: number;
  readonly lodTier: 'far' | 'mid' | 'near';
  readonly scatterInstances: number;
  readonly snapEnabled: boolean;
  readonly calls: number;
  readonly triangles: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly focusIntent: { readonly phase: string } | null;
  readonly multiMap: { readonly activeEditorMapId: string | null };
  readonly zoomLayer: { readonly activeMapId: string | null };
  readonly ids: string[];
};

type AtlasBridge = {
  readonly getState: () => AtlasBridgeState;
  readonly setView: (
    next: { readonly x?: number; readonly z?: number; readonly span?: number; readonly mode?: 'ortho-topdown' | 'diorama-oblique' | 'perspective' },
    animate?: boolean,
  ) => void;
  readonly setSnapEnabled?: (enabled: boolean) => void;
  readonly getDocObject: (
    id: string,
  ) => { readonly id: string; readonly type: string; readonly x: number; readonly y: number; readonly size: number; readonly angle?: number } | null;
  readonly projectFeatureIdToScreen: (
    featureId: string,
  ) => { readonly px: number; readonly py: number; readonly visible: boolean; readonly y: number } | null;
};

type MapSnapshot = {
  readonly id: string;
  readonly worldProfileId: string;
  readonly parentMapId: string | null;
  readonly kind: string;
  readonly title: string;
  readonly sortOrder: number;
  readonly bounds: unknown;
  readonly layers: unknown;
  readonly basemapStoragePath: string | null;
  readonly azgaarMapStoragePath: string | null;
  readonly generatorMeta: Record<string, unknown>;
  readonly revision: number;
};

async function getBridgeState(page: Page): Promise<AtlasBridgeState> {
  return page.evaluate(() => {
    const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
    if (!b) throw new Error('__sagatreeAtlas missing');
    return b.getState();
  });
}

async function ensureLayersOpen(page: Page): Promise<void> {
  const aside = page.locator('aside[aria-label="Welthierarchie und Ebenen"]');
  if (!(await aside.isVisible().catch(() => false))) {
    await page.locator('[data-atlas-panel-fold="layers"]').click();
    await expect(aside).toBeVisible({ timeout: 10_000 });
  }
}

async function ensureToolsOpen(page: Page): Promise<void> {
  const aside = page.locator('aside[aria-label="Kartenwerkzeuge und Inspektor"]');
  if (!(await aside.isVisible().catch(() => false))) {
    await page.locator('[data-atlas-panel-fold="tools"]').click();
    await expect(aside).toBeVisible({ timeout: 10_000 });
  }
}

async function enterDornhainEditMode(page: Page): Promise<string> {
  await ensureLayersOpen(page);
  const navButtons = page.locator(
    'aside[aria-label="Welthierarchie und Ebenen"] button[data-atlas-nav-node]',
  );
  await navButtons.filter({ hasText: 'Dornhain' }).first().click();
  await expect
    .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 15_000 })
    .toBe('arrived');

  const focusedState = await getBridgeState(page);
  const dornMapId =
    focusedState.multiMap.activeEditorMapId ?? focusedState.zoomLayer.activeMapId;
  expect(dornMapId).toBeTruthy();

  const editBtn = page.locator('[data-atlas-open-edit-focused]').first();
  await expect(editBtn).toBeVisible({ timeout: 10_000 });
  await editBtn.click();
  await expect
    .poll(async () => (await getBridgeState(page)).editMode, { timeout: 15_000 })
    .toBe('document-edit');
  return dornMapId!;
}

async function ensure3dModeAfterReload(page: Page): Promise<void> {
  await expect(page.locator('[data-world-atlas-workbench]').first()).toBeVisible({ timeout: 45_000 });
  const mode3d = page.locator('[data-atlas-surface-mode="3d"]').first();
  const mode2d = page.locator('[data-atlas-surface-mode="2d"]').first();
  await expect(mode3d.or(mode2d)).toBeVisible({ timeout: 60_000 });
  if ((await mode3d.count()) === 0) {
    await page.getByRole('button', { name: 'Zur 3D-Ansicht wechseln' }).click();
  }
  await expect(mode3d).toBeVisible({ timeout: 60_000 });
  await waitAtlas3dReady(page);
}

async function fetchMapSnapshot(page: Page, mapId: string): Promise<MapSnapshot> {
  const origin = new URL(page.url()).origin;
  const res = await page.request.get(`/api/v1/worlds/atlas/maps/${encodeURIComponent(mapId)}`, {
    headers: { Origin: origin },
  });
  expect(res.ok(), `snapshot GET ${mapId}: ${res.status()}`).toBeTruthy();
  return (await res.json()) as MapSnapshot;
}

async function restoreMapSnapshot(page: Page, snap: MapSnapshot): Promise<void> {
  const rawUrl = page.url();
  const origin = rawUrl.startsWith('http') ? new URL(rawUrl).origin : '';
  await page.goto('about:blank').catch(() => undefined);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const curRes = await page.request.get(
      `${origin}/api/v1/worlds/atlas/maps/${encodeURIComponent(snap.id)}`,
      origin ? { headers: { Origin: origin } } : undefined,
    );
    if (!curRes.ok()) return;
    const cur = (await curRes.json()) as MapSnapshot;
    const putRes = await page.request.put(
      `${origin}/api/v1/worlds/${encodeURIComponent(snap.worldProfileId)}/atlas/maps`,
      {
        headers: {
          ...(origin ? { Origin: origin } : {}),
          'Content-Type': 'application/json',
        },
        data: {
          mapId: snap.id,
          parentMapId: snap.parentMapId ?? null,
          kind: snap.kind,
          title: snap.title,
          sortOrder: snap.sortOrder ?? 0,
          bounds: snap.bounds,
          layers: snap.layers,
          basemapStoragePath: snap.basemapStoragePath ?? null,
          azgaarMapStoragePath: snap.azgaarMapStoragePath ?? null,
          generatorMeta: snap.generatorMeta ?? {},
          expectedRevision: cur.revision,
        },
      },
    );
    if (putRes.ok()) return;
    if (attempt === 2) {
      expect(putRes.ok(), `restore PUT ${snap.id}: ${await putRes.text()}`).toBeTruthy();
    }
  }
}

async function saveExplicitChanges(
  page: Page,
  mapId: string,
  initialRevision: number,
): Promise<void> {
  const saveBtn = page.locator('[data-atlas-explicit-save]').first();
  if (await saveBtn.isVisible().catch(() => false)) {
    await saveBtn.click({ timeout: 5_000 }).catch(() => undefined);
  }
  await expect(page.locator('[data-atlas-explicit-save]')).toHaveCount(0, { timeout: 25_000 });
  await expect
    .poll(async () => (await fetchMapSnapshot(page, mapId)).revision, { timeout: 15_000 })
    .toBeGreaterThan(initialRevision);
}

test.describe.serial('Atlas Slice 2 — Authoring Parity (#1309) & Multi-LOD Meshes (#1298)', () => {
  test.skip(!HOST, 'Requires SAGATREE_BROWSER_E2E_HOST=1');

  test('#1309 3D grid/angle snap authoring, pick, rotate/Undo/Redo, save/reload, presets & touch', async ({
    page,
  }) => {
    test.setTimeout(process.env.CI ? 360_000 : 180_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await openDornhainAtlas3d(page);
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    let snapshot: MapSnapshot | null = null;
    try {
      const dornMapId = await enterDornhainEditMode(page);
      snapshot = await fetchMapSnapshot(page, dornMapId);

      // 1) Toggle Snap ON and verify accessible pressed state + 44px touch target
      const snapToggle = page.locator('[data-atlas-snap-toggle]').first();
      await expect(snapToggle).toBeVisible({ timeout: 10_000 });
      const snapBox = await snapToggle.boundingBox();
      expect(snapBox).toBeTruthy();
      expect(snapBox!.height).toBeGreaterThanOrEqual(44);
      expect(snapBox!.width).toBeGreaterThanOrEqual(44);
      await snapToggle.click();
      await expect(snapToggle).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => (await getBridgeState(page)).snapEnabled, { timeout: 5_000 })
        .toBe(true);

      // 2) Switch to Stamp tool and click canvas to create a canonical snapped stamp
      await ensureToolsOpen(page);
      const beforeIds = new Set((await getBridgeState(page)).ids);
      await page.locator('[data-atlas-3d-tool="stamp"]').first().click();

      const canvas = page.locator('[data-atlas-three-workstation] canvas').first();
      await expect(canvas).toHaveClass(/touch-none/);
      const canvasBox = await canvas.boundingBox();
      expect(canvasBox).toBeTruthy();
      await page.mouse.click(canvasBox!.x + canvasBox!.width * 0.42, canvasBox!.y + canvasBox!.height * 0.5);

      let placedId = '';
      await expect
        .poll(
          async () => {
            const ids = (await getBridgeState(page)).ids;
            const added = ids.find((id) => !beforeIds.has(id) && !id.startsWith('__'));
            if (added) placedId = added;
            return placedId;
          },
          { timeout: 10_000 },
        )
        .not.toBe('');

      const placedObj = await page.evaluate((id) => {
        const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
        return b?.getDocObject(id) ?? null;
      }, placedId);
      expect(placedObj).toBeTruthy();
      expect(Math.abs(placedObj!.x % 20)).toBeLessThan(0.05);
      expect(Math.abs(placedObj!.y % 20)).toBeLessThan(0.05);

      // 3) Pick the newly placed 3D object via its projected screen coords, rotate with `R`, test Undo/Redo
      await page.locator('[data-atlas-3d-tool="move"]').first().click();
      const projected = await page.evaluate((id) => {
        const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
        return b?.projectFeatureIdToScreen(id) ?? null;
      }, placedId);
      expect(projected && projected.visible).toBeTruthy();

      const freshBox = await canvas.boundingBox();
      await page.mouse.click(freshBox!.x + projected!.px, freshBox!.y + projected!.py);

      // Move pointer away from inputs & press `R` twice -> 15° then 30°
      await page.keyboard.press('r');
      await expect
        .poll(
          async () =>
            page.evaluate((id) => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.getDocObject(id)?.angle ?? 0;
            }, placedId),
          { timeout: 5_000 },
        )
        .toBe(15);

      await page.keyboard.press('r');
      await expect
        .poll(
          async () =>
            page.evaluate((id) => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.getDocObject(id)?.angle ?? 0;
            }, placedId),
          { timeout: 5_000 },
        )
        .toBe(30);

      // Keyboard Undo (`Control+z`) -> 15°, Redo (`Control+y`) -> 30°
      await page.keyboard.press('Control+z');
      await expect
        .poll(
          async () =>
            page.evaluate((id) => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.getDocObject(id)?.angle ?? 0;
            }, placedId),
          { timeout: 5_000 },
        )
        .toBe(15);

      await page.keyboard.press('Control+y');
      await expect
        .poll(
          async () =>
            page.evaluate((id) => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.getDocObject(id)?.angle ?? 0;
            }, placedId),
          { timeout: 5_000 },
        )
        .toBe(30);

      // 4) Explicit save + reload -> identical canonical ID, snapped position & 30° angle survive
      await saveExplicitChanges(page, dornMapId, snapshot.revision);
      await page.reload();
      await ensure3dModeAfterReload(page);
      await enterDornhainEditMode(page);

      const reloadedObj = await page.evaluate((id) => {
        const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
        return b?.getDocObject(id) ?? null;
      }, placedId);
      expect(reloadedObj).toBeTruthy();
      expect(reloadedObj!.x).toBe(placedObj!.x);
      expect(reloadedObj!.y).toBe(placedObj!.y);
      expect(reloadedObj!.angle).toBe(30);

      // 5) Graphics quality presets (High -> Lite fallback -> Balanced) & Mobile touch viewport check
      const presetSel = page.locator('[data-atlas-graphics-preset-select]').first();
      await presetSel.selectOption('high');
      await waitAtlas3dReady(page);
      await presetSel.selectOption('lite');
      await expect(page.locator('[data-atlas-native-3d-host]').first()).toBeVisible({ timeout: 30_000 });
      await presetSel.selectOption('balanced');
      await expect(page.locator('[data-atlas-three-workstation]').first()).toBeVisible({ timeout: 45_000 });
      await waitAtlas3dReady(page);

      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('[data-atlas-three-workstation] canvas').first()).toHaveClass(/touch-none/);

      expect(pageErrors, `unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(consoleErrors, `unexpected console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    } finally {
      if (snapshot) {
        await restoreMapSnapshot(page, snapshot);
      }
    }
  });

  test('#1298 Dornhain zoom progresses through Far/Mid/Near LODs with clearRootCount=0 & invariant IDs', async ({
    page,
  }) => {
    test.setTimeout(process.env.CI ? 360_000 : 180_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await openDornhainAtlas3d(page);
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await enterDornhainEditMode(page);

    // 1) Far LOD (`span = 360`)
    await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
      b?.setView({ x: 500, z: 500, span: 360 }, false);
    });
    await expect
      .poll(async () => (await getBridgeState(page)).lodTier, { timeout: 10_000 })
      .toBe('far');
    const farState = await getBridgeState(page);
    const baseClearRoots = farState.clearRootCount;
    const baseIds = [...farState.ids].sort();
    expect(baseIds.length).toBeGreaterThan(0);

    // 2) Mid LOD (`span = 210`) — zero clearRoot rebuilds, canonical IDs identical
    await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
      b?.setView({ x: 500, z: 500, span: 210 }, false);
    });
    await expect
      .poll(async () => (await getBridgeState(page)).lodTier, { timeout: 10_000 })
      .toBe('mid');
    const midState = await getBridgeState(page);
    expect(midState.clearRootCount).toBe(baseClearRoots);
    expect([...midState.ids].sort()).toEqual(baseIds);

    // 3) Near LOD (`span = 90`) — zero clearRoot rebuilds, scatter populated, active draw calls/tris
    await page.evaluate(() => {
      const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
      b?.setView({ x: 500, z: 500, span: 90 }, false);
    });
    await expect
      .poll(async () => (await getBridgeState(page)).lodTier, { timeout: 10_000 })
      .toBe('near');
    const nearState = await getBridgeState(page);
    expect(nearState.clearRootCount).toBe(baseClearRoots);
    expect([...nearState.ids].sort()).toEqual(baseIds);
    expect(nearState.scatterInstances).toBeGreaterThan(20);
    expect(nearState.calls).toBeGreaterThan(0);
    expect(nearState.triangles).toBeGreaterThan(0);

    expect(pageErrors, `unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `unexpected console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
});
