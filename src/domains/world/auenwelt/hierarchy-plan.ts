/**
 * auenwelt/hierarchy-plan — Terra Cona WorldNode + map plan (Azgaar 1:1 names).
 * Location: src/domains/world/auenwelt/hierarchy-plan.ts
 *
 * Full hierarchy is provisioned from `.qa/fixtures/auenwelt-v1/terra-cona-hierarchy.json`.
 * This module keeps a compact FE journey tip (continent → demo capital → indoor)
 * for contracts/tests; host provision loads the full Azgaar tree.
 */
import {
  AUENWELT_JOURNEY,
  AUENWELT_SEED_KEYS,
  AUENWELT_SOURCE_IDS,
  AUENWELT_WORLD_TITLE,
} from './constants';
import type { WorldNodeKind } from '../hierarchy/world-node.types';

export type AuenweltPlacePlan = {
  readonly sourceId: string;
  readonly seedKey: string;
  readonly name: string;
  readonly kind: WorldNodeKind;
  readonly subtype: string | null;
  readonly description: string;
  readonly parentSourceId: string | null;
  readonly sortOrder: number;
  readonly anchor: { readonly x: number; readonly y: number } | null;
};

export type AuenweltMapPlan = {
  readonly sourceId: string;
  readonly seedKey: string;
  readonly placeSeedKey: string | null;
  readonly title: string;
  readonly kind: 'world' | 'region' | 'settlement' | 'scene';
  readonly parentMapSourceId: string | null;
  readonly parentAnchor: {
    readonly centerX: number;
    readonly centerY: number;
    readonly extentX: number;
    readonly extentY: number;
  };
  /** Relative path under .qa/fixtures/auenwelt-v1, or null for generated stub. */
  readonly canvasRelPath: string | null;
  readonly sortOrder: number;
};

const TERRA_CONA_CANVAS = 'unified-canvas/terra-cona-world.json';

/** Compact journey tip — full Azgaar tree lives in terra-cona-hierarchy.json. */
export function auenweltVerticalSlicePlacePlans(): readonly AuenweltPlacePlan[] {
  return [
    {
      sourceId: AUENWELT_SOURCE_IDS.continent,
      seedKey: AUENWELT_SEED_KEYS.continent,
      name: AUENWELT_WORLD_TITLE,
      kind: 'continent',
      subtype: null,
      description: 'Terra Cona (Azgaar map).',
      parentSourceId: null,
      sortOrder: 0,
      anchor: { x: 500, y: 500 },
    },
    {
      sourceId: 'state:16',
      seedKey: 'auenwelt.v1.country.state.16',
      name: 'Principality of Rhauzelyrr',
      kind: 'country',
      subtype: 'kingdom',
      description: 'Principality of Rhauzelyrr (Azgaar state 16).',
      parentSourceId: AUENWELT_SOURCE_IDS.continent,
      sortOrder: 10,
      anchor: { x: 610.5, y: 398 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.place,
      seedKey: AUENWELT_SEED_KEYS.place,
      name: AUENWELT_JOURNEY[1],
      kind: 'place',
      subtype: 'city',
      description: 'Vlonvhel — capital of Rhauzelyrr (demo host).',
      parentSourceId: 'state:16',
      sortOrder: 20,
      anchor: { x: 610.5, y: 398 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.building,
      seedKey: AUENWELT_SEED_KEYS.building,
      name: AUENWELT_JOURNEY[2],
      kind: 'building',
      subtype: 'house',
      description: 'Optional indoor demo under Vlonvhel (not Azgaar).',
      parentSourceId: AUENWELT_SOURCE_IDS.place,
      sortOrder: 30,
      anchor: { x: 328, y: 528 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.roomGastraum,
      seedKey: AUENWELT_SEED_KEYS.roomGastraum,
      name: AUENWELT_JOURNEY[3],
      kind: 'room',
      subtype: 'hall',
      description: 'Indoor-Demo Gastraum.',
      parentSourceId: AUENWELT_SOURCE_IDS.building,
      sortOrder: 40,
      anchor: { x: 225, y: 200 },
    },
  ];
}

export function auenweltVerticalSliceMapPlans(): readonly AuenweltMapPlan[] {
  return [
    {
      sourceId: 'map:world',
      seedKey: AUENWELT_SEED_KEYS.mapWorld,
      placeSeedKey: null,
      title: AUENWELT_WORLD_TITLE,
      kind: 'world',
      parentMapSourceId: null,
      parentAnchor: { centerX: 500, centerY: 500, extentX: 500, extentY: 500 },
      canvasRelPath: TERRA_CONA_CANVAS,
      sortOrder: 0,
    },
    {
      sourceId: 'map:continent',
      seedKey: AUENWELT_SEED_KEYS.mapContinent,
      placeSeedKey: AUENWELT_SEED_KEYS.continent,
      title: AUENWELT_WORLD_TITLE,
      kind: 'region',
      parentMapSourceId: 'map:world',
      parentAnchor: { centerX: 500, centerY: 500, extentX: 500, extentY: 500 },
      canvasRelPath: TERRA_CONA_CANVAS,
      sortOrder: 10,
    },
    {
      sourceId: 'map:state:16',
      seedKey: 'auenwelt.v1.map.country.state.16',
      placeSeedKey: 'auenwelt.v1.country.state.16',
      title: 'Principality of Rhauzelyrr',
      kind: 'region',
      parentMapSourceId: 'map:continent',
      parentAnchor: { centerX: 610.5, centerY: 398, extentX: 90, extentY: 90 },
      canvasRelPath: TERRA_CONA_CANVAS,
      sortOrder: 20,
    },
    {
      sourceId: 'map:burg:16',
      seedKey: AUENWELT_SEED_KEYS.mapPlace,
      placeSeedKey: AUENWELT_SEED_KEYS.place,
      title: AUENWELT_JOURNEY[1],
      kind: 'settlement',
      parentMapSourceId: 'map:state:16',
      parentAnchor: { centerX: 610.5, centerY: 398, extentX: 40, extentY: 40 },
      canvasRelPath: 'unified-canvas/vlonvhel-settlement.json',
      sortOrder: 30,
    },
    {
      sourceId: 'map:building',
      seedKey: AUENWELT_SEED_KEYS.mapBuilding,
      placeSeedKey: AUENWELT_SEED_KEYS.building,
      title: AUENWELT_JOURNEY[2],
      kind: 'scene',
      parentMapSourceId: 'map:burg:16',
      parentAnchor: { centerX: 328, centerY: 528, extentX: 20, extentY: 20 },
      canvasRelPath: 'unified-canvas/p01-b01-f0.json',
      sortOrder: 40,
    },
    {
      sourceId: 'map:gastraum',
      seedKey: AUENWELT_SEED_KEYS.mapGastraum,
      placeSeedKey: AUENWELT_SEED_KEYS.roomGastraum,
      title: AUENWELT_JOURNEY[3],
      kind: 'scene',
      parentMapSourceId: 'map:building',
      parentAnchor: { centerX: 225, centerY: 200, extentX: 225, extentY: 200 },
      canvasRelPath: 'unified-canvas/p01-b01-f0.json',
      sortOrder: 50,
    },
  ];
}
