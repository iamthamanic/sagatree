/**
 * provision_auenwelt_test_saga — Owner-scoped Auenwelt World+Saga+Atlas provision (Phase B).
 * Location: server/src/application/auenwelt-provision/provision_auenwelt_test_saga/index.ts
 *
 * Opt-in only — never called from host bootstrap / ensure-dornhain-default.
 * Dornhain golden seeds remain untouched. Idempotent via durable crosswalk.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Actor } from '../../../modules/identity/index.ts';
import type { HostDatabase } from '../../../persistence/index.ts';
import { isSqliteBusyError } from '../../../persistence/index.ts';
import { dornhainFixtureCatalog } from '../../../migration/cutover/index.ts';
import {
  AUENWELT_DATA_VERSION,
  AUENWELT_JOURNEY,
  AUENWELT_PACKAGE_ID,
  AUENWELT_PROJECT_TITLE,
  AUENWELT_SAGA_SLUG,
  AUENWELT_SAGA_TITLE,
  AUENWELT_SEED,
  AUENWELT_SOURCE,
  AUENWELT_WORLD_TITLE,
} from './constants.ts';
import {
  crosswalkKey,
  loadCrosswalk,
  upsertCrosswalk,
  type AuenweltEntityKind,
  type CrosswalkRow,
} from './crosswalk.ts';

export type ProvisionAuenweltInput = {
  readonly dryRun?: boolean;
  /** Override fixture root (tests). Default: repo `.qa/fixtures/auenwelt-v1`. */
  readonly fixtureDir?: string;
};

export type ProvisionAuenweltResult =
  | {
      readonly ok: true;
      readonly value: {
        readonly created: boolean;
        readonly dryRun: boolean;
        readonly worldId: string;
        readonly worldPublicId: string;
        readonly sagaId: string;
        readonly sagaVersionId: string;
        readonly projectId: string;
        readonly projectPublicId: string;
        readonly crosswalk: readonly CrosswalkRow[];
        readonly counts: {
          readonly created: number;
          readonly reused: number;
          readonly byKind: Readonly<Record<string, number>>;
        };
        readonly journey: readonly string[];
        readonly rolePlacementNotes: readonly string[];
        readonly capabilities: readonly {
          readonly dataKind: string;
          readonly status: string;
          readonly detail: string;
        }[];
      };
    }
  | { readonly ok: false; readonly error: string };

type PlaceSeed = {
  readonly sourceId: string;
  readonly seedKey: string;
  readonly name: string;
  readonly kind: string;
  readonly subtype: string | null;
  readonly description: string;
  readonly parentSourceId: string | null;
  readonly sortOrder: number;
  readonly anchor: { readonly x: number; readonly y: number } | null;
};

type MapSeed = {
  readonly sourceId: string;
  readonly seedKey: string;
  /** Place seed_key for primary link; null = root map without place primary. */
  readonly placeSeedKey: string | null;
  readonly title: string;
  readonly kind: string;
  readonly parentMapSourceId: string | null;
  readonly parentAnchor: {
    readonly centerX: number;
    readonly centerY: number;
    readonly extentX: number;
    readonly extentY: number;
  };
  readonly canvasRelPath: string | null;
  readonly sortOrder: number;
};

const PLACE_SEEDS: readonly PlaceSeed[] = [
  {
    sourceId: AUENWELT_SOURCE.continent,
    seedKey: AUENWELT_SEED.continent,
    name: 'Westbogen',
    kind: 'continent',
    subtype: null,
    description: 'Kontinent Westbogen (Auenwelt Fixture).',
    parentSourceId: null,
    sortOrder: 0,
    anchor: { x: 280, y: 420 },
  },
  {
    sourceId: AUENWELT_SOURCE.country,
    seedKey: AUENWELT_SEED.country,
    name: 'Lindenmark',
    kind: 'country',
    subtype: 'kingdom',
    description: 'Land Lindenmark auf Westbogen.',
    parentSourceId: AUENWELT_SOURCE.continent,
    sortOrder: 10,
    anchor: { x: 430, y: 400 },
  },
  {
    sourceId: AUENWELT_SOURCE.place,
    seedKey: AUENWELT_SEED.place,
    name: AUENWELT_JOURNEY[1],
    kind: 'place',
    subtype: 'city',
    description: 'Brückefurt (Quelle: Brueckenstadt / p01).',
    parentSourceId: AUENWELT_SOURCE.country,
    sortOrder: 20,
    anchor: { x: 500, y: 500 },
  },
  {
    sourceId: AUENWELT_SOURCE.building,
    seedKey: AUENWELT_SEED.building,
    name: AUENWELT_JOURNEY[2],
    kind: 'building',
    subtype: 'house',
    description: 'Herberge am Fluss (Quelle: Zur Bruecke / p01-b01).',
    parentSourceId: AUENWELT_SOURCE.place,
    sortOrder: 30,
    anchor: { x: 420, y: 480 },
  },
  {
    sourceId: AUENWELT_SOURCE.roomGastraum,
    seedKey: AUENWELT_SEED.roomGastraum,
    name: AUENWELT_JOURNEY[3],
    kind: 'room',
    subtype: 'hall',
    description: 'Gastraum (Quelle: Schankraum / p01-b01-f0-r01).',
    parentSourceId: AUENWELT_SOURCE.building,
    sortOrder: 40,
    anchor: { x: 225, y: 200 },
  },
];

const MAP_SEEDS: readonly MapSeed[] = [
  {
    sourceId: 'map:world',
    seedKey: AUENWELT_SEED.mapWorld,
    placeSeedKey: null,
    title: AUENWELT_WORLD_TITLE,
    kind: 'world',
    parentMapSourceId: null,
    parentAnchor: { centerX: 500, centerY: 500, extentX: 500, extentY: 500 },
    canvasRelPath: null,
    sortOrder: 0,
  },
  {
    sourceId: 'map:continent',
    seedKey: AUENWELT_SEED.mapContinent,
    placeSeedKey: AUENWELT_SEED.continent,
    title: 'Westbogen',
    kind: 'region',
    parentMapSourceId: 'map:world',
    parentAnchor: { centerX: 280, centerY: 420, extentX: 160, extentY: 220 },
    canvasRelPath: null,
    sortOrder: 10,
  },
  {
    sourceId: 'map:country',
    seedKey: AUENWELT_SEED.mapCountry,
    placeSeedKey: AUENWELT_SEED.country,
    title: 'Lindenmark',
    kind: 'region',
    parentMapSourceId: 'map:continent',
    parentAnchor: { centerX: 430, centerY: 400, extentX: 110, extentY: 100 },
    canvasRelPath: null,
    sortOrder: 20,
  },
  {
    sourceId: 'map:place',
    seedKey: AUENWELT_SEED.mapPlace,
    placeSeedKey: AUENWELT_SEED.place,
    title: AUENWELT_JOURNEY[1],
    kind: 'settlement',
    parentMapSourceId: 'map:country',
    parentAnchor: { centerX: 500, centerY: 500, extentX: 80, extentY: 80 },
    canvasRelPath: null,
    sortOrder: 30,
  },
  {
    sourceId: 'map:building',
    seedKey: AUENWELT_SEED.mapBuilding,
    placeSeedKey: AUENWELT_SEED.building,
    title: AUENWELT_JOURNEY[2],
    kind: 'scene',
    parentMapSourceId: 'map:place',
    parentAnchor: { centerX: 420, centerY: 480, extentX: 28, extentY: 28 },
    canvasRelPath: 'unified-canvas/p01-b01-f0.json',
    sortOrder: 40,
  },
  {
    sourceId: 'map:gastraum',
    seedKey: AUENWELT_SEED.mapGastraum,
    placeSeedKey: AUENWELT_SEED.roomGastraum,
    title: AUENWELT_JOURNEY[3],
    kind: 'scene',
    parentMapSourceId: 'map:building',
    parentAnchor: { centerX: 225, centerY: 200, extentX: 225, extentY: 200 },
    canvasRelPath: 'unified-canvas/p01-b01-f0.json',
    sortOrder: 50,
  },
];

function defaultFixtureDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  // provision_auenwelt_test_saga → auenwelt-provision → application → src → server → repo
  return join(here, '../../../../../.qa/fixtures/auenwelt-v1');
}

function ownedSlug(ownerUserId: string): string {
  if (ownerUserId.startsWith('solo-')) return AUENWELT_SAGA_SLUG;
  const digest = createHash('sha256').update(ownerUserId).digest('hex').slice(0, 12);
  return `${AUENWELT_SAGA_SLUG}__${digest}`;
}

function scopedId(ownerUserId: string, stableId: string): string {
  const digest = createHash('sha256')
    .update(`${ownerUserId}:auenwelt:${stableId}`)
    .digest('hex')
    .slice(0, 16);
  return `aw-${digest}`;
}

function publicIdBody(seed: string): string {
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = createHash('sha256').update(seed).digest();
  for (let attempt = 0; attempt < 32; attempt += 1) {
    if (attempt > 0) hash = createHash('sha256').update(hash).update(String(attempt)).digest();
    let body = '';
    for (let i = 0; i < 5; i += 1) body += ALPHABET[hash[i]! % ALPHABET.length] ?? 'A';
    let hasLetter = false;
    let hasDigit = false;
    for (const ch of body) {
      if (ch >= 'A' && ch <= 'Z') hasLetter = true;
      if (ch >= '2' && ch <= '9') hasDigit = true;
    }
    if (hasLetter && hasDigit) return body;
  }
  return 'A2BC3';
}

/** Local public-id helpers — avoid importing module `internal/` from application. */
function allocateWorldPublicId(seed: string): string {
  return `WO-${publicIdBody(`world:${seed}`)}`;
}

function allocateProjectPublicId(seed: string): string {
  return `SA-${publicIdBody(`project:${seed}`)}`;
}

function allocateJoinCode(): string {
  return randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
}

function emptyLayers(): Record<string, boolean> {
  return {
    terrain: true,
    roads: true,
    region: true,
    city: true,
    interior: true,
    drawings: true,
    objects: true,
    grid: false,
  };
}

function stubCanvas(titleHint: string): Record<string, unknown> {
  return {
    format: 'sagatree-unified-atlas-v1',
    layers: emptyLayers(),
    rooms: [
      { id: 'g.ocean', material: 'wasser', x: 0, y: 0, w: 1000, h: 1000 },
      { id: 'g.land', material: 'gras', x: 120, y: 120, w: 760, h: 760 },
    ],
    strokes: [],
    objects: [{ id: 'g.pin', type: 'haus', x: 500, y: 500, size: 0.5 }],
    walls: [],
    doors: [],
    demoSeed: false,
    _auenweltHint: titleHint,
  };
}

function loadCanvas(fixtureDir: string, rel: string | null, titleHint: string): Record<string, unknown> {
  if (!rel) return stubCanvas(titleHint);
  const path = join(fixtureDir, rel);
  if (!existsSync(path)) {
    throw new Error(`auenwelt-canvas-missing:${rel}`);
  }
  const raw = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  return { ...raw, demoSeed: false };
}

function bumpCount(byKind: Record<string, number>, kind: string, created: boolean): void {
  byKind[kind] = (byKind[kind] ?? 0) + 1;
  byKind[created ? '_created' : '_reused'] = (byKind[created ? '_created' : '_reused'] ?? 0) + 1;
}

export function provisionAuenweltTestSagaUseCase(deps: { readonly db: HostDatabase }) {
  const { db } = deps;

  return (actor: Actor, input: ProvisionAuenweltInput = {}): ProvisionAuenweltResult => {
    if (!actor?.actorId) return { ok: false, error: '42501' };
    const ownerUserId = actor.actorId;
    const dryRun = input.dryRun === true;
    const fixtureDir = input.fixtureDir?.trim() || defaultFixtureDir();
    const now = new Date().toISOString();
    const existing = loadCrosswalk(db, ownerUserId, AUENWELT_PACKAGE_ID, AUENWELT_DATA_VERSION);
    const crosswalk: CrosswalkRow[] = [];
    const byKind: Record<string, number> = {};
    let createdTotal = 0;
    let reusedTotal = 0;

    const remember = (kind: AuenweltEntityKind, sourceId: string, runtimeId: string, isNew: boolean) => {
      crosswalk.push({ kind, sourceId, runtimeId });
      bumpCount(byKind, kind, isNew);
      if (isNew) createdTotal += 1;
      else reusedTotal += 1;
      if (!dryRun) {
        upsertCrosswalk(
          db,
          ownerUserId,
          AUENWELT_PACKAGE_ID,
          AUENWELT_DATA_VERSION,
          { kind, sourceId, runtimeId },
          now,
        );
      }
    };

    const resolveOrCreate = (
      kind: AuenweltEntityKind,
      sourceId: string,
      factory: () => string,
    ): { id: string; created: boolean } => {
      const key = crosswalkKey(kind, sourceId);
      const hit = existing.get(key);
      if (hit) {
        remember(kind, sourceId, hit, false);
        return { id: hit, created: false };
      }
      const id = factory();
      existing.set(key, id);
      remember(kind, sourceId, id, true);
      return { id, created: true };
    };

    let txOpen = false;
    const abortTx = (result: ProvisionAuenweltResult): ProvisionAuenweltResult => {
      if (txOpen) {
        db.exec('ROLLBACK');
        txOpen = false;
      }
      return result;
    };
    const commitTx = (result: ProvisionAuenweltResult): ProvisionAuenweltResult => {
      if (txOpen) {
        db.exec('COMMIT');
        txOpen = false;
      }
      return result;
    };

    try {
    if (!dryRun) {
      db.exec('BEGIN IMMEDIATE');
      txOpen = true;
    }

    const worldRes = resolveOrCreate('world', AUENWELT_SOURCE.world, () =>
      scopedId(ownerUserId, 'world'),
    );
    let worldPublicId = '';
    if (!dryRun) {
      if (worldRes.created) {
        worldPublicId = allocateWorldPublicId(`${ownerUserId}:${worldRes.id}`);
        db.prepare(
          `INSERT INTO worlds (id, owner_user_id, title, created_at, public_id) VALUES (?, ?, ?, ?, ?)`,
        ).run(worldRes.id, ownerUserId, AUENWELT_WORLD_TITLE, now, worldPublicId);
      } else {
        const row = db
          .prepare(`SELECT public_id, owner_user_id FROM worlds WHERE id = ?`)
          .get(worldRes.id) as { public_id: string; owner_user_id: string } | undefined;
        if (!row || row.owner_user_id !== ownerUserId) {
          return abortTx({ ok: false, error: '42501' });
        }
        worldPublicId = row.public_id;
      }
    } else {
      worldPublicId = worldRes.created ? 'WO-DRY01' : 'WO-EXIST';
    }

    // Resolve/copy pregen characters before saga payload so refs use runtime IDs.
    const catalog = dornhainFixtureCatalog();
    const pregenRefs: { id: string; displayName: string }[] = [];
    for (const ch of catalog.characters) {
      const res = resolveOrCreate('character', ch.id, () => scopedId(ownerUserId, ch.id));
      pregenRefs.push({ id: res.id, displayName: ch.displayName });
      if (!dryRun && res.created) {
        const pub = `CH-${publicIdBody(`${ownerUserId}:${ch.id}`)}`;
        db.prepare(
          `INSERT OR IGNORE INTO characters
           (id, owner_user_id, character_type, sheet_status, name, created_at, public_id,
            updated_at, description, level, sheet_json, portrait_storage_path, deleted_at)
           VALUES (?, ?, 'pc', 'complete', ?, ?, ?, ?, ?, 1, ?, NULL, NULL)`,
        ).run(
          res.id,
          ownerUserId,
          ch.displayName,
          now,
          pub,
          now,
          ch.archetype,
          JSON.stringify({
            archetype: ch.archetype,
            sagaSlug: AUENWELT_SAGA_SLUG,
            copiedFrom: ch.id,
            packageId: AUENWELT_PACKAGE_ID,
          }),
        );
      }
    }

    const slug = ownedSlug(ownerUserId);
    const sagaRes = resolveOrCreate('saga', AUENWELT_SOURCE.world, () =>
      scopedId(ownerUserId, 'saga'),
    );
    const versionRes = resolveOrCreate('saga_version', `${AUENWELT_SOURCE.world}:v1`, () =>
      scopedId(ownerUserId, 'saga-version'),
    );
    if (!dryRun && sagaRes.created) {
      db.prepare(
        `INSERT INTO saga_definitions
         (id, slug, title, synopsis, origin, owner_user_id, draft_revision, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'user', ?, 0, ?, ?)`,
      ).run(
        sagaRes.id,
        slug,
        AUENWELT_SAGA_TITLE,
        'Auenwelt Test-Saga — eigenständige Welt (Dornhain bleibt Default).',
        ownerUserId,
        now,
        now,
      );
      db.prepare(
        `INSERT INTO saga_definition_versions
         (id, saga_id, version_label, status, payload, published_at, created_at)
         VALUES (?, ?, 'v1', 'published', ?, ?, ?)`,
      ).run(
        versionRes.id,
        sagaRes.id,
        JSON.stringify({
          title: AUENWELT_SAGA_TITLE,
          blurb: 'Testwelt Auenwelt (vertikaler Slice).',
          synopsis: 'Auenwelt → Brückefurt → Herberge am Fluss → Gastraum',
          packageId: AUENWELT_PACKAGE_ID,
          knowledgeFacts: [],
          locations: [
            { id: AUENWELT_SOURCE.place, label: AUENWELT_JOURNEY[1] },
            { id: AUENWELT_SOURCE.building, label: AUENWELT_JOURNEY[2] },
            { id: AUENWELT_SOURCE.roomGastraum, label: AUENWELT_JOURNEY[3] },
          ],
          pregens: pregenRefs,
          initialAdventure: { scene: 'gastraum', journey: [...AUENWELT_JOURNEY] },
        }),
        now,
        now,
      );
    }

    const projectRes = resolveOrCreate('project', AUENWELT_SOURCE.world, () =>
      scopedId(ownerUserId, 'project'),
    );
    let projectPublicId = '';
    if (!dryRun) {
      if (projectRes.created) {
        projectPublicId = allocateProjectPublicId(`${ownerUserId}:${projectRes.id}`);
        const code = allocateJoinCode();
        db.prepare(
          `INSERT INTO projects
           (id, world_id, gm_user_id, title, created_at, saga_id, saga_version_id, public_id, status, description, code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
        ).run(
          projectRes.id,
          worldRes.id,
          ownerUserId,
          AUENWELT_PROJECT_TITLE,
          now,
          sagaRes.id,
          versionRes.id,
          projectPublicId,
          'Auenwelt Testabenteuer',
          code,
        );
        db.prepare(
          `INSERT OR IGNORE INTO project_members
           (project_id, user_id, role, active, joined_at, id, character_id)
           VALUES (?, ?, 'gm', 1, ?, ?, NULL)`,
        ).run(projectRes.id, ownerUserId, now, randomUUID());
      } else {
        const row = db
          .prepare(`SELECT public_id, gm_user_id, COALESCE(status, 'active') AS status FROM projects WHERE id = ?`)
          .get(projectRes.id) as
          | { public_id: string; gm_user_id: string; status: string }
          | undefined;
        if (!row || row.gm_user_id !== ownerUserId) return abortTx({ ok: false, error: '42501' });
        if (row.status === 'archived') {
          db.prepare(`UPDATE projects SET status = 'active', updated_at = ? WHERE id = ?`).run(
            now,
            projectRes.id,
          );
        }
        projectPublicId = row.public_id;
      }
    } else {
      projectPublicId = projectRes.created ? 'SA-DRY01' : 'SA-EXIST';
    }

    // Places
    const placeIds = new Map<string, string>();
    for (const place of PLACE_SEEDS) {
      const res = resolveOrCreate('place', place.sourceId, () => scopedId(ownerUserId, place.seedKey));
      placeIds.set(place.sourceId, res.id);
      placeIds.set(place.seedKey, res.id);
      if (!dryRun && res.created) {
        const parentId = place.parentSourceId ? placeIds.get(place.parentSourceId) ?? null : null;
        db.prepare(
          `INSERT INTO world_places
           (id, world_profile_id, parent_place_id, kind, name, description, status,
            seed_key, sort_order, revision, subtype, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'canonical', ?, ?, 0, ?, ?, ?)`,
        ).run(
          res.id,
          worldRes.id,
          parentId,
          place.kind,
          place.name,
          place.description,
          place.seedKey,
          place.sortOrder,
          place.subtype,
          now,
          now,
        );
      }
    }

    // Maps + links
    const mapIds = new Map<string, string>();
    for (const map of MAP_SEEDS) {
      const res = resolveOrCreate('map', map.sourceId, () => scopedId(ownerUserId, map.seedKey));
      mapIds.set(map.sourceId, res.id);
      if (!dryRun && res.created) {
        const parentMapId = map.parentMapSourceId
          ? mapIds.get(map.parentMapSourceId) ?? null
          : null;
        const canvas = loadCanvas(fixtureDir, map.canvasRelPath, map.title);
        const generatorMeta: Record<string, unknown> = {
          engine: 'unified_canvas',
          seed: map.seedKey,
          packageId: AUENWELT_PACKAGE_ID,
          dataVersion: AUENWELT_DATA_VERSION,
          mapStatus: 'ready',
          nativeTag: 'SagaTree Native',
          auenwelt: true,
          demoSeed: false,
          unifiedCanvas: canvas,
          // Atlas reads mapFrame.parentAnchor (not parentSpatialAnchor).
          mapFrame: {
            parentAnchor: parentMapId
              ? {
                  parentMapId,
                  centerX: map.parentAnchor.centerX,
                  centerY: map.parentAnchor.centerY,
                  extentX: map.parentAnchor.extentX,
                  extentY: map.parentAnchor.extentY,
                  rotationRad: 0,
                  metersPerUnit: null,
                }
              : null,
          },
        };
        db.prepare(
          `INSERT INTO world_atlas_maps (
             id, world_profile_id, parent_map_id, kind, title, sort_order,
             bounds, layers, generator_meta, revision, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        ).run(
          res.id,
          worldRes.id,
          parentMapId,
          map.kind,
          map.title,
          map.sortOrder,
          JSON.stringify({ minX: 0, minY: 0, maxX: 1000, maxY: 1000 }),
          JSON.stringify({ type: 'FeatureCollection', features: [] }),
          JSON.stringify(generatorMeta),
          now,
          now,
        );
        if (map.placeSeedKey) {
          const placeId = placeIds.get(map.placeSeedKey);
          if (placeId) {
            const linkSource = `link:${map.sourceId}`;
            const linkRes = resolveOrCreate('place_map_link', linkSource, () =>
              scopedId(ownerUserId, linkSource),
            );
            if (linkRes.created) {
              db.prepare(
                `INSERT INTO world_place_map_links
                 (id, world_profile_id, place_id, map_id, usage, feature_id, anchor, created_at, updated_at)
                 VALUES (?, ?, ?, ?, 'primary', NULL, ?, ?, ?)`,
              ).run(
                linkRes.id,
                worldRes.id,
                placeId,
                res.id,
                JSON.stringify({
                  x: map.parentAnchor.centerX,
                  y: map.parentAnchor.centerY,
                }),
                now,
                now,
              );
            }
          }
        }
      } else if (dryRun && map.placeSeedKey) {
        resolveOrCreate('place_map_link', `link:${map.sourceId}`, () =>
          scopedId(ownerUserId, `link:${map.sourceId}`),
        );
      }
    }

    // Copy Dornhain catalog items/monsters with new IDs (characters resolved earlier for pregens)
    for (const itemId of catalog.itemDefinitionIds) {
      const res = resolveOrCreate('item_definition', itemId, () => scopedId(ownerUserId, itemId));
      if (!dryRun && res.created) {
        const pub = `IT-${publicIdBody(`${ownerUserId}:${itemId}`)}`;
        db.prepare(
          `INSERT OR IGNORE INTO inventory_item_definitions
           (id, public_id, origin, owner_user_id, world_profile_id, status, name, payload_json, created_at, updated_at)
           VALUES (?, ?, 'world', ?, ?, 'active', ?, ?, ?, ?)`,
        ).run(
          res.id,
          pub,
          ownerUserId,
          worldRes.id,
          itemId,
          JSON.stringify({ copiedFrom: itemId, packageId: AUENWELT_PACKAGE_ID }),
          now,
          now,
        );
      }
    }
    for (const mon of catalog.monsters) {
      const res = resolveOrCreate('monster_definition', mon.id, () =>
        scopedId(ownerUserId, mon.id),
      );
      if (!dryRun && res.created) {
        const pub = `MN-${publicIdBody(`${ownerUserId}:${mon.id}`)}`;
        db.prepare(
          `INSERT OR IGNORE INTO npc_creature_definitions
           (id, scope, owner_user_id, world_profile_id, status, payload, created_at, updated_at, public_id)
           VALUES (?, 'world', ?, ?, 'active', ?, ?, ?, ?)`,
        ).run(
          res.id,
          ownerUserId,
          worldRes.id,
          JSON.stringify({
            kind: 'monster',
            displayName: mon.displayName,
            copiedFrom: mon.id,
            packageId: AUENWELT_PACKAGE_ID,
          }),
          now,
          now,
          pub,
        );
      }
    }

    const roleNotes: string[] = [];
    const rolePlan = [
      {
        source: 'npc.innkeeper',
        name: 'Wirtin Mara',
        target: AUENWELT_SOURCE.roomGastraum,
        placement: 'room' as const,
        note: 'Innkeeper → Gastraum.',
      },
      {
        source: 'npc.guard',
        name: 'Stadtwache Torm',
        target: AUENWELT_SOURCE.place,
        placement: 'place' as const,
        note: 'Guard → Brückefurt.',
      },
      {
        source: 'npc.bandit-a',
        name: 'Bandit Rusk',
        target: null,
        placement: 'unlocated' as const,
        note: 'No forest/camp in vertical slice — unlocated.',
      },
      {
        source: 'npc.bandit-b',
        name: 'Banditin Vexa',
        target: null,
        placement: 'unlocated' as const,
        note: 'No forest/camp in vertical slice — unlocated.',
      },
    ];

    for (const [index, role] of rolePlan.entries()) {
      const defSource = `npc-def:${role.source}`;
      const defRes = resolveOrCreate('npc_definition', defSource, () =>
        scopedId(ownerUserId, defSource),
      );
      if (!dryRun && defRes.created) {
        const pub = `NPCC-${publicIdBody(`${ownerUserId}:${role.source}`)}`;
        db.prepare(
          `INSERT OR IGNORE INTO npc_creature_definitions
           (id, scope, owner_user_id, world_profile_id, status, payload, created_at, updated_at, public_id)
           VALUES (?, 'world', ?, ?, 'active', ?, ?, ?, ?)`,
        ).run(
          defRes.id,
          ownerUserId,
          worldRes.id,
          JSON.stringify({
            kind: 'npc',
            displayName: role.name,
            copiedFrom: role.source,
            packageId: AUENWELT_PACKAGE_ID,
          }),
          now,
          now,
          pub,
        );
      }
      const instSource = `npc-inst:${role.source}`;
      const instRes = resolveOrCreate('npc_instance', instSource, () =>
        scopedId(ownerUserId, instSource),
      );
      const placeId = role.target ? placeIds.get(role.target) ?? null : null;
      if (!dryRun && instRes.created) {
        const snapshot = {
          displayName: role.name,
          placement: role.placement,
          placeId,
          packageId: AUENWELT_PACKAGE_ID,
        };
        const runtime = {
          placeId,
          placement: role.placement,
          unlocated: role.placement === 'unlocated',
        };
        db.prepare(
          `INSERT OR IGNORE INTO npc_creature_instances
           (id, project_id, session_id, definition_id, display_name, instance_kind,
            sequence_number, snapshot, runtime, created_by, created_at, updated_at)
           VALUES (?, ?, NULL, ?, ?, 'persistent', ?, ?, ?, ?, ?, ?)`,
        ).run(
          instRes.id,
          projectRes.id,
          defRes.id,
          role.name,
          index + 1,
          JSON.stringify(snapshot),
          JSON.stringify(runtime),
          ownerUserId,
          now,
          now,
        );
      }
      roleNotes.push(`${role.name}: ${role.note}`);
      resolveOrCreate('actor_placement', role.source, () =>
        placeId ?? scopedId(ownerUserId, `unlocated:${role.source}`),
      );
    }

    const capabilities = [
      {
        dataKind: 'hierarchy_places',
        status: 'IMPORTED_NATIVE',
        detail: 'continent→country→place→building→room vertical slice',
      },
      {
        dataKind: 'unified_canvas_p01_b01_f0',
        status: 'IMPORTED_NATIVE',
        detail: 'Herberge/Gastraum scene from fixture unified-canvas',
      },
      {
        dataKind: 'door_lock_state',
        status: 'PRESERVED_SOURCE',
        detail: 'Door state/keys remain in world-slice source; native Door contract lacks state',
      },
      {
        dataKind: 'vertical_links_stairs',
        status: 'PRESERVED_SOURCE',
        detail: 'Stair links in fixture; floor WorldNodes intentionally omitted',
      },
      {
        dataKind: 'full_124_buildings',
        status: 'BLOCKED_CAPABILITY',
        detail: 'Phase B ships vertical slice first; full import follow-up after #1331 SWS APIs if needed',
      },
      {
        dataKind: 'role_placement',
        status: 'IMPLEMENTED_AND_TESTED',
        detail: 'Mara→Gastraum, Torm→Brückefurt; bandits unlocated',
      },
    ];

    const anyCreated = createdTotal > 0;
    return commitTx({
      ok: true,
      value: {
        created: dryRun ? false : anyCreated,
        dryRun,
        worldId: worldRes.id,
        worldPublicId,
        sagaId: sagaRes.id,
        sagaVersionId: versionRes.id,
        projectId: projectRes.id,
        projectPublicId,
        crosswalk,
        counts: { created: createdTotal, reused: reusedTotal, byKind },
        journey: [...AUENWELT_JOURNEY],
        rolePlacementNotes: roleNotes,
        capabilities,
      },
    });
    } catch (err) {
      if (txOpen) {
        try {
          db.exec('ROLLBACK');
        } catch {
          /* ignore rollback errors */
        }
        txOpen = false;
      }
      if (err instanceof Error && err.message.startsWith('auenwelt-canvas-missing:')) {
        return { ok: false, error: 'auenwelt-canvas-missing' };
      }
      if (isSqliteBusyError(err)) {
        return { ok: false, error: 'DATABASE_BUSY' };
      }
      throw err;
    }
  };
}
