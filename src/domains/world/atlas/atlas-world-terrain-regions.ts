/**
 * atlas-world-terrain-regions — Option A Source/Region layer BEFORE the chunk planner.
 * Location: src/domains/world/atlas/atlas-world-terrain-regions.ts
 *
 * Pure domain — NO React, NO Three.js, NO DOM, NO Host SDK (BR-005).
 *
 * Terra Cona (and later continents) are terrain *regions*, not the entire world AABB.
 * This layer:
 *  - catalogs one-or-many region heightfields at arbitrary world origins
 *  - selects frustum-overlapping regions
 *  - calls existing `planWorldTerrainChunks` per region (LOD / keep-coarse / skirts unchanged)
 *  - merges plans with Visumaxx-ready namespaced chunk IDs `R<regionId>:L<lod>:<gx>:<gz>`
 *
 * Outside all regions: deep ocean only — no invented geography, no walkable surfaces.
 */
import type { AtlasHeightfield } from './atlas-heightfield';
import type { AtlasWorldCameraState } from './atlas-world-camera';
import {
  ATLAS_WORLD_TERRAIN_CHUNK_FORMAT,
  createAtlasWorldHeightfieldSource,
  DEFAULT_ATLAS_WORLD_TERRAIN_CHUNK_CONFIG,
  planWorldTerrainChunks,
  sampleWorldHeight,
  type AtlasTerrainChunkDescriptor,
  type AtlasWorldHeightfieldOverlay,
  type AtlasWorldHeightfieldSource,
  type AtlasWorldTerrainBounds,
  type AtlasWorldTerrainChunkPlan,
  type AtlasWorldTerrainChunkPlanConfig,
} from './atlas-world-terrain-chunks';

export const ATLAS_TERRAIN_REGION_CHUNK_ID_PREFIX = 'R' as const;

/** One attachable terrain region (continent / island / authored landmass). */
export type AtlasTerrainRegion = {
  readonly regionId: string;
  readonly revisionKey: string;
  readonly heightfield: AtlasHeightfield;
  readonly overlays?: readonly AtlasWorldHeightfieldOverlay[];
  readonly detailSeed?: number;
};

/** Catalog of loaded region heightfields — Existence stays in Places/Hierarchy; this is Generated/Loaded. */
export type AtlasTerrainRegionCatalog = {
  readonly format: typeof ATLAS_WORLD_TERRAIN_CHUNK_FORMAT;
  readonly revisionKey: string;
  readonly waterLevel: number;
  readonly regions: readonly AtlasTerrainRegion[];
};

export type AtlasMultiRegionTerrainChunkPlan = AtlasWorldTerrainChunkPlan & {
  readonly regionIds: readonly string[];
  readonly activeRegionIds: readonly string[];
};

function boundsFromHeightfield(hf: AtlasHeightfield): AtlasWorldTerrainBounds {
  return {
    minX: hf.originX,
    minZ: hf.originZ,
    maxX: hf.originX + (hf.cols - 1) * hf.cellSize,
    maxZ: hf.originZ + (hf.rows - 1) * hf.cellSize,
  };
}

function boundsIntersect(a: AtlasWorldTerrainBounds, b: AtlasWorldTerrainBounds): boolean {
  return !(a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ);
}

function pointInBounds(x: number, z: number, b: AtlasWorldTerrainBounds): boolean {
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

function cameraViewBounds(
  camera: AtlasWorldCameraState,
  viewportPx: { readonly width: number; readonly height: number },
  frustumPadRatio: number,
): AtlasWorldTerrainBounds {
  const vpW = Math.max(1, viewportPx.width);
  const vpH = Math.max(1, viewportPx.height);
  const aspect = vpW / vpH;
  const pad = 1 + Math.max(0, frustumPadRatio);
  const halfH = camera.span * pad;
  const halfW = camera.span * aspect * pad;
  return {
    minX: camera.focusWorld.x - halfW,
    minZ: camera.focusWorld.y - halfH,
    maxX: camera.focusWorld.x + halfW,
    maxZ: camera.focusWorld.y + halfH,
  };
}

/** Stable Visumaxx-ready multi-region chunk id. */
export function formatRegionTerrainChunkId(regionId: string, localChunkId: string): string {
  const safe = regionId.trim().replace(/[^a-zA-Z0-9._-]+/g, '_');
  return `${ATLAS_TERRAIN_REGION_CHUNK_ID_PREFIX}${safe}:${localChunkId}`;
}

export function parseRegionTerrainChunkId(
  chunkId: string,
): { readonly regionId: string; readonly localChunkId: string } | null {
  if (!chunkId.startsWith(ATLAS_TERRAIN_REGION_CHUNK_ID_PREFIX)) return null;
  const rest = chunkId.slice(ATLAS_TERRAIN_REGION_CHUNK_ID_PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep <= 0) return null;
  const regionId = rest.slice(0, sep);
  const localChunkId = rest.slice(sep + 1);
  if (!/^L\d+:\d+:\d+$/.test(localChunkId)) return null;
  return { regionId, localChunkId };
}

export function createAtlasTerrainRegionCatalog(input: {
  readonly regions: readonly AtlasTerrainRegion[];
  readonly revisionKey?: string;
  readonly waterLevel?: number;
}): AtlasTerrainRegionCatalog {
  if (input.regions.length === 0) {
    throw new Error('AtlasTerrainRegionCatalog requires at least one region');
  }
  const waterLevel =
    input.waterLevel ??
    input.regions.reduce((acc, r) => Math.min(acc, r.heightfield.waterLevel), input.regions[0]!.heightfield.waterLevel);
  const autoRev = input.regions
    .map((r) => `${r.regionId}:${r.revisionKey}`)
    .sort()
    .join('|');
  return {
    format: ATLAS_WORLD_TERRAIN_CHUNK_FORMAT,
    revisionKey: input.revisionKey ?? `regions:${autoRev}`,
    waterLevel,
    regions: input.regions,
  };
}

/** Build a single-region planner source (existing Visumaxx path). */
export function createRegionHeightfieldSource(region: AtlasTerrainRegion): AtlasWorldHeightfieldSource {
  return createAtlasWorldHeightfieldSource({
    rootHeightfield: region.heightfield,
    revisionKey: `${region.regionId}:${region.revisionKey}`,
    detailSeed: region.detailSeed,
    overlays: region.overlays,
    regionId: region.regionId,
  });
}

export function regionWorldBounds(region: AtlasTerrainRegion): AtlasWorldTerrainBounds {
  return boundsFromHeightfield(region.heightfield);
}

export function catalogUnionBounds(catalog: AtlasTerrainRegionCatalog): AtlasWorldTerrainBounds | null {
  if (catalog.regions.length === 0) return null;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const r of catalog.regions) {
    const b = regionWorldBounds(r);
    minX = Math.min(minX, b.minX);
    minZ = Math.min(minZ, b.minZ);
    maxX = Math.max(maxX, b.maxX);
    maxZ = Math.max(maxZ, b.maxZ);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minZ, maxX, maxZ };
}

/**
 * Select regions that overlap the padded camera frustum.
 * If none overlap (camera in open ocean), keep the nearest region so keep-coarse silhouette stays available.
 */
export function selectActiveTerrainRegions(input: {
  readonly catalog: AtlasTerrainRegionCatalog;
  readonly camera: AtlasWorldCameraState;
  readonly viewportPx: { readonly width: number; readonly height: number };
  readonly frustumPadRatio?: number;
  readonly maxActiveRegions?: number;
}): readonly AtlasTerrainRegion[] {
  const pad = input.frustumPadRatio ?? DEFAULT_ATLAS_WORLD_TERRAIN_CHUNK_CONFIG.frustumPadRatio;
  const view = cameraViewBounds(input.camera, input.viewportPx, pad);
  const maxN = Math.max(1, input.maxActiveRegions ?? 4);
  const overlapping: Array<{ readonly region: AtlasTerrainRegion; readonly dist: number }> = [];
  const all: Array<{ readonly region: AtlasTerrainRegion; readonly dist: number }> = [];

  for (const region of input.catalog.regions) {
    const b = regionWorldBounds(region);
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const dist = Math.hypot(cx - input.camera.focusWorld.x, cz - input.camera.focusWorld.y);
    const entry = { region, dist };
    all.push(entry);
    if (boundsIntersect(b, view)) overlapping.push(entry);
  }

  const picked = (overlapping.length > 0 ? overlapping : all).slice().sort((a, b) => a.dist - b.dist);
  return picked.slice(0, maxN).map((e) => e.region);
}

/**
 * Sample elevation across the catalog. Outside every region → deep ocean (no fake land).
 */
export function sampleCatalogWorldHeight(
  catalog: AtlasTerrainRegionCatalog,
  worldX: number,
  worldZ: number,
  options?: { readonly includeMicroDetail?: boolean },
): number {
  let best = -Infinity;
  for (const region of catalog.regions) {
    const b = regionWorldBounds(region);
    if (!pointInBounds(worldX, worldZ, b)) continue;
    const source = createRegionHeightfieldSource(region);
    const h = sampleWorldHeight(source, worldX, worldZ, options);
    if (h > best) best = h;
  }
  return best > -Infinity ? best : catalog.waterLevel - 10;
}

/**
 * Option A planner: per-region `planWorldTerrainChunks`, merged + namespaced.
 * Preserves keep-coarse / quadtree / Visumaxx local IDs inside each region.
 */
export function planMultiRegionTerrainChunks(input: {
  readonly catalog: AtlasTerrainRegionCatalog;
  readonly camera: AtlasWorldCameraState;
  readonly viewportPx: { readonly width: number; readonly height: number };
  readonly config?: Partial<AtlasWorldTerrainChunkPlanConfig>;
  readonly maxActiveRegions?: number;
}): AtlasMultiRegionTerrainChunkPlan {
  const cfg: AtlasWorldTerrainChunkPlanConfig = {
    ...DEFAULT_ATLAS_WORLD_TERRAIN_CHUNK_CONFIG,
    ...(input.config ?? {}),
  };
  const active = selectActiveTerrainRegions({
    catalog: input.catalog,
    camera: input.camera,
    viewportPx: input.viewportPx,
    frustumPadRatio: cfg.frustumPadRatio,
    maxActiveRegions: input.maxActiveRegions,
  });

  const perRegionBudget = Math.max(4, Math.floor(cfg.maxChunks / Math.max(1, active.length)));
  const merged: AtlasTerrainChunkDescriptor[] = [];
  let maxActiveLod = 0;
  let coarseBaseCount = 0;

  for (const region of active) {
    const source = createRegionHeightfieldSource(region);
    const plan = planWorldTerrainChunks({
      source,
      camera: input.camera,
      viewportPx: input.viewportPx,
      config: {
        ...cfg,
        maxChunks: perRegionBudget,
      },
    });
    for (const ch of plan.chunks) {
      merged.push({
        ...ch,
        chunkId: formatRegionTerrainChunkId(region.regionId, ch.chunkId),
        regionId: region.regionId,
      });
    }
    if (plan.maxActiveLod > maxActiveLod) maxActiveLod = plan.maxActiveLod;
    coarseBaseCount += plan.coarseBaseCount;
  }

  merged.sort((a, b) => {
    if (a.lodLevel !== b.lodLevel) return a.lodLevel - b.lodLevel;
    const ra = a.regionId ?? '';
    const rb = b.regionId ?? '';
    if (ra !== rb) return ra < rb ? -1 : 1;
    if (a.gridZ !== b.gridZ) return a.gridZ - b.gridZ;
    return a.gridX - b.gridX;
  });

  const capped = merged.slice(0, cfg.maxChunks);
  return {
    format: ATLAS_WORLD_TERRAIN_CHUNK_FORMAT,
    revisionKey: input.catalog.revisionKey,
    waterLevel: input.catalog.waterLevel,
    chunks: capped,
    maxActiveLod,
    coarseBaseCount,
    regionIds: input.catalog.regions.map((r) => r.regionId),
    activeRegionIds: active.map((r) => r.regionId),
  };
}
