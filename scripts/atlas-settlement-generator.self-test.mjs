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

const mod = jiti(join(root, 'src/domains/world/atlas/index.ts'));
const {
  SETTLEMENT_GENERATOR_VERSION,
  SETTLEMENT_PREFAB_CATALOG,
  SETTLEMENT_PROFILE_IDS,
  VLONVHEL_HERBERGE_ANCHOR,
  VLONVHEL_SETTLEMENT_SEED,
  VLONVHEL_SETTLEMENT_SEED_KEY,
  buildSettlementGeneratorMeta,
  buildVlonvhelSettlementCanvasDoc,
  commitSettlementToDoc,
  detectManuallyModifiedSettlementIds,
  fingerprintSettlementLayout,
  generateSettlementExterior,
  inferSettlementProfile,
  mergeSettlementMetaIntoGeneratorMeta,
  mergeSettlementPreviewIntoDoc,
  normalizeSettlementGenerateParams,
  partyPayloadLeaksSecrets,
  redactPartyGeneratorMeta,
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

// #1314 Expanded profiles, profile inference, terrain avoidance, preview & selective reforge
assert.ok(SETTLEMENT_PROFILE_IDS.length >= 7, '7 settlement profiles registered');
assert.equal(inferSettlementProfile({ seedKey: VLONVHEL_SETTLEMENT_SEED_KEY }), 'vlonvhel');
assert.equal(inferSettlementProfile({ isPort: true, population: 1200 }), 'port');
assert.equal(inferSettlementProfile({ isCitadel: true }), 'fortress');
assert.equal(inferSettlementProfile({ isCapital: true, population: 8000 }), 'city');
assert.equal(inferSettlementProfile({ population: 2400 }), 'town');
assert.equal(inferSettlementProfile({ population: 480 }), 'village');
assert.equal(inferSettlementProfile({ population: 90 }), 'hamlet');

for (const profile of ['hamlet', 'village', 'town', 'city', 'port', 'fortress']) {
  const res1 = generateSettlementExterior({ seed: 7331, profile, biome: 'forest' });
  const res2 = generateSettlementExterior({ seed: 7331, profile, biome: 'forest' });
  assert.equal(res1.fingerprint, res2.fingerprint, `${profile}: deterministic fingerprint`);
  assert.ok(res1.meta.streetCount >= 2, `${profile}: has street network`);
  assert.ok(res1.meta.buildingCount >= 4, `${profile}: has buildings (${res1.meta.buildingCount})`);
  const bldgs = res1.objects.filter((o) => o.type === 'haus' || o.type === 'turm');
  for (let i = 0; i < bldgs.length; i += 1) {
    for (let j = i + 1; j < bldgs.length; j += 1) {
      const dist = Math.hypot(bldgs[i].x - bldgs[j].x, bldgs[i].y - bldgs[j].y);
      assert.ok(dist >= 30, `${profile}: buildings ${bldgs[i].id}/${bldgs[j].id} spaced (${dist})`);
    }
  }
}

// Water avoidance check when heightfield marks western half submerged
const westOceanHf = {
  format: 'atl2-heightfield-v1',
  version: 1,
  assetRef: { kind: 'inline', version: 1 },
  originX: 0,
  originZ: 0,
  cellSize: 100,
  cols: 11,
  rows: 11,
  heights: Array.from({ length: 121 }, (_, idx) => (idx % 11 < 5 ? -5 : 4)),
  waterLevel: 0,
};
const coastalTown = generateSettlementExterior({
  seed: 9001,
  profile: 'town',
  biome: 'coastal',
  heightfield: westOceanHf,
});
for (const b of coastalTown.objects.filter((o) => o.type === 'haus' || o.type === 'turm')) {
  assert.ok(b.x >= 480, `building ${b.id} avoids submerged west half (x=${b.x})`);
}

// Preview + Commit + Manual Edit Detection + Selective Reforge + Redaction
const genV1 = generateSettlementExterior({ seed: 1234, profile: 'village', biome: 'temperate' });
const baseEmpty = mod.emptyUnifiedCanvasDoc(false);
const previewDoc = mergeSettlementPreviewIntoDoc(baseEmpty, genV1);
assert.ok(previewDoc.objects.some((o) => o.id === 'settle-bldg-1'), 'preview populates objects');
assert.equal(baseEmpty.objects.length, 0, 'preview leaves canonical doc untouched');

const commit1 = commitSettlementToDoc(baseEmpty, genV1, { replaceGenerated: true });
assert.ok(commit1.addedCount > 0);
const userHandObject = { id: 'manual-inn-sign', type: 'lampe', x: 512, y: 512, size: 0.6, angle: 0 };
const movedDoc = {
  ...commit1.doc,
  objects: [
    ...commit1.doc.objects.map((o) =>
      o.id === 'settle-bldg-1' ? { ...o, x: o.x + 42, y: o.y - 18, secret: true } : o,
    ),
    userHandObject,
  ],
};
const detected = detectManuallyModifiedSettlementIds(movedDoc, genV1);
assert.ok(detected.has('settle-bldg-1'), 'manual move of generated building detected');

const genV2 = generateSettlementExterior({ seed: 5678, profile: 'town', biome: 'temperate' });
const reforge = commitSettlementToDoc(movedDoc, genV2, { replaceGenerated: true, baseline: genV1 });
assert.ok(reforge.preservedIds.includes('settle-bldg-1'), 'reforge protects manually modified building');
const keptBldg = reforge.doc.objects.find((o) => o.id === 'settle-bldg-1');
assert.ok(keptBldg && Math.abs(keptBldg.x - (genV1.objects.find((o) => o.id === 'settle-bldg-1').x + 42)) < 0.01);
assert.ok(reforge.doc.objects.some((o) => o.id === 'manual-inn-sign'), 'user-authored feature preserved');

// Deleting a generated building/parcel/street and reforging suppresses re-adding deleted IDs
const docWithDeletions = {
  ...commit1.doc,
  objects: commit1.doc.objects.filter((o) => o.id !== 'settle-bldg-2'),
  rooms: commit1.doc.rooms.filter((r) => r.id !== 'settle-parcel-2'),
  strokes: commit1.doc.strokes.filter((s) => s.id !== 'settle-street-main'),
};
const deletionDetected = detectManuallyModifiedSettlementIds(docWithDeletions, genV1);
assert.ok(deletionDetected.has('settle-bldg-2'), 'deleted generated building detected');
assert.ok(deletionDetected.has('settle-parcel-2'), 'deleted generated parcel detected');
assert.ok(deletionDetected.has('settle-street-main'), 'deleted generated street detected');
const reforgeDeleted = commitSettlementToDoc(docWithDeletions, genV2, {
  replaceGenerated: true,
  baseline: genV1,
});
assert.ok(reforgeDeleted.preservedIds.includes('settle-bldg-2'), 'deleted building remains tombstoned');
assert.ok(!reforgeDeleted.doc.objects.some((o) => o.id === 'settle-bldg-2'), 'deleted building not re-added');
assert.ok(!reforgeDeleted.doc.rooms.some((r) => r.id === 'settle-parcel-2'), 'deleted parcel not re-added');
assert.ok(!reforgeDeleted.doc.strokes.some((s) => s.id === 'settle-street-main'), 'deleted street not re-added');

// Preview with baseline preserves fresh unsaved manual edits & deletions (#PR1334 P2)
const previewWithDeletions = mergeSettlementPreviewIntoDoc(docWithDeletions, genV2, {
  baseline: genV1,
});
assert.ok(!previewWithDeletions.objects.some((o) => o.id === 'settle-bldg-2'), 'preview respects fresh deletion');
assert.ok(!previewWithDeletions.strokes.some((s) => s.id === 'settle-street-main'), 'preview respects fresh deleted street');

// Population parameter visibly scales building density for same seed & profile
const popSmall = generateSettlementExterior({ seed: 4444, profile: 'town', population: 40 });
const popLarge = generateSettlementExterior({ seed: 4444, profile: 'town', population: 80000 });
assert.ok(
  popLarge.meta.buildingCount > popSmall.meta.buildingCount,
  `population density scales (${popSmall.meta.buildingCount} -> ${popLarge.meta.buildingCount})`,
);

// Heightfield-aware baseline reconstruction does not treat terrain-skipped IDs as manual deletions
const hfTownV1 = generateSettlementExterior({
  seed: 9001,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  heightfield: westOceanHf,
});
const flatTownV1 = generateSettlementExterior({
  seed: 9001,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  includeHeightfield: false,
});
assert.ok(hfTownV1.meta.buildingCount < flatTownV1.meta.buildingCount, 'water skips some placements');
const docHf = commitSettlementToDoc(baseEmpty, hfTownV1, { replaceGenerated: true }).doc;
assert.equal(
  detectManuallyModifiedSettlementIds(docHf, hfTownV1).size,
  0,
  'unchanged heightfield settlement has zero false manual-deletion tombstones',
);

// Drying out / editing terrain between reforges must NOT tombstone newly exposed slots (#PR1334 P2)
const hfMeta = buildSettlementGeneratorMeta(hfTownV1, true, { biome: 'coastal', population: 80000 });
const knownIds = new Set(hfMeta.generatedIds ?? []);
const westSuppressedId = flatTownV1.objects.find(
  (o) => (o.type === 'haus' || o.type === 'turm') && !knownIds.has(o.id),
)?.id;
assert.ok(westSuppressedId, 'found a building slot suppressed by west ocean in initial commit');
const deletedCommittedId = hfTownV1.objects.find((o) => o.type === 'haus' || o.type === 'turm')?.id;
assert.ok(deletedCommittedId, 'found a committed building to delete manually');
const dryHf = {
  ...westOceanHf,
  heights: Array.from({ length: 121 }, () => 4),
};
const driedBaseline = generateSettlementExterior({
  seed: 9001,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  heightfield: dryHf,
});
const docAfterTerrainEdit = {
  ...docHf,
  heightfield: dryHf,
  objects: docHf.objects.filter((o) => o.id !== deletedCommittedId),
};
const driedNextCandidate = generateSettlementExterior({
  seed: 9002,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  heightfield: dryHf,
});
const driedPreview = mergeSettlementPreviewIntoDoc(docAfterTerrainEdit, driedNextCandidate, {
  baseline: driedBaseline,
  knownGeneratedIds: knownIds,
});
assert.ok(
  !driedPreview.objects.some((o) => o.id === deletedCommittedId),
  'preview still keeps actually deleted committed building tombstoned',
);
assert.ok(
  driedPreview.objects.some((o) => o.id === westSuppressedId),
  `preview unlocks newly dry slot ${westSuppressedId} without false tombstone`,
);
const driedCommit = commitSettlementToDoc(docAfterTerrainEdit, driedNextCandidate, {
  replaceGenerated: true,
  baseline: driedBaseline,
  knownGeneratedIds: knownIds,
});
assert.ok(
  !driedCommit.doc.objects.some((o) => o.id === deletedCommittedId),
  'commit keeps actually deleted committed building tombstoned',
);
assert.ok(
  driedCommit.doc.objects.some((o) => o.id === westSuppressedId),
  `commit populates newly dry slot ${westSuppressedId} without false tombstone`,
);

// Reverse terrain edit: flooding slot 1 after dry commit must NOT shift settle-bldg-1 in baseline
// and falsely protect old buildings as manual moves (#PR1334 round-7 Codex P2)
const dryInitial = generateSettlementExterior({
  seed: 9101,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  heightfield: dryHf,
});
const dryCommittedDoc = commitSettlementToDoc(baseEmpty, dryInitial, { replaceGenerated: true }).doc;
const dryMeta = buildSettlementGeneratorMeta(dryInitial, true, {
  biome: 'coastal',
  population: 80000,
});
assert.ok(dryMeta.baselineSignatures && Object.keys(dryMeta.baselineSignatures).length > 0, 'baselineSignatures persisted');
const floodedCandidate = generateSettlementExterior({
  seed: 9101,
  profile: 'city',
  population: 80000,
  biome: 'coastal',
  heightfield: westOceanHf,
});
const floodedReforge = commitSettlementToDoc(
  { ...dryCommittedDoc, heightfield: westOceanHf },
  floodedCandidate,
  {
    replaceGenerated: true,
    baseline: floodedCandidate, // intentionally shifted baseline if terrain-reconstructed!
    baselineSignatures: dryMeta.baselineSignatures,
  },
);
assert.equal(
  floodedReforge.preservedIds.length,
  0,
  'flooding previously dry terrain yields 0 false manual-move protections when baselineSignatures used',
);
for (const b of floodedReforge.doc.objects.filter((o) => o.type === 'haus' || o.type === 'turm')) {
  assert.ok(b.x >= 480, `flooded reforge strips submerged building (x=${b.x})`);
}
// Genuine manual move IS still protected when baselineSignatures is present
const manuallyNudged = {
  ...dryCommittedDoc,
  heightfield: westOceanHf,
  objects: dryCommittedDoc.objects.map((o) => (o.id === 'settle-bldg-1' ? { ...o, x: o.x + 25 } : o)),
};
const nudgedReforge = commitSettlementToDoc(manuallyNudged, floodedCandidate, {
  replaceGenerated: true,
  baselineSignatures: dryMeta.baselineSignatures,
});
assert.ok(nudgedReforge.preservedIds.includes('settle-bldg-1'), 'genuine manual move preserved under baselineSignatures');

// Clamped-out edge bounds fallback to default bounds instead of producing 0 buildings (#PR1334 P2)
const clampedOut = mod.normalizeSettlementGenerateParams({
  seed: 1234,
  profile: 'village',
  bounds: { minX: -40, maxX: 40, minY: 100, maxY: 400 },
});
assert.equal(clampedOut.bounds, undefined, 'bounds shrunk below 80 after clamping fall back cleanly');
const fallbackRes = generateSettlementExterior({
  seed: 1234,
  profile: 'village',
  bounds: { minX: -40, maxX: 40, minY: 100, maxY: 400 },
});
assert.ok(fallbackRes.meta.buildingCount >= 4, 'fallback bounds produce full village');

// Too-small 80x80 bounds fall back, while minimum valid 160x160 bounds stay strictly within box (#PR1334 P2)
assert.equal(
  mod.normalizeSettlementGenerateParams({
    seed: 1234,
    profile: 'village',
    bounds: { minX: 40, minY: 40, maxX: 120, maxY: 120 },
  }).bounds,
  undefined,
  '80x80 bounds rejected cleanly',
);
const compactRes = generateSettlementExterior({
  seed: 1234,
  profile: 'village',
  bounds: { minX: 100, minY: 100, maxX: 260, maxY: 260 },
});
assert.ok(compactRes.meta.buildingCount >= 4, `160x160 compact bounds produce buildings (${compactRes.meta.buildingCount})`);
for (const b of compactRes.objects.filter((o) => o.type === 'haus' || o.type === 'turm')) {
  assert.ok(b.x >= 100 && b.x <= 260 && b.y >= 100 && b.y <= 260, `building ${b.id} inside 160x160 bounds`);
}
const compactPlaza = compactRes.rooms.find((r) => r.id === 'settle-parcel-plaza');
assert.ok(compactPlaza && compactPlaza.x >= 100 && compactPlaza.x + compactPlaza.w <= 260, 'plaza fits 160x160 bounds');

// 8. Verify all 6 biomes produce distinct settlements, materials, and water/veg rules
const allBiomes = ['temperate', 'forest', 'mountain', 'coastal', 'arid', 'swamp'];
const biomeResults = Object.fromEntries(
  allBiomes.map((biome) => [
    biome,
    mod.generateSettlementExterior({
      seed: 7331,
      profile: 'village',
      biome,
    }),
  ]),
);
const biomeFingerprints = new Set(allBiomes.map((b) => biomeResults[b].fingerprint));
assert.equal(
  biomeFingerprints.size,
  allBiomes.length,
  `all 6 biomes must yield distinct settlement fingerprints, got ${[...biomeFingerprints].join(',')}`,
);
assert.ok(
  biomeResults.swamp.doc.strokes.some((s) => s.id === 'settle-water-marsh' && s.material === 'wasser'),
  'swamp settlement must include settle-water-marsh stroke',
);
assert.ok(
  biomeResults.swamp.doc.strokes.some((s) => s.id === 'settle-street-main' && s.material === 'holz'),
  'swamp settlement must use holz plank streets',
);
assert.ok(
  biomeResults.swamp.doc.rooms.some((r) => r.material === 'holz'),
  'swamp settlement must include holz boardwalk ground parcels',
);
assert.ok(
  !biomeResults.swamp.doc.objects.some((o) => o.kind === 'veg.pine'),
  'swamp settlement must not place veg.pine',
);
assert.ok(
  biomeResults.coastal.doc.strokes.some((s) => s.id === 'settle-water-coast' && s.material === 'wasser'),
  'coastal settlement must include settle-water-coast stroke',
);
assert.ok(
  biomeResults.coastal.doc.strokes.some((s) => s.id === 'settle-street-main' && s.material === 'sand'),
  'coastal village settlement must use sand primary street',
);

// 9. Verify compact accepted bounds keep all objects, parcels, and stroke widths inside the box
const compactBounds = { minX: 40, maxX: 200, minY: 40, maxY: 200 };
for (const profile of ['hamlet', 'port', 'city']) {
  const compactGen = mod.generateSettlementExterior({
    seed: 9001,
    profile,
    biome: 'coastal',
    bounds: compactBounds,
  });
  assert.ok(compactGen.doc.objects.length > 0, `compact ${profile} must place objects`);
  if (profile === 'city') {
    assert.ok(
      compactGen.meta.buildingCount > 8,
      `compact city must place > 8 distinct buildings across rings, got ${compactGen.meta.buildingCount}`,
    );
  }
  for (const obj of compactGen.doc.objects) {
    assert.ok(
      obj.x >= compactBounds.minX &&
        obj.x <= compactBounds.maxX &&
        obj.y >= compactBounds.minY &&
        obj.y <= compactBounds.maxY,
      `compact ${profile} object ${obj.id} (${obj.x}, ${obj.y}) must stay inside bounds`,
    );
  }
  for (const rm of compactGen.doc.rooms) {
    assert.ok(
      rm.x >= compactBounds.minX &&
        rm.x + rm.w <= compactBounds.maxX &&
        rm.y >= compactBounds.minY &&
        rm.y + rm.h <= compactBounds.maxY,
      `compact ${profile} room ${rm.id} (${rm.x},${rm.y},${rm.w},${rm.h}) must stay inside bounds`,
    );
  }
  for (const st of compactGen.doc.strokes) {
    const r = st.width * 0.5;
    for (const [sx, sy] of st.points) {
      assert.ok(
        sx - r >= compactBounds.minX - 0.1 &&
          sx + r <= compactBounds.maxX + 0.1 &&
          sy - r >= compactBounds.minY - 0.1 &&
          sy + r <= compactBounds.maxY + 0.1,
        `compact ${profile} stroke ${st.id} point (${sx},${sy}, w=${st.width}) must stay inside bounds`,
      );
    }
  }
}

// 10. Vlonvhel profile always locks biome to canonical 'temperate'
const vlonvhelNorm = mod.normalizeSettlementGenerateParams({
  seed: 1,
  profile: 'vlonvhel',
  biome: 'arid',
});
assert.equal(vlonvhelNorm.biome, 'temperate');
const vlonvhelMeta = buildSettlementGeneratorMeta(a, true, { biome: 'arid' });
assert.equal(vlonvhelMeta.biome, 'temperate');

// 11. Marking a generated stroke secret protects it during selective reforge (signatures + legacy diff)
const secretStrokeId = genV1.doc.strokes[0].id;
const secretEditedDoc = {
  ...genV1.doc,
  strokes: genV1.doc.strokes.map((s) =>
    s.id === secretStrokeId ? { ...s, secret: true } : s,
  ),
};
const sigModified = mod.detectManuallyModifiedSettlementIds(
  secretEditedDoc,
  genV1,
  null,
  mod.buildSettlementBaselineSignatures(genV1),
);
assert.ok(sigModified.has(secretStrokeId), 'baselineSignatures must detect secret stroke flag');
const legacyModified = mod.detectManuallyModifiedSettlementIds(secretEditedDoc, genV1, null, null);
assert.ok(legacyModified.has(secretStrokeId), 'legacy diff must detect secret stroke flag');

const gmMeta = mergeSettlementMetaIntoGeneratorMeta(
  mod.mergeUnifiedCanvasIntoGeneratorMeta({}, reforge.doc),
  buildSettlementGeneratorMeta(genV2, true, { lockedIds: reforge.preservedIds }),
);
const partyMeta = redactPartyGeneratorMeta(gmMeta);
assert.equal(partyPayloadLeaksSecrets({ generatorMeta: partyMeta }), false, 'party projection strips settlement + secret items');
assert.ok(!partyMeta.settlement, 'GM settlement seed/fingerprint stripped from party payload');

console.log(
  `atlas-settlement-generator self-test: PASS (fingerprint=${a.fingerprint}, buildings=${a.meta.buildingCount})`,
);
