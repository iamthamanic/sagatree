/**
 * unified-canvas-doc — persistable Unified Atlas canvas document (#702).
 * Location: src/domains/world/atlas/unified-canvas-doc.ts
 *
 * Stored under world_atlas_maps.generator_meta.unifiedCanvas.
 * Pure domain — no React / Supabase.
 */

import {
  parseAtlasHeightfield,
  serializeAtlasHeightfield,
  type AtlasHeightfield,
} from './atlas-heightfield';
import {
  bboxFromPoints,
  sanitizePolygonPoints,
  validateClosedPolygon,
} from './canvas-polygon';

export const UNIFIED_CANVAS_FORMAT = 'sagatree-unified-atlas-v1' as const;
export const UNIFIED_CANVAS_META_KEY = 'unifiedCanvas' as const;
/** Client soft cap before upsert (JSON text). RPC layers cap is separate. */
export const UNIFIED_CANVAS_MAX_BYTES = 1_000_000;

export type UnifiedCanvasTool =
  | 'hand'
  | 'select'
  | 'brush'
  | 'height'
  | 'area'
  | 'road'
  | 'room'
  | 'wall'
  | 'door'
  | 'stamp'
  | 'erase';

export type UnifiedCanvasMaterial =
  | 'gras'
  | 'erde'
  | 'sand'
  | 'wasser'
  | 'stein'
  | 'holz'
  | 'pflaster';

export type UnifiedCanvasStampType =
  | 'baum'
  | 'tanne'
  | 'fels'
  | 'haus'
  | 'turm'
  | 'tisch'
  | 'stuhl'
  | 'fass'
  | 'bett'
  | 'kiste'
  | 'lampe'
  | 'teppich'
  | 'treppe';

export type UnifiedCanvasOpeningKind = 'door' | 'window' | 'arch';

export type UnifiedCanvasFloorDef = {
  readonly level: number;
  readonly label: string;
  readonly height?: number;
  readonly secret?: boolean;
};

export type UnifiedCanvasLayerId =
  | 'terrain'
  | 'roads'
  | 'region'
  | 'city'
  | 'interior'
  | 'drawings'
  | 'objects'
  | 'grid';

export type UnifiedCanvasStroke = {
  readonly id: string;
  readonly material: UnifiedCanvasMaterial;
  readonly width: number;
  readonly points: readonly (readonly [number, number])[];
  /** Floor index (#1315): undefined / 0 = ground floor, >0 = upper, <0 = basement. */
  readonly floorLevel?: number;
  readonly secret?: boolean;
};

export type UnifiedCanvasObject = {
  readonly id: string;
  readonly type: UnifiedCanvasStampType;
  readonly x: number;
  readonly y: number;
  /** Optional elevation for 3D/2.5D views (world units). */
  readonly z?: number;
  readonly size: number;
  readonly angle?: number;
  /** Optional extruded height for 3D building/prop representation. */
  readonly height?: number;
  /** Optional floor story index (-5..10; missing = 0 ground floor). */
  readonly floorLevel?: number;
  /** Optional owning building / structure identifier (#1315). */
  readonly buildingId?: string;
  /** GM-only; stripped from party/player projections. */
  readonly secret?: boolean;
};

export type UnifiedCanvasRoom = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly material: UnifiedCanvasMaterial;
  /**
   * Optional closed coast / area polygon (≥3). When set, fill uses the polygon;
   * `x/y/w/h` is the axis-aligned bounding box (compat + LOD).
   */
  readonly points?: readonly (readonly [number, number])[];
  /** Optional floor story index (-5..10; missing = 0 ground floor). */
  readonly floorLevel?: number;
  /** Optional owning building / structure identifier (#1315). */
  readonly buildingId?: string;
  /** GM-only; stripped from party/player projections. */
  readonly secret?: boolean;
};

export type UnifiedCanvasWall = {
  readonly id: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly width: number;
  /** Optional floor story index (-5..10; missing = 0 ground floor). */
  readonly floorLevel?: number;
  /** Optional custom wall height in world units (#1315). */
  readonly height?: number;
  /** GM-only secret wall; stripped from party/player projections. */
  readonly secret?: boolean;
};

/**
 * Door / window / arch opening on a wall (ATL2-C02 / #1315). `t` is parametric [0,1] along the wall segment.
 * Canvas geometry only — never auto-creates a WorldNode.
 */
export type UnifiedCanvasDoor = {
  readonly id: string;
  readonly wallId: string;
  readonly t: number;
  readonly width: number;
  /** Optional floor story index (-5..10; missing = 0 ground floor). */
  readonly floorLevel?: number;
  /** Optional opening kind ('door' default, 'window', 'arch'). */
  readonly openingKind?: UnifiedCanvasOpeningKind;
  /** GM-only secret opening (e.g. secret door); stripped from party projections. */
  readonly secret?: boolean;
};

export type UnifiedCanvasLayersVisible = Readonly<Record<UnifiedCanvasLayerId, boolean>>;

/** Per-layer edit lock (ATL2-C03). Missing keys = unlocked. */
export type UnifiedCanvasLayerLocks = Readonly<Partial<Record<UnifiedCanvasLayerId, boolean>>>;

export type UnifiedCanvasDoc = {
  readonly format: typeof UNIFIED_CANVAS_FORMAT;
  readonly layers: UnifiedCanvasLayersVisible;
  /** Optional; parsers default to {}. Locked layers reject edit hits. */
  readonly layerLocks?: UnifiedCanvasLayerLocks;
  /** Optional multi-story building floor definitions (#1315). */
  readonly floors?: readonly UnifiedCanvasFloorDef[];
  readonly strokes: readonly UnifiedCanvasStroke[];
  readonly objects: readonly UnifiedCanvasObject[];
  readonly rooms: readonly UnifiedCanvasRoom[];
  readonly walls: readonly UnifiedCanvasWall[];
  /** Optional for legacy docs; parsers default to []. */
  readonly doors?: readonly UnifiedCanvasDoor[];
  /**
   * Optional heightfield chunk (ATL2-D04). Absent on legacy maps — parsers keep
   * polygons/strokes untouched when missing or invalid.
   */
  readonly heightfield?: AtlasHeightfield | null;
  readonly demoSeed?: boolean;
};

const MATERIALS: ReadonlySet<string> = new Set([
  'gras',
  'erde',
  'sand',
  'wasser',
  'stein',
  'holz',
  'pflaster',
]);

const STAMPS: ReadonlySet<string> = new Set([
  'baum',
  'tanne',
  'fels',
  'haus',
  'turm',
  'tisch',
  'stuhl',
  'fass',
  'bett',
  'kiste',
  'lampe',
  'teppich',
  'treppe',
]);

const OPENING_KINDS: ReadonlySet<string> = new Set(['door', 'window', 'arch']);

function parseFloorLevel(raw: unknown): number | undefined {
  if (!isFiniteNum(raw)) return undefined;
  const rounded = Math.round(raw);
  return Math.max(-5, Math.min(10, rounded));
}

export function defaultUnifiedCanvasLayers(): UnifiedCanvasLayersVisible {
  return {
    terrain: true,
    roads: true,
    region: true,
    city: true,
    interior: true,
    drawings: true,
    objects: true,
    grid: false,
  };
}

export function emptyUnifiedCanvasDoc(demoSeed = true): UnifiedCanvasDoc {
  return {
    format: UNIFIED_CANVAS_FORMAT,
    layers: defaultUnifiedCanvasLayers(),
    layerLocks: {},
    strokes: [],
    objects: [],
    rooms: [],
    walls: [],
    doors: [],
    demoSeed,
  };
}

function isFiniteNum(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function parsePoints(raw: unknown): readonly (readonly [number, number])[] | null {
  if (!Array.isArray(raw)) return null;
  const out: [number, number][] = [];
  for (const p of raw) {
    if (!Array.isArray(p) || p.length < 2 || !isFiniteNum(p[0]) || !isFiniteNum(p[1])) return null;
    out.push([p[0], p[1]]);
  }
  return out;
}

/**
 * Parse generator_meta.unifiedCanvas or a full meta object.
 * Returns null when absent or invalid (caller uses empty demo seed).
 */
export function parseUnifiedCanvasDoc(raw: unknown): UnifiedCanvasDoc | null {
  if (raw == null || typeof raw !== 'object') return null;
  const root = raw as Record<string, unknown>;
  const docRaw =
    root.format === UNIFIED_CANVAS_FORMAT
      ? root
      : typeof root[UNIFIED_CANVAS_META_KEY] === 'object' && root[UNIFIED_CANVAS_META_KEY] != null
        ? (root[UNIFIED_CANVAS_META_KEY] as Record<string, unknown>)
        : null;
  if (!docRaw || docRaw.format !== UNIFIED_CANVAS_FORMAT) return null;
  if (!Array.isArray(docRaw.strokes) || !Array.isArray(docRaw.objects)) return null;
  if (!Array.isArray(docRaw.rooms) || !Array.isArray(docRaw.walls)) return null;

  const layersIn =
    docRaw.layers && typeof docRaw.layers === 'object'
      ? (docRaw.layers as Record<string, unknown>)
      : {};
  const baseLayers = defaultUnifiedCanvasLayers();
  const layers: UnifiedCanvasLayersVisible = {
    terrain: typeof layersIn.terrain === 'boolean' ? layersIn.terrain : baseLayers.terrain,
    roads: typeof layersIn.roads === 'boolean' ? layersIn.roads : baseLayers.roads,
    region: typeof layersIn.region === 'boolean' ? layersIn.region : baseLayers.region,
    city: typeof layersIn.city === 'boolean' ? layersIn.city : baseLayers.city,
    interior: typeof layersIn.interior === 'boolean' ? layersIn.interior : baseLayers.interior,
    drawings: typeof layersIn.drawings === 'boolean' ? layersIn.drawings : baseLayers.drawings,
    objects: typeof layersIn.objects === 'boolean' ? layersIn.objects : baseLayers.objects,
    grid: typeof layersIn.grid === 'boolean' ? layersIn.grid : baseLayers.grid,
  };

  const layerLocksMut: Partial<Record<UnifiedCanvasLayerId, boolean>> = {};
  if (docRaw.layerLocks != null && typeof docRaw.layerLocks === 'object') {
    const rawLocks = docRaw.layerLocks as Record<string, unknown>;
    for (const key of Object.keys(layers) as UnifiedCanvasLayerId[]) {
      if (rawLocks[key] === true) layerLocksMut[key] = true;
    }
  }
  const layerLocks: UnifiedCanvasLayerLocks = layerLocksMut;

  let floors: UnifiedCanvasFloorDef[] | undefined;
  if (docRaw.floors !== undefined) {
    if (!Array.isArray(docRaw.floors)) return null;
    floors = [];
    const seenLevels = new Set<number>();
    for (const f of docRaw.floors) {
      if (!f || typeof f !== 'object') return null;
      const row = f as Record<string, unknown>;
      const level = parseFloorLevel(row.level);
      if (level === undefined || typeof row.label !== 'string') return null;
      if (seenLevels.has(level)) continue;
      seenLevels.add(level);
      floors.push({
        level,
        label: row.label.trim() || (level === 0 ? 'Erdgeschoss (EG)' : `${level}. Stock`),
        ...(isFiniteNum(row.height) && row.height > 0 ? { height: row.height } : {}),
        ...(row.secret === true ? { secret: true } : {}),
      });
    }
    floors.sort((a, b) => a.level - b.level);
  }

  const strokes: UnifiedCanvasStroke[] = [];
  for (const s of docRaw.strokes) {
    if (!s || typeof s !== 'object') return null;
    const row = s as Record<string, unknown>;
    if (typeof row.id !== 'string' || !MATERIALS.has(String(row.material))) return null;
    if (!isFiniteNum(row.width)) return null;
    const points = parsePoints(row.points);
    if (!points) return null;
    const floorLevel = parseFloorLevel(row.floorLevel);
    strokes.push({
      id: row.id,
      material: row.material as UnifiedCanvasMaterial,
      width: row.width,
      points,
      ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
      ...(row.secret === true ? { secret: true } : {}),
    });
  }

  const objects: UnifiedCanvasObject[] = [];
  for (const o of docRaw.objects) {
    if (!o || typeof o !== 'object') return null;
    const row = o as Record<string, unknown>;
    if (typeof row.id !== 'string' || !STAMPS.has(String(row.type))) return null;
    if (!isFiniteNum(row.x) || !isFiniteNum(row.y) || !isFiniteNum(row.size)) return null;
    const floorLevel = parseFloorLevel(row.floorLevel);
    objects.push({
      id: row.id,
      type: row.type as UnifiedCanvasStampType,
      x: row.x,
      y: row.y,
      size: row.size,
      angle: isFiniteNum(row.angle) ? row.angle : 0,
      ...(isFiniteNum(row.z) ? { z: row.z } : {}),
      ...(isFiniteNum(row.height) && row.height > 0 ? { height: row.height } : {}),
      ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
      ...(typeof row.buildingId === 'string' && row.buildingId.length > 0
        ? { buildingId: row.buildingId }
        : {}),
      ...(row.secret === true ? { secret: true } : {}),
    });
  }

  const rooms: UnifiedCanvasRoom[] = [];
  for (const r of docRaw.rooms) {
    if (!r || typeof r !== 'object') return null;
    const row = r as Record<string, unknown>;
    if (typeof row.id !== 'string' || !MATERIALS.has(String(row.material))) return null;
    const floorLevel = parseFloorLevel(row.floorLevel);
    let points: readonly (readonly [number, number])[] | undefined;
    if (row.points !== undefined) {
      const rawPts = parsePoints(row.points);
      if (!rawPts) return null;
      const sanitized = sanitizePolygonPoints(rawPts);
      if (!sanitized) return null;
      points = sanitized;
    }
    if (points) {
      const box = bboxFromPoints(points);
      if (!box) return null;
      rooms.push({
        id: row.id,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        material: row.material as UnifiedCanvasMaterial,
        points,
        ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
        ...(typeof row.buildingId === 'string' && row.buildingId.length > 0
          ? { buildingId: row.buildingId }
          : {}),
        ...(row.secret === true ? { secret: true } : {}),
      });
      continue;
    }
    if (![row.x, row.y, row.w, row.h].every(isFiniteNum)) return null;
    rooms.push({
      id: row.id,
      x: row.x as number,
      y: row.y as number,
      w: row.w as number,
      h: row.h as number,
      material: row.material as UnifiedCanvasMaterial,
      ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
      ...(typeof row.buildingId === 'string' && row.buildingId.length > 0
        ? { buildingId: row.buildingId }
        : {}),
      ...(row.secret === true ? { secret: true } : {}),
    });
  }

  const walls: UnifiedCanvasWall[] = [];
  for (const w of docRaw.walls) {
    if (!w || typeof w !== 'object') return null;
    const row = w as Record<string, unknown>;
    if (typeof row.id !== 'string') return null;
    if (![row.x1, row.y1, row.x2, row.y2, row.width].every(isFiniteNum)) return null;
    const floorLevel = parseFloorLevel(row.floorLevel);
    walls.push({
      id: row.id,
      x1: row.x1 as number,
      y1: row.y1 as number,
      x2: row.x2 as number,
      y2: row.y2 as number,
      width: row.width as number,
      ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
      ...(isFiniteNum(row.height) && row.height > 0 ? { height: row.height } : {}),
      ...(row.secret === true ? { secret: true } : {}),
    });
  }

  const wallIds = new Set(walls.map((w) => w.id));
  const doors: UnifiedCanvasDoor[] = [];
  if (docRaw.doors !== undefined) {
    if (!Array.isArray(docRaw.doors)) return null;
    for (const d of docRaw.doors) {
      if (!d || typeof d !== 'object') return null;
      const row = d as Record<string, unknown>;
      if (typeof row.id !== 'string' || typeof row.wallId !== 'string') return null;
      if (!wallIds.has(row.wallId)) return null;
      if (![row.t, row.width].every(isFiniteNum)) return null;
      const t = row.t as number;
      const width = row.width as number;
      if (!(t >= 0 && t <= 1) || !(width > 0)) return null;
      const floorLevel = parseFloorLevel(row.floorLevel);
      const openingKind =
        typeof row.openingKind === 'string' && OPENING_KINDS.has(row.openingKind)
          ? (row.openingKind as UnifiedCanvasOpeningKind)
          : undefined;
      doors.push({
        id: row.id,
        wallId: row.wallId,
        t,
        width,
        ...(floorLevel !== undefined && floorLevel !== 0 ? { floorLevel } : {}),
        ...(openingKind && openingKind !== 'door' ? { openingKind } : {}),
        ...(row.secret === true ? { secret: true } : {}),
      });
    }
  }

  const heightfield =
    docRaw.heightfield == null ? null : parseAtlasHeightfield(docRaw.heightfield);
  /* Invalid heightfield is dropped (legacy-compatible) without failing the whole doc. */

  return {
    format: UNIFIED_CANVAS_FORMAT,
    layers,
    layerLocks,
    ...(floors ? { floors } : {}),
    strokes,
    objects,
    rooms,
    walls,
    doors,
    ...(heightfield ? { heightfield } : {}),
    demoSeed: docRaw.demoSeed === false ? false : true,
  };
}

export function serializeUnifiedCanvasDoc(doc: UnifiedCanvasDoc): UnifiedCanvasDoc {
  return {
    format: UNIFIED_CANVAS_FORMAT,
    layers: { ...doc.layers },
    layerLocks: { ...(doc.layerLocks ?? {}) },
    ...(doc.floors && doc.floors.length > 0
      ? {
          floors: doc.floors.map((f) => ({
            level: f.level,
            label: f.label,
            ...(typeof f.height === 'number' && Number.isFinite(f.height) && f.height > 0
              ? { height: f.height }
              : {}),
            ...(f.secret === true ? { secret: true } : {}),
          })),
        }
      : {}),
    strokes: doc.strokes.map((s) => ({
      id: s.id,
      material: s.material,
      width: s.width,
      points: s.points.map((p) => [p[0], p[1]] as const),
      ...(typeof s.floorLevel === 'number' && Number.isFinite(s.floorLevel) && s.floorLevel !== 0
        ? { floorLevel: Math.round(s.floorLevel) }
        : {}),
      ...(s.secret === true ? { secret: true } : {}),
    })),
    objects: doc.objects.map((o) => ({
      id: o.id,
      type: o.type,
      x: o.x,
      y: o.y,
      size: o.size,
      angle: o.angle ?? 0,
      ...(typeof o.z === 'number' && Number.isFinite(o.z) ? { z: o.z } : {}),
      ...(typeof o.height === 'number' && Number.isFinite(o.height) && o.height > 0
        ? { height: o.height }
        : {}),
      ...(typeof o.floorLevel === 'number' && Number.isFinite(o.floorLevel) && o.floorLevel !== 0
        ? { floorLevel: Math.round(o.floorLevel) }
        : {}),
      ...(typeof o.buildingId === 'string' && o.buildingId.length > 0
        ? { buildingId: o.buildingId }
        : {}),
      ...(o.secret === true ? { secret: true } : {}),
    })),
    rooms: doc.rooms.map((r) => ({
      id: r.id,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      material: r.material,
      ...(r.points && r.points.length >= 3
        ? { points: r.points.map((p) => [p[0], p[1]] as const) }
        : {}),
      ...(typeof r.floorLevel === 'number' && Number.isFinite(r.floorLevel) && r.floorLevel !== 0
        ? { floorLevel: Math.round(r.floorLevel) }
        : {}),
      ...(typeof r.buildingId === 'string' && r.buildingId.length > 0
        ? { buildingId: r.buildingId }
        : {}),
      ...(r.secret === true ? { secret: true } : {}),
    })),
    walls: doc.walls.map((w) => ({
      id: w.id,
      x1: w.x1,
      y1: w.y1,
      x2: w.x2,
      y2: w.y2,
      width: w.width,
      ...(typeof w.floorLevel === 'number' && Number.isFinite(w.floorLevel) && w.floorLevel !== 0
        ? { floorLevel: Math.round(w.floorLevel) }
        : {}),
      ...(typeof w.height === 'number' && Number.isFinite(w.height) && w.height > 0
        ? { height: w.height }
        : {}),
      ...(w.secret === true ? { secret: true } : {}),
    })),
    doors: (doc.doors ?? []).map((d) => ({
      id: d.id,
      wallId: d.wallId,
      t: d.t,
      width: d.width,
      ...(typeof d.floorLevel === 'number' && Number.isFinite(d.floorLevel) && d.floorLevel !== 0
        ? { floorLevel: Math.round(d.floorLevel) }
        : {}),
      ...(d.openingKind && d.openingKind !== 'door' ? { openingKind: d.openingKind } : {}),
      ...(d.secret === true ? { secret: true } : {}),
    })),
    ...(doc.heightfield
      ? { heightfield: serializeAtlasHeightfield(doc.heightfield) }
      : {}),
    demoSeed: doc.demoSeed !== false,
  };
}

/** Point along a wall at parametric t ∈ [0,1]. */
export function wallPointAt(wall: UnifiedCanvasWall, t: number): readonly [number, number] {
  const u = Math.min(1, Math.max(0, t));
  return [wall.x1 + (wall.x2 - wall.x1) * u, wall.y1 + (wall.y2 - wall.y1) * u];
}

/** Rotate room geometry around its bbox center (ATL2-C02). Preserves polygon vertices. */
export function rotateRoomRect(
  room: UnifiedCanvasRoom,
  angleRad: number,
): UnifiedCanvasRoom {
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const rotatePt = (x: number, y: number): [number, number] => {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  };
  let corners: [number, number][];
  if (room.points && room.points.length >= 3) {
    corners = room.points.map((p) => rotatePt(p[0], p[1]));
  } else {
    const hw = room.w / 2;
    const hh = room.h / 2;
    corners = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([dx, dy]) => [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]);
  }
  const box = bboxFromPoints(corners);
  if (!box) return room;
  return {
    ...room,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    points: corners,
  };
}

/** Drop doors whose wallId is not in walls (3D erase / sync safety). */
export function pruneOrphanDoors(doc: UnifiedCanvasDoc): UnifiedCanvasDoc {
  const doors = doc.doors ?? [];
  if (doors.length === 0) return doc.doors ? doc : { ...doc, doors: [] };
  const wallIds = new Set(doc.walls.map((w) => w.id));
  const next = doors.filter((d) => wallIds.has(d.wallId));
  if (next.length === doors.length) return doc;
  return { ...doc, doors: next };
}

/** Build a room from a closed polygon (≥3). BBox is derived. Does not reject self-intersections. */
export function roomFromPolygon(
  id: string,
  material: UnifiedCanvasMaterial,
  points: readonly (readonly [number, number])[],
): UnifiedCanvasRoom | null {
  const sanitized = sanitizePolygonPoints(points);
  if (!sanitized) return null;
  const box = bboxFromPoints(sanitized);
  if (!box) return null;
  return {
    id,
    material,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    points: sanitized,
  };
}

/**
 * Build a polygon room only when geometry is valid (ATL2-C01).
 * Rejects self-intersecting / degenerate rings; caller shows DE reason.
 */
export function roomFromValidatedPolygon(
  id: string,
  material: UnifiedCanvasMaterial,
  points: readonly (readonly [number, number])[],
):
  | { readonly ok: true; readonly room: UnifiedCanvasRoom }
  | { readonly ok: false; readonly reason: 'too_few' | 'degenerate' | 'self_intersecting' } {
  const validated = validateClosedPolygon(points);
  if (validated.ok === false) {
    return { ok: false, reason: validated.reason };
  }
  const box = bboxFromPoints(validated.points);
  if (!box) return { ok: false, reason: 'degenerate' };
  return {
    ok: true,
    room: {
      id,
      material,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      points: validated.points,
    },
  };
}

export function unifiedCanvasDocByteLength(doc: UnifiedCanvasDoc): number {
  return new TextEncoder().encode(JSON.stringify(serializeUnifiedCanvasDoc(doc))).length;
}

export function assertUnifiedCanvasDocSize(doc: UnifiedCanvasDoc): void {
  const n = unifiedCanvasDocByteLength(doc);
  if (n > UNIFIED_CANVAS_MAX_BYTES) {
    throw new Error(
      `Atlas-Zeichnung zu groß (${Math.round(n / 1024)} KB). Bitte Details reduzieren (max. ${Math.round(UNIFIED_CANVAS_MAX_BYTES / 1024)} KB).`,
    );
  }
}

export function mergeUnifiedCanvasIntoGeneratorMeta(
  existing: Readonly<Record<string, unknown>>,
  doc: UnifiedCanvasDoc,
): Record<string, unknown> {
  assertUnifiedCanvasDocSize(doc);
  return {
    ...existing,
    engine: existing.engine ?? 'unified_canvas',
    [UNIFIED_CANVAS_META_KEY]: serializeUnifiedCanvasDoc(doc),
  };
}

export function extractUnifiedCanvasFromGeneratorMeta(
  meta: Readonly<Record<string, unknown>> | null | undefined,
): UnifiedCanvasDoc | null {
  if (!meta) return null;
  return parseUnifiedCanvasDoc(meta);
}
