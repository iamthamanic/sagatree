/**
 * Slice 1 Host Browser E2E — #1314 Settlement Generator & #1315 Multi-Floor Interiors.
 * Location: e2e/atlas-slice1-settlement-interior.spec.ts
 *
 * Runs against the real Host SQLite + Better Auth + Vite proxy (`openDornhainAtlas3d`).
 * Snapshots modified maps and restores them in `finally` so subsequent sequential
 * CI specs see a clean Dornhain starter world.
 */

import { expect, test, type Page } from '@playwright/test';
import { openDornhainAtlas3d, waitAtlas3dReady } from './helpers/atlas-host';

const HOST = process.env.SAGATREE_BROWSER_E2E_HOST === '1';

type AtlasBridgeState = {
  readonly editMode: 'world-focus' | 'document-edit';
  readonly activeFloorLevel: number | null;
  readonly floorLevels: readonly number[];
  readonly focusIntent: { readonly phase: string } | null;
  readonly multiMap: { readonly activeEditorMapId: string | null };
  readonly zoomLayer: { readonly activeMapId: string | null; readonly activeLabelDe: string };
  readonly ids: string[];
};

type AtlasBridge = {
  readonly getState: () => AtlasBridgeState;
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
    // Debounced auto-save can finish right as we click; catch detach cleanly then verify Host revision.
    await saveBtn.click({ timeout: 5_000 }).catch(() => undefined);
  }
  await expect(page.locator('[data-atlas-explicit-save]')).toHaveCount(0, { timeout: 25_000 });
  await expect
    .poll(
      async () => (await fetchMapSnapshot(page, mapId)).revision,
      { timeout: 15_000 },
    )
    .toBeGreaterThan(initialRevision);
}

test.describe.serial('Atlas Slice 1 — Settlements (#1314) & Multi-Floor Interiors (#1315)', () => {
  test.skip(!HOST, 'Requires SAGATREE_BROWSER_E2E_HOST=1');

  test('#1314 Settlement Generator preview, selective reforge preserving manual stamps, & save/reload', async ({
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
      await ensureLayersOpen(page);
      const navButtons = page.locator(
        'aside[aria-label="Welthierarchie und Ebenen"] button[data-atlas-nav-node]',
      );
      await navButtons.filter({ hasText: 'Dornhain' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');

      const focusedState = await getBridgeState(page);
      const dornMapId =
        focusedState.multiMap.activeEditorMapId ?? focusedState.zoomLayer.activeMapId;
      expect(dornMapId).toBeTruthy();
      snapshot = await fetchMapSnapshot(page, dornMapId!);

      const editBtn = page.locator('[data-atlas-open-edit-focused]').first();
      await expect(editBtn).toBeVisible();
      await editBtn.click();
      await expect
        .poll(async () => (await getBridgeState(page)).editMode, { timeout: 15_000 })
        .toBe('document-edit');

      await ensureToolsOpen(page);
      const summary = page
        .locator('[data-atlas-dungeon-forge-3d] summary')
        .filter({ hasText: 'Siedlungs-Generator' })
        .first();
      await summary.scrollIntoViewIfNeeded();
      const forge = page.locator('[data-atlas-settlement-forge]').first();
      if (!(await forge.isVisible().catch(() => false))) {
        await summary.click();
      }
      await expect(forge).toBeVisible({ timeout: 10_000 });

      const genBtn = page.locator('[data-atlas-settlement-generate]').first();
      await genBtn.scrollIntoViewIfNeeded();
      const genBox = await genBtn.boundingBox();
      expect(genBox).toBeTruthy();
      expect(genBox!.height).toBeGreaterThanOrEqual(44);

      await page.locator('[data-atlas-settlement-profile]').selectOption('village');
      await page.locator('[data-atlas-settlement-biome]').selectOption('temperate');
      await page.locator('[data-atlas-settlement-seed]').fill('7101');
      await genBtn.click();

      await expect(page.locator('[data-atlas-settlement-preview-stats]').first()).toBeVisible();
      const commitBtn = page.locator('[data-atlas-settlement-commit]').first();
      await commitBtn.scrollIntoViewIfNeeded();
      await commitBtn.click();
      await expect(page.locator('[data-atlas-settlement-summary]').first()).toBeVisible();

      await expect
        .poll(
          async () =>
            (await getBridgeState(page)).ids.filter((id) => id.startsWith('settle-bldg-')).length,
          { timeout: 15_000 },
        )
        .toBeGreaterThanOrEqual(4);

      const idsAfterCommitA = new Set((await getBridgeState(page)).ids);

      // Stamp one manual object onto unobstructed canvas center
      const stampTool = page.locator('[data-atlas-3d-tool="stamp"]').first();
      await stampTool.scrollIntoViewIfNeeded();
      await stampTool.click();
      const canvasBox = await page
        .locator('[data-atlas-three-workstation] canvas')
        .first()
        .boundingBox();
      expect(canvasBox).toBeTruthy();
      await page.mouse.click(
        canvasBox!.x + canvasBox!.width * 0.48,
        canvasBox!.y + canvasBox!.height * 0.5,
      );

      let manualId: string | undefined;
      await expect
        .poll(
          async () => {
            const ids = (await getBridgeState(page)).ids;
            manualId = ids.find(
              (id) => !idsAfterCommitA.has(id) && !id.startsWith('settle-') && !id.startsWith('v.'),
            );
            return Boolean(manualId);
          },
          { timeout: 10_000 },
        )
        .toBe(true);
      expect(manualId).toBeTruthy();

      // Selective reforge with a new seed — manual object must survive!
      const seedInput = page.locator('[data-atlas-settlement-seed]').first();
      await seedInput.scrollIntoViewIfNeeded();
      await seedInput.fill('7102');
      await genBtn.scrollIntoViewIfNeeded();
      await genBtn.click();
      await commitBtn.scrollIntoViewIfNeeded();
      await commitBtn.click();
      await expect(page.locator('[data-atlas-settlement-summary]').first()).toBeVisible();

      await expect
        .poll(
          async () => {
            const ids = (await getBridgeState(page)).ids;
            return (
              ids.includes(manualId!) && ids.some((id) => id.startsWith('settle-bldg-'))
            );
          },
          { timeout: 15_000 },
        )
        .toBe(true);

      await saveExplicitChanges(page, snapshot.id, snapshot.revision);

      // Reload & verify persistence from Host SQLite
      await page.reload();
      await ensure3dModeAfterReload(page);
      await ensureLayersOpen(page);
      await navButtons.filter({ hasText: 'Dornhain' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');
      await page.locator('[data-atlas-open-edit-focused]').first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).editMode, { timeout: 15_000 })
        .toBe('document-edit');

      await expect
        .poll(
          async () => {
            const ids = (await getBridgeState(page)).ids;
            return (
              ids.includes(manualId!) && ids.some((id) => id.startsWith('settle-bldg-'))
            );
          },
          { timeout: 15_000 },
        )
        .toBe(true);
    } finally {
      if (snapshot) {
        await restoreMapSnapshot(page, snapshot);
      }
    }

    expect(consoleErrors, `console errors: ${consoleErrors.join('; ')}`).toEqual([]);
    expect(pageErrors, `page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });

  test('#1315 Multi-floor Schankraum interior, stairs, 3D cutaway toggle & save/reload', async ({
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
      await ensureLayersOpen(page);
      const navButtons = page.locator(
        'aside[aria-label="Welthierarchie und Ebenen"] button[data-atlas-nav-node]',
      );
      await navButtons.filter({ hasText: 'Taverne Zum Flüstern' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');

      await navButtons.filter({ hasText: 'Schankraum' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');

      const focusedState = await getBridgeState(page);
      const roomMapId =
        focusedState.multiMap.activeEditorMapId ?? focusedState.zoomLayer.activeMapId;
      expect(roomMapId).toBeTruthy();
      snapshot = await fetchMapSnapshot(page, roomMapId!);

      await page.locator('[data-atlas-open-edit-focused]').first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).editMode, { timeout: 15_000 })
        .toBe('document-edit');

      const initialEgIds = (await getBridgeState(page)).ids;
      expect(initialEgIds.length).toBeGreaterThan(0);

      await ensureToolsOpen(page);
      const switcher = page.locator('[data-atlas-floor-switcher]').first();
      await switcher.scrollIntoViewIfNeeded();
      await expect(switcher).toBeVisible({ timeout: 10_000 });

      const addFloorBtn = page.locator('[data-atlas-floor-add]').first();
      await addFloorBtn.scrollIntoViewIfNeeded();
      const addBox = await addFloorBtn.boundingBox();
      expect(addBox).toBeTruthy();
      expect(addBox!.height).toBeGreaterThanOrEqual(44);

      await addFloorBtn.click();

      await expect
        .poll(
          async () => {
            const st = await getBridgeState(page);
            return (
              st.activeFloorLevel === 1 &&
              st.floorLevels.includes(0) &&
              st.floorLevels.includes(1) &&
              st.ids.includes('og1-bed-west') &&
              st.ids.includes('og1-stair-top')
            );
          },
          { timeout: 15_000 },
        )
        .toBe(true);

      const postUpgradeIds = new Set((await getBridgeState(page)).ids);
      for (const egId of initialEgIds) {
        expect(postUpgradeIds.has(egId), `EG feature ${egId} preserved`).toBe(true);
      }

      // Upper floor geometry elevated & projectable on level 1
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              const proj = b?.projectFeatureIdToScreen('og1-bed-west') ?? null;
              return proj && proj.y > 0 ? proj : null;
            }),
          { timeout: 10_000 },
        )
        .not.toBeNull();

      // Switch to EG (0) -> 3D cutaway hides upper-floor geometry
      const btnEg = page.locator('[data-atlas-floor-btn="0"]').first();
      await btnEg.scrollIntoViewIfNeeded();
      await btnEg.click();
      await expect
        .poll(async () => (await getBridgeState(page)).activeFloorLevel, { timeout: 10_000 })
        .toBe(0);
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.projectFeatureIdToScreen('og1-bed-west') ?? null;
            }),
          { timeout: 10_000 },
        )
        .toBeNull();

      // Switch back to 1. OG (1) -> upper-floor geometry visible again
      const btnOg1 = page.locator('[data-atlas-floor-btn="1"]').first();
      await btnOg1.scrollIntoViewIfNeeded();
      await btnOg1.click();
      await expect
        .poll(async () => (await getBridgeState(page)).activeFloorLevel, { timeout: 10_000 })
        .toBe(1);
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const b = (window as unknown as { __sagatreeAtlas?: AtlasBridge }).__sagatreeAtlas;
              return b?.projectFeatureIdToScreen('og1-bed-west') ?? null;
            }),
          { timeout: 10_000 },
        )
        .not.toBeNull();

      await saveExplicitChanges(page, snapshot.id, snapshot.revision);

      // Reload & verify multi-floor persistence from Host SQLite
      await page.reload();
      await ensure3dModeAfterReload(page);
      await ensureLayersOpen(page);
      await navButtons.filter({ hasText: 'Taverne Zum Flüstern' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');
      await navButtons.filter({ hasText: 'Schankraum' }).first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).focusIntent?.phase, { timeout: 12_000 })
        .toBe('arrived');
      await page.locator('[data-atlas-open-edit-focused]').first().click();
      await expect
        .poll(async () => (await getBridgeState(page)).editMode, { timeout: 15_000 })
        .toBe('document-edit');

      await expect
        .poll(
          async () => {
            const st = await getBridgeState(page);
            return (
              st.floorLevels.includes(0) &&
              st.floorLevels.includes(1) &&
              st.ids.includes('og1-bed-west') &&
              st.ids.includes('og1-stair-top') &&
              initialEgIds.every((id) => st.ids.includes(id))
            );
          },
          { timeout: 15_000 },
        )
        .toBe(true);
    } finally {
      if (snapshot) {
        await restoreMapSnapshot(page, snapshot);
      }
    }

    expect(consoleErrors, `console errors: ${consoleErrors.join('; ')}`).toEqual([]);
    expect(pageErrors, `page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });
});
