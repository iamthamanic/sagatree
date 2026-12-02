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
  AUENWELT_CANVAS_REVISION,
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
  /** When set, link place to this map sourceId (may be shared across burgs). */
  readonly primaryMapSourceId?: string | null;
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

type TerraConaHierarchy = {
  readonly mapName?: string;
  readonly worldTitle?: string;
  readonly hierarchyRevision?: number;
  readonly journey?: readonly string[];
  readonly obsoleteSourceIds?: readonly string[];
  readonly obsoleteMapSourceIds?: readonly string[];
  readonly places?: readonly PlaceSeed[];
  readonly maps?: readonly MapSeed[];
  readonly demoHost?: { readonly sourceId?: string; readonly name?: string } | null;
  readonly counts?: Readonly<Record<string, number>>;
};

function loadTerraConaHierarchy(fixtureDir: string): TerraConaHierarchy | null {
  const path = join(fixtureDir, 'terra-cona-hierarchy.json');
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as TerraConaHierarchy;
  } catch {
    return null;
  }
}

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
  // Fallback only — parent maps must ship Terra Cona fixture; avoid mega-grass stubs.
  return {
    format: 'sagatree-unified-atlas-v1',
    layers: emptyLayers(),
    rooms: [{ id: 'w.ocean', material: 'wasser', x: 0, y: 0, w: 1000, h: 1000 }],
    strokes: [],
    objects: [],
    walls: [],
    doors: [],
    demoSeed: false,
    _auenweltHint: titleHint,
  };
}

type TerraConaMeta = {
  readonly basemapPublicUrl?: string;
  readonly basemapTileLayer?: Readonly<Record<string, unknown>>;
  readonly atlasLabels?: readonly Record<string, unknown>[];
  readonly canvasRevision?: number;
  readonly hierarchyRevision?: number;
  readonly mapName?: string;
  readonly azgaarVersion?: string;
  readonly seed?: string;
};

function loadTerraConaMeta(fixtureDir: string): TerraConaMeta | null {
  const path = join(fixtureDir, 'terra-cona-meta.json');
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as TerraConaMeta;
  } catch {
    return null;
  }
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

function buildMapGeneratorMeta(input: {
  readonly fixtureDir: string;
  readonly map: MapSeed;
  readonly parentMapId: string | null;
  readonly canvas: Record<string, unknown>;
}): Record<string, unknown> {
  const terra = input.map.canvasRelPath?.includes('terra-cona')
    ? loadTerraConaMeta(input.fixtureDir)
    : null;
  return {
    engine: 'unified_canvas',
    seed: input.map.seedKey,
    packageId: AUENWELT_PACKAGE_ID,
    dataVersion: AUENWELT_DATA_VERSION,
    canvasRevision: terra?.canvasRevision ?? AUENWELT_CANVAS_REVISION,
    hierarchyRevision: terra?.hierarchyRevision ?? terra?.canvasRevision ?? AUENWELT_CANVAS_REVISION,
    mapStatus: 'ready',
    nativeTag: 'SagaTree Native',
    auenwelt: true,
    demoSeed: false,
    unifiedCanvas: input.canvas,
    ...(terra
      ? {
          basemapPublicUrl: terra.basemapPublicUrl ?? '/auenwelt/terra-cona-basemap.png',
          ...(terra.basemapTileLayer ? { basemapTileLayer: terra.basemapTileLayer } : {}),
          atlasLabels: terra.atlasLabels ?? [],
          terraCona: {
            mapName: terra.mapName ?? 'Terra Cona',
            azgaarVersion: terra.azgaarVersion ?? null,
            seed: terra.seed ?? null,
          },
        }
      : {}),
    mapFrame: {
      parentAnchor: input.parentMapId
        ? {
            parentMapId: input.parentMapId,
            centerX: input.map.parentAnchor.centerX,
            centerY: input.map.parentAnchor.centerY,
            extentX: input.map.parentAnchor.extentX,
            extentY: input.map.parentAnchor.extentY,
            rotationRad: 0,
            metersPerUnit: null,
          }
        : null,
    },
  };
}

/** True when a null-canvas region map still carries a full Terra Cona world document. */
function needsStaleWorldCanvasClear(rawMeta: string | null | undefined): boolean {
  if (!rawMeta) return false;
  try {
    const meta = JSON.parse(rawMeta) as Record<string, unknown>;
    const canvas = meta.unifiedCanvas as Record<string, unknown> | undefined;
    if (!canvas || typeof canvas !== 'object') return false;
    if (canvas._auenweltHint) return false;
    const hf = canvas.heightfield as { cols?: number } | undefined;
    if ((hf?.cols ?? 0) >= 64) return true;
    const labels = meta.atlasLabels;
    return Array.isArray(labels) && labels.length >= 50;
  } catch {
    return false;
  }
}

function needsCanvasRefresh(rawMeta: string | null | undefined): boolean {
  if (!rawMeta) return true;
  try {
    const meta = JSON.parse(rawMeta) as Record<string, unknown>;
    const rev = typeof meta.canvasRevision === 'number' ? meta.canvasRevision : 0;
    if (rev < AUENWELT_CANVAS_REVISION) return true;
    const hier =
      typeof meta.hierarchyRevision === 'number'
        ? meta.hierarchyRevision
        : typeof meta.canvasRevision === 'number'
          ? meta.canvasRevision
          : 0;
    if (hier < AUENWELT_CANVAS_REVISION) return true;
    const canvas = meta.unifiedCanvas as Record<string, unknown> | undefined;
    if (!canvas || typeof canvas !== 'object') return true;
    if (canvas._auenweltHint) return true;
    const rooms = Array.isArray(canvas.rooms) ? canvas.rooms : [];
    // Legacy mega-grass stub from Phase B 1.0.0
    if (
      rooms.some(
        (r) =>
          r &&
          typeof r === 'object' &&
          (r as { id?: string }).id === 'g.land' &&
          (r as { material?: string }).material === 'gras',
      )
    ) {
      return true;
    }
    const seed = typeof meta.seed === 'string' ? meta.seed : '';
    // Dense atlasLabels belong on world/continent Terra Cona parents only — settlement /
    // indoor fixture maps intentionally omit them and must not force a full canvas rewrite.
    const expectsDenseAtlasLabels =
      seed.includes('auenwelt.v1.map.world') ||
      seed.includes('auenwelt.v1.map.continent.terra-cona');
    if (expectsDenseAtlasLabels) {
      const labels = meta.atlasLabels;
      if (!Array.isArray(labels) || labels.length < 50) return true;
    }
    // Integrations-Spike: world/continent Terra Cona canvases must carry heightfield.
    if (
      seed.includes('auenwelt.v1.map.world') ||
      seed.includes('auenwelt.v1.map.continent.terra-cona') ||
      seed.includes('auenwelt.v1.map.country.')
    ) {
      const hf = canvas.heightfield;
      if (!hf || typeof hf !== 'object' || !Array.isArray((hf as { heights?: unknown }).heights)) {
        return true;
      }
    }
    if (seed.includes('auenwelt.v1.map.place.burg.16')) {
      const src = typeof canvas._auenweltSource === 'string' ? canvas._auenweltSource : '';
      // Accept v1+ settlement stamps (v2 hand layout; v3+ UA-SETTLE-GEN).
      if (!src.startsWith('terra-cona-vlonvhel-settlement-v')) return true;
    }
    // Non-demo capital settlements must not reuse the world heightfield as a fake city.
    if (/auenwelt\.v1\.map\.place\.burg\.\d+/.test(seed) && !seed.includes('burg.16')) {
      const src = typeof canvas._auenweltSource === 'string' ? canvas._auenweltSource : '';
      const hf = canvas.heightfield as { cols?: number } | undefined;
      if (src.includes('terra-cona-azgaar') || src.includes('terra-cona-world') || (hf?.cols ?? 0) >= 64) {
        return true;
      }
      if (!src.includes('stamp-settlement-empty')) return true;
    }
    return false;
  } catch {
    return true;
  }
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
    const hierarchy = loadTerraConaHierarchy(fixtureDir);
    if (!hierarchy?.places?.length || !hierarchy?.maps?.length) {
      return { ok: false, error: 'auenwelt-hierarchy-missing' };
    }
    const PLACE_SEEDS = hierarchy.places;
    const MAP_SEEDS = hierarchy.maps;
    const journeyLabels =
      hierarchy.journey && hierarchy.journey.length > 0
        ? [...hierarchy.journey]
        : [...AUENWELT_JOURNEY];
    const worldTitle = hierarchy.worldTitle?.trim() || AUENWELT_WORLD_TITLE;
    const obsoleteSourceIds = new Set(
      hierarchy.obsoleteSourceIds?.length
        ? hierarchy.obsoleteSourceIds
        : [
            AUENWELT_SOURCE.legacyContinent,
            AUENWELT_SOURCE.legacyCountry,
            AUENWELT_SOURCE.legacyPlace,
          ],
    );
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
        ).run(worldRes.id, ownerUserId, worldTitle, now, worldPublicId);
      } else {
        const row = db
          .prepare(`SELECT public_id, owner_user_id, title FROM worlds WHERE id = ?`)
          .get(worldRes.id) as
          | { public_id: string; owner_user_id: string; title: string }
          | undefined;
        if (!row || row.owner_user_id !== ownerUserId) {
          return abortTx({ ok: false, error: '42501' });
        }
        worldPublicId = row.public_id;
        if (row.title !== worldTitle) {
          db.prepare(`UPDATE worlds SET title = ? WHERE id = ?`).run(worldTitle, worldRes.id);
          byKind._worldTitleUpdated = (byKind._worldTitleUpdated ?? 0) + 1;
        }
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
    const sagaSynopsis = `${worldTitle} Test-Saga — eigenständige Welt (Dornhain bleibt Default).`;
    const sagaPayload = JSON.stringify({
      title: worldTitle,
      blurb: `Testwelt ${worldTitle} (Terra Cona Azgaar hierarchy).`,
      synopsis: journeyLabels.join(' → '),
      packageId: AUENWELT_PACKAGE_ID,
      knowledgeFacts: [],
      locations: [
        {
          id: hierarchy.demoHost?.sourceId ?? 'burg:16',
          label: journeyLabels[1] ?? 'Vlonvhel',
        },
        { id: AUENWELT_SOURCE.building, label: journeyLabels[2] ?? 'Herberge (Demo)' },
        { id: AUENWELT_SOURCE.roomGastraum, label: journeyLabels[3] ?? 'Gastraum' },
      ],
      pregens: pregenRefs,
      initialAdventure: { scene: 'gastraum', journey: journeyLabels },
    });
    if (!dryRun && sagaRes.created) {
      db.prepare(
        `INSERT INTO saga_definitions
         (id, slug, title, synopsis, origin, owner_user_id, draft_revision, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'user', ?, 0, ?, ?)`,
      ).run(sagaRes.id, slug, worldTitle, sagaSynopsis, ownerUserId, now, now);
      db.prepare(
        `INSERT INTO saga_definition_versions
         (id, saga_id, version_label, status, payload, published_at, created_at)
         VALUES (?, ?, 'v1', 'published', ?, ?, ?)`,
      ).run(versionRes.id, sagaRes.id, sagaPayload, now, now);
    } else if (!dryRun) {
      // Reused auenwelt.v1 install: keep saga library + published payload on Terra Cona titles.
      db.prepare(
        `UPDATE saga_definitions SET slug = ?, title = ?, synopsis = ?, updated_at = ? WHERE id = ?`,
      ).run(slug, worldTitle, sagaSynopsis, now, sagaRes.id);
      db.prepare(`UPDATE saga_definition_versions SET payload = ? WHERE id = ?`).run(
        sagaPayload,
        versionRes.id,
      );
      byKind._sagaMigrated = (byKind._sagaMigrated ?? 0) + 1;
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
          `${worldTitle} — Testabenteuer`,
          now,
          sagaRes.id,
          versionRes.id,
          projectPublicId,
          `${worldTitle} Testabenteuer`,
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
        const wantTitle = `${worldTitle} — Testabenteuer`;
        db.prepare(`UPDATE projects SET title = ?, description = ? WHERE id = ?`).run(
          wantTitle,
          `${worldTitle} Testabenteuer`,
          projectRes.id,
        );
      }
    } else {
      projectPublicId = projectRes.created ? 'SA-DRY01' : 'SA-EXIST';
    }

    // Places (Terra Cona hierarchy — create + rename sync)
    const placeIds = new Map<string, string>();
    for (const place of PLACE_SEEDS) {
      const res = resolveOrCreate('place', place.sourceId, () => scopedId(ownerUserId, place.seedKey));
      placeIds.set(place.sourceId, res.id);
      placeIds.set(place.seedKey, res.id);
      if (!dryRun) {
        const parentId = place.parentSourceId ? placeIds.get(place.parentSourceId) ?? null : null;
        if (res.created) {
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
        } else {
          db.prepare(
            `UPDATE world_places
             SET parent_place_id = ?, kind = ?, name = ?, description = ?, status = 'canonical',
                 sort_order = ?, subtype = ?, updated_at = ?
             WHERE id = ? AND world_profile_id = ?`,
          ).run(
            parentId,
            place.kind,
            place.name,
            place.description,
            place.sortOrder,
            place.subtype,
            now,
            res.id,
            worldRes.id,
          );
          byKind._placeSynced = (byKind._placeSynced ?? 0) + 1;
        }
      }
    }

    // Archive Phase-B fantasy placeholders (Westbogen / Lindenmark / Brückefurt …)
    if (!dryRun) {
      for (const obsoleteId of obsoleteSourceIds) {
        const key = crosswalkKey('place', obsoleteId);
        const runtimeId = existing.get(key);
        if (!runtimeId) continue;
        db.prepare(
          `UPDATE world_places
           SET status = 'archived', name = CASE
             WHEN name LIKE '(alt)%' THEN name
             ELSE '(alt) ' || name
           END, updated_at = ?
           WHERE id = ? AND world_profile_id = ? AND status != 'archived'`,
        ).run(now, runtimeId, worldRes.id);
        byKind._obsoleteArchived = (byKind._obsoleteArchived ?? 0) + 1;
      }
    }

    // Maps + links (refresh Terra Cona parent canvases when revision lags)
    const mapIds = new Map<string, string>();
    let upgradedHierarchyAnchors = false;
    for (const map of MAP_SEEDS) {
      const res = resolveOrCreate('map', map.sourceId, () => scopedId(ownerUserId, map.seedKey));
      mapIds.set(map.sourceId, res.id);
      if (!dryRun) {
        const parentMapId = map.parentMapSourceId
          ? mapIds.get(map.parentMapSourceId) ?? null
          : null;
        const canvas = loadCanvas(fixtureDir, map.canvasRelPath, map.title);
        const generatorMeta = buildMapGeneratorMeta({
          fixtureDir,
          map,
          parentMapId,
          canvas,
        });
        let refreshedMapRow = false;
        if (res.created) {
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
        } else {
          const existingMap = db
            .prepare(`SELECT generator_meta, revision, title FROM world_atlas_maps WHERE id = ?`)
            .get(res.id) as
            | { generator_meta: string | null; revision: number; title: string }
            | undefined;
          let existingHierRev = 0;
          try {
            const parsed = existingMap?.generator_meta
              ? (JSON.parse(existingMap.generator_meta) as Record<string, unknown>)
              : null;
            existingHierRev =
              typeof parsed?.hierarchyRevision === 'number'
                ? parsed.hierarchyRevision
                : typeof parsed?.canvasRevision === 'number'
                  ? parsed.canvasRevision
                  : 0;
          } catch {
            existingHierRev = 0;
          }
          // Refresh fixture-backed canvases when revision/heightfield/settlement lags, and
          // clear stale full-world docs or stale hierarchy revisions from state/burg maps.
          const refreshCanvas =
            existingMap &&
            ((Boolean(map.canvasRelPath) && needsCanvasRefresh(existingMap.generator_meta)) ||
              (!map.canvasRelPath &&
                (needsStaleWorldCanvasClear(existingMap.generator_meta) ||
                  existingHierRev < AUENWELT_CANVAS_REVISION)));
          if (existingMap && existingHierRev < AUENWELT_CANVAS_REVISION) {
            upgradedHierarchyAnchors = true;
          }
          if (refreshCanvas) {
            refreshedMapRow = true;
            db.prepare(
              `UPDATE world_atlas_maps
               SET title = ?, parent_map_id = ?, sort_order = ?, generator_meta = ?,
                   revision = ?, updated_at = ?
               WHERE id = ?`,
            ).run(
              map.title,
              parentMapId,
              map.sortOrder,
              JSON.stringify(generatorMeta),
              (existingMap?.revision ?? 0) + 1,
              now,
              res.id,
            );
            byKind._canvasRefreshed = (byKind._canvasRefreshed ?? 0) + 1;
          } else if (existingMap && existingMap.title !== map.title) {
            db.prepare(
              `UPDATE world_atlas_maps
               SET title = ?, parent_map_id = ?, sort_order = ?, revision = ?, updated_at = ?
               WHERE id = ?`,
            ).run(
              map.title,
              parentMapId,
              map.sortOrder,
              existingMap.revision + 1,
              now,
              res.id,
            );
          }
        }
        if (map.placeSeedKey) {
          const placeId = placeIds.get(map.placeSeedKey);
          if (placeId) {
            const linkSource = `link:${map.sourceId}`;
            const linkRes = resolveOrCreate('place_map_link', linkSource, () =>
              scopedId(ownerUserId, linkSource),
            );
            const linkAnchor =
              map.sourceId.startsWith('map:state:') || map.sourceId.startsWith('map:burg:')
                ? { x: 500, y: 500 }
                : { x: map.parentAnchor.centerX, y: map.parentAnchor.centerY };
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
                JSON.stringify(linkAnchor),
                now,
                now,
              );
            } else if (refreshedMapRow) {
              db.prepare(
                `UPDATE world_place_map_links
                 SET anchor = ?, updated_at = ?
                 WHERE id = ?`,
              ).run(JSON.stringify(linkAnchor), now, linkRes.id);
            }
          }
        }
      } else if (dryRun && map.placeSeedKey) {
        resolveOrCreate('place_map_link', `link:${map.sourceId}`, () =>
          scopedId(ownerUserId, `link:${map.sourceId}`),
        );
      }
    }

    // Remove obsolete Phase-B map rows (Lindenmark / Brückefurt). Maps have no archive
    // status column; listMaps returns every world row, so title-prefix was ineffective.
    if (!dryRun) {
      for (const obsoleteMap of hierarchy.obsoleteMapSourceIds ?? ['map:country', 'map:place']) {
        const key = crosswalkKey('map', obsoleteMap);
        const runtimeId = existing.get(key);
        if (!runtimeId) continue;
        const del = db
          .prepare(`DELETE FROM world_atlas_maps WHERE id = ? AND world_profile_id = ?`)
          .run(runtimeId, worldRes.id);
        if (del.changes > 0) {
          db.prepare(
            `DELETE FROM auenwelt_import_crosswalk
             WHERE owner_user_id = ? AND package_id = ? AND data_version = ?
               AND entity_kind = 'map' AND source_id = ?`,
          ).run(ownerUserId, AUENWELT_PACKAGE_ID, AUENWELT_DATA_VERSION, obsoleteMap);
          existing.delete(key);
          byKind._obsoleteMapsDeleted = (byKind._obsoleteMapsDeleted ?? 0) + 1;
        }
      }
    }

    // Shared primary links (non-capital burgs → state map; place.anchor in state-local coords)
    for (const place of PLACE_SEEDS) {
      const mapSourceId = place.primaryMapSourceId;
      if (!mapSourceId) continue;
      // Capitals / states already linked via map.placeSeedKey — skip duplicate link source.
      if (MAP_SEEDS.some((m) => m.sourceId === mapSourceId && m.placeSeedKey === place.seedKey)) {
        continue;
      }
      const placeId = placeIds.get(place.sourceId);
      const mapId = mapIds.get(mapSourceId);
      if (!placeId || !mapId) continue;
      const linkSource = `link:place:${place.sourceId}`;
      if (dryRun) {
        resolveOrCreate('place_map_link', linkSource, () => scopedId(ownerUserId, linkSource));
        continue;
      }
      const linkRes = resolveOrCreate('place_map_link', linkSource, () =>
        scopedId(ownerUserId, linkSource),
      );
      const anchorJson = JSON.stringify({
        x: place.anchor?.x ?? 500,
        y: place.anchor?.y ?? 500,
      });
      if (linkRes.created) {
        db.prepare(
          `INSERT INTO world_place_map_links
           (id, world_profile_id, place_id, map_id, usage, feature_id, anchor, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'primary', NULL, ?, ?, ?)`,
        ).run(
          linkRes.id,
          worldRes.id,
          placeId,
          mapId,
          anchorJson,
          now,
          now,
        );
      } else if (upgradedHierarchyAnchors) {
        db.prepare(
          `UPDATE world_place_map_links
           SET anchor = ?, updated_at = ?
           WHERE id = ?`,
        ).run(anchorJson, now, linkRes.id);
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
    const demoBurgSource = hierarchy.demoHost?.sourceId ?? 'burg:16';
    const demoBurgName = hierarchy.demoHost?.name ?? journeyLabels[1] ?? 'Vlonvhel';
    const rolePlan = [
      {
        source: 'npc.innkeeper',
        name: 'Wirtin Mara',
        target: AUENWELT_SOURCE.roomGastraum,
        placement: 'room' as const,
        note: 'Innkeeper → Gastraum (Demo under capital).',
      },
      {
        source: 'npc.guard',
        name: 'Stadtwache Torm',
        target: demoBurgSource,
        placement: 'place' as const,
        note: `Guard → ${demoBurgName}.`,
      },
      {
        source: 'npc.bandit-a',
        name: 'Bandit Rusk',
        target: null,
        placement: 'unlocated' as const,
        note: 'No forest/camp in Terra Cona hierarchy — unlocated.',
      },
      {
        source: 'npc.bandit-b',
        name: 'Banditin Vexa',
        target: null,
        placement: 'unlocated' as const,
        note: 'No forest/camp in Terra Cona hierarchy — unlocated.',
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
      if (!dryRun) {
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
        if (instRes.created) {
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
        } else {
          // Migrate Phase-B NPC instances pointing at archived/missing legacy places (e.g. Brückefurt -> Vlonvhel)
          // without overwriting manual moves onto active places.
          const existingInst = db
            .prepare(`SELECT runtime FROM npc_creature_instances WHERE id = ?`)
            .get(instRes.id) as { runtime: string | null } | undefined;
          let existingPlaceId: string | null = null;
          try {
            const rt = existingInst?.runtime
              ? (JSON.parse(existingInst.runtime) as { placeId?: string | null })
              : null;
            existingPlaceId = typeof rt?.placeId === 'string' ? rt.placeId : null;
          } catch {
            existingPlaceId = null;
          }
          let pointsToObsoletePlace = existingPlaceId !== placeId && existingPlaceId !== null;
          if (pointsToObsoletePlace && existingPlaceId) {
            const pRow = db
              .prepare(`SELECT status FROM world_places WHERE id = ?`)
              .get(existingPlaceId) as { status?: string } | undefined;
            if (pRow && pRow.status !== 'archived') {
              pointsToObsoletePlace = false;
            }
          }
          if (pointsToObsoletePlace || (existingPlaceId === null && placeId !== null && upgradedHierarchyAnchors)) {
            db.prepare(
              `UPDATE npc_creature_instances
               SET snapshot = ?, runtime = ?, updated_at = ?
               WHERE id = ?`,
            ).run(JSON.stringify(snapshot), JSON.stringify(runtime), now, instRes.id);
          }
        }
      }
      roleNotes.push(`${role.name}: ${role.note}`);
      const actorPlacementRes = resolveOrCreate('actor_placement', role.source, () =>
        placeId ?? scopedId(ownerUserId, `unlocated:${role.source}`),
      );
      if (!dryRun && !actorPlacementRes.created && placeId && upgradedHierarchyAnchors && actorPlacementRes.id !== placeId) {
        db.prepare(
          `UPDATE auenwelt_import_crosswalk
           SET runtime_id = ?, updated_at = ?
           WHERE owner_user_id = ? AND package_id = ? AND data_version = ?
             AND entity_kind = 'actor_placement' AND source_id = ?`,
        ).run(placeId, now, ownerUserId, AUENWELT_PACKAGE_ID, AUENWELT_DATA_VERSION, role.source);
      }
    }

    const capabilities = [
      {
        dataKind: 'hierarchy_places',
        status: 'IMPORTED_NATIVE',
        detail: `Terra Cona: ${hierarchy.counts?.states ?? 23} states → ${hierarchy.counts?.burgs ?? 537} burgs (+ demo indoor)`,
      },
      {
        dataKind: 'terra_cona_atlas_labels',
        status: 'IMPORTED_NATIVE',
        detail: 'State/province/capital/burg labels from Azgaar Full JSON',
      },
      {
        dataKind: 'unified_canvas_p01_b01_f0',
        status: 'IMPORTED_NATIVE',
        detail: `Herberge/Gastraum demo under ${demoBurgName}`,
      },
      {
        dataKind: 'provinces_as_world_nodes',
        status: 'PRESERVED_SOURCE',
        detail: 'Provinces are Draufsicht labels only (no WorldNodeKind for province)',
      },
      {
        dataKind: 'role_placement',
        status: 'IMPLEMENTED_AND_TESTED',
        detail: `Mara→Gastraum, Torm→${demoBurgName}; bandits unlocated`,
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
        journey: journeyLabels,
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
