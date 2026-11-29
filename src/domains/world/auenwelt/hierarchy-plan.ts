/**
 * auenwelt/hierarchy-plan — Vertical-slice WorldNode + map plan (Phase B).
 * Location: src/domains/world/auenwelt/hierarchy-plan.ts
 *
 * Chain: WorldProfile → continent → country → place → building → room.
 * Floors are scene/map links only — never illegal WorldNodeKinds.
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

/** Product display names for the Phase B journey (source ids remain fixture ids). */
export function auenweltVerticalSlicePlacePlans(): readonly AuenweltPlacePlan[] {
  return [
    {
      sourceId: AUENWELT_SOURCE_IDS.continent,
      seedKey: AUENWELT_SEED_KEYS.continent,
      name: 'Westbogen',
      kind: 'continent',
      subtype: null,
      description: 'Kontinent Westbogen (Auenwelt Fixture).',
      parentSourceId: null,
      sortOrder: 0,
      anchor: { x: 280, y: 420 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.country,
      seedKey: AUENWELT_SEED_KEYS.country,
      name: 'Lindenmark',
      kind: 'country',
      subtype: 'kingdom',
      description: 'Land Lindenmark auf Westbogen.',
      parentSourceId: AUENWELT_SOURCE_IDS.continent,
      sortOrder: 10,
      anchor: { x: 430, y: 400 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.place,
      seedKey: AUENWELT_SEED_KEYS.place,
      name: AUENWELT_JOURNEY[1],
      kind: 'place',
      subtype: 'city',
      description: 'Brückefurt (Quelle: Brueckenstadt / p01) — Ort an der Brücke.',
      parentSourceId: AUENWELT_SOURCE_IDS.country,
      sortOrder: 20,
      anchor: { x: 500, y: 500 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.building,
      seedKey: AUENWELT_SEED_KEYS.building,
      name: AUENWELT_JOURNEY[2],
      kind: 'building',
      subtype: 'house',
      description: 'Herberge am Fluss (Quelle: Zur Bruecke / p01-b01).',
      parentSourceId: AUENWELT_SOURCE_IDS.place,
      sortOrder: 30,
      anchor: { x: 420, y: 480 },
    },
    {
      sourceId: AUENWELT_SOURCE_IDS.roomGastraum,
      seedKey: AUENWELT_SEED_KEYS.roomGastraum,
      name: AUENWELT_JOURNEY[3],
      kind: 'room',
      subtype: 'hall',
      description: 'Gastraum (Quelle: Schankraum / p01-b01-f0-r01).',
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
      canvasRelPath: null,
      sortOrder: 0,
    },
    {
      sourceId: 'map:continent',
      seedKey: AUENWELT_SEED_KEYS.mapContinent,
      placeSeedKey: AUENWELT_SEED_KEYS.continent,
      title: 'Westbogen',
      kind: 'region',
      parentMapSourceId: 'map:world',
      parentAnchor: { centerX: 280, centerY: 420, extentX: 160, extentY: 220 },
      canvasRelPath: null,
      sortOrder: 10,
    },
    {
      sourceId: 'map:country',
      seedKey: AUENWELT_SEED_KEYS.mapCountry,
      placeSeedKey: AUENWELT_SEED_KEYS.country,
      title: 'Lindenmark',
      kind: 'region',
      parentMapSourceId: 'map:continent',
      parentAnchor: { centerX: 430, centerY: 400, extentX: 110, extentY: 100 },
      canvasRelPath: null,
      sortOrder: 20,
    },
    {
      sourceId: 'map:place',
      seedKey: AUENWELT_SEED_KEYS.mapPlace,
      placeSeedKey: AUENWELT_SEED_KEYS.place,
      title: AUENWELT_JOURNEY[1],
      kind: 'settlement',
      parentMapSourceId: 'map:country',
      parentAnchor: { centerX: 500, centerY: 500, extentX: 80, extentY: 80 },
      canvasRelPath: null,
      sortOrder: 30,
    },
    {
      sourceId: 'map:building',
      seedKey: AUENWELT_SEED_KEYS.mapBuilding,
      placeSeedKey: AUENWELT_SEED_KEYS.building,
      title: AUENWELT_JOURNEY[2],
      kind: 'scene',
      parentMapSourceId: 'map:place',
      parentAnchor: { centerX: 420, centerY: 480, extentX: 28, extentY: 28 },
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
