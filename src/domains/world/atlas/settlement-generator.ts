/**
 * settlement-generator — UA-SETTLE-GEN deterministic settlement exteriors.
 * Location: src/domains/world/atlas/settlement-generator.ts
 *
 * Layout → parcels → buildings from seed. Emits UnifiedCanvasDoc stamps/strokes/rooms
 * for existing Three/SWS (no second renderer, no ATL4-P01 UI, no 537 rollout).
 * First profile: Vlonvhel only. Pure domain — no React / Host / Three.
 */

import {
  ATLAS_HEIGHTFIELD_FORMAT,
  ATLAS_HEIGHTFIELD_VERSION,
  sampleHeightfield,
  type AtlasHeightfield,
} from './atlas-heightfield';
import {
  UNIFIED_CANVAS_FORMAT,
  defaultUnifiedCanvasLayers,
  type UnifiedCanvasDoc,
  type UnifiedCanvasMaterial,
  type UnifiedCanvasObject,
  type UnifiedCanvasRoom,
  type UnifiedCanvasStampType,
  type UnifiedCanvasStroke,
} from './unified-canvas-doc';

/** Bumped when seeded layout semantics change. */
export const SETTLEMENT_GENERATOR_VERSION = 'sagatree-settle-gen-v1' as const;

/** Canonical Vlonvhel seed (matches AUENWELT place seedKey hash path). */
export const VLONVHEL_SETTLEMENT_SEED_KEY = 'auenwelt.v1.place.burg.16' as const;

/** Indoor Herberge demo footprint — must stay fixed for building/room anchors. */
export const VLONVHEL_HERBERGE_ANCHOR = { x: 328, y: 528 } as const;

export type SettlementProfileId =
  | 'vlonvhel'
  | 'hamlet'
  | 'village'
  | 'town'
  | 'city'
  | 'port'
  | 'fortress';

export type SettlementBiomeKind =
  | 'temperate'
  | 'coastal'
  | 'mountain'
  | 'forest'
  | 'arid'
  | 'swamp';

export type SettlementBounds = {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
};

export const SETTLEMENT_PROFILE_IDS: readonly SettlementProfileId[] = [
  'vlonvhel',
  'hamlet',
  'village',
  'town',
  'city',
  'port',
  'fortress',
] as const;

/**
 * Minimal prefab catalog (enabler lite for #1312): logical roles → existing stamp types.
 * Not a marketplace / GLTF pack — reuse haus/turm/props already rendered by Three/SWS.
 */
export type SettlementPrefabId =
  | 'building.inn'
  | 'building.hall'
  | 'building.market'
  | 'building.watch'
  | 'building.smith'
  | 'building.chapel'
  | 'building.mill'
  | 'building.cottage'
  | 'prop.crate'
  | 'prop.barrel'
  | 'prop.lamp'
  | 'veg.oak'
  | 'veg.pine'
  | 'veg.rock';

export type SettlementPrefabDef = {
  readonly id: SettlementPrefabId;
  readonly stamp: UnifiedCanvasStampType;
  readonly size: number;
  readonly height?: number;
  readonly role: 'building' | 'prop' | 'veg';
};

export const SETTLEMENT_PREFAB_CATALOG: readonly SettlementPrefabDef[] = [
  { id: 'building.inn', stamp: 'haus', size: 0.65, height: 2.4, role: 'building' },
  { id: 'building.hall', stamp: 'haus', size: 0.58, height: 2.1, role: 'building' },
  { id: 'building.market', stamp: 'haus', size: 0.52, height: 1.8, role: 'building' },
  { id: 'building.watch', stamp: 'turm', size: 0.48, height: 3.2, role: 'building' },
  { id: 'building.smith', stamp: 'haus', size: 0.45, height: 1.6, role: 'building' },
  { id: 'building.chapel', stamp: 'haus', size: 0.5, height: 2.0, role: 'building' },
  { id: 'building.mill', stamp: 'haus', size: 0.42, height: 1.7, role: 'building' },
  { id: 'building.cottage', stamp: 'haus', size: 0.38, height: 1.3, role: 'building' },
  { id: 'prop.crate', stamp: 'kiste', size: 0.26, role: 'prop' },
  { id: 'prop.barrel', stamp: 'fass', size: 0.24, role: 'prop' },
  { id: 'prop.lamp', stamp: 'lampe', size: 0.22, role: 'prop' },
  { id: 'veg.oak', stamp: 'baum', size: 0.5, role: 'veg' },
  { id: 'veg.pine', stamp: 'tanne', size: 0.45, role: 'veg' },
  { id: 'veg.rock', stamp: 'fels', size: 0.38, role: 'veg' },
] as const;

const PREFAB_BY_ID: ReadonlyMap<SettlementPrefabId, SettlementPrefabDef> = new Map(
  SETTLEMENT_PREFAB_CATALOG.map((p) => [p.id, p]),
);

export function settlementPrefabById(id: SettlementPrefabId): SettlementPrefabDef | null {
  return PREFAB_BY_ID.get(id) ?? null;
}

export type SettlementGenerateParams = {
  readonly seed: number;
  readonly profile: SettlementProfileId;
  /** When true (default for Vlonvhel), pin Herberge at VLONVHEL_HERBERGE_ANCHOR. */
  readonly preserveAnchors?: boolean;
  readonly includeHeightfield?: boolean;
  /** Optional burg population tier driving parcel/building density (#1314). */
  readonly population?: number;
  /** Optional biome driving ground materials and vegetation (#1314). */
  readonly biome?: SettlementBiomeKind;
  /** Optional localized bounds inside 0..1000 map frame (defaults to town core). */
  readonly bounds?: SettlementBounds;
  /** Optional target heightfield used to avoid water/steep slopes during placement. */
  readonly heightfield?: AtlasHeightfield | null;
};

export type SettlementInferInput = {
  readonly seedKey?: string;
  readonly population?: number;
  readonly isPort?: boolean;
  readonly isCapital?: boolean;
  readonly isCitadel?: boolean;
  readonly hasWalls?: boolean;
};

const ARCHETYPE_SET: ReadonlySet<string> = new Set(SETTLEMENT_PROFILE_IDS);
const BIOME_SET: ReadonlySet<string> = new Set([
  'temperate',
  'coastal',
  'mountain',
  'forest',
  'arid',
  'swamp',
]);

/** Determine an appropriate settlement archetype from Azgaar / WorldNode attributes (#1314). */
export function inferSettlementProfile(input: SettlementInferInput): SettlementProfileId {
  if (input.seedKey === VLONVHEL_SETTLEMENT_SEED_KEY) return 'vlonvhel';
  if (input.isCitadel || (input.hasWalls && (input.population ?? 0) < 2500)) return 'fortress';
  if (input.isPort) return 'port';
  const pop = Number.isFinite(input.population) ? Number(input.population) : 600;
  if (input.isCapital || pop >= 6000) return 'city';
  if (pop >= 1600) return 'town';
  if (pop >= 250) return 'village';
  return 'hamlet';
}

export type SettlementGenerateResult = {
  readonly valid: true;
  readonly version: typeof SETTLEMENT_GENERATOR_VERSION;
  readonly seed: number;
  readonly profile: SettlementProfileId;
  readonly rooms: readonly UnifiedCanvasRoom[];
  readonly strokes: readonly UnifiedCanvasStroke[];
  readonly objects: readonly UnifiedCanvasObject[];
  readonly heightfield: AtlasHeightfield | null;
  readonly fingerprint: string;
  readonly doc: UnifiedCanvasDoc;
  readonly meta: {
    readonly sourceTag: string;
    readonly buildingCount: number;
    readonly parcelCount: number;
    readonly streetCount: number;
    readonly herbergeId: string | null;
  };
};

function fnv1a(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Stable u32 seed from place seed key (Vlonvhel canonical). */
export function settlementSeedFromKey(seedKey: string): number {
  return fnv1a(`settle-gen|${SETTLEMENT_GENERATOR_VERSION}|${seedKey}`);
}

export const VLONVHEL_SETTLEMENT_SEED = settlementSeedFromKey(VLONVHEL_SETTLEMENT_SEED_KEY);

export function normalizeSettlementGenerateParams(
  params: SettlementGenerateParams,
): SettlementGenerateParams {
  const seedRaw = Number(params.seed);
  const seed = Number.isFinite(seedRaw) ? seedRaw >>> 0 : 0;
  const profile: SettlementProfileId = ARCHETYPE_SET.has(params.profile)
    ? params.profile
    : 'village';
  const popRaw = Number(params.population);
  const population =
    Number.isFinite(popRaw) && popRaw > 0
      ? Math.max(40, Math.min(80_000, Math.round(popRaw)))
      : undefined;
  const biome: SettlementBiomeKind =
    profile === 'vlonvhel'
      ? 'temperate'
      : params.biome && BIOME_SET.has(params.biome)
        ? params.biome
        : 'temperate';
  const b = params.bounds;
  let bounds: SettlementBounds | undefined;
  if (b && [b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite)) {
    const minX = round1(Math.max(40, Math.min(960, b.minX)));
    const minY = round1(Math.max(40, Math.min(960, b.minY)));
    const maxX = round1(Math.max(40, Math.min(960, b.maxX)));
    const maxY = round1(Math.max(40, Math.min(960, b.maxY)));
    if (maxX - minX >= 160 && maxY - minY >= 160) {
      bounds = { minX, minY, maxX, maxY };
    }
  }
  return {
    seed,
    profile,
    preserveAnchors: params.preserveAnchors !== false,
    includeHeightfield: params.includeHeightfield !== false,
    ...(population !== undefined ? { population } : {}),
    biome,
    ...(bounds ? { bounds } : {}),
    ...(params.heightfield ? { heightfield: params.heightfield } : {}),
  };
}

function placePrefab(
  idPrefix: string,
  prefabId: SettlementPrefabId,
  x: number,
  y: number,
  sizeScale = 1,
): UnifiedCanvasObject | null {
  const prefab = settlementPrefabById(prefabId);
  if (!prefab) return null;
  const obj: UnifiedCanvasObject = {
    id: idPrefix,
    type: prefab.stamp,
    x: round1(x),
    y: round1(y),
    size: round2(prefab.size * sizeScale),
    ...(prefab.height != null ? { height: round2(prefab.height * sizeScale) } : {}),
  };
  return obj;
}

type ParcelSpec = {
  readonly id: string;
  readonly material: UnifiedCanvasMaterial;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly building: SettlementPrefabId | null;
  readonly buildingId: string | null;
  /** Optional override for building center (Herberge anchor). */
  readonly buildingAt?: { readonly x: number; readonly y: number };
};

/**
 * Vlonvhel street skeleton: main spine + cross + lane, then parcels along edges.
 * Secondary cottage jitter is seed-driven; Herberge stays pinned when preserveAnchors.
 */
function generateVlonvhelLayout(
  seed: number,
  preserveAnchors: boolean,
): {
  rooms: UnifiedCanvasRoom[];
  strokes: UnifiedCanvasStroke[];
  objects: UnifiedCanvasObject[];
  herbergeId: string | null;
} {
  const rng = mulberry32(seed ^ 0xa11a5);

  // 1) Streets (layout) — fixed topology for capital continuity; slight seed bend on lane.
  const laneBend = round1(6 + rng() * 10);
  const strokes: UnifiedCanvasStroke[] = [
    {
      id: 'v.street-main',
      material: 'pflaster',
      width: 12,
      points: [
        [240, 500],
        [360, 500],
        [480, 480],
        [620, 460],
      ],
    },
    {
      id: 'v.street-cross',
      material: 'pflaster',
      width: 8,
      points: [
        [360, 420],
        [360, 500],
        [360, 580],
      ],
    },
    {
      id: 'v.street-lane',
      material: 'pflaster',
      width: 6,
      points: [
        [300, 450],
        [328, 500],
        [360, 540],
        [400, 560 + laneBend * 0.05],
      ],
    },
    {
      id: 'v.brook',
      material: 'wasser',
      width: 4,
      points: [
        [180, 620],
        [280, 600],
        [400, 610],
        [520, 590],
        [600, 560],
      ],
    },
  ];

  // 2) Parcels along streets (not random house clusters).
  const herbergeX = preserveAnchors ? VLONVHEL_HERBERGE_ANCHOR.x : 328 + (rng() - 0.5) * 8;
  const herbergeY = preserveAnchors ? VLONVHEL_HERBERGE_ANCHOR.y : 528 + (rng() - 0.5) * 8;

  const parcels: ParcelSpec[] = [
    {
      id: 'v.plaza',
      material: 'pflaster',
      x: 300,
      y: 420,
      w: 180,
      h: 140,
      building: 'building.market',
      buildingId: 'v.market',
      buildingAt: { x: 378, y: 488 },
    },
    {
      id: 'v.block-a',
      material: 'stein',
      x: 220,
      y: 380,
      w: 90,
      h: 80,
      building: 'building.smith',
      buildingId: 'v.smith',
      buildingAt: { x: 290, y: 460 },
    },
    {
      id: 'v.block-b',
      material: 'holz',
      x: 460,
      y: 400,
      w: 100,
      h: 90,
      building: 'building.hall',
      buildingId: 'v.hall',
      buildingAt: { x: 430, y: 450 },
    },
    {
      id: 'v.block-c',
      material: 'erde',
      x: 500,
      y: 520,
      w: 70,
      h: 60,
      building: 'building.cottage',
      buildingId: 'v.cottage-a',
      buildingAt: { x: 510 + (rng() - 0.5) * 6, y: 540 + (rng() - 0.5) * 4 },
    },
    {
      id: 'v.yard',
      material: 'gras',
      x: 180,
      y: 520,
      w: 80,
      h: 70,
      building: 'building.inn',
      buildingId: 'v.herberge',
      buildingAt: { x: herbergeX, y: herbergeY },
    },
    {
      id: 'v.orchard',
      material: 'gras',
      x: 560,
      y: 380,
      w: 90,
      h: 70,
      building: 'building.chapel',
      buildingId: 'v.chapel',
      buildingAt: { x: 490, y: 410 },
    },
    {
      id: 'v.dock-pad',
      material: 'holz',
      x: 160,
      y: 600,
      w: 70,
      h: 40,
      building: 'building.mill',
      buildingId: 'v.mill',
      buildingAt: { x: 190, y: 610 },
    },
    {
      id: 'v.green',
      material: 'gras',
      x: 400,
      y: 560,
      w: 100,
      h: 60,
      building: 'building.cottage',
      buildingId: 'v.cottage-c',
      buildingAt: { x: 470 + (rng() - 0.5) * 8, y: 560 + (rng() - 0.5) * 4 },
    },
  ];

  const rooms: UnifiedCanvasRoom[] = parcels.map((p) => ({
    id: p.id,
    material: p.material,
    x: p.x,
    y: p.y,
    w: p.w,
    h: p.h,
  }));

  // 3) Buildings on parcels + civic landmarks.
  const objects: UnifiedCanvasObject[] = [];
  let herbergeId: string | null = null;

  for (const parcel of parcels) {
    if (!parcel.building || !parcel.buildingId) continue;
    const at = parcel.buildingAt ?? {
      x: parcel.x + parcel.w * 0.5,
      y: parcel.y + parcel.h * 0.5,
    };
    const obj = placePrefab(parcel.buildingId, parcel.building, at.x, at.y);
    if (!obj) continue;
    objects.push(obj);
    if (parcel.buildingId === 'v.herberge') herbergeId = parcel.buildingId;
  }

  const watch = placePrefab('v.watch', 'building.watch', 452, 430);
  if (watch) objects.push(watch);

  // Seeded cottages along main street edges (still street-aligned, not random clusters).
  const cottageSlots: Array<{ id: string; x: number; y: number; scale: number }> = [
    { id: 'v.cottage-b', x: 250 + (rng() - 0.5) * 4, y: 560 + (rng() - 0.5) * 4, scale: 1 },
    { id: 'v.cottage-d', x: 540 + (rng() - 0.5) * 4, y: 470 + (rng() - 0.5) * 4, scale: 0.97 },
    { id: 'v.cottage-e', x: 210 + (rng() - 0.5) * 4, y: 430 + (rng() - 0.5) * 4, scale: 0.92 },
  ];
  for (const slot of cottageSlots) {
    const obj = placePrefab(slot.id, 'building.cottage', slot.x, slot.y, slot.scale);
    if (obj) objects.push(obj);
  }

  // Suggestive props / veg (regenerable atmospheric tier).
  const veg: Array<{ id: string; prefab: SettlementPrefabId; x: number; y: number; s: number }> = [
    { id: 'v.oak-a', prefab: 'veg.oak', x: 280, y: 460, s: 1.1 },
    { id: 'v.oak-b', prefab: 'veg.oak', x: 500, y: 520, s: 1 },
    { id: 'v.oak-c', prefab: 'veg.oak', x: 200, y: 480, s: 0.96 },
    { id: 'v.oak-d', prefab: 'veg.oak', x: 420, y: 580, s: 0.92 },
    { id: 'v.oak-e', prefab: 'veg.oak', x: 580, y: 420, s: 1 },
    { id: 'v.pine-a', prefab: 'veg.pine', x: 250, y: 540, s: 1.07 },
    { id: 'v.pine-b', prefab: 'veg.pine', x: 540, y: 400, s: 1 },
    { id: 'v.pine-c', prefab: 'veg.pine', x: 600, y: 500, s: 0.98 },
    { id: 'v.pine-d', prefab: 'veg.pine', x: 170, y: 540, s: 0.93 },
    { id: 'v.rock', prefab: 'veg.rock', x: 430, y: 540, s: 1.05 },
    { id: 'v.rock-b', prefab: 'veg.rock', x: 560, y: 560, s: 0.92 },
  ];
  for (const v of veg) {
    const obj = placePrefab(v.id, v.prefab, v.x + (rng() - 0.5) * 2, v.y + (rng() - 0.5) * 2, v.s);
    if (obj) objects.push(obj);
  }

  const props: Array<{ id: string; prefab: SettlementPrefabId; x: number; y: number; s: number }> = [
    { id: 'v.crate', prefab: 'prop.crate', x: 350, y: 505, s: 1.08 },
    { id: 'v.crate-b', prefab: 'prop.crate', x: 365, y: 498, s: 0.92 },
    { id: 'v.barrel', prefab: 'prop.barrel', x: 340, y: 515, s: 1.08 },
    { id: 'v.barrel-b', prefab: 'prop.barrel', x: 355, y: 520, s: 1 },
    { id: 'v.barrel-c', prefab: 'prop.barrel', x: 300, y: 510, s: 0.92 },
    { id: 'v.lamp-a', prefab: 'prop.lamp', x: 360, y: 480, s: 1 },
    { id: 'v.lamp-b', prefab: 'prop.lamp', x: 420, y: 500, s: 1 },
    { id: 'v.stall-crate', prefab: 'prop.crate', x: 390, y: 470, s: 1.15 },
  ];
  for (const p of props) {
    const obj = placePrefab(p.id, p.prefab, p.x, p.y, p.s);
    if (obj) objects.push(obj);
  }

  return { rooms, strokes, objects, herbergeId };
}

function buildVlonvhelHeightfield(): AtlasHeightfield {
  const hfCols = 41;
  const hfRows = 33;
  const cellSize = 20;
  const originX = 100;
  const originZ = 180;
  const hills = [
    { x: 360, z: 300, radius: 110, peak: 22 },
    { x: 490, z: 285, radius: 90, peak: 18 },
    { x: 650, z: 520, radius: 80, peak: 14 },
    { x: 210, z: 650, radius: 80, peak: 11 },
  ];
  const heights: number[] = [];
  for (let row = 0; row < hfRows; row += 1) {
    for (let col = 0; col < hfCols; col += 1) {
      const x = originX + col * cellSize;
      const z = originZ + row * cellSize;
      let h = -3.2;
      for (const hill of hills) {
        const d2 = ((x - hill.x) ** 2 + (z - hill.z) ** 2) / hill.radius ** 2;
        const s = Math.max(0, 1 - d2);
        h = Math.max(h, -3.2 + (hill.peak + 3.2) * s * s);
      }
      if (x >= 220 && x <= 560 && z >= 380 && z <= 560) {
        h = Math.min(h, -0.8);
      }
      heights.push(round1(h));
    }
  }
  return {
    format: ATLAS_HEIGHTFIELD_FORMAT,
    version: ATLAS_HEIGHTFIELD_VERSION,
    assetRef: { kind: 'inline', version: 1 },
    originX,
    originZ,
    cellSize,
    cols: hfCols,
    rows: hfRows,
    heights,
    waterLevel: -3,
  };
}

export function fingerprintSettlementLayout(result: {
  readonly seed: number;
  readonly profile: SettlementProfileId;
  readonly rooms: readonly UnifiedCanvasRoom[];
  readonly strokes: readonly UnifiedCanvasStroke[];
  readonly objects: readonly UnifiedCanvasObject[];
}): string {
  const parts = [
    SETTLEMENT_GENERATOR_VERSION,
    String(result.seed),
    result.profile,
    `r:${result.rooms.length}`,
    `s:${result.strokes.length}`,
    `o:${result.objects.length}`,
    ...result.rooms.map((r) => `${r.id}@${r.x},${r.y},${r.w},${r.h}`),
    ...result.strokes.map((s) => `${s.id}#${s.points.length}`),
    ...result.objects
      .filter((o) => o.type === 'haus' || o.type === 'turm')
      .map((o) => `${o.id}:${o.type}@${o.x},${o.y}`),
  ];
  return fnv1a(parts.join('|')).toString(16).padStart(8, '0');
}

/**
 * Procedural settlement archetype generator (#1314) for hamlet/village/town/city/port/fortress.
 * Pipeline: Town Bounds -> Coherent Street Network -> Non-Overlapping Parcels -> Buildings -> Props/Veg.
 */
function generateArchetypeSettlementLayout(params: SettlementGenerateParams): {
  rooms: UnifiedCanvasRoom[];
  strokes: UnifiedCanvasStroke[];
  objects: UnifiedCanvasObject[];
  herbergeId: string | null;
} {
  const bounds: SettlementBounds = params.bounds ?? { minX: 200, minY: 220, maxX: 780, maxY: 760 };
  const cx = round1((bounds.minX + bounds.maxX) * 0.5);
  const cy = round1((bounds.minY + bounds.maxY) * 0.5);
  const halfW = Math.min(260, (bounds.maxX - bounds.minX) * 0.44);
  const halfH = Math.min(240, (bounds.maxY - bounds.minY) * 0.44);
  const biome = params.biome ?? 'temperate';
  const rng = mulberry32(params.seed ^ fnv1a(`archetype:${params.profile}:${biome}`));
  const hf = params.heightfield ?? null;

  const isBuildablePoint = (x: number, y: number): boolean => {
    if (!hf) return true;
    const h = sampleHeightfield(hf, x, y);
    if (h < hf.waterLevel + 0.15) return false;
    const eps = Math.max(4, hf.cellSize * 0.5);
    const slope =
      Math.max(
        Math.abs(sampleHeightfield(hf, x + eps, y) - sampleHeightfield(hf, x - eps, y)),
        Math.abs(sampleHeightfield(hf, x, y + eps) - sampleHeightfield(hf, x, y - eps)),
      ) /
      (eps * 2);
    return slope < 0.75;
  };

  const baseStreetMat: UnifiedCanvasMaterial =
    biome === 'swamp'
      ? 'holz'
      : biome === 'arid'
        ? 'sand'
        : biome === 'mountain'
          ? 'stein'
          : biome === 'coastal'
            ? params.profile === 'hamlet' || params.profile === 'village'
              ? 'sand'
              : 'pflaster'
            : params.profile === 'hamlet' || params.profile === 'village'
              ? 'erde'
              : 'pflaster';
  const plazaMat: UnifiedCanvasMaterial =
    biome === 'swamp'
      ? 'holz'
      : biome === 'arid'
        ? 'sand'
        : biome === 'mountain'
          ? 'stein'
          : params.profile === 'port'
            ? 'holz'
            : params.profile === 'hamlet'
              ? biome === 'coastal'
                ? 'sand'
                : 'erde'
              : 'pflaster';

  const bendA = round1((rng() - 0.5) * 28);
  const bendB = round1((rng() - 0.5) * 24);
  const strokes: UnifiedCanvasStroke[] = [
    {
      id: 'settle-street-main',
      material: baseStreetMat,
      width: params.profile === 'city' || params.profile === 'fortress' ? 14 : 10,
      points: [
        [round1(cx - halfW), round1(cy + bendA * 0.4)],
        [round1(cx - halfW * 0.35), round1(cy - bendB * 0.3)],
        [round1(cx + halfW * 0.35), round1(cy + bendB * 0.25)],
        [round1(cx + halfW), round1(cy - bendA * 0.35)],
      ],
    },
    {
      id: 'settle-street-cross',
      material: baseStreetMat,
      width: params.profile === 'city' ? 10 : 7,
      points: [
        [round1(cx + bendB * 0.25), round1(cy - halfH)],
        [cx, cy],
        [round1(cx - bendA * 0.25), round1(cy + halfH)],
      ],
    },
  ];

  if (params.profile === 'city' || params.profile === 'town' || params.profile === 'fortress') {
    const rX = round1(halfW * 0.72);
    const rY = round1(halfH * 0.72);
    strokes.push({
      id: 'settle-street-ring',
      material: params.profile === 'fortress' ? 'stein' : 'pflaster',
      width: params.profile === 'fortress' ? 8 : 6,
      points: [
        [round1(cx - rX), round1(cy - rY * 0.45)],
        [cx, round1(cy - rY)],
        [round1(cx + rX), round1(cy - rY * 0.45)],
        [round1(cx + rX), round1(cy + rY * 0.45)],
        [cx, round1(cy + rY)],
        [round1(cx - rX), round1(cy + rY * 0.45)],
        [round1(cx - rX), round1(cy - rY * 0.45)],
      ],
    });
  } else if (params.profile === 'port') {
    const harborWidth = Math.min(24, Math.max(8, Math.round((bounds.maxY - bounds.minY) * 0.12)));
    const quayY = round1(Math.min(cy + halfH * 0.78, bounds.maxY - harborWidth - 14));
    const harborY = round1(Math.min(quayY + 26, bounds.maxY - harborWidth * 0.5 - 2));
    strokes.push({
      id: 'settle-street-quay',
      material: 'holz',
      width: 12,
      points: [
        [round1(cx - halfW * 0.9), quayY],
        [cx, round1(quayY - 4)],
        [round1(cx + halfW * 0.9), quayY],
      ],
    });
    strokes.push({
      id: 'settle-water-harbor',
      material: 'wasser',
      width: harborWidth,
      points: [
        [round1(cx - halfW), harborY],
        [cx, round1(Math.min(harborY + 2, bounds.maxY - harborWidth * 0.5))],
        [round1(cx + halfW), round1(Math.max(bounds.minY + harborWidth * 0.5, harborY - 2))],
      ],
    });
  } else if (biome === 'coastal') {
    const shoreY = round1(cy + halfH * 0.84);
    strokes.push({
      id: 'settle-water-coast',
      material: 'wasser',
      width: 20,
      points: [
        [round1(cx - halfW * 0.95), shoreY],
        [cx, round1(shoreY + 6)],
        [round1(cx + halfW * 0.95), round1(shoreY - 4)],
      ],
    });
  } else if (biome === 'swamp') {
    const marshY = round1(cy + halfH * 0.72);
    strokes.push({
      id: 'settle-water-marsh',
      material: 'wasser',
      width: 14,
      points: [
        [round1(cx - halfW * 0.88), marshY],
        [cx, round1(marshY + 10)],
        [round1(cx + halfW * 0.86), round1(marshY - 6)],
      ],
    });
  }

  const baseBuildingCount =
    params.profile === 'city'
      ? 16
      : params.profile === 'town'
        ? 12
        : params.profile === 'port'
          ? 11
          : params.profile === 'fortress'
            ? 10
            : params.profile === 'village'
              ? 8
              : 4;
  const populationDelta =
    params.population === undefined
      ? 0
      : params.population >= 25_000
        ? 6
        : params.population >= 5_000
          ? 3
          : params.population >= 1_000
            ? 1
            : params.population >= 200
              ? 0
              : -2;
  const targetBuildingCount = Math.max(3, Math.min(22, baseBuildingCount + populationDelta));

  const plazaW = Math.min(116, Math.max(44, Math.round((bounds.maxX - bounds.minX) * 0.44)));
  const plazaH = Math.min(88, Math.max(36, Math.round((bounds.maxY - bounds.minY) * 0.36)));
  const rooms: UnifiedCanvasRoom[] = [
    {
      id: 'settle-parcel-plaza',
      material: plazaMat,
      x: round1(cx - plazaW * 0.5),
      y: round1(cy - plazaH * 0.5),
      w: plazaW,
      h: plazaH,
    },
  ];

  const civicRoles: readonly SettlementPrefabId[] =
    params.profile === 'fortress'
      ? ['building.watch', 'building.hall', 'building.smith', 'building.watch', 'building.inn']
      : params.profile === 'port'
        ? ['building.market', 'building.inn', 'building.mill', 'building.watch', 'building.hall']
        : params.profile === 'city'
          ? ['building.hall', 'building.inn', 'building.market', 'building.chapel', 'building.smith', 'building.watch']
          : ['building.inn', 'building.market', 'building.smith', 'building.chapel'];

  const objects: UnifiedCanvasObject[] = [];
  const placedBuildings: { x: number; y: number; r: number }[] = [];
  let herbergeId: string | null = null;
  const minBuildingClearance = 34;

  // Candidate parcel slots arranged neatly along main + cross + ring axes
  const slots: Array<{ dx: number; dy: number; mat: UnifiedCanvasMaterial }> = [];
  const availHalfW = Math.max(22, (bounds.maxX - bounds.minX) * 0.5 - 22);
  const availHalfH = Math.max(22, (bounds.maxY - bounds.minY) * 0.5 - 22);
  const ringScale = Math.min(1, availHalfW / 240, availHalfH / 204);
  const compactClearance =
    ringScale < 0.7
      ? Math.max(20, Math.round(minBuildingClearance * Math.max(0.6, ringScale)))
      : minBuildingClearance;
  const laneOffsetX =
    ringScale < 1
      ? Math.min(22, Math.max(10, Math.round(availHalfW * 0.24)))
      : Math.min(48, Math.max(18, Math.round(halfW * 0.42)));
  const laneOffsetY =
    ringScale < 1
      ? Math.min(22, Math.max(10, Math.round(availHalfH * 0.24)))
      : Math.min(48, Math.max(18, Math.round(halfH * 0.42)));
  const ringOffsets = [72, 132, 188, 240];
  for (const dist of ringOffsets) {
    const stepX =
      ringScale < 1
        ? round1(Math.max(12, availHalfW * (dist / 240)))
        : Math.min(dist, Math.max(20, halfW - 28));
    const stepY =
      ringScale < 1
        ? round1(Math.max(12, availHalfH * (dist / 240)))
        : Math.min(dist * 0.85, Math.max(20, halfH - 28));
    const lanePairs: Array<[number, number, UnifiedCanvasMaterial]> =
      biome === 'swamp'
        ? [
            [-stepX, -laneOffsetY, 'erde'],
            [stepX, -laneOffsetY, 'holz'],
            [-stepX, laneOffsetY, 'holz'],
            [stepX, laneOffsetY, 'gras'],
            [-laneOffsetX, -stepY, 'erde'],
            [laneOffsetX, -stepY, 'holz'],
            [-laneOffsetX, stepY, 'holz'],
            [laneOffsetX, stepY, 'erde'],
          ]
        : biome === 'coastal'
          ? [
              [-stepX, -laneOffsetY, 'sand'],
              [stepX, -laneOffsetY, 'pflaster'],
              [-stepX, laneOffsetY, 'holz'],
              [stepX, laneOffsetY, 'sand'],
              [-laneOffsetX, -stepY, 'gras'],
              [laneOffsetX, -stepY, 'pflaster'],
              [-laneOffsetX, stepY, 'sand'],
              [laneOffsetX, stepY, 'gras'],
            ]
          : biome === 'mountain'
            ? [
                [-stepX, -laneOffsetY, 'stein'],
                [stepX, -laneOffsetY, 'erde'],
                [-stepX, laneOffsetY, 'stein'],
                [stepX, laneOffsetY, 'pflaster'],
                [-laneOffsetX, -stepY, 'stein'],
                [laneOffsetX, -stepY, 'pflaster'],
                [-laneOffsetX, stepY, 'erde'],
                [laneOffsetX, stepY, 'stein'],
              ]
            : biome === 'forest'
              ? [
                  [-stepX, -laneOffsetY, 'gras'],
                  [stepX, -laneOffsetY, 'gras'],
                  [-stepX, laneOffsetY, 'holz'],
                  [stepX, laneOffsetY, 'erde'],
                  [-laneOffsetX, -stepY, 'erde'],
                  [laneOffsetX, -stepY, 'gras'],
                  [-laneOffsetX, stepY, 'holz'],
                  [laneOffsetX, stepY, 'gras'],
                ]
              : biome === 'arid'
                ? [
                    [-stepX, -laneOffsetY, 'sand'],
                    [stepX, -laneOffsetY, 'erde'],
                    [-stepX, laneOffsetY, 'stein'],
                    [stepX, laneOffsetY, 'sand'],
                    [-laneOffsetX, -stepY, 'stein'],
                    [laneOffsetX, -stepY, 'sand'],
                    [-laneOffsetX, stepY, 'erde'],
                    [laneOffsetX, stepY, 'sand'],
                  ]
                : [
                    [-stepX, -laneOffsetY, 'gras'],
                    [stepX, -laneOffsetY, 'erde'],
                    [-stepX, laneOffsetY, 'holz'],
                    [stepX, laneOffsetY, 'gras'],
                    [-laneOffsetX, -stepY, 'stein'],
                    [laneOffsetX, -stepY, 'pflaster'],
                    [-laneOffsetX, stepY, 'erde'],
                    [laneOffsetX, stepY, 'gras'],
                  ];
    for (const [dx, dy, mat] of lanePairs) {
      slots.push({ dx, dy, mat });
    }
  }

  let placedIdx = 0;
  const jitterX = ringScale < 1 ? Math.max(4, 14 * ringScale) : 14;
  const jitterY = ringScale < 1 ? Math.max(4, 12 * ringScale) : 12;
  for (let i = 0; i < slots.length && placedIdx < targetBuildingCount; i += 1) {
    const slot = slots[i]!;
    const px = round1(cx + slot.dx + (rng() - 0.5) * jitterX);
    const py = round1(cy + slot.dy + (rng() - 0.5) * jitterY);
    if (
      px < bounds.minX + 20 ||
      px > bounds.maxX - 20 ||
      py < bounds.minY + 20 ||
      py > bounds.maxY - 20
    ) {
      continue;
    }
    if (!isBuildablePoint(px, py)) continue;
    if (placedBuildings.some((b) => Math.hypot(b.x - px, b.y - py) < compactClearance)) {
      continue;
    }

    const prefabId: SettlementPrefabId =
      placedIdx < civicRoles.length ? civicRoles[placedIdx]! : 'building.cottage';
    const bldgId = `settle-bldg-${placedIdx + 1}`;
    const obj = placePrefab(bldgId, prefabId, px, py, round2(0.92 + rng() * 0.16));
    if (!obj) continue;
    const rotatedObj: UnifiedCanvasObject = {
      ...obj,
      angle: round2((rng() - 0.5) * 0.45),
    };
    objects.push(rotatedObj);
    placedBuildings.push({ x: px, y: py, r: compactClearance });
    if (prefabId === 'building.inn' && !herbergeId) {
      herbergeId = bldgId;
    }

    if (placedIdx < Math.min(targetBuildingCount, 16)) {
      const pw = 56;
      const ph = 46;
      rooms.push({
        id: `settle-parcel-${placedIdx + 1}`,
        material: slot.mat,
        x: round1(px - pw * 0.5),
        y: round1(py - ph * 0.5),
        w: pw,
        h: ph,
      });
    }
    placedIdx += 1;
  }

  // Roadside street lanterns & market props (scaled & clamped to stay inside compact bounds)
  const lampInnerX = round1(Math.min(38, halfW * 0.45));
  const lampOuterX = round1(Math.min(88, halfW * 0.72));
  const lampInnerY = round1(Math.min(18, halfH * 0.22));
  const lampOuterY = round1(Math.min(16, halfH * 0.2));
  const lampOffsets: Array<[number, number]> = [
    [round1(cx - lampInnerX), round1(cy - lampInnerY)],
    [round1(cx + lampInnerX), round1(cy + lampInnerY)],
    [round1(cx - lampOuterX), round1(cy + lampOuterY)],
    [round1(cx + lampOuterX), round1(cy - lampOuterY)],
  ];
  lampOffsets.forEach(([lx, ly], idx) => {
    if (lx < bounds.minX + 6 || lx > bounds.maxX - 6 || ly < bounds.minY + 6 || ly > bounds.maxY - 6) {
      return;
    }
    if (!isBuildablePoint(lx, ly)) return;
    const lamp = placePrefab(`settle-prop-lamp-${idx + 1}`, 'prop.lamp', lx, ly, 1);
    if (lamp) objects.push(lamp);
  });

  // Biome-sensitive exterior vegetation around perimeter
  const vegPrefab: SettlementPrefabId =
    biome === 'mountain'
      ? rng() > 0.45
        ? 'veg.rock'
        : 'veg.pine'
      : biome === 'forest'
        ? rng() > 0.35
          ? 'veg.pine'
          : 'veg.oak'
        : biome === 'swamp'
          ? 'veg.oak'
          : biome === 'coastal'
            ? rng() > 0.45
              ? 'veg.rock'
              : 'veg.oak'
            : biome === 'arid'
              ? 'veg.rock'
              : rng() > 0.5
                ? 'veg.oak'
                : 'veg.pine';
  const vegTarget =
    biome === 'forest'
      ? params.profile === 'hamlet'
        ? 9
        : 14
      : biome === 'arid'
        ? params.profile === 'hamlet'
          ? 4
          : 7
        : params.profile === 'hamlet'
          ? 6
          : 10;
  let vegPlaced = 0;
  for (let attempt = 0; attempt < 28 && vegPlaced < vegTarget; attempt += 1) {
    const theta = (attempt / 28) * Math.PI * 2 + rng() * 0.25;
    const dist = Math.min(halfW, halfH) * (0.76 + rng() * 0.28);
    const vx = round1(cx + Math.cos(theta) * dist);
    const vy = round1(cy + Math.sin(theta) * dist);
    if (
      vx < bounds.minX + 6 ||
      vx > bounds.maxX - 6 ||
      vy < bounds.minY + 6 ||
      vy > bounds.maxY - 6
    ) {
      continue;
    }
    if (!isBuildablePoint(vx, vy)) continue;
    if (placedBuildings.some((b) => Math.hypot(b.x - vx, b.y - vy) < 28)) continue;
    const rockCutoff = biome === 'swamp' ? 6 : 4;
    const tree = placePrefab(
      `settle-veg-${vegPlaced + 1}`,
      attempt % rockCutoff === rockCutoff - 1 ? 'veg.rock' : vegPrefab,
      vx,
      vy,
      round2(0.88 + rng() * 0.24),
    );
    if (tree) {
      objects.push(tree);
      vegPlaced += 1;
    }
  }

  const clampedStrokes: UnifiedCanvasStroke[] = strokes.map((s) => {
    const r = s.width * 0.5;
    const minPtX = bounds.minX + r;
    const maxPtX = Math.max(minPtX, bounds.maxX - r);
    const minPtY = bounds.minY + r;
    const maxPtY = Math.max(minPtY, bounds.maxY - r);
    return {
      ...s,
      points: s.points.map(([px, py]) => [
        round1(Math.max(minPtX, Math.min(maxPtX, px))),
        round1(Math.max(minPtY, Math.min(maxPtY, py))),
      ]),
    };
  });

  const clampedRooms: UnifiedCanvasRoom[] = rooms.map((rm) => {
    const w = Math.min(rm.w, bounds.maxX - bounds.minX);
    const h = Math.min(rm.h, bounds.maxY - bounds.minY);
    const x = round1(Math.max(bounds.minX, Math.min(bounds.maxX - w, rm.x)));
    const y = round1(Math.max(bounds.minY, Math.min(bounds.maxY - h, rm.y)));
    return { ...rm, x, y, w, h };
  });

  return { rooms: clampedRooms, strokes: clampedStrokes, objects, herbergeId };
}

/**
 * Generate a settlement exterior UnifiedCanvasDoc (#1314).
 * Keeps Vlonvhel deterministic with exact canonical baseline (`c57cf580`),
 * and generates archetype layouts for hamlet/village/town/city/port/fortress.
 */
export function generateSettlementExterior(
  params: SettlementGenerateParams,
): SettlementGenerateResult {
  const norm = normalizeSettlementGenerateParams(params);
  const layout =
    norm.profile === 'vlonvhel'
      ? generateVlonvhelLayout(norm.seed, norm.preserveAnchors !== false)
      : generateArchetypeSettlementLayout(norm);
  const heightfield =
    norm.includeHeightfield === false
      ? null
      : norm.heightfield ?? (norm.profile === 'vlonvhel' ? buildVlonvhelHeightfield() : null);
  const fingerprint = fingerprintSettlementLayout({
    seed: norm.seed,
    profile: norm.profile,
    rooms: layout.rooms,
    strokes: layout.strokes,
    objects: layout.objects,
  });

  const doc: UnifiedCanvasDoc = {
    format: UNIFIED_CANVAS_FORMAT,
    layers: defaultUnifiedCanvasLayers(),
    layerLocks: {},
    rooms: layout.rooms,
    strokes: layout.strokes,
    objects: layout.objects,
    walls: [],
    doors: [],
    demoSeed: false,
    ...(heightfield ? { heightfield } : {}),
  };

  const buildingCount = layout.objects.filter((o) => o.type === 'haus' || o.type === 'turm').length;
  const streetCount = layout.strokes.filter(
    (s) => s.material === 'pflaster' || s.material === 'erde' || s.material === 'holz' || s.material === 'stein',
  ).length;

  return {
    valid: true,
    version: SETTLEMENT_GENERATOR_VERSION,
    seed: norm.seed,
    profile: norm.profile,
    rooms: layout.rooms,
    strokes: layout.strokes,
    objects: layout.objects,
    heightfield,
    fingerprint,
    doc,
    meta: {
      sourceTag:
        norm.profile === 'vlonvhel'
          ? `terra-cona-vlonvhel-settlement-v3-${SETTLEMENT_GENERATOR_VERSION}`
          : `sagatree-settlement-${norm.profile}-${SETTLEMENT_GENERATOR_VERSION}`,
      buildingCount,
      parcelCount: layout.rooms.length,
      streetCount,
      herbergeId: layout.herbergeId,
    },
  };
}

/** Fixture / convert helper — doc + auenwelt source tag for Vlonvhel. */
export function buildVlonvhelSettlementCanvasDoc(
  seed: number = VLONVHEL_SETTLEMENT_SEED,
): UnifiedCanvasDoc & { readonly _auenweltSource: string } {
  const result = generateSettlementExterior({
    seed,
    profile: 'vlonvhel',
    preserveAnchors: true,
    includeHeightfield: true,
  });
  return {
    ...result.doc,
    _auenweltSource: result.meta.sourceTag,
  };
}
