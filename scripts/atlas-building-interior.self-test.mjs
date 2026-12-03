#!/usr/bin/env node
/**
 * atlas-building-interior.self-test — #1315 multi-floor buildings, stairs, windows, cutaway & redaction.
 * Location: scripts/atlas-building-interior.self-test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { esmResolve: true });

const interiorSrc = readFileSync(
  join(root, 'src/domains/world/atlas/atlas-building-interior.ts'),
  'utf8',
);
assert.ok(!interiorSrc.includes("from 'three'") && !interiorSrc.includes('from "three"'));
assert.ok(!interiorSrc.includes('from "react"') && !interiorSrc.includes("from 'react'"));
assert.ok(!interiorSrc.includes(' as any'));
assert.ok(!interiorSrc.includes('@ts-ignore'));
assert.ok(!interiorSrc.includes('@ts-expect-error'));

const atlas = jiti(join(root, 'src/domains/world/atlas/index.ts'));
const sceneMod = jiti(join(root, 'src/infrastructure/world/atlas-three/atlas-three-scene.ts'));
const serverProj = jiti(join(root, 'server/src/modules/world/internal/party-map-projection.ts'));

// 1) Legacy doc remains compatible; resolves implicit level 0
const legacyDoc = {
  ...atlas.emptyUnifiedCanvasDoc(false),
  rooms: [{ id: 'r.eg', x: 300, y: 300, w: 300, h: 240, material: 'holz' }],
  walls: [
    { id: 'w.n', x1: 300, y1: 300, x2: 600, y2: 300, width: 8 },
    { id: 'w.e', x1: 600, y1: 300, x2: 600, y2: 540, width: 8 },
  ],
  doors: [{ id: 'd.main', wallId: 'w.n', t: 0.5, width: 34 }],
  objects: [{ id: 'o.table', type: 'tisch', x: 420, y: 420, size: 1, angle: 0 }],
};

const parsedLegacy = atlas.parseUnifiedCanvasDoc(legacyDoc);
assert.ok(parsedLegacy, 'legacy doc parses cleanly');
assert.deepEqual(
  atlas.resolveDocFloors(parsedLegacy).map((f) => f.level),
  [0],
  'single EG floor resolved',
);

// 2) Herberge multi-floor upgrade keeps ALL EG IDs intact & creates 1. OG + stairs + windows
const multi = atlas.buildHerbergeMultiFloorTemplate(parsedLegacy);
assert.ok(multi.rooms.some((r) => r.id === 'r.eg'), 'EG room preserved');
assert.ok(multi.walls.some((w) => w.id === 'w.n'), 'EG wall preserved');
assert.ok(multi.doors.some((d) => d.id === 'd.main'), 'EG door preserved');
assert.ok(multi.objects.some((o) => o.id === 'o.table'), 'EG object preserved');
assert.ok(multi.rooms.some((r) => (r.floorLevel ?? 0) === 1), '1. OG room added');
assert.ok(multi.objects.some((o) => o.type === 'treppe' && (o.floorLevel ?? 0) === 0), 'EG stair added');
assert.ok(multi.objects.some((o) => o.type === 'treppe' && (o.floorLevel ?? 0) === 1), '1. OG stair added');
assert.ok(multi.doors.some((d) => d.openingKind === 'window'), 'window opening created');

// 3) Serialize / Parse roundtrip keeps floors, floorLevel, height, treppe & openingKind
const serialized = atlas.serializeUnifiedCanvasDoc(multi);
const reparsed = atlas.parseUnifiedCanvasDoc(serialized);
assert.ok(reparsed, 'multi-floor doc reparses cleanly');
const floors = atlas.resolveDocFloors(reparsed);
assert.deepEqual(
  floors.map((f) => f.level),
  [0, 1],
  'floors 0 and 1 resolved after roundtrip',
);
assert.equal(atlas.floorElevationY(floors, 0), 0);
assert.equal(atlas.floorElevationY(floors, 1), atlas.DEFAULT_BUILDING_FLOOR_HEIGHT);

// 4) 2D active-only vs 3D cutaway-below filtering
const onlyEg = atlas.filterDocForActiveFloor(reparsed, 0, 'active-only');
assert.ok(onlyEg.objects.every((o) => (o.floorLevel ?? 0) === 0));
assert.ok(!onlyEg.rooms.some((r) => (r.floorLevel ?? 0) === 1));

const onlyOg1 = atlas.filterDocForActiveFloor(reparsed, 1, 'active-only');
assert.ok(onlyOg1.objects.every((o) => (o.floorLevel ?? 0) === 1));
assert.ok(!onlyOg1.rooms.some((r) => (r.floorLevel ?? 0) === 0));

// 5) Product geometry plan + Three.js scene plan (cutaway + elevation stacking + stairs + windows)
const geomPlanAll = atlas.buildAtlasProductGeometryPlan(reparsed, { mapScale: 'interior' });
const og1RoomPrim = geomPlanAll.primitives.find((p) => p.kind === 'room' && p.floorLevel === 1);
assert.ok(og1RoomPrim && og1RoomPrim.floorElevationY === atlas.DEFAULT_BUILDING_FLOOR_HEIGHT);
const winPrim = geomPlanAll.primitives.find((p) => p.kind === 'door' && p.openingKind === 'window');
assert.ok(winPrim, 'window opening primitive present');

const sceneEgOnly = sceneMod.buildAtlasThreeScenePlan(reparsed, {
  mapScale: 'interior',
  look: 'indoor',
  span: 130,
  presetId: 'balanced',
  seed: 'interior-cutaway-test',
  hideRoofs: true,
  warmWindows: true,
  activeFloorLevel: 0,
});
assert.ok(sceneEgOnly.ids.has('o.table'), 'EG object rendered at cutaway level 0');
assert.ok(!sceneEgOnly.ids.has('og1-bed-west'), '1. OG bed hidden at cutaway level 0');

const sceneAll = sceneMod.buildAtlasThreeScenePlan(reparsed, {
  mapScale: 'interior',
  look: 'indoor',
  span: 130,
  presetId: 'balanced',
  seed: 'interior-full-test',
  hideRoofs: true,
  warmWindows: true,
  activeFloorLevel: 1,
});
assert.ok(sceneAll.ids.has('o.table'), 'EG object rendered at cutaway level 1');
assert.ok(sceneAll.ids.has('og1-bed-west'), '1. OG bed rendered at cutaway level 1');
assert.ok(sceneAll.ids.has('og1-stair-top'), '1. OG stair arrival collar rendered on level 1');
assert.ok(sceneAll.builders.has('window-warm'), 'warm window glass geometry built');
let stairTopMaxY = -Infinity;
for (const b of sceneAll.builders.values()) {
  for (let ti = 0; ti < b.triIds.length; ti += 1) {
    if (b.triIds[ti] === 'og1-stair-top') {
      stairTopMaxY = Math.max(
        stairTopMaxY,
        b.positions[ti * 9 + 1],
        b.positions[ti * 9 + 4],
        b.positions[ti * 9 + 7],
      );
    }
  }
}
assert.ok(
  stairTopMaxY > atlas.DEFAULT_BUILDING_FLOOR_HEIGHT &&
    stairTopMaxY < atlas.DEFAULT_BUILDING_FLOOR_HEIGHT * 2 - 4,
  `landing collar stays below 2. OG ceiling (maxY=${stairTopMaxY})`,
);

// Custom taller ground floor height scales staircase base flight rise cleanly to reach 1. OG
const tallFloorDoc = {
  ...reparsed,
  floors: (reparsed.floors ?? []).map((f) => (f.level === 0 ? { ...f, height: 54 } : f)),
};
const tallScene = sceneMod.buildAtlasThreeScenePlan(tallFloorDoc, {
  mapScale: 'interior',
  look: 'indoor',
  span: 130,
  presetId: 'balanced',
  seed: 'interior-tall-stair',
  hideRoofs: true,
  warmWindows: true,
  activeFloorLevel: 1,
});
let tallStairBaseMaxY = -Infinity;
for (const b of tallScene.builders.values()) {
  for (let ti = 0; ti < b.triIds.length; ti += 1) {
    if (b.triIds[ti] === 'og1-stair-base') {
      tallStairBaseMaxY = Math.max(
        tallStairBaseMaxY,
        b.positions[ti * 9 + 1],
        b.positions[ti * 9 + 4],
        b.positions[ti * 9 + 7],
      );
    }
  }
}
assert.ok(
  tallStairBaseMaxY >= 52 && tallStairBaseMaxY <= 55.5,
  `staircase base scales rise to custom floor height 54 (maxY=${tallStairBaseMaxY})`,
);

// 6) Secret underground floor redaction (GM secrets never leak to Player)
const withSecretCellar = atlas.addFloorToDoc(reparsed, {
  level: -1,
  label: 'Geheimkeller',
  clonePerimeterFromLevel: 0,
  addStairFromLevel: 0,
  secret: true,
});
const withSecretStash = {
  ...withSecretCellar,
  objects: [
    ...withSecretCellar.objects,
    { id: 'ug1-chest', type: 'kiste', x: 350, y: 350, size: 1, angle: 0, floorLevel: -1 },
  ],
};
const gmMeta = atlas.mergeUnifiedCanvasIntoGeneratorMeta({}, withSecretStash);
const partyMetaClient = atlas.redactPartyGeneratorMeta(gmMeta);
const partyMetaServer = serverProj.redactPartyGeneratorMeta(gmMeta);
assert.equal(atlas.partyPayloadLeaksSecrets({ generatorMeta: partyMetaClient }), false);
assert.equal(serverProj.partyPayloadLeaksSecrets({ generatorMeta: partyMetaServer }), false);
const partyRooms = partyMetaServer.unifiedCanvas.rooms;
const partyObjects = partyMetaServer.unifiedCanvas.objects;
assert.ok(!partyRooms.some((r) => (r.floorLevel ?? 0) === -1), 'secret floor rooms stripped server-side');
assert.ok(!partyObjects.some((o) => o.id === 'ug1-chest'), 'secret floor chest stripped server-side');
assert.ok(!partyObjects.some((o) => o.id === 'ug1-stair-base'), 'secret floor source stair stripped server-side');
assert.ok(!partyObjects.some((o) => o.id === 'ug1-stair-top'), 'secret floor top stair stripped server-side');

// Secret ground floor (level 0) where entities omit `floorLevel` must strip EG entities too
const secretGroundDoc = {
  ...reparsed,
  floors: (reparsed.floors ?? []).map((f) => (f.level === 0 ? { ...f, secret: true } : f)),
  walls: [
    { id: 'eg-wall-implicit', x1: 10, y1: 10, x2: 110, y2: 10, width: 6 },
    ...reparsed.walls,
  ],
  doors: [
    { id: 'eg-door-implicit', wallId: 'eg-wall-implicit', t: 0.5, width: 20 },
    ...(reparsed.doors ?? []),
  ],
};
const secretGroundMeta = atlas.mergeUnifiedCanvasIntoGeneratorMeta({}, secretGroundDoc);
const partyGroundClient = atlas.redactPartyGeneratorMeta(secretGroundMeta);
const partyGroundServer = serverProj.redactPartyGeneratorMeta(secretGroundMeta);
assert.equal(partyGroundClient.unifiedCanvas.rooms.some((r) => (r.floorLevel ?? 0) === 0), false);
assert.equal(partyGroundServer.unifiedCanvas.objects.some((o) => o.id === 'o.table'), false);
assert.equal(partyGroundServer.unifiedCanvas.walls.some((w) => w.id === 'eg-wall-implicit'), false);
assert.equal(partyGroundServer.unifiedCanvas.doors.some((d) => d.id === 'eg-door-implicit'), false);
assert.equal(partyGroundServer.unifiedCanvas.objects.some((o) => o.id === 'og1-bed-west'), true);

// Herberge template context gate (#PR1334 P2) + MAX_BUILDING_FLOOR_LEVEL clamp guard (#PR1334 P3)
assert.equal(atlas.isHerbergeInteriorContext(legacyDoc, 'Schankraum'), true);
assert.equal(atlas.isHerbergeInteriorContext(legacyDoc, 'Herberge Zum Hirsch'), true);
assert.equal(atlas.isHerbergeInteriorContext(legacyDoc, 'Wachturm Nord'), false);
assert.equal(atlas.isHerbergeInteriorContext(legacyDoc, 'Krypta'), false);

let capped = atlas.addFloorToDoc(legacyDoc, {
  level: atlas.MAX_BUILDING_FLOOR_LEVEL,
  clonePerimeterFromLevel: 0,
});
const countAtMax = capped.rooms.length;
capped = atlas.addFloorToDoc(capped, {
  level: atlas.MAX_BUILDING_FLOOR_LEVEL + 1,
  clonePerimeterFromLevel: atlas.MAX_BUILDING_FLOOR_LEVEL,
});
assert.equal(capped.rooms.length, countAtMax, 'clamped level 10 does not duplicate rooms onto itself');

// Drawings / strokes floorLevel round-trip, filtering & 3D elevation (#PR1334 P2)
const strokeDoc = atlas.parseUnifiedCanvasDoc(
  atlas.serializeUnifiedCanvasDoc({
    ...reparsed,
    strokes: [
      { id: 's.eg', material: 'holz', width: 6, points: [[320, 320], [380, 320]] },
      { id: 's.og1', material: 'stein', width: 6, points: [[320, 360], [380, 360]], floorLevel: 1 },
    ],
  }),
);
assert.ok(strokeDoc && strokeDoc.strokes.find((s) => s.id === 's.og1')?.floorLevel === 1);
const egFiltered = atlas.filterDocForActiveFloor(strokeDoc, 0, 'active-only');
assert.equal(egFiltered.strokes.some((s) => s.id === 's.og1'), false);
assert.equal(egFiltered.strokes.some((s) => s.id === 's.eg'), true);
const strokeSceneEg = sceneMod.buildAtlasThreeScenePlan(strokeDoc, {
  mapScale: 'interior',
  look: 'indoor',
  span: 130,
  presetId: 'balanced',
  seed: 'stroke-floor-eg',
  hideRoofs: true,
  activeFloorLevel: 0,
});
assert.equal(strokeSceneEg.ids.has('s.og1'), false);
assert.equal(strokeSceneEg.ids.has('s.eg'), true);

// Doors on an upper-floor wall without explicit floorLevel follow their parent wall (#PR1334 P2)
const doorInheritDoc = {
  ...reparsed,
  walls: [
    ...reparsed.walls,
    { id: 'w.og1-doorhost', x1: 320, y1: 320, x2: 420, y2: 320, width: 6, floorLevel: 1 },
  ],
  doors: [
    ...(reparsed.doors ?? []),
    { id: 'd.og1-implicit', wallId: 'w.og1-doorhost', t: 0.5, width: 24 },
  ],
};
assert.equal(
  atlas.filterDocForActiveFloor(doorInheritDoc, 1, 'active-only').doors.some((d) => d.id === 'd.og1-implicit'),
  true,
  'door inherits parent floor 1 when floorLevel omitted',
);
assert.equal(
  atlas.filterDocForActiveFloor(doorInheritDoc, 0, 'active-only').doors.some((d) => d.id === 'd.og1-implicit'),
  false,
  'implicit door on floor-1 wall hidden on floor 0',
);

// 7) Floor elevation & active-only floor isolation + static UI guard checks (#1314 & #1315)
assert.ok(atlas.floorElevationY(reparsed.floors ?? [], 1) > 0, 'upper floor 1 elevates positively');
assert.ok(atlas.floorElevationY(reparsed.floors ?? [], -1) < 0, 'basement floor -1 elevates negatively');
const floor1Only = atlas.filterDocForActiveFloor(reparsed, 1, 'active-only');
assert.ok(floor1Only.objects.some((o) => o.id === 'og1-bed-west'), 'floor 1 active-only keeps floor 1 bed');
assert.equal(floor1Only.objects.some((o) => o.id === 'o.table'), false, 'floor 1 active-only isolates EG table');

const editorSrc = readFileSync(join(root, 'src/app/world/atlas/unified/UnifiedAtlasEditor.tsx'), 'utf8');
const workstationSrc = readFileSync(join(root, 'src/app/world/atlas/unified/AtlasThreeWorkstation.tsx'), 'utf8');
const legacyHostSrc = readFileSync(join(root, 'src/app/world/atlas/unified/AtlasNative3dEditor.tsx'), 'utf8');
assert.ok(editorSrc.includes('data-atlas-settlement-forge'));
assert.ok(editorSrc.includes('openingKind: prev.openingKind'), 'legacy fallback persist preserves openingKind');
assert.ok(legacyHostSrc.includes('data-atlas-floor-switcher'), 'legacy 3D host exposes floor switcher');
assert.ok(workstationSrc.includes('visibleObjects'), 'Workstation object catalog filters by active floor cutaway');
assert.ok(editorSrc.includes('data-atlas-floor-switcher'));
assert.ok(workstationSrc.includes('data-atlas-floor-switcher'));
assert.ok(!editorSrc.includes('lucide-react'));
assert.ok(!workstationSrc.includes('lucide-react'));

console.log('✓ atlas-building-interior.self-test: PASS (multi-floor, stairs, windows, cutaway, redaction)');
