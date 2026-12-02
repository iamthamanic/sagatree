/**
 * auenwelt — Public domain barrel for Auenwelt test-saga contracts (Phase B).
 * Location: src/domains/world/auenwelt/index.ts
 */

export {
  AUENWELT_DATA_VERSION,
  AUENWELT_FIXTURE_ORIGIN,
  AUENWELT_JOURNEY,
  AUENWELT_PACKAGE_ID,
  AUENWELT_PROJECT_TITLE,
  AUENWELT_SAGA_SLUG,
  AUENWELT_SAGA_TITLE,
  AUENWELT_SEED_KEYS,
  AUENWELT_SOURCE_IDS,
  AUENWELT_WORLD_TITLE,
} from './constants';

export type {
  AuenweltCapabilityReportRow,
  AuenweltCapabilityStatus,
  AuenweltCrosswalkEntry,
  AuenweltDryRunReport,
  AuenweltEntityKind,
  AuenweltProvisionCounts,
  AuenweltProvisionResult,
} from './types';

export {
  auenweltVerticalSliceMapPlans,
  auenweltVerticalSlicePlacePlans,
  type AuenweltMapPlan,
  type AuenweltPlacePlan,
} from './hierarchy-plan';

export {
  auenweltRolePlacementPlan,
  type AuenweltRolePlacement,
} from './role-placement';

export {
  DEFAULT_TERRA_CONA_TILE_LAYER,
  TERRA_CONA_TILE_CACHE_MAX,
  TERRA_CONA_TILE_COL_COUNT,
  TERRA_CONA_TILE_FULL_OPACITY_SCREEN_PX,
  TERRA_CONA_TILE_MAX_INFLIGHT,
  TERRA_CONA_TILE_MIN_SCREEN_PX,
  TERRA_CONA_TILE_PREFETCH_SCREEN_PX,
  TERRA_CONA_TILE_PRELOAD_PAD_TILES,
  TERRA_CONA_TILE_ROW_COUNT,
  TERRA_CONA_TILE_ROWS,
  listVisibleTerraConaTiles,
  parseTerraConaTileLayer,
  shouldLoadTerraConaTiles,
  shouldPrefetchTerraConaTiles,
  terraConaTileDrawOpacity,
  terraConaTileId,
  terraConaTileScreenPx,
  terraConaTileUrl,
  type TerraConaTileLayerSpec,
  type TerraConaTileRect,
} from './terra-cona-tiles';

export {
  TERRA_CONA_CARTOGRAPHY_LOD,
  computeTerraConaLabelPresentation,
  computeTerraConaOverlayWeights,
  normalizeTerraConaLabelKind,
  parseAtlasGeneratorLabels,
  terraConaCartographyTier,
  type AtlasGeneratorLabel,
  type TerraConaCartographyTier,
  type TerraConaLabelKind,
  type TerraConaLabelPresentation,
  type TerraConaOverlayWeights,
} from './terra-cona-cartography-lod';
