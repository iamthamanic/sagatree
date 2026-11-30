/**
 * auenwelt/constants — Stable package + journey IDs for Auenwelt / Terra Cona test saga.
 * Location: src/domains/world/auenwelt/constants.ts
 */

export const AUENWELT_PACKAGE_ID = 'auenwelt.v1' as const;
export const AUENWELT_DATA_VERSION = '1.0.0' as const;
/** Display world title — Terra Cona map (package id remains auenwelt.v1). */
export const AUENWELT_WORLD_TITLE = 'Terra Cona' as const;
export const AUENWELT_SAGA_TITLE = 'Terra Cona' as const;
export const AUENWELT_SAGA_SLUG = 'auenwelt.v1' as const;
export const AUENWELT_PROJECT_TITLE = 'Terra Cona — Testabenteuer' as const;
export const AUENWELT_FIXTURE_ORIGIN = 'original_authored_fixture' as const;

/** Product journey labels (Terra Cona + optional indoor demo under Vlonvhel). */
export const AUENWELT_JOURNEY = [
  'Terra Cona',
  'Vlonvhel',
  'Herberge (Demo)',
  'Gastraum',
] as const;

export const AUENWELT_SOURCE_IDS = {
  world: 'auenwelt-v1',
  continent: 'terra-cona',
  /** Largest capital — indoor demo host. */
  place: 'burg:16',
  building: 'p01-b01',
  roomGastraum: 'p01-b01-f0-r01',
  floorGround: 'p01-b01-f0',
  floorCellar: 'p01-b01-fm1',
  floorUpper: 'p01-b01-f1',
  /** @deprecated Phase-B fantasy placeholders. */
  legacyContinent: 'westbogen',
  legacyCountry: 'lindenmark',
  legacyPlace: 'p01',
} as const;

export const AUENWELT_SEED_KEYS = {
  continent: 'auenwelt.v1.continent.terra-cona',
  place: 'auenwelt.v1.place.burg.16',
  building: 'auenwelt.v1.building.herberge',
  roomGastraum: 'auenwelt.v1.room.gastraum',
  mapWorld: 'auenwelt.v1.map.world',
  mapContinent: 'auenwelt.v1.map.continent.terra-cona',
  mapPlace: 'auenwelt.v1.map.place.burg.16',
  mapBuilding: 'auenwelt.v1.map.building.herberge',
  mapGastraum: 'auenwelt.v1.map.room.gastraum',
} as const;
