/**
 * auenwelt/constants — Stable package + journey IDs for Auenwelt test saga (Phase B).
 * Location: src/domains/world/auenwelt/constants.ts
 */

export const AUENWELT_PACKAGE_ID = 'auenwelt.v1' as const;
export const AUENWELT_DATA_VERSION = '1.0.0' as const;
export const AUENWELT_WORLD_TITLE = 'Auenwelt' as const;
export const AUENWELT_SAGA_TITLE = 'Auenwelt' as const;
export const AUENWELT_SAGA_SLUG = 'auenwelt.v1' as const;
export const AUENWELT_PROJECT_TITLE = 'Auenwelt — Testabenteuer' as const;
export const AUENWELT_FIXTURE_ORIGIN = 'original_authored_fixture' as const;

/** Product journey labels (Phase B). Source names stay in fixture sourceIds. */
export const AUENWELT_JOURNEY = [
  'Auenwelt',
  'Brückefurt',
  'Herberge am Fluss',
  'Gastraum',
] as const;

export const AUENWELT_SOURCE_IDS = {
  world: 'auenwelt-v1',
  continent: 'westbogen',
  country: 'lindenmark',
  place: 'p01',
  building: 'p01-b01',
  roomGastraum: 'p01-b01-f0-r01',
  floorGround: 'p01-b01-f0',
  floorCellar: 'p01-b01-fm1',
  floorUpper: 'p01-b01-f1',
} as const;

export const AUENWELT_SEED_KEYS = {
  continent: 'auenwelt.v1.continent.westbogen',
  country: 'auenwelt.v1.country.lindenmark',
  place: 'auenwelt.v1.place.brueckefurt',
  building: 'auenwelt.v1.building.herberge',
  roomGastraum: 'auenwelt.v1.room.gastraum',
  mapWorld: 'auenwelt.v1.map.world',
  mapContinent: 'auenwelt.v1.map.continent.westbogen',
  mapCountry: 'auenwelt.v1.map.country.lindenmark',
  mapPlace: 'auenwelt.v1.map.place.brueckefurt',
  mapBuilding: 'auenwelt.v1.map.building.herberge',
  mapGastraum: 'auenwelt.v1.map.room.gastraum',
} as const;
