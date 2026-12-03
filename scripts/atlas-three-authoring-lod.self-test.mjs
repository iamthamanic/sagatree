#!/usr/bin/env node
/**
 * atlas-three-authoring-lod.self-test — #1309 Three.js Authoring Parity & #1298 Multi-LOD Procedural Meshes.
 * Location: scripts/atlas-three-authoring-lod.self-test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { esmResolve: true });

// Static domain purity & typed-strict guards
const lodSrc = readFileSync(join(root, 'src/domains/world/atlas/atlas-procedural-lod.ts'), 'utf8');
assert.ok(!lodSrc.includes("from 'three'") && !lodSrc.includes('from "three"'), 'domain LOD helper must stay Three-free');
assert.ok(!lodSrc.includes('from "react"') && !lodSrc.includes("from 'react'"), 'domain LOD helper must stay React-free');
assert.ok(!lodSrc.includes(' as any') && !lodSrc.includes('@ts-ignore') && !lodSrc.includes('@ts-expect-error'));

const atlas = jiti(join(root, 'src/domains/world/atlas/index.ts'));
const sceneMod = jiti(join(root, 'src/infrastructure/world/atlas-three/atlas-three-scene.ts'));
const serverProj = jiti(join(root, 'server/src/modules/world/internal/party-map-projection.ts'));

// ── #1309 Three.js Authoring Parity ───────────────────────────────────────────────────────────────

// 1) Grid & angle snapping determinism
assert.deepEqual(atlas.snapAtlasWorldPoint(314.2, 488.9, 20, true), { x: 320, y: 480 });
assert.deepEqual(atlas.snapAtlasWorldPoint(314.2, 488.9, 20, false), { x: 314.2, y: 488.9 });
assert.equal(atlas.snapAtlasAngleDeg(22, 15, true), 15);
assert.equal(atlas.snapAtlasAngleDeg(-10, 15, true), 345);
assert.equal(atlas.snapAtlasAngleDeg(367, 15, true), 0);
assert.equal(atlas.snapAtlasAngleDeg(22, 15, false), 22);

// 2) map-edit-ops parity + Undo/Redo preserving canonical IDs
const doc0 = {
  ...atlas.emptyUnifiedCanvasDoc(false),
  objects: [
    { id: 'auth-haus-1', type: 'haus', x: 200, y: 200, size: 0.72, angle: 0 },
    { id: 'secret-vault', type: 'kiste', x: 340, y: 340, size: 0.8, angle: 0, secret: true },
  ],
};
let hist = atlas.emptyAtlasEditHistory();
hist = atlas.pushAtlasEdit(hist, doc0);
const moved = atlas.applyMapEdit(doc0, { op: 'move_object', id: 'auth-haus-1', x: 240, y: 220 });
hist = atlas.pushAtlasEdit(hist, moved);
const rotated = atlas.applyMapEdit(moved, { op: 'transform_object', id: 'auth-haus-1', patch: { angle: 45, size: 1.1 } });
const undone = atlas.undoAtlasEdit(hist, rotated);
assert.ok(undone && undone.doc.objects[0].x === 240 && undone.doc.objects[0].angle === 0);
const redone = atlas.redoAtlasEdit(undone.history, undone.doc);
assert.ok(redone && redone.doc.objects[0].angle === 45 && redone.doc.objects[0].size === 1.1);
assert.equal(redone.doc.objects[0].id, 'auth-haus-1', 'canonical ID preserved across Undo/Redo');

// 3) Party redaction strips secrets from Three.js scene plan (builders, mid/near, scatter, ids)
const partyDoc = atlas.redactUnifiedCanvasForParty(doc0);
const partyServerMeta = serverProj.redactPartyGeneratorMeta(atlas.mergeUnifiedCanvasIntoGeneratorMeta({}, doc0));
assert.equal(atlas.partyPayloadLeaksSecrets({ generatorMeta: partyServerMeta }), false);
const partyPlan = sceneMod.buildAtlasThreeScenePlan(partyDoc, {
  mapScale: 'settlement',
  look: 'outdoor',
  span: 95,
  presetId: 'high',
  seed: 'party-no-secret',
  warmWindows: true,
});
assert.equal(partyPlan.ids.has('secret-vault'), false, 'secret object absent from Three.js plan ids');
for (const map of [partyPlan.builders, partyPlan.midDetailBuilders, partyPlan.nearDetailBuilders]) {
  for (const builder of map.values()) {
    assert.equal(builder.triIds.includes('secret-vault'), false, 'secret object absent from Three.js triangle IDs');
  }
}

// 4) Low / Balanced / High preset instance budget ordering
const lowMax = atlas.resolveAtlasPerfBudgetMaxInstances('lite');
const balMax = atlas.resolveAtlasPerfBudgetMaxInstances('balanced');
const highMax = atlas.resolveAtlasPerfBudgetMaxInstances('high');
assert.ok(lowMax < balMax && balMax < highMax, `budget order low(${lowMax}) < bal(${balMax}) < high(${highMax})`);

// ── #1298 Procedural Multi-LOD Meshes ────────────────────────────────────────────────────────────

// 5) 4 distinct house architectural variants + 2 vegetation families + 2 rock families
const houseVariants = new Set(
  Array.from({ length: 48 }, (_, i) => atlas.resolveHouseArchitecturalVariant(`house-seed-${i}`)),
);
assert.equal(houseVariants.size, 4, `expected all 4 house variants, got ${[...houseVariants].join(',')}`);
const vegFamilies = new Set([
  atlas.resolveVegetationFamily('tanne', 'v1'),
  atlas.resolveVegetationFamily('baum', 'oak-a'),
  atlas.resolveVegetationFamily('baum', 'birch-check-1'),
  atlas.resolveVegetationFamily('baum', 'birch-check-2'),
  atlas.resolveVegetationFamily('baum', 'birch-check-4'),
]);
assert.ok(vegFamilies.has('conifer') && (vegFamilies.has('deciduous-oak') || vegFamilies.has('deciduous-birch')));
const rockFamilies = new Set(
  Array.from({ length: 16 }, (_, i) => atlas.resolveRockFamily(`rock-${i}`)),
);
assert.equal(rockFamilies.size, 2, 'both crag-spire and stratified-boulder rock families produced');

// 6) Hysteresis-stabilized Far / Mid / Near LOD resolution & identical canonical IDs in scene plan
assert.equal(atlas.resolveAtlasGeometryLodTier(380, 'settlement', 'high'), 'far');
assert.equal(atlas.resolveAtlasGeometryLodTier(220, 'settlement', 'high'), 'mid');
assert.equal(atlas.resolveAtlasGeometryLodTier(95, 'settlement', 'high'), 'near');
// Hysteresis prevents flicker just above boundary
assert.equal(atlas.resolveAtlasGeometryLodTier(150, 'settlement', 'high', 'near'), 'near');
assert.equal(atlas.resolveAtlasGeometryLodTier(175, 'settlement', 'high', 'near'), 'mid');

// Scene plan across Far & Near preserves identical canonical IDs while building mid+near geometry
const steepHf = {
  format: 'atl2-heightfield-v1',
  version: 1,
  assetRef: { kind: 'inline', version: 1 },
  originX: 0,
  originZ: 0,
  cellSize: 100,
  cols: 11,
  rows: 11,
  heights: Array.from({ length: 121 }, (_, idx) => {
    const col = idx % 11;
    return col * 4;
  }),
  waterLevel: -4,
};
const richDoc = {
  ...atlas.emptyUnifiedCanvasDoc(false),
  heightfield: steepHf,
  rooms: [{ id: 'r.land', x: 100, y: 100, w: 800, h: 800, material: 'gras' }],
  strokes: [
    {
      id: 'road.main',
      material: 'erde',
      width: 14,
      points: [
        [200, 500],
        [500, 500],
        [800, 500],
      ],
    },
  ],
  objects: [
    { id: 'h-v0', type: 'haus', x: 350, y: 340, size: 0.72, angle: 0 },
    { id: 'h-v1', type: 'haus', x: 520, y: 340, size: 0.72, angle: 0 },
    { id: 'h-v2', type: 'haus', x: 350, y: 660, size: 0.72, angle: 45 },
    { id: 'h-v3', type: 'haus', x: 520, y: 660, size: 0.72, angle: 90 },
    { id: 't-slope', type: 'tanne', x: 640, y: 340, size: 0.8, angle: 0 },
    { id: 'rk-slope', type: 'fels', x: 680, y: 660, size: 0.9, angle: 0 },
  ],
};
const farPlan = sceneMod.buildAtlasThreeScenePlan(richDoc, {
  mapScale: 'settlement',
  look: 'outdoor',
  span: 380,
  presetId: 'high',
  seed: 'lod-test',
  warmWindows: true,
});
const nearPlan = sceneMod.buildAtlasThreeScenePlan(richDoc, {
  mapScale: 'settlement',
  look: 'outdoor',
  span: 90,
  presetId: 'high',
  seed: 'lod-test',
  warmWindows: true,
});
assert.deepEqual([...farPlan.ids].sort(), [...nearPlan.ids].sort(), 'canonical IDs identical across LODs');
assert.ok(nearPlan.midDetailBuilders.size > 0, 'mid LOD detail builders populated');
assert.ok(nearPlan.nearDetailBuilders.size > 0, 'near LOD detail builders populated');

// 7) Slope foundation anchoring check: lowest wall/foundation vertex reaches <= downhill corner elevation
const houseCenterY = atlas.sampleHeightfield(steepHf, 350, 340);
let minVertexYForHouse = Infinity;
for (const b of nearPlan.builders.values()) {
  for (let ti = 0; ti < b.triIds.length; ti += 1) {
    if (b.triIds[ti] === 'h-v0') {
      minVertexYForHouse = Math.min(
        minVertexYForHouse,
        b.positions[ti * 9 + 1],
        b.positions[ti * 9 + 4],
        b.positions[ti * 9 + 7],
      );
    }
  }
}
const dropExpected = atlas.computeSlopeFoundationDrop(houseCenterY, [houseCenterY - 2, houseCenterY + 2]);
assert.ok(dropExpected >= 1.5);
assert.ok(
  minVertexYForHouse < houseCenterY - 1,
  `slope-anchored house foundation reaches downhill (minY=${minVertexYForHouse} < centerY=${houseCenterY})`,
);

// 8) Scatter geometry LOD scaling + roadside/slope scatter + budget safety on 1000+ objects
const pineFar = sceneMod.buildAtlasScatterGeometry('pine', 'far');
const pineNear = sceneMod.buildAtlasScatterGeometry('pine', 'near');
assert.ok(pineNear.parts.length > pineFar.parts.length, 'near conifer scatter has more clusters than far LOD');
assert.ok(sceneMod.buildAtlasScatterGeometry('fence', 'mid').parts.length >= 2);
assert.ok(sceneMod.buildAtlasScatterGeometry('milestone', 'near').parts.length >= 2);
assert.ok(sceneMod.buildAtlasScatterGeometry('scree', 'mid').parts.length >= 2);

const roadScatter = atlas.buildAtlasSceneScatter({
  doc: richDoc,
  seed: 'road-slope-scatter',
  mapScale: 'settlement',
  presetId: 'high',
  exclusionRects: [{ minX: 460, minY: 460, maxX: 540, maxY: 540 }],
});
const hasRoadside = roadScatter.instances.some((i) => i.kind === 'fence' || i.kind === 'milestone');
assert.ok(hasRoadside, 'settlement with road produces roadside fence/milestone details');
for (const inst of roadScatter.instances) {
  assert.equal(
    inst.x >= 460 && inst.x <= 540 && inst.y >= 460 && inst.y <= 540,
    false,
    `scatter ${inst.kind} respects exclusionRect`,
  );
  if (inst.kind === 'fence' || inst.kind === 'milestone') {
    assert.ok(Math.abs(inst.y - 500) >= 8, `roadside ${inst.kind} stays clear of road center (y=${inst.y})`);
  }
}

// Budget clamp with 1200 objects
const massiveDoc = {
  ...richDoc,
  objects: Array.from({ length: 1200 }, (_, i) => ({
    id: `mass-${i}`,
    type: 'baum',
    x: 100 + (i % 40) * 20,
    y: 100 + Math.floor(i / 40) * 20,
    size: 0.5,
    angle: 0,
  })),
};
const massiveScatter = atlas.buildAtlasSceneScatter({
  doc: massiveDoc,
  seed: 'massive-1200',
  mapScale: 'settlement',
  presetId: 'lite',
});
assert.ok(
  massiveScatter.instances.length <= massiveScatter.maxBudget,
  `massive doc stays within lite budget (${massiveScatter.instances.length} <= ${massiveScatter.maxBudget})`,
);

console.log('✓ atlas-three-authoring-lod.self-test: PASS (#1309 parity + #1298 multi-LOD & slope anchoring)');
