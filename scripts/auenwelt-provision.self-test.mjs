#!/usr/bin/env node
/**
 * auenwelt-provision.self-test — Phase B owner-scoped provision + idempotency + deny.
 * Location: scripts/auenwelt-provision.self-test.mjs
 */
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url).pathname;

function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
}

const persistenceUrl = pathToFileURL(join(root, 'server/src/persistence/index.ts')).href;
const cmdUrl = pathToFileURL(
  join(root, 'server/src/application/commands/provision_auenwelt_test_saga.ts'),
).href;

const { bootstrapHostPersistence } = await import(persistenceUrl);
const { provision_auenwelt_test_saga } = await import(cmdUrl);

const work = mkdtempSync(join(tmpdir(), 'auenwelt-prov-'));
const dataDir = join(work, 'data');
mkdirSync(dataDir);

try {
  const boot = bootstrapHostPersistence({
    dataDir,
    migrationsDir: join(root, 'server/migrations'),
  });
  assert(boot.ok, `bootstrap: ${boot.ok ? '' : boot.error}`);
  assert(boot.schemaVersion >= 37, `schema>=37 got ${boot.schemaVersion}`);
  const db = boot.db;
  const provision = provision_auenwelt_test_saga({ db });
  const fixtureDir = join(root, '.qa/fixtures/auenwelt-v1');

  const O = { kind: 'solo-local', actorId: 'owner-auenwelt' };
  const X = { kind: 'solo-local', actorId: 'stranger-auenwelt' };

  const dry = provision(O, { dryRun: true, fixtureDir });
  assert(dry.ok, `dry-run: ${dry.ok ? '' : dry.error}`);
  assert(dry.value.dryRun === true, 'dryRun flag');
  assert(dry.value.counts.created > 0, 'dry-run would create');
  assert(
    Array.isArray(dry.value.journey) && dry.value.journey[0] === 'Terra Cona',
    'journey starts with Terra Cona',
  );

  const worldsBefore = db.prepare(`SELECT COUNT(*) AS n FROM worlds`).get().n;
  assert(worldsBefore === 0, 'dry-run must not write worlds');

  const first = provision(O, { dryRun: false, fixtureDir });
  assert(first.ok, `first: ${first.ok ? '' : first.error}`);
  assert(first.value.created === true, 'first creates');
  assert(first.value.worldId, 'worldId');
  assert(first.value.projectId, 'projectId');
  assert(/^WO-/.test(first.value.worldPublicId) || first.value.worldPublicId.length > 0, 'world public');
  assert(/^SA-/.test(first.value.projectPublicId), `project public ${first.value.projectPublicId}`);

  const places = db
    .prepare(
      `SELECT name, kind, seed_key, status FROM world_places WHERE world_profile_id = ? ORDER BY sort_order`,
    )
    .all(first.value.worldId);
  const activePlaces = places.filter((p) => p.status !== 'archived');
  assert(activePlaces.length >= 560, `places>=560 got ${activePlaces.length}`);
  assert(activePlaces.some((p) => p.name === 'Glastardh Empire'), 'Glastardh Empire country');
  assert(activePlaces.some((p) => p.name === 'Ologdurbuz Empire'), 'Ologdurbuz Empire country');
  assert(activePlaces.some((p) => p.name === 'Vlonvhel'), 'Vlonvhel capital');
  assert(activePlaces.some((p) => p.name === 'Herberge (Demo)'), 'Herberge demo');
  assert(activePlaces.some((p) => p.name === 'Gastraum'), 'Gastraum place');
  assert(!activePlaces.some((p) => p.name === 'Westbogen'), 'no Westbogen');
  assert(!activePlaces.some((p) => p.name === 'Brückefurt'), 'no Brückefurt');

  const world = db
    .prepare(`SELECT title FROM worlds WHERE id = ?`)
    .get(first.value.worldId);
  assert(world?.title === 'Terra Cona', `world title Terra Cona got ${world?.title}`);

  const maps = db
    .prepare(`SELECT title, kind FROM world_atlas_maps WHERE world_profile_id = ?`)
    .all(first.value.worldId);
  assert(maps.length >= 48, `maps>=48 got ${maps.length}`);
  assert(maps.some((m) => m.title === 'Terra Cona'), 'Terra Cona map');
  assert(maps.some((m) => m.title === 'Gastraum'), 'Gastraum map');

  const gastraumMap = db
    .prepare(
      `SELECT generator_meta FROM world_atlas_maps
       WHERE world_profile_id = ? AND title = 'Gastraum' LIMIT 1`,
    )
    .get(first.value.worldId);
  const meta = JSON.parse(gastraumMap.generator_meta);
  assert(meta.unifiedCanvas?.format === 'sagatree-unified-atlas-v1', 'canvas format');
  assert(meta.demoSeed !== true && meta.unifiedCanvas?.demoSeed === false, 'demoSeed false');
  assert(Array.isArray(meta.unifiedCanvas?.rooms) && meta.unifiedCanvas.rooms.length >= 1, 'rooms');

  const vlonvhelMap = db
    .prepare(
      `SELECT m.id, m.parent_map_id, m.generator_meta, pm.generator_meta AS parent_meta
       FROM world_atlas_maps m
       JOIN world_atlas_maps pm ON pm.id = m.parent_map_id
       WHERE m.world_profile_id = ? AND m.title = 'Vlonvhel' LIMIT 1`,
    )
    .get(first.value.worldId);
  assert(Boolean(vlonvhelMap), 'Vlonvhel map row exists');
  const vMeta = JSON.parse(vlonvhelMap.generator_meta);
  const sMeta = JSON.parse(vlonvhelMap.parent_meta);
  const vAnchor = vMeta.mapFrame?.parentAnchor;
  const sAnchor = sMeta.mapFrame?.parentAnchor;
  assert(
    vAnchor && vAnchor.centerX === 500 && vAnchor.centerY === 500,
    `Vlonvhel parentAnchor in state-local coords must be (500,500), got ${JSON.stringify(vAnchor)}`,
  );
  assert(
    sAnchor && Math.abs(sAnchor.centerX - 610.5) < 0.2 && Math.abs(sAnchor.centerY - 398) < 0.2,
    `Vlonvhel state anchor in world coords must be ~(610.5,398), got ${JSON.stringify(sAnchor)}`,
  );

  // Every burg link on a state map and every capital settlement anchor must fit strictly inside 0..1000.
  const stateLinks = db
    .prepare(
      `SELECT l.anchor, p.name FROM world_place_map_links l
       JOIN world_places p ON p.id = l.place_id
       WHERE l.world_profile_id = ? AND p.kind = 'place'`,
    )
    .all(first.value.worldId);
  assert(stateLinks.length >= 500, `expected >=500 burg links got ${stateLinks.length}`);
  for (const row of stateLinks) {
    const a = JSON.parse(row.anchor);
    assert(
      a && a.x >= 0 && a.x <= 1000 && a.y >= 0 && a.y <= 1000,
      `burg ${row.name} link anchor out of 0..1000 bounds: ${row.anchor}`,
    );
  }

  const chars = db
    .prepare(`SELECT COUNT(*) AS n FROM characters WHERE owner_user_id = ?`)
    .get(O.actorId).n;
  assert(chars === 4, `copied pregens=4 got ${chars}`);

  const xwalk = db
    .prepare(
      `SELECT COUNT(*) AS n FROM auenwelt_import_crosswalk WHERE owner_user_id = ?`,
    )
    .get(O.actorId).n;
  assert(xwalk > 10, `crosswalk rows>10 got ${xwalk}`);

  const second = provision(O, { dryRun: false, fixtureDir });
  assert(second.ok, `second: ${second.ok ? '' : second.error}`);
  assert(second.value.created === false || second.value.counts.created === 0, 'idempotent no creates');
  assert(second.value.worldId === first.value.worldId, 'same world');
  assert(second.value.projectId === first.value.projectId, 'same project');

  const places2 = db
    .prepare(`SELECT COUNT(*) AS n FROM world_places WHERE world_profile_id = ?`)
    .get(first.value.worldId).n;
  assert(places2 === places.length, 'no place duplicates');

  // Title-only sync on an up-to-date map must update title without overwriting generator_meta
  const customVMeta = { ...vMeta, _customManualEditMarker: 'keep-me-intact' };
  db.prepare(`UPDATE world_atlas_maps SET title = ?, generator_meta = ? WHERE id = ?`).run(
    'Altes Vlonvhel',
    JSON.stringify(customVMeta),
    vlonvhelMap.id,
  );
  const titleSyncRes = provision(O, { dryRun: false, fixtureDir });
  assert(titleSyncRes.ok, `titleSyncRes: ${titleSyncRes.ok ? '' : titleSyncRes.error}`);
  const vAfterTitleSync = db
    .prepare(`SELECT title, generator_meta FROM world_atlas_maps WHERE id = ?`)
    .get(vlonvhelMap.id);
  assert(vAfterTitleSync?.title === 'Vlonvhel', `title restored to Vlonvhel, got ${vAfterTitleSync?.title}`);
  const vMetaAfterTitleSync = JSON.parse(vAfterTitleSync.generator_meta);
  assert(
    vMetaAfterTitleSync._customManualEditMarker === 'keep-me-intact',
    'title-only sync preserved generator_meta manual edits',
  );

  // Dornhain default world must not appear from Auenwelt provision
  const dornhainWorlds = db
    .prepare(`SELECT COUNT(*) AS n FROM worlds WHERE title = 'Dornhain'`)
    .get().n;
  assert(dornhainWorlds === 0, 'Dornhain not auto-seeded');

  const stranger = provision(X, { dryRun: false, fixtureDir });
  assert(stranger.ok, `stranger ok: ${stranger.ok ? '' : stranger.error}`);
  assert(stranger.value.worldId !== first.value.worldId, 'owner-scoped worlds');
  assert(stranger.value.projectId !== first.value.projectId, 'owner-scoped projects');

  const denyMissing = provision({ kind: 'solo-local', actorId: '' }, { fixtureDir });
  assert(!denyMissing.ok && denyMissing.error === '42501', 'missing actor denied');

  console.log(
    JSON.stringify(
      {
        ok: true,
        crosswalkOwner: xwalk,
        places: places.length,
        maps: maps.length,
        characters: chars,
        journey: first.value.journey,
        capabilities: first.value.capabilities.map((c) => `${c.dataKind}:${c.status}`),
      },
      null,
      2,
    ),
  );
  console.log('auenwelt-provision.self-test OK');
} finally {
  try {
    rmSync(work, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}
