/**
 * atlas-building-interior — #1315 multi-floor building & dungeon interior domain helpers.
 * Location: src/domains/world/atlas/atlas-building-interior.ts
 *
 * Pure domain: computes story definitions, floor elevation offsets, floor-level cutaway/2D
 * filtering, shared-footprint floor additions, and Herberge multi-floor upgrades on the
 * single canonical UnifiedCanvasDoc (zero second world store, zero React/Three/Host).
 */

import {
  pruneOrphanDoors,
  type UnifiedCanvasDoc,
  type UnifiedCanvasDoor,
  type UnifiedCanvasFloorDef,
  type UnifiedCanvasObject,
  type UnifiedCanvasRoom,
  type UnifiedCanvasWall,
} from './unified-canvas-doc';

export const DEFAULT_BUILDING_FLOOR_HEIGHT = 34 as const;
export const MIN_BUILDING_FLOOR_LEVEL = -5 as const;
export const MAX_BUILDING_FLOOR_LEVEL = 10 as const;

const HERBERGE_TITLE_RE = /\b(herberge|taverne|schankraum|gastraum|gasthaus|inn|tavern)\b/i;
const HERBERGE_ENTITY_ID_RE = /(herberge|taverne|schankraum|gastraum|taproom)/i;

/**
 * Identify whether an interior map actually represents a Herberge/Tavern fixture
 * before applying tavern-specific guest-gallery upper-floor presets.
 */
export function isHerbergeInteriorContext(
  doc: UnifiedCanvasDoc,
  mapTitle?: string | null,
): boolean {
  if (typeof mapTitle === 'string' && HERBERGE_TITLE_RE.test(mapTitle)) {
    return true;
  }
  return (
    doc.rooms.some((r) => HERBERGE_ENTITY_ID_RE.test(r.id)) ||
    doc.objects.some((o) => HERBERGE_ENTITY_ID_RE.test(o.id))
  );
}

export function defaultFloorLabelDe(level: number): string {
  const n = Math.round(level);
  if (n === 0) return 'Erdgeschoss (EG)';
  if (n === -1) return 'Keller (UG)';
  if (n < -1) return `${Math.abs(n)}. UG`;
  return `${n}. OG`;
}

function itemFloorLevel(raw: { readonly floorLevel?: number } | null | undefined): number {
  if (!raw || typeof raw.floorLevel !== 'number' || !Number.isFinite(raw.floorLevel)) return 0;
  return Math.round(raw.floorLevel);
}

/**
 * Resolve sorted floor definitions from `doc.floors` merged with any `floorLevel`
 * referenced by rooms, walls, doors, or objects. Level 0 (EG) is always included.
 */
export function resolveDocFloors(doc: UnifiedCanvasDoc): readonly UnifiedCanvasFloorDef[] {
  const byLevel = new Map<number, UnifiedCanvasFloorDef>();
  for (const fl of doc.floors ?? []) {
    const lvl = Math.round(fl.level);
    byLevel.set(lvl, {
      level: lvl,
      label: fl.label.trim() || defaultFloorLabelDe(lvl),
      height:
        typeof fl.height === 'number' && Number.isFinite(fl.height) && fl.height > 0
          ? fl.height
          : DEFAULT_BUILDING_FLOOR_HEIGHT,
      ...(fl.secret === true ? { secret: true } : {}),
    });
  }

  const touchLevel = (lvl: number) => {
    if (!byLevel.has(lvl)) {
      byLevel.set(lvl, {
        level: lvl,
        label: defaultFloorLabelDe(lvl),
        height: DEFAULT_BUILDING_FLOOR_HEIGHT,
      });
    }
  };

  touchLevel(0);
  for (const r of doc.rooms) touchLevel(itemFloorLevel(r));
  for (const s of doc.strokes) touchLevel(itemFloorLevel(s));
  for (const w of doc.walls) touchLevel(itemFloorLevel(w));
  for (const d of doc.doors ?? []) touchLevel(itemFloorLevel(d));
  for (const o of doc.objects) touchLevel(itemFloorLevel(o));

  return [...byLevel.values()].sort((a, b) => a.level - b.level);
}

/**
 * Compute deterministic vertical elevation offset (in world units) for `level`
 * relative to ground floor (`level === 0` -> `0`).
 */
export function floorElevationY(
  floors: readonly UnifiedCanvasFloorDef[],
  level: number,
): number {
  const target = Math.round(level);
  if (target === 0) return 0;
  const heightFor = (lvl: number): number => {
    const found = floors.find((f) => Math.round(f.level) === lvl);
    const h = found?.height;
    return typeof h === 'number' && Number.isFinite(h) && h > 0
      ? h
      : DEFAULT_BUILDING_FLOOR_HEIGHT;
  };
  let y = 0;
  if (target > 0) {
    for (let lvl = 0; lvl < target; lvl += 1) {
      y += heightFor(lvl);
    }
    return y;
  }
  for (let lvl = -1; lvl >= target; lvl -= 1) {
    y -= heightFor(lvl);
  }
  return y;
}

/**
 * Filter a doc for active floor display without mutating canonical data:
 * - `activeFloorLevel === null` returns `doc` unchanged (all floors).
 * - `mode === 'active-only'` (default): 2D floor plan view for that single story.
 * - `mode === 'cutaway-below'`: 3D cutaway showing ground up through `activeFloorLevel`.
 */
export function filterDocForActiveFloor(
  doc: UnifiedCanvasDoc,
  activeFloorLevel: number | null,
  mode: 'active-only' | 'cutaway-below' = 'active-only',
): UnifiedCanvasDoc {
  if (activeFloorLevel === null) return doc;
  const target = Math.round(activeFloorLevel);
  const keepLevel = (lvl: number) => (mode === 'cutaway-below' ? lvl <= target : lvl === target);

  const walls = doc.walls.filter((w) => keepLevel(itemFloorLevel(w)));
  const wallFloorById = new Map(walls.map((w) => [w.id, itemFloorLevel(w)] as const));
  return {
    ...doc,
    strokes: doc.strokes.filter((s) => keepLevel(itemFloorLevel(s))),
    rooms: doc.rooms.filter((r) => keepLevel(itemFloorLevel(r))),
    walls,
    doors: (doc.doors ?? []).filter((d) => {
      const parentFloor = wallFloorById.get(d.wallId);
      if (parentFloor === undefined) return false;
      const doorFloor = d.floorLevel !== undefined ? itemFloorLevel(d) : parentFloor;
      return keepLevel(doorFloor);
    }),
    objects: doc.objects.filter((o) => keepLevel(itemFloorLevel(o))),
  };
}

function floorPrefix(level: number): string {
  const n = Math.round(level);
  return n < 0 ? `ug${Math.abs(n)}` : n === 0 ? 'eg' : `og${n}`;
}

export type AddFloorOptions = {
  readonly level: number;
  readonly label?: string;
  readonly height?: number;
  readonly secret?: boolean;
  readonly clonePerimeterFromLevel?: number;
  readonly addStairFromLevel?: number;
  readonly stairAt?: { readonly x: number; readonly y: number };
};

/**
 * Add a story (`Stockwerk`) to a building/interior doc.
 * Optionally clones room footprint + walls from `clonePerimeterFromLevel` onto deterministic
 * IDs (`f<tag>-<origId>`) and places a `'treppe'` stamp connecting floors.
 */
export function addFloorToDoc(
  doc: UnifiedCanvasDoc,
  options: AddFloorOptions,
): UnifiedCanvasDoc {
  const level = Math.max(
    MIN_BUILDING_FLOOR_LEVEL,
    Math.min(MAX_BUILDING_FLOOR_LEVEL, Math.round(options.level)),
  );
  const existingFloors = resolveDocFloors(doc);
  const existing = existingFloors.find((f) => f.level === level);
  const nextFloor: UnifiedCanvasFloorDef = {
    level,
    label: options.label?.trim() || existing?.label || defaultFloorLabelDe(level),
    height:
      typeof options.height === 'number' && Number.isFinite(options.height) && options.height > 0
        ? options.height
        : existing?.height ?? DEFAULT_BUILDING_FLOOR_HEIGHT,
    ...(options.secret === true || existing?.secret === true ? { secret: true } : {}),
  };
  const floors = [...existingFloors.filter((f) => f.level !== level), nextFloor].sort(
    (a, b) => a.level - b.level,
  );

  const tag = floorPrefix(level);
  let rooms: UnifiedCanvasRoom[] = [...doc.rooms];
  let walls: UnifiedCanvasWall[] = [...doc.walls];
  let objects: UnifiedCanvasObject[] = [...doc.objects];
  const doors: UnifiedCanvasDoor[] = [...(doc.doors ?? [])];

  if (options.clonePerimeterFromLevel !== undefined) {
    const srcLvl = Math.round(options.clonePerimeterFromLevel);
    if (srcLvl !== level) {
      const seenRoomIds = new Set(rooms.map((r) => r.id));
      for (const r of doc.rooms) {
        if (itemFloorLevel(r) !== srcLvl) continue;
        if (r.id === 'g.ocean' || r.id === 'w.ocean') continue;
        const clonedId = `${tag}-${r.id}`;
        if (seenRoomIds.has(clonedId)) continue;
        seenRoomIds.add(clonedId);
        rooms.push({
          ...r,
          id: clonedId,
          floorLevel: level,
          material: level > 0 && r.material === 'stein' ? 'holz' : r.material,
          ...(options.secret === true ? { secret: true } : {}),
        });
      }
      const seenWallIds = new Set(walls.map((w) => w.id));
      for (const w of doc.walls) {
        if (itemFloorLevel(w) !== srcLvl) continue;
        const clonedWallId = `${tag}-${w.id}`;
        if (seenWallIds.has(clonedWallId)) continue;
        seenWallIds.add(clonedWallId);
        walls.push({
          ...w,
          id: clonedWallId,
          floorLevel: level,
          ...(options.secret === true ? { secret: true } : {}),
        });
      }
    }
  }

  if (options.addStairFromLevel !== undefined || options.stairAt) {
    const srcLvl = Math.round(options.addStairFromLevel ?? level - 1);
    const srcRooms = doc.rooms.filter(
      (r) => itemFloorLevel(r) === srcLvl && r.id !== 'g.ocean' && r.id !== 'w.ocean',
    );
    const firstRoom = srcRooms[0];
    const stairX = options.stairAt?.x ?? (firstRoom ? Math.round(firstRoom.x + firstRoom.w * 0.78) : 560);
    const stairY = options.stairAt?.y ?? (firstRoom ? Math.round(firstRoom.y + firstRoom.h * 0.3) : 450);
    const stairBaseId = `${tag}-stair-base`;
    const stairTopId = `${tag}-stair-top`;
    const secretStair =
      options.secret === true ||
      floors.some((f) => (f.level === level || f.level === srcLvl) && f.secret === true);
    if (!objects.some((o) => o.id === stairBaseId)) {
      objects.push({
        id: stairBaseId,
        type: 'treppe',
        x: stairX,
        y: stairY,
        size: 1.05,
        angle: 0,
        floorLevel: srcLvl,
        ...(secretStair ? { secret: true } : {}),
      });
    }
    if (!objects.some((o) => o.id === stairTopId)) {
      objects.push({
        id: stairTopId,
        type: 'treppe',
        x: stairX,
        y: stairY,
        size: 1.05,
        angle: 0,
        floorLevel: level,
        ...(secretStair ? { secret: true } : {}),
      });
    }
  }

  return pruneOrphanDoors({
    ...doc,
    floors,
    rooms,
    walls,
    doors,
    objects,
    demoSeed: false,
  });
}

/**
 * Safely upgrade a single-floor Herberge / Taverne document with a shared-footprint `1. OG`
 * guest gallery + 2 bedrooms + staircase + windows while preserving every `level: 0` ID.
 */
export function buildHerbergeMultiFloorTemplate(existingDoc: UnifiedCanvasDoc): UnifiedCanvasDoc {
  const alreadyHasUpper = existingDoc.rooms.some((r) => itemFloorLevel(r) === 1);
  if (alreadyHasUpper) return existingDoc;

  const baseRooms = existingDoc.rooms.filter(
    (r) => itemFloorLevel(r) === 0 && r.id !== 'g.ocean' && r.id !== 'w.ocean',
  );
  const minX = baseRooms.length > 0 ? Math.min(...baseRooms.map((r) => r.x)) : 280;
  const minY = baseRooms.length > 0 ? Math.min(...baseRooms.map((r) => r.y)) : 320;
  const maxX = baseRooms.length > 0 ? Math.max(...baseRooms.map((r) => r.x + r.w)) : 680;
  const maxY = baseRooms.length > 0 ? Math.max(...baseRooms.map((r) => r.y + r.h)) : 640;
  const spanW = Math.max(120, maxX - minX);
  const spanH = Math.max(100, maxY - minY);

  let next = addFloorToDoc(existingDoc, {
    level: 1,
    label: '1. Obergeschoss (Schlafkammern)',
    clonePerimeterFromLevel: 0,
    addStairFromLevel: 0,
    stairAt: { x: Math.round(minX + spanW * 0.8), y: Math.round(minY + spanH * 0.28) },
  });

  // Add interior upper-floor partition wall + doorway + beds + warm lanterns with stable IDs
  const midX = Math.round(minX + spanW * 0.5);
  const divWallId = 'og1-wall-partition';
  const divDoorId = 'og1-door-partition';
  const nextWalls = [...next.walls];
  const nextDoors = [...(next.doors ?? [])];
  const nextObjects = [...next.objects];

  if (!nextWalls.some((w) => w.id === divWallId)) {
    nextWalls.push({
      id: divWallId,
      x1: midX,
      y1: minY,
      x2: midX,
      y2: maxY,
      width: 6,
      floorLevel: 1,
    });
  }
  if (!nextDoors.some((d) => d.id === divDoorId)) {
    nextDoors.push({
      id: divDoorId,
      wallId: divWallId,
      t: 0.5,
      width: 34,
      floorLevel: 1,
      openingKind: 'door',
    });
  }

  // Add upper window openings along the cloned exterior north wall when present
  const firstOgWall = nextWalls.find((w) => itemFloorLevel(w) === 1 && w.id !== divWallId);
  if (firstOgWall && !nextDoors.some((d) => d.id === 'og1-win-1')) {
    nextDoors.push({
      id: 'og1-win-1',
      wallId: firstOgWall.id,
      t: 0.35,
      width: 32,
      floorLevel: 1,
      openingKind: 'window',
    });
  }

  const upperProps: UnifiedCanvasObject[] = [
    {
      id: 'og1-bed-west',
      type: 'bett',
      x: Math.round(minX + spanW * 0.22),
      y: Math.round(minY + spanH * 0.35),
      size: 1.0,
      angle: 0,
      floorLevel: 1,
    },
    {
      id: 'og1-bed-east',
      type: 'bett',
      x: Math.round(minX + spanW * 0.72),
      y: Math.round(minY + spanH * 0.72),
      size: 1.0,
      angle: Math.PI / 2,
      floorLevel: 1,
    },
    {
      id: 'og1-desk-west',
      type: 'tisch',
      x: Math.round(minX + spanW * 0.25),
      y: Math.round(minY + spanH * 0.7),
      size: 0.9,
      angle: 0,
      floorLevel: 1,
    },
    {
      id: 'og1-lamp-hall',
      type: 'lampe',
      x: Math.round(midX),
      y: Math.round(minY + spanH * 0.5),
      size: 0.9,
      angle: 0,
      floorLevel: 1,
    },
  ];
  for (const prop of upperProps) {
    if (!nextObjects.some((o) => o.id === prop.id)) {
      nextObjects.push(prop);
    }
  }

  next = {
    ...next,
    walls: nextWalls,
    doors: nextDoors,
    objects: nextObjects,
  };
  return next;
}
