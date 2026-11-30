#!/usr/bin/env node
/**
 * Atlas Three.js PBR Workstation & Domain Helpers Self-Test (ADR-ST-11 / ATL3 / ATL4).
 * Location: scripts/atlas-three-workstation.self-test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { esmResolve: true });
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const scatterMod = jiti(join(root, 'src/domains/world/atlas/atlas-scene-scatter.ts'));
const brushMod = jiti(join(root, 'src/domains/world/atlas/atlas-biome-brush.ts'));
const zoomMod = jiti(join(root, 'src/domains/world/atlas/atlas-continuous-zoom.ts'));
const labelMod = jiti(join(root, 'src/domains/world/atlas/atlas-label-hierarchy.ts'));
const cameraMod = jiti(join(root, 'src/infrastructure/world/atlas-three/atlas-three-camera.ts'));
const golden = jiti(join(root, 'src/domains/world/atlas/dornhain-golden-hierarchy.ts'));
const starter = jiti(join(root, 'src/domains/world/atlas/dornhain-unified-starter.ts'));

// 1) Architecture & code hygiene checks
const workstationSrc = read('src/app/world/atlas/unified/AtlasThreeWorkstation.tsx');
const portalSrc = read('src/app/world/atlas/unified/AtlasPortalTransitionOverlay.tsx');
const splitSrc = read('src/app/world/atlas/unified/AtlasSplit2dCanvas.tsx');
const nativeSrc = read('src/app/world/atlas/unified/AtlasNative3dEditor.tsx');
const threeSceneSrc = read('src/infrastructure/world/atlas-three/atlas-three-scene.ts');
const threeRuntimeSrc = read('src/infrastructure/world/atlas-three/atlas-three-runtime.ts');
const pbrSrc = read('src/infrastructure/world/atlas-three/pbr-textures.ts');

for (const [name, src] of [
  ['AtlasThreeWorkstation.tsx', workstationSrc],
  ['AtlasPortalTransitionOverlay.tsx', portalSrc],
  ['AtlasSplit2dCanvas.tsx', splitSrc],
  ['AtlasNative3dEditor.tsx', nativeSrc],
]) {
  assert.ok(!/from ['"]three['"]/.test(src), `${name} must not import three directly (#94/H01)`);
  assert.ok(!/lucide-react/.test(src), `${name} must not import lucide-react`);
  assert.ok(!/\bas any\b|@ts-ignore|@ts-expect-error/.test(src), `${name} must have no type escape hatches`);
}
for (const [name, src] of [
  ['atlas-three-scene.ts', threeSceneSrc],
  ['atlas-three-runtime.ts', threeRuntimeSrc],
  ['pbr-textures.ts', pbrSrc],
]) {
  assert.ok(!/\bas any\b|@ts-ignore|@ts-expect-error/.test(src), `${name} must have no type escape hatches`);
}
assert.ok(threeRuntimeSrc.includes('PCFShadowMap'), 'runtime enables PCFShadowMap');
assert.ok(threeRuntimeSrc.includes('ACESFilmicToneMapping'), 'runtime enables ACESFilmicToneMapping');
assert.ok(threeRuntimeSrc.includes('FogExp2'), 'runtime uses FogExp2 for seamless infinite horizon');
assert.ok(threeRuntimeSrc.includes('infiniteOcean'), 'runtime mounts camera-following infinite ocean');
assert.ok(threeRuntimeSrc.includes('skyDome'), 'runtime mounts atmospheric sky dome');
assert.ok(threeSceneSrc.includes('synthesizeWorldReliefHeightfield'), 'scene synthesizes 3D world relief');
assert.ok(threeSceneSrc.includes('aoDiscs'), 'scene computes ground contact-shadow AO discs');
assert.ok(workstationSrc.includes('data-atlas-bottom-taskbar'), 'workstation renders floating bottom scale/navigation taskbar');
assert.ok(workstationSrc.includes('data-atlas-compass-dial'), 'workstation renders interactive rotating compass dial');
assert.ok(workstationSrc.includes('data-atlas-grid-toggle'), 'workstation renders tactical grid toggle');

// 1b) Smooth camera pitch curve & inertia damping
const pitchFar = cameraMod.autoAtlasThreePitchForSpan('diorama-oblique', 900);
const pitchClose = cameraMod.autoAtlasThreePitchForSpan('diorama-oblique', 90);
assert.ok(pitchFar > pitchClose, `expected steeper overview pitch (${pitchFar}) > close diorama pitch (${pitchClose})`);
const damped = cameraMod.dampAtlasThreeView(
  { mode: 'diorama-oblique', x: 500, z: 500, span: 600, yawRad: 0, pitchRad: 1.0 },
  { mode: 'diorama-oblique', x: 600, z: 500, span: 300, yawRad: 0.5, pitchRad: 0.8 },
  0.016,
);
assert.ok(damped.next.x > 500 && damped.next.x < 600, 'dampAtlasThreeView smoothly interpolates x');
assert.ok(damped.next.span < 600 && damped.next.span > 300, 'dampAtlasThreeView smoothly interpolates span');
assert.equal(damped.settled, false, 'dampAtlasThreeView does not snap immediately on 16ms step');

// 2) Scatter determinism, suggestive-only authority & budget enforcement
const worldDoc = starter.buildDornhainUnifiedCanvasDoc();
const worldScatterA = scatterMod.buildAtlasSceneScatter({
  doc: worldDoc,
  seed: 'dornhain.unified.v4',
  mapScale: 'world',
  presetId: 'high',
});
const worldScatterB = scatterMod.buildAtlasSceneScatter({
  doc: worldDoc,
  seed: 'dornhain.unified.v4',
  mapScale: 'world',
  presetId: 'high',
});
assert.deepEqual(worldScatterA, worldScatterB, 'world scatter must be deterministic');
assert.ok(worldScatterA.instances.length > 50, `expected rich world scatter, got ${worldScatterA.instances.length}`);
assert.ok(worldScatterA.instances.every((i) => i.authority === 'suggestive'), 'all scatter is suggestive');
assert.ok(worldScatterA.instances.length <= worldScatterA.maxBudget, 'scatter respects maxBudget');

const dornhainDoc = golden.buildGoldenDornhainCanvas();
const townScatter = scatterMod.buildAtlasSceneScatter({
  doc: dornhainDoc,
  seed: 'dornhain.map.place.dornhain',
  mapScale: 'settlement',
  presetId: 'high',
});
assert.ok(townScatter.instances.length > 40, `expected rich Dornhain scatter, got ${townScatter.instances.length}`);

const cryptDoc = golden.buildGoldenCryptCanvas();
const cryptScatter = scatterMod.buildAtlasSceneScatter({
  doc: cryptDoc,
  seed: 'dornhain.map.loc.crypt',
  mapScale: 'interior',
  presetId: 'balanced',
});
assert.ok(cryptScatter.instances.every((i) => i.kind === 'rubble'), 'interior scatter only places subtle rubble');

// 2b) Oriented exclusion AABB pad — 0° and 45° (Codex P2 / Kody Medium PR #1331)
const pad = 12;
const axisAlignedExclusion = {
  minX: 100,
  minY: 100,
  maxX: 140,
  maxY: 130,
  oriented: {
    centerX: 120,
    centerY: 115,
    extentX: 20,
    extentY: 15,
    rotationRad: 0,
  },
};
assert.equal(
  scatterMod.atlasScatterExclusionContains([axisAlignedExclusion], 120, 115, pad),
  true,
  '0° oriented exclusion contains its center',
);
assert.equal(
  scatterMod.atlasScatterExclusionContains([axisAlignedExclusion], 120 + 20 + pad - 0.01, 115, pad),
  true,
  '0° oriented exclusion contains point inside local +X pad',
);
assert.equal(
  scatterMod.atlasScatterExclusionContains([axisAlignedExclusion], 120 + 20 + pad + 0.5, 115, pad),
  false,
  '0° oriented exclusion rejects point beyond local +X pad',
);
// At 0°, aabbPad === pad; a point outside axis pad must also fail the broad phase.
assert.equal(
  scatterMod.atlasScatterExclusionContains([axisAlignedExclusion], 140 + pad + 1, 115, pad),
  false,
  '0° broad-phase pad equals axis pad',
);

const rot45 = Math.PI / 4;
const cos45 = Math.cos(rot45);
const sin45 = Math.sin(rot45);
const aabbPad45 = pad * (Math.abs(cos45) + Math.abs(sin45));
assert.ok(aabbPad45 > pad + 4, `45° aabbPad (${aabbPad45}) must exceed axis pad (${pad})`);
const extX = 20;
const extY = 10;
const cx = 230;
const cy = 230;
// Tight world AABB of the unpadded oriented rect (matches production scatter callers).
const halfAabbX = extX * Math.abs(cos45) + extY * Math.abs(sin45);
const halfAabbY = extX * Math.abs(sin45) + extY * Math.abs(cos45);
const rotatedExclusion = {
  minX: cx - halfAabbX,
  minY: cy - halfAabbY,
  maxX: cx + halfAabbX,
  maxY: cy + halfAabbY,
  oriented: {
    centerX: cx,
    centerY: cy,
    extentX: extX,
    extentY: extY,
    rotationRad: rot45,
  },
};
// Local padded corner (extentX+pad, extentY+pad) maps outside AABB+axisPad at 45°,
// but stays inside AABB+aabbPad — the Codex P2 / Kody Medium regression case.
const ux = extX + pad - 0.01;
const uy = extY + pad - 0.01;
const localHitX = cx + ux * cos45 - uy * sin45;
const localHitY = cy + ux * sin45 + uy * cos45;
const axisOnlyWouldCull =
  localHitX < rotatedExclusion.minX - pad ||
  localHitX > rotatedExclusion.maxX + pad ||
  localHitY < rotatedExclusion.minY - pad ||
  localHitY > rotatedExclusion.maxY + pad;
assert.equal(
  axisOnlyWouldCull,
  true,
  'regression setup: axis-only pad would incorrectly cull the 45° local-corner probe',
);
assert.equal(
  scatterMod.atlasScatterExclusionContains([rotatedExclusion], localHitX, localHitY, pad),
  true,
  '45° oriented exclusion contains padded local-corner probe (requires aabbPad)',
);
assert.equal(
  scatterMod.atlasScatterExclusionContains(
    [rotatedExclusion],
    cx + (extX + pad + 2) * cos45 - (extY + pad + 2) * sin45,
    cy + (extX + pad + 2) * sin45 + (extY + pad + 2) * cos45,
    pad,
  ),
  false,
  '45° oriented exclusion rejects point beyond padded local corner',
);

// SCM rollback concurrent-edit guard (Codex P1) — source contract in existing harness
const workbenchSrc = read('src/app/world/atlas/WorldAtlasWorkbench.tsx');
const editorSrc = read('src/app/world/atlas/useWorldAtlasEditor.ts');
assert.ok(
  workbenchSrc.includes('userEditedRootDuringScm') && workbenchSrc.includes('getLatestCanvasDoc'),
  'SCM rollback must preserve concurrent root canvas edits via userEditedRootDuringScm',
);
assert.ok(
  editorSrc.includes('getLatestCanvasDoc'),
  'useWorldAtlasEditor must expose getLatestCanvasDoc for SCM rollback concurrency',
);

// 3) Terrain sculpt brush dabs
const raised = brushMod.applyAtlasTerrainSculptDab(worldDoc, {
  x: 500,
  y: 500,
  radius: 80,
  strength: 6,
  op: 'raise',
});
assert.ok(raised.heightfield, 'sculpt lazily creates canonical heightfield');
const baseHeights = worldDoc.heightfield?.heights ?? null;
let raisedLift = 0;
for (let i = 0; i < raised.heightfield.heights.length; i += 1) {
  const before = baseHeights ? (baseHeights[i] ?? 0) : 0;
  const delta = raised.heightfield.heights[i] - before;
  if (delta > raisedLift) raisedLift = delta;
}
assert.ok(raisedLift > 0.5, `expected local raise lift > 0.5, got ${raisedLift}`);

const lowered = brushMod.applyAtlasTerrainSculptDab(raised, {
  x: 500,
  y: 500,
  radius: 80,
  strength: 12,
  op: 'lower',
});
let lowerDrop = 0;
for (let i = 0; i < raised.heightfield.heights.length; i += 1) {
  const delta = raised.heightfield.heights[i] - lowered.heightfield.heights[i];
  if (delta > lowerDrop) lowerDrop = delta;
}
assert.ok(lowerDrop > 0.5, `lower op must reduce local elevation (drop=${lowerDrop})`);

// 4) Continuous zoom transitions & scale labels
assert.ok(zoomMod.formatAtlasSpanLabelDe(450, 'world').includes('km'));
assert.ok(zoomMod.formatAtlasSpanLabelDe(200, 'settlement').includes('m'));
const enter = zoomMod.resolveContinuousZoomTransition({
  centerX: 360,
  centerY: 510,
  span: 110,
  wheelDeltaY: -120,
  hasParentMap: false,
  pins: [{ id: 'p-dornhain', label: 'Dornhain', x: 360, y: 510, kind: 'place' }],
  mapScale: 'world',
});
assert.equal(enter.kind, 'enter-child');
assert.equal(enter.pin.id, 'p-dornhain');

const exit = zoomMod.resolveContinuousZoomTransition({
  centerX: 500,
  centerY: 500,
  span: 920,
  wheelDeltaY: 120,
  hasParentMap: true,
  pins: [],
  mapScale: 'settlement',
});
assert.equal(exit.kind, 'exit-parent');

// 5) Google-Maps zoom-tier label hierarchy & thematic portal archetypes
const tavernPin = { id: 'p-tav', label: 'Taverne Zum Flüstern', kind: 'building' };
const marketPin = { id: 'p-mkt', label: 'Marktplatz', kind: 'place' };
const roadPin = { id: 'p-road', label: 'Whisper Road', kind: 'place' };
const cryptPin = { id: 'p-cry', label: 'Krypta unter dem Hügel', kind: 'place' };

assert.equal(labelMod.classifyAtlasPinTier(tavernPin, 'settlement'), 1);
assert.equal(labelMod.classifyAtlasPinTier(marketPin, 'settlement'), 2);
assert.equal(labelMod.classifyAtlasPinTier(roadPin, 'settlement'), 3);
assert.equal(labelMod.classifyAtlasPinTier(cryptPin, 'settlement'), 3);

// At wide settlement zoom (span 340): Tier 1 visible, Tier 3 hidden!
assert.equal(labelMod.computeAtlasPinZoomPresentation(tavernPin, 340, 'settlement', { totalPins: 4 }).visible, true);
assert.equal(labelMod.computeAtlasPinZoomPresentation(roadPin, 340, 'settlement', { totalPins: 4 }).visible, false);
// At close settlement zoom (span 110): Tier 3 smoothly revealed!
assert.equal(labelMod.computeAtlasPinZoomPresentation(roadPin, 110, 'settlement', { totalPins: 4 }).opacity, 1);

assert.equal(
  labelMod.classifyAtlasPortalKind({ direction: 'in', fromScale: 'settlement', targetLabel: 'Taverne Zum Flüstern', targetKind: 'building' }),
  'tavern-doors',
);
assert.equal(
  labelMod.classifyAtlasPortalKind({ direction: 'in', fromScale: 'settlement', targetLabel: 'Krypta unter dem Hügel', targetKind: 'scene' }),
  'crypt-gate',
);
assert.equal(
  labelMod.classifyAtlasPortalKind({ direction: 'out', fromScale: 'interior' }),
  'outdoor-exit',
);
assert.equal(
  labelMod.classifyAtlasPortalKind({ direction: 'in', fromScale: 'world', targetLabel: 'Kontinent Westmark', targetKind: 'region' }),
  'flight-in',
);

console.log(
  JSON.stringify({
    ok: true,
    gate: 'atlas-three-workstation',
    worldScatter: worldScatterA.instances.length,
    dornhainScatter: townScatter.instances.length,
    cryptScatter: cryptScatter.instances.length,
  }),
);
