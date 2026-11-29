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
    Array.isArray(dry.value.journey) && dry.value.journey[0] === 'Auenwelt',
    'journey starts with Auenwelt',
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
      `SELECT name, kind, seed_key FROM world_places WHERE world_profile_id = ? ORDER BY sort_order`,
    )
    .all(first.value.worldId);
  assert(places.length === 5, `places=5 got ${places.length}`);
  assert(places.some((p) => p.name === 'Brückefurt'), 'Brückefurt place');
  assert(places.some((p) => p.name === 'Herberge am Fluss'), 'Herberge place');
  assert(places.some((p) => p.name === 'Gastraum'), 'Gastraum place');

  const maps = db
    .prepare(`SELECT title, kind FROM world_atlas_maps WHERE world_profile_id = ?`)
    .all(first.value.worldId);
  assert(maps.length >= 6, `maps>=6 got ${maps.length}`);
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
