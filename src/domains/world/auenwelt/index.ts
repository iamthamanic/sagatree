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
