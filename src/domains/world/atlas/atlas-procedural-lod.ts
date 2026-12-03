/**
 * atlas-procedural-lod — ATL3-G01 (#1298) & ATL4-A01 (#1309) pure domain helpers.
 * Location: src/domains/world/atlas/atlas-procedural-lod.ts
 *
 * Pure domain — NO React, NO Three.js, NO Host SDKs.
 * Defines deterministic architectural/vegetation/rock variants, hysteresis-stabilized
 * multi-LOD tier thresholds (`far` / `mid` / `near`), slope foundation anchoring math,
 * and grid/angle snapping utilities shared across 2D & 3D authoring.
 */

import type { AtlasMapScale } from './atlas-map-pins';
import type { AtlasGraphicsPresetId } from './atlas-renderer-target';
import { snapPointToGrid } from './canvas-polygon';

export type AtlasGeometryLodTier = 'far' | 'mid' | 'near';

export type AtlasHouseArchitecturalVariant =
  | 'gable-tile'
  | 'hip-slate'
  | 'cross-gable-moss'
  | 'gambrel-timber';

export type AtlasRockFamily = 'crag-spire' | 'stratified-boulder';

export type AtlasVegetationFamily = 'conifer' | 'deciduous-oak' | 'deciduous-birch';

const HOUSE_VARIANTS: readonly AtlasHouseArchitecturalVariant[] = [
  'gable-tile',
  'hip-slate',
  'cross-gable-moss',
  'gambrel-timber',
];

/** Deterministic 32-bit FNV-1a hash of a feature ID or seed string. */
export function hashAtlasFeatureSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministically map a canonical feature ID to one of four house roof/facade archetypes. */
export function resolveHouseArchitecturalVariant(id: string): AtlasHouseArchitecturalVariant {
  const idx = hashAtlasFeatureSeed(id) % HOUSE_VARIANTS.length;
  return HOUSE_VARIANTS[idx] ?? 'gable-tile';
}

/** Deterministically map a rock feature ID to one of two sculptural rock families. */
export function resolveRockFamily(id: string): AtlasRockFamily {
  return hashAtlasFeatureSeed(id) % 2 === 0 ? 'crag-spire' : 'stratified-boulder';
}

/** Deterministically classify vegetation stamps into conifer vs oak/birch deciduous families. */
export function resolveVegetationFamily(stamp: string, id: string): AtlasVegetationFamily {
  if (stamp === 'tanne' || stamp === 'pine') return 'conifer';
  return hashAtlasFeatureSeed(id) % 3 === 1 ? 'deciduous-birch' : 'deciduous-oak';
}

/** Numeric rank for comparing LOD detail tiers (`far` = 0, `mid` = 1, `near` = 2). */
export function atlasGeometryLodRank(tier: AtlasGeometryLodTier): number {
  if (tier === 'near') return 2;
  if (tier === 'mid') return 1;
  return 0;
}

/**
 * Resolve geometry LOD tier (`far` / `mid` / `near`) from camera span, map scale,
 * and graphics budget preset with a ±15% hysteresis band around `prevTier`.
 */
export function resolveAtlasGeometryLodTier(
  span: number,
  mapScale: AtlasMapScale,
  presetId: AtlasGraphicsPresetId,
  prevTier?: AtlasGeometryLodTier,
): AtlasGeometryLodTier {
  const safeSpan = Number.isFinite(span) && span > 0 ? span : 240;
  const nearMax = mapScale === 'world' ? 120 : mapScale === 'settlement' ? 145 : 185;
  const midMax = mapScale === 'world' ? 320 : mapScale === 'settlement' ? 290 : 360;

  let tier: AtlasGeometryLodTier;
  if (!prevTier) {
    tier = safeSpan <= nearMax ? 'near' : safeSpan <= midMax ? 'mid' : 'far';
  } else if (prevTier === 'near') {
    if (safeSpan > midMax * 1.15) tier = 'far';
    else if (safeSpan > nearMax * 1.15) tier = 'mid';
    else tier = 'near';
  } else if (prevTier === 'mid') {
    if (safeSpan <= nearMax * 0.85) tier = 'near';
    else if (safeSpan > midMax * 1.15) tier = 'far';
    else tier = 'mid';
  } else {
    if (safeSpan <= nearMax * 0.85) tier = 'near';
    else if (safeSpan <= midMax * 0.85) tier = 'mid';
    else tier = 'far';
  }

  // On lite preset, skip ultra-close mesh filigree unless zoomed very tightly in.
  if (presetId === 'lite' && tier === 'near' && safeSpan > 95) {
    return 'mid';
  }
  return tier;
}

/**
 * Compute required downward foundation plinth extension so buildings on hillsides
 * reach cleanly into the lowest downhill corner without floating or z-fighting.
 */
export function computeSlopeFoundationDrop(
  centerY: number,
  cornerYs: readonly number[],
  minSkirt = 1.5,
  maxDrop = 28,
): number {
  const finiteCorners = cornerYs.filter((y) => Number.isFinite(y));
  const lowestCorner =
    finiteCorners.length > 0 ? Math.min(centerY, ...finiteCorners) : centerY;
  const raw = Math.max(minSkirt, centerY - lowestCorner + minSkirt);
  return Math.round(Math.min(maxDrop, raw) * 100) / 100;
}

/**
 * Compute downward slope embedding sink for organic props (trees, rocks) on hillsides
 * so uphill/downhill bases never hover over sloped terrain.
 */
export function computeSlopeSink(
  centerY: number,
  neighborYs: readonly number[],
  maxSink = 4.5,
): number {
  const finite = neighborYs.filter((y) => Number.isFinite(y));
  if (finite.length === 0) return 0;
  const lowest = Math.min(centerY, ...finite);
  const delta = Math.max(0, (centerY - lowest) * 0.55);
  return Math.round(Math.min(maxSink, delta) * 100) / 100;
}

export const DEFAULT_ATLAS_3D_GRID_STEP = 20;
export const DEFAULT_ATLAS_3D_ANGLE_STEP_DEG = 15;

/**
 * Snap a 2D ground coordinate `(x, y)` to grid if `enabled` and `gridStep > 0`,
 * returning coordinates rounded to 0.1 world unit for stable persistence.
 */
export function snapAtlasWorldPoint(
  x: number,
  y: number,
  gridStep: number,
  enabled: boolean,
): { readonly x: number; readonly y: number } {
  const step = Number.isFinite(gridStep) && gridStep > 0 ? gridStep : DEFAULT_ATLAS_3D_GRID_STEP;
  if (enabled) {
    const [sx, sy] = snapPointToGrid([x, y], step);
    return {
      x: Math.round(sx * 10) / 10,
      y: Math.round(sy * 10) / 10,
    };
  }
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
}

/**
 * Snap/normalize an orientation angle in degrees to `[0, 360)`.
 */
export function snapAtlasAngleDeg(
  angleDeg: number,
  stepDeg = DEFAULT_ATLAS_3D_ANGLE_STEP_DEG,
  enabled = true,
): number {
  const safeAngle = Number.isFinite(angleDeg) ? angleDeg : 0;
  const step = Number.isFinite(stepDeg) && stepDeg > 0 ? stepDeg : DEFAULT_ATLAS_3D_ANGLE_STEP_DEG;
  const raw = enabled ? Math.round(safeAngle / step) * step : Math.round(safeAngle);
  const normalized = ((raw % 360) + 360) % 360;
  return normalized === 360 ? 0 : normalized;
}
