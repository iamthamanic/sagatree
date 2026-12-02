#!/usr/bin/env node
/**
 * UA-SETTLE-GEN — Vlonvhel settlement exterior generator (determinism + layout→parcels→buildings).
 * Location: scripts/atlas-settlement-generator.self-test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { esmResolve: true });

const genSrc = readFileSync(join(root, 'src/domains/world/atlas/settlement-generator.ts'), 'utf8');
assert.ok(!genSrc.includes("from 'three'"));
assert.ok(!genSrc.includes('from "three"'));
assert.ok(!genSrc.includes(' as any'));
assert.ok(!genSrc.includes('@ts-ignore'));
assert.ok(!genSrc.includes('@ts-expect-error'));
assert.ok(genSrc.includes('SETTLEMENT_PREFAB_CATALOG'));
assert.ok(genSrc.includes('VLONVHEL_HERBERGE_ANCHOR'));

const mod = jiti(join(root, 'src/domains/world/atlas/settlement-generator.ts'));
const {
  SETTLEMENT_GENERATOR_VERSION,
  SETTLEMENT_PREFAB_CATALOG,
  VLONVHEL_HERBERGE_ANCHOR,
  VLONVHEL_SETTLEMENT_SEED,
  VLONVHEL_SETTLEMENT_SEED_KEY,
  buildVlonvhelSettlementCanvasDoc,
  fingerprintSettlementLayout,
  generateSettlementExterior,
  normalizeSettlementGenerateParams,
  settlementPrefabById,
  settlementSeedFromKey,
} = mod;

assert.equal(SETTLEMENT_GENERATOR_VERSION, 'sagatree-settle-gen-v1');
assert.equal(VLONVHEL_SETTLEMENT_SEED_KEY, 'auenwelt.v1.place.burg.16');
assert.equal(VLONVHEL_HERBERGE_ANCHOR.x, 328);
assert.equal(VLONVHEL_HERBERGE_ANCHOR.y, 528);
assert.ok(SETTLEMENT_PREFAB_CATALOG.length >= 8);
assert.equal(settlementPrefabById('building.inn')?.stamp, 'haus');
assert.equal(settlementPrefabById('building.watch')?.stamp, 'turm');
assert.equal(settlementSeedFromKey(VLONVHEL_SETTLEMENT_SEED_KEY), VLONVHEL_SETTLEMENT_SEED);

const base = normalizeSettlementGenerateParams({
  seed: VLONVHEL_SETTLEMENT_SEED,
  profile: 'vlonvhel',
});
assert.equal(base.profile, 'vlonvhel');
assert.equal(base.preserveAnchors, true);

const a = generateSettlementExterior(base);
const b = generateSettlementExterior(base);
assert.equal(a.valid, true);
assert.equal(a.fingerprint, b.fingerprint, 'same seed → same fingerprint');
assert.deepEqual(
  a.objects.filter((o) => o.type === 'haus' || o.type === 'turm').map((o) => [o.id, o.x, o.y]),
  b.objects.filter((o) => o.type === 'haus' || o.type === 'turm').map((o) => [o.id, o.x, o.y]),
  'same seed → same building placement',
);

assert.ok(a.meta.parcelCount >= 6, 'parcels present');
assert.ok(a.meta.streetCount >= 2, 'street network present');
assert.ok(a.meta.buildingCount >= 8, 'buildings present');
assert.equal(a.meta.herbergeId, 'v.herberge');

const herberge = a.objects.find((o) => o.id === 'v.herberge');
assert.ok(herberge, 'herberge stamp');
assert.equal(herberge.x, 328);
assert.equal(herberge.y, 528);
assert.equal(herberge.type, 'haus');

const fpDirect = fingerprintSettlementLayout(a);
assert.equal(fpDirect, a.fingerprint);

const other = generateSettlementExterior({
  seed: (VLONVHEL_SETTLEMENT_SEED + 99) >>> 0,
  profile: 'vlonvhel',
  preserveAnchors: true,
});
assert.notEqual(other.fingerprint, a.fingerprint, 'different seed → different layout fingerprint');
const otherHerberge = other.objects.find((o) => o.id === 'v.herberge');
assert.ok(otherHerberge);
assert.equal(otherHerberge.x, 328, 'anchor preserved across seeds');
assert.equal(otherHerberge.y, 528);

const doc = buildVlonvhelSettlementCanvasDoc();
assert.equal(doc.format, 'sagatree-unified-atlas-v1');
assert.ok(String(doc._auenweltSource).startsWith('terra-cona-vlonvhel-settlement-v'));
assert.ok(String(doc._auenweltSource).includes('settle-gen'));
assert.ok(doc.rooms.length >= 6);
assert.ok(doc.strokes.some((s) => s.id === 'v.street-main'));
assert.ok(doc.heightfield && doc.heightfield.cols === 41);

// Fixture on disk must match generator SoT (convert regenerates via generator).
const fixture = JSON.parse(
  readFileSync(join(root, '.qa/fixtures/auenwelt-v1/unified-canvas/vlonvhel-settlement.json'), 'utf8'),
);
assert.equal(fixture.format, 'sagatree-unified-atlas-v1');
assert.ok(
  String(fixture._auenweltSource).startsWith('terra-cona-vlonvhel-settlement-v') &&
    String(fixture._auenweltSource).includes('settle-gen'),
  'fixture source tag from generator',
);
const fixtureHerberge = fixture.objects.find((o) => o.id === 'v.herberge');
assert.ok(fixtureHerberge);
assert.equal(fixtureHerberge.x, 328);
assert.equal(fixtureHerberge.y, 528);
assert.ok(
  fixture.objects.filter((o) => o.type === 'haus' || o.type === 'turm').length >= 8,
  'fixture has buildings',
);
assert.ok(fixture.rooms.length >= 6, 'fixture has parcels');
assert.ok(fixture.strokes.some((s) => s.material === 'pflaster'), 'fixture has streets');

console.log(
  `atlas-settlement-generator self-test: PASS (fingerprint=${a.fingerprint}, buildings=${a.meta.buildingCount})`,
);
