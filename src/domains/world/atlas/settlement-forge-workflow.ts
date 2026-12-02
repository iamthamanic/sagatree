/**
 * settlement-forge-workflow — #1314 preview / commit / selective reforge helpers for settlements.
 * Location: src/domains/world/atlas/settlement-forge-workflow.ts
 *
 * Pure domain: tracks generator metadata in `generator_meta.settlement`, detects manually edited
 * generated entities (or explicit lockedIds), strips only unprotected generator features during
 * selective reforge, and preserves 100% of user-authored streets/rooms/buildings/props.
 */

import type { SettlementBiomeKind, SettlementGenerateResult, SettlementProfileId } from './settlement-generator';
import type {
  UnifiedCanvasDoc,
  UnifiedCanvasObject,
  UnifiedCanvasRoom,
  UnifiedCanvasStroke,
} from './unified-canvas-doc';

export const SETTLEMENT_META_KEY = 'settlement' as const;

const SETTLE_ID_RE = /^(settle-(?:street|water|parcel|bldg|prop|veg)-|v\.)/;

export function isSettlementGeneratedFeatureId(id: string): boolean {
  return SETTLE_ID_RE.test(id);
}

export type SettlementGeneratorMeta = {
  readonly version: string;
  readonly seed: number;
  readonly profile: SettlementProfileId;
  readonly biome?: SettlementBiomeKind;
  readonly population?: number;
  readonly fingerprint: string;
  readonly confirmed: boolean;
  readonly manualDirty?: boolean;
  readonly lockedIds?: readonly string[];
  readonly generatedIds?: readonly string[];
  readonly updatedAtIso?: string;
};

export function extractSettlementGeneratorMeta(
  meta: Readonly<Record<string, unknown>> | null | undefined,
): SettlementGeneratorMeta | null {
  if (!meta) return null;
  const raw = meta[SETTLEMENT_META_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  if (
    typeof row.version !== 'string' ||
    typeof row.seed !== 'number' ||
    !Number.isFinite(row.seed) ||
    typeof row.profile !== 'string' ||
    typeof row.fingerprint !== 'string'
  ) {
    return null;
  }
  const lockedIds = Array.isArray(row.lockedIds)
    ? row.lockedIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  const generatedIds = Array.isArray(row.generatedIds)
    ? row.generatedIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  return {
    version: row.version,
    seed: row.seed,
    profile: row.profile as SettlementProfileId,
    ...(typeof row.biome === 'string' ? { biome: row.biome as SettlementBiomeKind } : {}),
    ...(typeof row.population === 'number' && Number.isFinite(row.population)
      ? { population: row.population }
      : {}),
    fingerprint: row.fingerprint,
    confirmed: row.confirmed === true,
    ...(row.manualDirty === true ? { manualDirty: true } : {}),
    ...(lockedIds && lockedIds.length > 0 ? { lockedIds } : {}),
    ...(generatedIds && generatedIds.length > 0 ? { generatedIds } : {}),
    ...(typeof row.updatedAtIso === 'string' ? { updatedAtIso: row.updatedAtIso } : {}),
  };
}

export function buildSettlementGeneratorMeta(
  result: SettlementGenerateResult,
  confirmed: boolean,
  options?: {
    readonly biome?: SettlementBiomeKind;
    readonly population?: number;
    readonly manualDirty?: boolean;
    readonly lockedIds?: readonly string[];
    readonly generatedIds?: readonly string[];
  },
): SettlementGeneratorMeta {
  const defaultGeneratedIds = Array.from(
    new Set([
      ...result.rooms.map((r) => r.id),
      ...result.strokes.map((s) => s.id),
      ...result.objects.map((o) => o.id),
    ]),
  ).sort();
  const generatedIds = options?.generatedIds ? [...new Set(options.generatedIds)].sort() : defaultGeneratedIds;
  return {
    version: result.version,
    seed: result.seed,
    profile: result.profile,
    ...(options?.biome ? { biome: options.biome } : {}),
    ...(options?.population !== undefined ? { population: options.population } : {}),
    fingerprint: result.fingerprint,
    confirmed,
    ...(options?.manualDirty ? { manualDirty: true } : {}),
    ...(options?.lockedIds && options.lockedIds.length > 0
      ? { lockedIds: [...options.lockedIds] }
      : {}),
    ...(generatedIds.length > 0 ? { generatedIds } : {}),
    updatedAtIso: new Date().toISOString(),
  };
}

export function mergeSettlementMetaIntoGeneratorMeta(
  existing: Readonly<Record<string, unknown>>,
  settlementMeta: SettlementGeneratorMeta,
): Record<string, unknown> {
  return {
    ...existing,
    [SETTLEMENT_META_KEY]: settlementMeta,
  };
}

export function settlementNeedsReforgeConfirm(
  meta: SettlementGeneratorMeta | null | undefined,
): boolean {
  return Boolean(meta && (meta.confirmed || meta.manualDirty));
}

function sameNum(a: number | undefined, b: number | undefined): boolean {
  return Math.abs((a ?? 0) - (b ?? 0)) < 0.05;
}

function objectDiffers(a: UnifiedCanvasObject, b: UnifiedCanvasObject): boolean {
  return (
    a.type !== b.type ||
    !sameNum(a.x, b.x) ||
    !sameNum(a.y, b.y) ||
    !sameNum(a.z, b.z) ||
    !sameNum(a.size, b.size) ||
    !sameNum(a.angle, b.angle) ||
    !sameNum(a.height, b.height) ||
    (a.secret === true) !== (b.secret === true)
  );
}

function roomDiffers(a: UnifiedCanvasRoom, b: UnifiedCanvasRoom): boolean {
  return (
    a.material !== b.material ||
    !sameNum(a.x, b.x) ||
    !sameNum(a.y, b.y) ||
    !sameNum(a.w, b.w) ||
    !sameNum(a.h, b.h) ||
    (a.points?.length ?? 0) !== (b.points?.length ?? 0) ||
    (a.secret === true) !== (b.secret === true)
  );
}

function strokeDiffers(a: UnifiedCanvasStroke, b: UnifiedCanvasStroke): boolean {
  if (a.material !== b.material || !sameNum(a.width, b.width)) return true;
  if (a.points.length !== b.points.length) return true;
  for (let i = 0; i < a.points.length; i += 1) {
    if (!sameNum(a.points[i]![0], b.points[i]![0]) || !sameNum(a.points[i]![1], b.points[i]![1])) {
      return true;
    }
  }
  return false;
}

/**
 * Compare current `doc` against its previously generated `baseline` result and optional
 * persisted `knownGeneratedIds` set, returning all generated IDs that were manually edited
 * or deleted by the GM so selective reforge protects them (without tombstoning slots that
 * were never present in the committed generation and only later became buildable via terrain edits).
 */
export function detectManuallyModifiedSettlementIds(
  currentDoc: UnifiedCanvasDoc,
  baseline: SettlementGenerateResult | null | undefined,
  knownGeneratedIds?: ReadonlySet<string> | null,
): ReadonlySet<string> {
  if (!baseline && !knownGeneratedIds) return new Set();
  const modified = new Set<string>();

  const currentObjectIds = new Set<string>();
  const baseObjects = new Map((baseline?.objects ?? []).map((o) => [o.id, o] as const));
  for (const obj of currentDoc.objects) {
    currentObjectIds.add(obj.id);
    const prev = baseObjects.get(obj.id);
    if (prev && objectDiffers(obj, prev)) modified.add(obj.id);
  }

  const currentRoomIds = new Set<string>();
  const baseRooms = new Map((baseline?.rooms ?? []).map((r) => [r.id, r] as const));
  for (const room of currentDoc.rooms) {
    currentRoomIds.add(room.id);
    const prev = baseRooms.get(room.id);
    if (prev && roomDiffers(room, prev)) modified.add(room.id);
  }

  const currentStrokeIds = new Set<string>();
  const baseStrokes = new Map((baseline?.strokes ?? []).map((s) => [s.id, s] as const));
  for (const stroke of currentDoc.strokes) {
    currentStrokeIds.add(stroke.id);
    const prev = baseStrokes.get(stroke.id);
    if (prev && strokeDiffers(stroke, prev)) modified.add(stroke.id);
  }

  if (knownGeneratedIds) {
    for (const id of knownGeneratedIds) {
      if (!currentObjectIds.has(id) && !currentRoomIds.has(id) && !currentStrokeIds.has(id)) {
        modified.add(id);
      }
    }
  } else if (baseline) {
    for (const baseObj of baseline.objects) {
      if (!currentObjectIds.has(baseObj.id)) modified.add(baseObj.id);
    }
    for (const baseRoom of baseline.rooms) {
      if (!currentRoomIds.has(baseRoom.id)) modified.add(baseRoom.id);
    }
    for (const baseStroke of baseline.strokes) {
      if (!currentStrokeIds.has(baseStroke.id)) modified.add(baseStroke.id);
    }
  }

  return modified;
}

/** Remove prior generated settlement features unless their ID is protected. */
export function stripSettlementGeneratedFeatures(
  doc: UnifiedCanvasDoc,
  protectedIds?: ReadonlySet<string>,
): UnifiedCanvasDoc {
  const keepItem = (id: string): boolean =>
    !isSettlementGeneratedFeatureId(id) || Boolean(protectedIds?.has(id));
  return {
    ...doc,
    rooms: doc.rooms.filter((r) => keepItem(r.id)),
    strokes: doc.strokes.filter((s) => keepItem(s.id)),
    objects: doc.objects.filter((o) => keepItem(o.id)),
  };
}

/**
 * Display-only preview merge: replaces unprotected generated features with the candidate
 * settlement proposal while preserving user features and protected edits.
 */
export function mergeSettlementPreviewIntoDoc(
  doc: UnifiedCanvasDoc,
  result: SettlementGenerateResult,
  options?: {
    readonly baseline?: SettlementGenerateResult | null;
    readonly protectedIds?: ReadonlySet<string>;
    readonly knownGeneratedIds?: ReadonlySet<string> | null;
  },
): UnifiedCanvasDoc {
  return commitSettlementToDoc(doc, result, {
    replaceGenerated: true,
    baseline: options?.baseline,
    protectedIds: options?.protectedIds,
    knownGeneratedIds: options?.knownGeneratedIds,
  }).doc;
}

export type SettlementCommitOutcome = {
  readonly doc: UnifiedCanvasDoc;
  readonly preservedIds: readonly string[];
  readonly replacedCount: number;
  readonly addedCount: number;
};

/**
 * Commit or selectively reforge generated settlement features into `doc`.
 * Protects:
 *  1) Any ID not matching settlement-generated prefixes (all user-authored drawings/rooms/stamps)
 *  2) Any ID explicitly listed in `options.protectedIds`
 *  3) Any generated ID whose geometry/properties differ from `options.baseline` (or was manually deleted from `knownGeneratedIds`)
 */
export function commitSettlementToDoc(
  doc: UnifiedCanvasDoc,
  result: SettlementGenerateResult,
  options?: {
    readonly replaceGenerated?: boolean;
    readonly baseline?: SettlementGenerateResult | null;
    readonly protectedIds?: ReadonlySet<string>;
    readonly knownGeneratedIds?: ReadonlySet<string> | null;
  },
): SettlementCommitOutcome {
  const protectedSet = new Set<string>(options?.protectedIds ?? []);
  if (options?.baseline || options?.knownGeneratedIds) {
    for (const id of detectManuallyModifiedSettlementIds(
      doc,
      options?.baseline,
      options?.knownGeneratedIds,
    )) {
      protectedSet.add(id);
    }
  }

  const replace = options?.replaceGenerated !== false;
  const beforeCount = doc.rooms.length + doc.strokes.length + doc.objects.length;
  const base = replace ? stripSettlementGeneratedFeatures(doc, protectedSet) : doc;
  const afterStripCount = base.rooms.length + base.strokes.length + base.objects.length;
  const replacedCount = Math.max(0, beforeCount - afterStripCount);

  const existingRoomIds = new Set(base.rooms.map((r) => r.id));
  const existingStrokeIds = new Set(base.strokes.map((s) => s.id));
  const existingObjIds = new Set(base.objects.map((o) => o.id));

  const nextRooms = [
    ...base.rooms,
    ...result.rooms.filter((r) => !existingRoomIds.has(r.id) && !protectedSet.has(r.id)),
  ];
  const nextStrokes = [
    ...base.strokes,
    ...result.strokes.filter((s) => !existingStrokeIds.has(s.id) && !protectedSet.has(s.id)),
  ];
  const nextObjects = [
    ...base.objects,
    ...result.objects.filter((o) => !existingObjIds.has(o.id) && !protectedSet.has(o.id)),
  ];

  const addedCount =
    nextRooms.length -
    base.rooms.length +
    (nextStrokes.length - base.strokes.length) +
    (nextObjects.length - base.objects.length);

  return {
    doc: {
      ...base,
      demoSeed: false,
      rooms: nextRooms,
      strokes: nextStrokes,
      objects: nextObjects,
      ...(result.heightfield && !base.heightfield ? { heightfield: result.heightfield } : {}),
    },
    preservedIds: [...protectedSet].sort(),
    replacedCount,
    addedCount,
  };
}
