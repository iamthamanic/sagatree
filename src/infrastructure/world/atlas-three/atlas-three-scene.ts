/**
 * atlas-three-scene — Productive Three.js scene builder (ATL3 R02/G01/D01/I01).
 * Location: src/infrastructure/world/atlas-three/atlas-three-scene.ts
 *
 * Builds canonical meshes (1:1 ID parity with `UnifiedCanvasDoc` via
 * `buildAtlasProductGeometryPlan`), smooth biome-blended heightfield terrain,
 * multi-variant procedural buildings (3 roof shapes × 3 materials + cutaway),
 * multi-silhouette trees/mountains, instanced door frames, and deterministic
 * suggestive scenery scatter (`buildAtlasSceneScatter`) via `InstancedMesh`.
 */
import * as THREE from 'three';
import {
  ATLAS_HEIGHTFIELD_FORMAT,
  ATLAS_HEIGHTFIELD_VERSION,
  buildAtlasProductGeometryPlan,
  buildAtlasSceneScatter,
  computeSlopeFoundationDrop,
  computeSlopeSink,
  floorElevationY,
  pointInPolygon,
  resolveAtlasGeometryLodTier,
  resolveDocFloors,
  resolveHouseArchitecturalVariant,
  resolveRockFamily,
  resolveVegetationFamily,
  sampleHeightfield,
  type AtlasGeometryLodTier,
  type AtlasGraphicsPresetId,
  type AtlasHeightfield,
  type AtlasMapScale,
  type AtlasProductGeometryPrimitive,
  type AtlasScatterKind,
  type UnifiedCanvasDoc,
} from '../../../domains/world/atlas';
import type { AtlasPbrKind } from './pbr-textures';

export type AtlasThreeLook = 'outdoor' | 'indoor';

export type AtlasThreeSurfaceSpec = {
  readonly pbr: AtlasPbrKind | null;
  readonly color: string;
  readonly roughness: number;
  readonly normalScale: number;
  readonly tile: number;
  readonly emissive?: string;
  readonly metalness?: number;
  readonly vertexColors?: boolean;
};

export const ATLAS_THREE_SURFACES = {
  terrain: {
    pbr: 'grass',
    color: '#ffffff',
    roughness: 0.94,
    normalScale: 0.72,
    tile: 74,
    vertexColors: true,
  },
  'sheet-outdoor': { pbr: 'grass', color: '#bdd0a8', roughness: 0.96, normalScale: 0.52, tile: 74 },
  'sheet-indoor': { pbr: 'rock', color: '#465056', roughness: 0.95, normalScale: 0.7, tile: 54 },
  'floor-cobble': { pbr: 'cobble', color: '#e2d7be', roughness: 0.86, normalScale: 0.72, tile: 20 },
  'floor-stone': { pbr: 'cobble', color: '#b0aca0', roughness: 0.88, normalScale: 0.74, tile: 18 },
  'floor-wood': { pbr: 'wood', color: '#deb486', roughness: 0.72, normalScale: 0.58, tile: 34 },
  'floor-dirt': { pbr: 'dirt', color: '#c8b28d', roughness: 0.96, normalScale: 0.58, tile: 42 },
  'floor-sand': { pbr: 'sand', color: '#e4d5af', roughness: 0.9, normalScale: 0.54, tile: 46 },
  'floor-grass': { pbr: 'grass', color: '#d7e2c2', roughness: 0.95, normalScale: 0.65, tile: 62 },
  'floor-moss': { pbr: 'moss', color: '#9fc29b', roughness: 0.94, normalScale: 0.6, tile: 42 },
  wall: { pbr: 'wall', color: '#ded7c2', roughness: 0.92, normalScale: 0.62, tile: 26 },
  'wall-indoor': { pbr: 'wall', color: '#b6b09f', roughness: 0.94, normalScale: 0.7, tile: 22 },
  plaster: { pbr: 'plaster', color: '#f2e3c7', roughness: 0.95, normalScale: 0.36, tile: 22 },
  'roof-tile': { pbr: 'roofTile', color: '#e69b78', roughness: 0.82, normalScale: 0.88, tile: 16 },
  'roof-slate': { pbr: 'roofSlate', color: '#90a3b5', roughness: 0.74, normalScale: 0.82, tile: 16 },
  'roof-moss': { pbr: 'roofMoss', color: '#a5bd88', roughness: 0.88, normalScale: 0.84, tile: 16 },
  wood: { pbr: 'wood', color: '#c8986b', roughness: 0.84, normalScale: 0.62, tile: 15 },
  'wood-dark': { pbr: 'wood', color: '#5c412c', roughness: 0.86, normalScale: 0.66, tile: 14 },
  'bark-birch': { pbr: 'plaster', color: '#dfd8c8', roughness: 0.86, normalScale: 0.44, tile: 14 },
  rock: { pbr: 'rock', color: '#9ea89e', roughness: 0.92, normalScale: 0.9, tile: 30 },
  snow: { pbr: 'snow', color: '#f2f7fa', roughness: 0.74, normalScale: 0.36, tile: 34 },
  leaf: { pbr: 'moss', color: '#5f9458', roughness: 0.9, normalScale: 0.6, tile: 16 },
  'leaf-sun': { pbr: 'moss', color: '#8fbe65', roughness: 0.88, normalScale: 0.56, tile: 16 },
  'leaf-birch': { pbr: 'moss', color: '#9bc46e', roughness: 0.88, normalScale: 0.52, tile: 16 },
  'leaf-pine': { pbr: 'moss', color: '#3b6f54', roughness: 0.92, normalScale: 0.62, tile: 16 },
  'gold-accent': { pbr: null, color: '#eab95a', roughness: 0.28, normalScale: 0, tile: 1, metalness: 0.72 },
  'iron-dark': { pbr: null, color: '#394048', roughness: 0.42, normalScale: 0, tile: 1, metalness: 0.68 },
  'fabric-crimson': { pbr: 'fabric', color: '#d85852', roughness: 0.92, normalScale: 0.35, tile: 32 },
  'bottle-emerald': { pbr: null, color: '#2b8a64', roughness: 0.14, normalScale: 0, tile: 1, metalness: 0.12 },
  flower: { pbr: null, color: '#f3d474', roughness: 0.85, normalScale: 0, tile: 1 },
  window: { pbr: null, color: '#2b3e4f', roughness: 0.22, normalScale: 0, tile: 1, metalness: 0.18 },
  'window-warm': {
    pbr: null,
    color: '#ffd584',
    roughness: 0.35,
    normalScale: 0,
    tile: 1,
    emissive: '#ffae45',
  },
  flame: { pbr: null, color: '#ffbe66', roughness: 1, normalScale: 0, tile: 1, emissive: '#ffa342' },
} as const satisfies Record<string, AtlasThreeSurfaceSpec>;

export type AtlasThreeSurfaceKey = keyof typeof ATLAS_THREE_SURFACES;

export function atlasThreeFloorSurface(
  material: string | undefined,
  scale: AtlasMapScale,
): AtlasThreeSurfaceKey | 'water' {
  const m = (material ?? '').toLowerCase();
  if (m === 'wasser' || m === 'water') return 'water';
  if (m === 'holz' || m === 'wood') return 'floor-wood';
  if (m === 'pflaster' || m === 'paving') return 'floor-cobble';
  if (m === 'stein' || m === 'stone') return scale === 'interior' ? 'floor-stone' : 'rock';
  if (m === 'erde' || m === 'earth') return 'floor-dirt';
  if (m === 'sand') return 'floor-sand';
  if (m === 'moos' || m === 'moss') return 'floor-moss';
  if (m === 'schnee' || m === 'snow') return 'snow';
  return 'floor-grass';
}

export class AtlasThreeGeoBuilder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly triIds: string[] = [];

  constructor(private readonly tile: number) { }

  get triangleCount(): number {
    return this.triIds.length;
  }

  tri(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    id: string,
    normal?: THREE.Vector3,
  ): void {
    const n =
      normal ??
      new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (const p of [a, b, c]) {
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(n.x, n.y, n.z);
      if (ay >= ax && ay >= az) this.uvs.push(p.x / this.tile, p.z / this.tile);
      else if (az >= ax) this.uvs.push(p.x / this.tile, p.y / this.tile);
      else this.uvs.push(p.z / this.tile, p.y / this.tile);
    }
    this.triIds.push(id);
  }

  geometry(source: THREE.BufferGeometry, matrix: THREE.Matrix4, id: string): void {
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.applyMatrix4(matrix);
    const pos = g.getAttribute('position');
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(pos, i);
      const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
      const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
      this.tri(a, b, c, id);
    }
    g.dispose();
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.computeBoundingSphere();
    return g;
  }
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

function composeMatrix(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  rotY = 0,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(cx, cy, cz),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(Math.max(1e-3, sx), Math.max(1e-3, sy), Math.max(1e-3, sz)),
  );
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type AtlasThreeScatterBatch = {
  readonly kind: AtlasScatterKind;
  readonly minLodTier: AtlasGeometryLodTier;
  readonly matrices: readonly THREE.Matrix4[];
};

export type AtlasThreeAoDisc = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
};

export type AtlasThreeContentBounds = {
  readonly centerX: number;
  readonly centerZ: number;
  readonly fitSpan: number;
};

export type AtlasThreeScenePlan = {
  readonly builders: Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>;
  readonly midDetailBuilders: Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>;
  readonly nearDetailBuilders: Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>;
  readonly initialLodTier: AtlasGeometryLodTier;
  readonly water: AtlasThreeGeoBuilder;
  readonly terrain: THREE.BufferGeometry | null;
  readonly waterLevel: number;
  readonly contentBounds: AtlasThreeContentBounds;
  readonly doorInstances: { readonly matrices: THREE.Matrix4[]; readonly ids: string[] };
  readonly scatterBatches: readonly AtlasThreeScatterBatch[];
  readonly aoDiscs: readonly AtlasThreeAoDisc[];
  readonly smokePoints: readonly THREE.Vector3[];
  readonly mistPoints: readonly { readonly position: THREE.Vector3; readonly scale: number }[];
  readonly torches: readonly {
    readonly id: string;
    readonly position: THREE.Vector3;
    readonly radius: number;
  }[];
  readonly ids: ReadonlySet<string>;
  readonly look: AtlasThreeLook;
  readonly mapScale: AtlasMapScale;
};

/** Smooth elevation + slope-based vertex colors for lush fantasy terrain (ATL3-M01 / V8 palette). */
export function terrainColorAt(height: number, waterLevel: number, slope: number): THREE.Color {
  const c = new THREE.Color();
  if (height < waterLevel - 0.55) {
    const depthT = Math.min(1, (waterLevel - 0.55 - height) / 7.5);
    c.set('#28646e').lerp(new THREE.Color('#143b49'), depthT);
    return c;
  }
  if (height < waterLevel + 1.55) {
    // Organic damp-pebble to warm sunlit beach sand transition along physical coastline
    const t = Math.max(0, Math.min(1, (height - (waterLevel - 0.55)) / 2.1));
    c.set('#5e8f84').lerp(new THREE.Color('#d8c79a'), t);
    if (slope > 0.24) {
      c.lerp(new THREE.Color('#7f8376'), Math.min(0.75, (slope - 0.24) * 2.4));
    }
    return c;
  }
  if (height < 11.5) {
    // Lowland meadow -> lush forest floor with warm earth & exposed hillside rock on steep slopes
    const t = Math.max(0, Math.min(1, (height - (waterLevel + 1.55)) / 10));
    c.set('#84a660').lerp(new THREE.Color('#4a7648'), t);
    if (slope > 0.16 && slope <= 0.34) {
      c.lerp(new THREE.Color('#7b7054'), Math.min(0.45, (slope - 0.16) * 2.2));
    }
    if (slope > 0.24) {
      c.lerp(new THREE.Color('#848a80'), Math.min(0.86, (slope - 0.24) * 2.3));
    }
    return c;
  }
  if (height < 23) {
    const t = Math.max(0, Math.min(1, (height - 11.5) / 11.5));
    c.set('#64765a').lerp(new THREE.Color('#8e958d'), t);
    if (slope > 0.26) {
      c.lerp(new THREE.Color('#6f7673'), Math.min(0.82, (slope - 0.26) * 2.1));
    }
    return c;
  }
  const snowT = Math.max(0, Math.min(1, (height - 23) / 13));
  c.set('#969f99').lerp(new THREE.Color('#eff5f8'), snowT);
  if (slope > 0.42) {
    c.lerp(new THREE.Color('#767e7e'), Math.min(0.55, (slope - 0.42) * 1.6));
  }
  return c;
}

function hash2D(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm2D(x: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i += 1) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 31) * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return sum;
}

function distPointToSeg(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 <= 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/**
 * Deterministic suggestive 3D fantasy terrain synthesizer for outdoor maps
 * without a stored canonical heightfield (e.g. Weltkarte, Kontinent Westmark,
 * Nordreich). Preserves 100% of canonical land/water/mountain/river geography
 * while sculpting organic coastlines, hills, mountain ranges, and river valleys.
 */
function synthesizeWorldReliefHeightfield(
  doc: UnifiedCanvasDoc,
  seedStr: string,
): AtlasHeightfield | null {
  const landRooms = doc.rooms.filter(
    (r) => r.id !== 'w.ocean' && r.id !== 'g.ocean' && r.material !== 'wasser',
  );
  if (landRooms.length === 0) return null;

  const lakeRooms = doc.rooms.filter(
    (r) => r.id !== 'w.ocean' && r.id !== 'g.ocean' && r.material === 'wasser',
  );
  const riverStrokes = doc.strokes.filter((s) => s.material === 'wasser');
  const ridgeStrokes = doc.strokes.filter((s) => s.material === 'stein');
  const buildings = doc.objects.filter((o) => o.type === 'haus' || o.type === 'turm');

  const toPoly = (r: UnifiedCanvasDoc['rooms'][number]): readonly (readonly [number, number])[] =>
    r.points && r.points.length >= 3
      ? r.points
      : [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x + r.w, r.y + r.h],
        [r.x, r.y + r.h],
      ];

  const landPolys = landRooms.map((r) => ({
    material: r.material,
    pts: toPoly(r),
  }));
  const lakePolys = lakeRooms.map((r) => toPoly(r));

  const seed = hashId(seedStr);
  const cols = 81;
  const rows = 81;
  const cellSize = 1000 / (cols - 1);
  const rawH = new Float32Array(cols * rows);

  for (let r = 0; r < rows; r += 1) {
    const z = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      const x = c * cellSize;
      // Subtle organic coastline warp so straight polygon edges read as natural bays & capes.
      const wx = x + (fbm2D(x * 0.0085, z * 0.0085, seed + 17) - 0.5) * 34;
      const wz = z + (fbm2D(x * 0.0085 + 19, z * 0.0085 + 11, seed + 53) - 0.5) * 34;

      let mat: string | null = null;
      for (const lp of landPolys) {
        if (pointInPolygon(wx, wz, lp.pts)) {
          mat = lp.material;
        }
      }
      const inLake = lakePolys.some((lp) => pointInPolygon(wx, wz, lp));
      const idx = r * cols + c;
      if (!mat || inLake) {
        rawH[idx] = inLake ? -3.4 : -7.5;
        continue;
      }
      const n = fbm2D(x * 0.011, z * 0.011, seed);
      const ridge = 1 - Math.abs(fbm2D(x * 0.017 + 7, z * 0.017 - 5, seed + 99) * 2 - 1);
      if (mat === 'sand') {
        rawH[idx] = 1.9 + n * 3.8;
      } else if (mat === 'stein') {
        rawH[idx] = 20 + n * 16 + ridge * ridge * 24;
      } else if (mat === 'erde') {
        rawH[idx] = 10.5 + n * 13 + ridge * 6;
      } else if (mat === 'holz') {
        rawH[idx] = 7.5 + n * 9;
      } else if (mat === 'pflaster') {
        rawH[idx] = 5.2 + n * 1.2;
      } else {
        rawH[idx] = 4.8 + n * 9.5 + ridge * 3.2;
      }
    }
  }

  // Smooth coastline shelves & biome transitions (2 quick box-filter passes).
  const smooth = new Float32Array(rawH);
  const tmp = new Float32Array(rawH.length);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        let acc = 0;
        let weight = 0;
        for (let dr = -1; dr <= 1; dr += 1) {
          const rr = Math.max(0, Math.min(rows - 1, r + dr));
          for (let dc = -1; dc <= 1; dc += 1) {
            const cc = Math.max(0, Math.min(cols - 1, c + dc));
            const w = dr === 0 && dc === 0 ? 4 : dr === 0 || dc === 0 ? 2 : 1;
            acc += smooth[rr * cols + cc]! * w;
            weight += w;
          }
        }
        tmp[r * cols + c] = acc / weight;
      }
    }
    smooth.set(tmp);
  }

  // Apply mountain ridges, carved river valleys, and flat settlement plateaus.
  const heights: number[] = new Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    const z = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      const x = c * cellSize;
      const idx = r * cols + c;
      let h = smooth[idx]!;

      for (const rs of ridgeStrokes) {
        let bestD = Infinity;
        for (let i = 0; i + 1 < rs.points.length; i += 1) {
          const a = rs.points[i]!;
          const b = rs.points[i + 1]!;
          bestD = Math.min(bestD, distPointToSeg(x, z, a[0], a[1], b[0], b[1]));
        }
        const spanR = Math.max(42, rs.width * 3.8);
        if (bestD < spanR) {
          const t = 1 - bestD / spanR;
          const peakNoise = 0.72 + fbm2D(x * 0.025, z * 0.025, seed + 211) * 0.6;
          h = Math.max(h, h + t * t * 30 * peakNoise);
        }
      }

      for (const rv of riverStrokes) {
        let bestD = Infinity;
        for (let i = 0; i + 1 < rv.points.length; i += 1) {
          const a = rv.points[i]!;
          const b = rv.points[i + 1]!;
          bestD = Math.min(bestD, distPointToSeg(x, z, a[0], a[1], b[0], b[1]));
        }
        const riverW = Math.max(12, rv.width * 1.45);
        if (bestD < riverW * 2.2) {
          const t = Math.max(0, 1 - bestD / (riverW * 2.2));
          h = h * (1 - t * t) + -2.2 * (t * t);
        }
      }

      for (const b of buildings) {
        const d = Math.hypot(x - b.x, z - b.y);
        const flatR = Math.max(26, b.size * 54);
        if (d < flatR && h > 1.2) {
          const t = 1 - d / flatR;
          const target = Math.min(11, Math.max(4.5, h * 0.75));
          h = h * (1 - t * 0.55) + target * (t * 0.55);
        }
      }

      // Smoothly taper outer 5% edge underwater so zero rectangular seam ever appears in the infinite ocean.
      const edgeDist = Math.min(x, 1000 - x, z, 1000 - z);
      if (edgeDist < 55) {
        const et = Math.max(0, edgeDist / 55);
        const smoothEdge = et * et * (3 - 2 * et);
        h = -13 * (1 - smoothEdge) + h * smoothEdge;
      }

      heights[idx] = Math.round(h * 10) / 10;
    }
  }

  return {
    format: ATLAS_HEIGHTFIELD_FORMAT,
    version: ATLAS_HEIGHTFIELD_VERSION,
    assetRef: { kind: 'inline', version: ATLAS_HEIGHTFIELD_VERSION },
    originX: 0,
    originZ: 0,
    cellSize,
    cols,
    rows,
    heights,
    waterLevel: 0,
  };
}

function terrainStride(span: number, cols: number, rows: number): number {
  const preferred = span >= 550 ? 2 : 1;
  const maxTris = span >= 550 ? 3600 : 12000;
  let stride = preferred;
  const estimate = (s: number): number =>
    Math.ceil((cols - 1) / s) * Math.ceil((rows - 1) / s) * 2;
  while (estimate(stride) > maxTris && stride < Math.max(cols, rows)) stride += 1;
  return stride;
}

function buildBlendedTerrain(hf: AtlasHeightfield, span: number): THREE.BufferGeometry | null {
  if (hf.cols < 2 || hf.rows < 2) return null;
  const stride = terrainStride(span, hf.cols, hf.rows);
  const colsL: number[] = [];
  for (let c = 0; c < hf.cols - 1; c += stride) colsL.push(c);
  colsL.push(hf.cols - 1);
  const rowsL: number[] = [];
  for (let r = 0; r < hf.rows - 1; r += stride) rowsL.push(r);
  rowsL.push(hf.rows - 1);

  const h = (c: number, r: number): number => Number(hf.heights[r * hf.cols + c]) || 0;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];

  for (let j = 0; j < rowsL.length; j += 1) {
    const r = rowsL[j]!;
    for (let i = 0; i < colsL.length; i += 1) {
      const c = colsL[i]!;
      const x = hf.originX + c * hf.cellSize;
      const z = hf.originZ + r * hf.cellSize;
      const elev = h(c, r);
      const hL = h(Math.max(0, c - 1), r);
      const hR = h(Math.min(hf.cols - 1, c + 1), r);
      const hU = h(c, Math.max(0, r - 1));
      const hD = h(c, Math.min(hf.rows - 1, r + 1));
      const slope = Math.hypot(hR - hL, hD - hU) / Math.max(1, hf.cellSize * 2);
      const col = terrainColorAt(elev, hf.waterLevel, slope);
      positions.push(x, elev, z);
      uvs.push(x / 72, z / 72);
      colors.push(col.r, col.g, col.b);
    }
  }

  const w = colsL.length;
  const index: number[] = [];
  for (let j = 0; j + 1 < rowsL.length; j += 1) {
    for (let i = 0; i + 1 < colsL.length; i += 1) {
      const i00 = j * w + i;
      const i10 = j * w + i + 1;
      const i01 = (j + 1) * w + i;
      const i11 = (j + 1) * w + i + 1;
      index.push(i00, i11, i10, i00, i01, i11);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function buildRibbon(
  b: AtlasThreeGeoBuilder,
  points: readonly (readonly [number, number])[],
  width: number,
  y: number,
  id: string,
  sampleY?: (x: number, z: number) => number,
): void {
  const r = Math.max(0.2, width) / 2;
  const up = new THREE.Vector3(0, 1, 0);
  const yAt = (px: number, pz: number): number => (sampleY ? sampleY(px, pz) : y);
  const kept: (readonly [number, number])[] = [];
  for (const p of points) {
    const last = kept[kept.length - 1];
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < r * 0.35) continue;
    kept.push(p);
  }
  kept.forEach(([x, z], i) => {
    const cy = yAt(x, z);
    for (let k = 0; k < 10; k += 1) {
      const a = (k * Math.PI) / 5;
      const c = ((k + 1) * Math.PI) / 5;
      const ax = x + Math.cos(a) * r;
      const az = z + Math.sin(a) * r;
      const cx = x + Math.cos(c) * r;
      const cz = z + Math.sin(c) * r;
      b.tri(
        new THREE.Vector3(x, cy, z),
        new THREE.Vector3(cx, yAt(cx, cz), cz),
        new THREE.Vector3(ax, yAt(ax, az), az),
        id,
        up,
      );
    }
    if (i === 0) return;
    const [px, pz] = kept[i - 1]!;
    const len = Math.hypot(x - px, z - pz) || 1;
    const nx = (-(z - pz) / len) * r;
    const nz = ((x - px) / len) * r;
    const q0 = new THREE.Vector3(px + nx, yAt(px + nx, pz + nz), pz + nz);
    const q1 = new THREE.Vector3(x + nx, yAt(x + nx, z + nz), z + nz);
    const q2 = new THREE.Vector3(x - nx, yAt(x - nx, z - nz), z - nz);
    const q3 = new THREE.Vector3(px - nx, yAt(px - nx, pz - nz), pz - nz);
    b.tri(q0, q1, q2, id, up);
    b.tri(q0, q2, q3, id, up);
  });
}

function wallBox(
  b: AtlasThreeGeoBuilder,
  s: readonly [number, number],
  e: readonly [number, number],
  thick: number,
  baseY: number,
  height: number,
  id: string,
): void {
  const dx = e[0] - s[0];
  const dz = e[1] - s[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.02) return;
  b.geometry(
    UNIT_BOX,
    composeMatrix(
      (s[0] + e[0]) / 2,
      baseY + height / 2,
      (s[1] + e[1]) / 2,
      len,
      height,
      thick,
      Math.atan2(-dz, dx),
    ),
    id,
  );
}

/** Build a true pitched gable roof (Satteldach) prism geometry. */
function createGableRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -d / 2);
  return geo;
}

/** Build a classic gambrel / mansard timber barn roof profile. */
function createGambrelRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w * 0.3, h * 0.62);
  shape.lineTo(0, h);
  shape.lineTo(-w * 0.3, h * 0.62);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -d / 2);
  return geo;
}

type PropPrim = Extract<AtlasProductGeometryPrimitive, { kind: 'prop' | 'building_footprint' }>;

/**
 * Scale-aware cartographic macro landmark abstraction for overview maps (`depth 1..3`)
 * in continuous Shared World Space: renders a compact, low-profile medallion marker instead
 * of giant 34-WE physical houses or 50-WE trees next to real local 4-WE settlements.
 */
function emitMacroLandmarkMarker(
  get: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
  p: PropPrim,
  opts: { readonly groundElevation: number },
): void {
  const x = p.x;
  const z = p.y;
  const elev = Number.isFinite(p.elevation) && p.elevation !== 0 ? p.elevation : opts.groundElevation;
  const id = p.id;
  const isFortress = p.stamp === 'turm' || p.stamp === 'fels';
  const radius = isFortress ? 4.8 : p.stamp === 'haus' ? 5.6 : 3.6;
  const height = isFortress ? 2.6 : p.stamp === 'haus' ? 1.8 : 1.3;

  // Low circular stone base disc + subtle brass/slate cartographic cap
  const baseGeo = new THREE.CylinderGeometry(radius * 0.92, radius * 1.12, height * 0.55, 12);
  get('wall').geometry(
    baseGeo,
    composeMatrix(x, elev + height * 0.275, z, 1, 1, 1),
    id,
  );
  baseGeo.dispose();

  const capKey: AtlasThreeSurfaceKey =
    p.stamp === 'turm' ? 'roof-slate' : p.stamp === 'haus' ? 'gold-accent' : 'rock';
  const capGeo = isFortress
    ? new THREE.ConeGeometry(radius * 0.62, height * 0.95, 8)
    : new THREE.CylinderGeometry(radius * 0.58, radius * 0.72, height * 0.48, 12);
  get(capKey).geometry(
    capGeo,
    composeMatrix(x, elev + height * (isFortress ? 0.98 : 0.74), z, 1, 1, 1),
    id,
  );
  capGeo.dispose();
}

function emitCanonicalProp(
  get: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
  getMid: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
  getNear: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
  p: PropPrim,
  angleDeg: number,
  torches: { id: string; position: THREE.Vector3; radius: number }[],
  aoDiscs: AtlasThreeAoDisc[],
  smokePoints: THREE.Vector3[],
  mistPoints: { position: THREE.Vector3; scale: number }[],
  opts: {
    readonly fullDetail: boolean;
    readonly hideRoofs: boolean;
    readonly warmWindows: boolean;
    readonly groundElevation: number;
    readonly stairRiseTotal?: number;
    readonly sampleGroundY: (x: number, z: number, fallback: number) => number;
  },
): void {
  const u = Math.min(40, Math.max(0.01, p.size || 1));
  const H = p.height > 0 ? Math.min(10, Math.max(0.1, p.height)) : 1;
  const x = p.x;
  const z = p.y;
  const elev = Number.isFinite(p.elevation) && p.elevation !== 0 ? p.elevation : opts.groundElevation;
  const id = p.id;
  const rotY = (angleDeg * Math.PI) / 180;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const sampleAtLocal = (lx: number, lz: number): number =>
    opts.sampleGroundY(x + lx * cosR + lz * sinR, z - lx * sinR + lz * cosR, elev);
  const rootM = new THREE.Matrix4().compose(
    new THREE.Vector3(x, elev, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(1, 1, 1),
  );
  const emitBoxTo = (
    target: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
    k: AtlasThreeSurfaceKey,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    localRotY = 0,
  ): void => {
    const m = rootM.clone().multiply(composeMatrix(lx, ly, lz, sx, sy, sz, localRotY));
    target(k).geometry(UNIT_BOX, m, id);
  };
  const emitGeoTo = (
    target: (k: AtlasThreeSurfaceKey) => AtlasThreeGeoBuilder,
    k: AtlasThreeSurfaceKey,
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    localRotY = 0,
  ): void => {
    const m = rootM.clone().multiply(composeMatrix(lx, ly, lz, sx, sy, sz, localRotY));
    target(k).geometry(geo, m, id);
    geo.dispose();
  };
  const localBox = (
    k: AtlasThreeSurfaceKey,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    localRotY = 0,
  ): void => emitBoxTo(get, k, lx, ly, lz, sx, sy, sz, localRotY);
  const localGeo = (
    k: AtlasThreeSurfaceKey,
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    localRotY = 0,
  ): void => emitGeoTo(get, k, geo, lx, ly, lz, sx, sy, sz, localRotY);

  const hHash = hashId(id);

  switch (p.stamp) {
    case 'baum':
    case 'tanne': {
      const s = p.stamp === 'tanne' ? 58 : 64;
      const jitter = 0.88 + ((hHash % 25) / 100);
      const sc = s * u * jitter;
      const vegFamily = resolveVegetationFamily(p.stamp, id);
      const sink = computeSlopeSink(elev, [
        sampleAtLocal(-sc * 0.35, -sc * 0.35),
        sampleAtLocal(sc * 0.35, -sc * 0.35),
        sampleAtLocal(-sc * 0.35, sc * 0.35),
        sampleAtLocal(sc * 0.35, sc * 0.35),
      ]);
      const baseOff = -sink;
      const isBirch = vegFamily === 'deciduous-birch';
      localGeo(
        isBirch ? 'bark-birch' : 'wood-dark',
        new THREE.CylinderGeometry(0.055 * sc, 0.12 * sc, 0.36 * sc + sink, 6),
        0,
        (0.17 * sc + baseOff * 0.5),
        0,
      );
      if (vegFamily === 'conifer') {
        localGeo('leaf-pine', new THREE.ConeGeometry(0.58 * sc, 0.88 * sc, 7), 0, baseOff + 0.58 * sc, 0);
        localGeo('leaf-pine', new THREE.ConeGeometry(0.46 * sc, 0.8 * sc, 7), 0, baseOff + 0.94 * sc, 0);
        emitGeoTo(getMid, 'leaf-pine', new THREE.ConeGeometry(0.32 * sc, 0.66 * sc, 6), 0, baseOff + 1.26 * sc, 0);
        emitGeoTo(getNear, 'leaf-sun', new THREE.ConeGeometry(0.18 * sc, 0.44 * sc, 5), 0, baseOff + 1.54 * sc, 0);
        emitGeoTo(
          getNear,
          'wood-dark',
          new THREE.CylinderGeometry(0.13 * sc, 0.2 * sc, 0.1 * sc, 6),
          0,
          baseOff + 0.04 * sc,
          0,
        );
      } else {
        const leafKey: AtlasThreeSurfaceKey = isBirch ? 'leaf-birch' : 'leaf';
        const sunKey: AtlasThreeSurfaceKey = isBirch ? 'leaf-birch' : 'leaf-sun';
        localGeo(leafKey, new THREE.DodecahedronGeometry(0.46 * sc, 1), 0, baseOff + 0.68 * sc, 0);
        emitGeoTo(
          getMid,
          leafKey,
          new THREE.DodecahedronGeometry(0.34 * sc, 0),
          0.25 * sc,
          baseOff + 0.6 * sc,
          0.18 * sc,
        );
        emitGeoTo(
          getMid,
          leafKey,
          new THREE.DodecahedronGeometry(0.31 * sc, 0),
          -0.23 * sc,
          baseOff + 0.64 * sc,
          -0.15 * sc,
        );
        emitGeoTo(
          getNear,
          sunKey,
          new THREE.DodecahedronGeometry(0.3 * sc, 1),
          0.08 * sc,
          baseOff + 0.96 * sc,
          0.04 * sc,
        );
        emitGeoTo(
          getNear,
          sunKey,
          new THREE.DodecahedronGeometry(0.22 * sc, 0),
          -0.16 * sc,
          baseOff + 0.88 * sc,
          0.14 * sc,
        );
      }
      aoDiscs.push({ x, y: elev - sink * 0.25 + 0.16, z, radius: sc * 0.58 });
      break;
    }
    case 'fels': {
      const crag = 24 * u;
      const rockFamily = resolveRockFamily(id);
      const sink = computeSlopeSink(elev, [
        sampleAtLocal(-crag * 0.8, 0),
        sampleAtLocal(crag * 0.8, 0),
        sampleAtLocal(0, -crag * 0.8),
        sampleAtLocal(0, crag * 0.8),
      ]);
      const offY = -sink;
      if (rockFamily === 'stratified-boulder') {
        localGeo(
          'rock',
          new THREE.DodecahedronGeometry(crag * 0.92, 0),
          0,
          offY + crag * 0.36,
          0,
          1.35,
          0.62,
          1.12,
        );
        emitGeoTo(
          getMid,
          'rock',
          new THREE.DodecahedronGeometry(crag * 0.64, 0),
          crag * 0.28,
          offY + crag * 0.56,
          -crag * 0.18,
          1.22,
          0.54,
          0.95,
        );
        emitGeoTo(
          getNear,
          'floor-moss',
          new THREE.DodecahedronGeometry(crag * 0.38, 0),
          -crag * 0.14,
          offY + crag * 0.68,
          crag * 0.1,
          1.45,
          0.26,
          1.15,
        );
        emitGeoTo(
          getNear,
          'rock',
          new THREE.DodecahedronGeometry(crag * 0.3, 0),
          -crag * 0.72,
          offY + crag * 0.16,
          crag * 0.42,
        );
      } else {
        localGeo('rock', new THREE.ConeGeometry(crag * 0.92, crag * 1.15, 7), 0, offY + crag * 0.54, 0, 1.18, 1.0, 1.04);
        emitGeoTo(
          getMid,
          'rock',
          new THREE.ConeGeometry(crag * 0.64, crag * 0.85, 6),
          crag * 0.52,
          offY + crag * 0.4,
          -crag * 0.24,
          1.1,
          1.0,
          0.95,
        );
        emitGeoTo(
          getNear,
          'rock',
          new THREE.ConeGeometry(crag * 0.52, crag * 0.72, 6),
          -crag * 0.46,
          offY + crag * 0.34,
          crag * 0.26,
          1.0,
          0.95,
          1.1,
        );
        if (crag > 11) {
          emitGeoTo(
            getMid,
            'snow',
            new THREE.ConeGeometry(crag * 0.3, crag * 0.44, 7),
            0,
            offY + crag * 0.94,
            0,
            1.08,
            1.0,
            0.96,
          );
          emitGeoTo(
            getNear,
            'snow',
            new THREE.ConeGeometry(crag * 0.2, crag * 0.3, 6),
            crag * 0.52,
            offY + crag * 0.72,
            -crag * 0.24,
          );
          mistPoints.push({ position: new THREE.Vector3(x, elev + offY + crag * 0.78, z), scale: crag * 2.2 });
        }
      }
      aoDiscs.push({ x, y: elev - sink * 0.25 + 0.16, z, radius: crag * 1.15 });
      break;
    }
    case 'haus': {
      const variant = resolveHouseArchitecturalVariant(id);
      const wallKey: AtlasThreeSurfaceKey = variant === 'cross-gable-moss' ? 'wall' : 'plaster';
      const roofKey: AtlasThreeSurfaceKey =
        variant === 'gable-tile'
          ? 'roof-tile'
          : variant === 'hip-slate'
            ? 'roof-slate'
            : variant === 'cross-gable-moss'
              ? 'roof-moss'
              : 'wood-dark';
      // Tiny SWS worldScale (extent≪1000) needs a footprint boost so stamps read as town, not dots.
      const stampBoost = u < 0.55 ? 1.35 : 1;
      const bw = 82 * u * stampBoost;
      const bd = 62 * u * stampBoost;
      const bh = 56 * u * H * stampBoost;
      const foundationDrop = computeSlopeFoundationDrop(elev, [
        sampleAtLocal(-bw * 0.5, -bd * 0.5),
        sampleAtLocal(bw * 0.5, -bd * 0.5),
        sampleAtLocal(-bw * 0.5, bd * 0.5),
        sampleAtLocal(bw * 0.5, bd * 0.5),
      ]);
      const plinthTop = bh * 0.2;
      const plinthH = plinthTop + foundationDrop;
      // Slope-anchored cobblestone foundation plinth extending cleanly below the downhill corner
      localBox('wall', 0, plinthTop - plinthH * 0.5, 0, bw * 1.08, plinthH, bd * 1.08);
      aoDiscs.push({ x, y: elev + 0.14, z, radius: Math.max(bw, bd) * 0.76 });
      if (opts.hideRoofs) {
        localBox('floor-wood', 0, 0.45, 0, bw * 0.96, 0.9, bd * 0.96);
        const wt = Math.max(2, bw * 0.07);
        const lowH = bh * 0.45;
        localBox(wallKey, 0, lowH / 2, -bd / 2 + wt / 2, bw, lowH, wt);
        localBox(wallKey, 0, lowH / 2, bd / 2 - wt / 2, bw, lowH, wt);
        localBox(wallKey, -bw / 2 + wt / 2, lowH / 2, 0, wt, lowH, bd);
        localBox(wallKey, bw / 2 - wt / 2, lowH / 2, 0, wt, lowH, bd);
      } else {
        // Main plaster/stone body
        localBox(wallKey, 0, bh * 0.56, 0, bw, bh * 0.86, bd);
        // 4 distinct architectural roof variants + Mid-LOD chimneys/ridges + Near-LOD filigree!
        if (variant === 'gable-tile') {
          const gable = createGableRoofGeometry(bw * 1.22, bh * 0.74, bd * 1.18);
          localGeo(roofKey, gable, 0, bh * 0.98, 0);
          emitBoxTo(getMid, 'wood-dark', 0, bh * 1.72, 0, bw * 0.07, bh * 0.07, bd * 1.22);
          emitBoxTo(getMid, 'wall', bw * 0.28, bh * 1.38, -bd * 0.16, bw * 0.15, bh * 0.58, bd * 0.17);
          emitBoxTo(getNear, 'wall', bw * 0.28, bh * 1.68, -bd * 0.16, bw * 0.19, bh * 0.06, bd * 0.21);
          smokePoints.push(new THREE.Vector3(x + bw * 0.24, elev + bh * 1.78, z - bd * 0.12));
        } else if (variant === 'hip-slate') {
          const hip = new THREE.ConeGeometry(Math.SQRT1_2, bh * 0.72, 4);
          hip.rotateY(Math.PI / 4);
          localGeo(roofKey, hip, 0, bh * 0.98 + bh * 0.36, 0, bw * 1.22, 1, bd * 1.22);
          emitBoxTo(getMid, 'wall', -bw * 0.22, bh * 1.34, -bd * 0.18, bw * 0.14, bh * 0.5, bd * 0.16);
          emitBoxTo(getMid, 'wall', -bw * 0.49, bh * 0.56, -bd * 0.49, bw * 0.09, bh * 0.86, bd * 0.09);
          emitBoxTo(getMid, 'wall', bw * 0.49, bh * 0.56, bd * 0.49, bw * 0.09, bh * 0.86, bd * 0.09);
          smokePoints.push(new THREE.Vector3(x - bw * 0.2, elev + bh * 1.66, z - bd * 0.15));
        } else if (variant === 'cross-gable-moss') {
          const gable = createGableRoofGeometry(bd * 1.2, bh * 0.68, bw * 1.18);
          localGeo(roofKey, gable, 0, bh * 0.98, 0, 1, 1, 1, Math.PI / 2);
          // Side annex wing + cross-ridge
          localBox(wallKey, bw * 0.36, bh * 0.42, -bd * 0.44, bw * 0.42, bh * 0.58, bd * 0.36);
          localGeo(roofKey, createGableRoofGeometry(bw * 0.46, bh * 0.34, bd * 0.4), bw * 0.36, bh * 0.7, -bd * 0.44);
          emitBoxTo(getMid, 'wood-dark', 0, bh * 1.66, 0, bw * 1.2, bh * 0.07, bd * 0.07);
          emitBoxTo(getMid, 'wall', -bw * 0.26, bh * 1.32, bd * 0.14, bw * 0.15, bh * 0.52, bd * 0.17);
          smokePoints.push(new THREE.Vector3(x - bw * 0.24, elev + bh * 1.64, z + bd * 0.12));
        } else {
          // gambrel-timber: two-slope timber barn/guildhall roof + upper loft dormer
          const gambrel = createGambrelRoofGeometry(bw * 1.2, bh * 0.78, bd * 1.18);
          localGeo('roof-tile', gambrel, 0, bh * 0.98, 0);
          emitBoxTo(getMid, 'wood-dark', 0, bh * 1.76, 0, bw * 0.08, bh * 0.08, bd * 1.22);
          emitBoxTo(getMid, 'plaster', 0, bh * 1.24, bd * 0.36, bw * 0.28, bh * 0.3, bd * 0.22);
          emitGeoTo(getMid, 'roof-slate', createGableRoofGeometry(bw * 0.32, bh * 0.18, bd * 0.26), 0, bh * 1.38, bd * 0.36);
          emitBoxTo(getNear, 'window-warm', 0, bh * 1.24, bd * 0.48, bw * 0.14, bh * 0.15, bd * 0.04);
          emitBoxTo(getMid, 'wall', bw * 0.26, bh * 1.38, -bd * 0.18, bw * 0.14, bh * 0.52, bd * 0.16);
          smokePoints.push(new THREE.Vector3(x + bw * 0.22, elev + bh * 1.72, z - bd * 0.15));
        }
        // Recessed timber door + Mid-LOD wooden awning
        localBox('wood-dark', 0, bh * 0.34, bd * 0.5 + 0.35, bw * 0.2, bh * 0.5, bd * 0.09);
        emitBoxTo(getMid, 'roof-tile', 0, bh * 0.61, bd * 0.56, bw * 0.28, bh * 0.08, bd * 0.18);
        // Near-LOD architectural detail: glowing windows, timber shutters & Fachwerk bracing
        const winKey: AtlasThreeSurfaceKey = opts.warmWindows ? 'window-warm' : 'window';
        if (opts.fullDetail) {
          const wy = bh * 0.56;
          const wh = bh * 0.2;
          const ww = bw * 0.14;
          for (const side of [1, -1]) {
            emitBoxTo(getNear, winKey, -bw * 0.29, wy, side * (bd * 0.5 + 0.38), ww, wh, bd * 0.05);
            emitBoxTo(getNear, winKey, bw * 0.29, wy, side * (bd * 0.5 + 0.38), ww, wh, bd * 0.05);
            emitBoxTo(getNear, 'wood-dark', 0, bh * 0.22, side * (bd * 0.5 + 0.22), bw * 1.03, bh * 0.055, bd * 0.045);
            emitBoxTo(getNear, 'wood-dark', 0, bh * 0.52, side * (bd * 0.5 + 0.22), bw * 1.03, bh * 0.05, bd * 0.045);
            emitBoxTo(getNear, 'wood-dark', 0, bh * 0.88, side * (bd * 0.5 + 0.22), bw * 1.03, bh * 0.055, bd * 0.045);
            emitBoxTo(getNear, 'wood-dark', -bw * 0.48, bh * 0.55, side * (bd * 0.5 + 0.22), bw * 0.055, bh * 0.72, bd * 0.045);
            emitBoxTo(getNear, 'wood-dark', bw * 0.48, bh * 0.55, side * (bd * 0.5 + 0.22), bw * 0.055, bh * 0.72, bd * 0.045);
            emitBoxTo(getNear, 'wood-dark', 0, bh * 0.7, side * (bd * 0.5 + 0.22), bw * 0.05, bh * 0.38, bd * 0.045);
          }
          // Cozy porch lantern glow on larger houses / taverns
          if (u >= 0.48) {
            torches.push({
              id: `${id}:lantern`,
              position: new THREE.Vector3(
                x + Math.sin(rotY) * (bd * 0.62),
                elev + bh * 0.46,
                z + Math.cos(rotY) * (bd * 0.62),
              ),
              radius: Math.max(46, bw * 1.65),
            });
          }
        }
      }
      break;
    }
    case 'turm': {
      const stampBoost = u < 0.55 ? 1.35 : 1;
      const bh = 104 * u * H * stampBoost;
      const bw = 44 * u * stampBoost;
      const foundationDrop = computeSlopeFoundationDrop(elev, [
        sampleAtLocal(-bw * 0.5, -bw * 0.5),
        sampleAtLocal(bw * 0.5, -bw * 0.5),
        sampleAtLocal(-bw * 0.5, bw * 0.5),
        sampleAtLocal(bw * 0.5, bw * 0.5),
      ]);
      aoDiscs.push({ x, y: elev + 0.14, z, radius: bw * 0.92 });
      localGeo(
        'wall',
        new THREE.CylinderGeometry(bw * 0.48, bw * 0.58, bh + foundationDrop, 8),
        0,
        bh * 0.5 - foundationDrop * 0.5,
        0,
      );
      if (!opts.hideRoofs) {
        emitGeoTo(getMid, 'wood-dark', new THREE.CylinderGeometry(bw * 0.6, bw * 0.54, bh * 0.08, 8), 0, bh * 0.91, 0);
        emitGeoTo(getMid, 'wall', new THREE.CylinderGeometry(bw * 0.62, bw * 0.58, bh * 0.1, 8), 0, bh * 0.98, 0);
        localGeo('roof-slate', new THREE.ConeGeometry(bw * 0.7, bh * 0.5, 8), 0, bh * 1.28, 0);
        emitGeoTo(getNear, 'gold-accent', new THREE.OctahedronGeometry(bw * 0.1, 0), 0, bh * 1.55, 0);
      }
      localBox('wood-dark', 0, bh * 0.18, bw * 0.5, bw * 0.22, bh * 0.26, bw * 0.14);
      if (opts.fullDetail) {
        emitBoxTo(getNear, 'window-warm', 0, bh * 0.56, bw * 0.5, bw * 0.14, bh * 0.12, bw * 0.1);
        emitBoxTo(getNear, 'window-warm', 0, bh * 0.76, bw * 0.5, bw * 0.14, bh * 0.12, bw * 0.1);
        localBox('window-warm', bw * 0.5, bh * 0.66, 0, bw * 0.1, bh * 0.12, bw * 0.14);
      }
      break;
    }
    case 'tisch': {
      // Heavy medieval oak trestle table with wooden trencher plates, brass tankards & lit wax candle!
      localBox('wood', 0, 29 * u, 0, 86 * u, 6.5 * u, 50 * u);
      localBox('wood-dark', 0, 25 * u, 0, 74 * u, 3 * u, 42 * u);
      for (const xx of [-32, 32]) {
        localBox('wood-dark', xx * u, 13 * u, -17 * u, 7 * u, 26 * u, 7 * u);
        localBox('wood-dark', xx * u, 13 * u, 17 * u, 7 * u, 26 * u, 7 * u);
        localBox('wood-dark', xx * u, 7 * u, 0, 6 * u, 4 * u, 38 * u);
      }
      localBox('wood-dark', 0, 9 * u, 0, 66 * u, 4 * u, 5 * u);
      // Tabletop dressing: brass candleholder + glowing flame + tankards + wooden plates
      localGeo('gold-accent', new THREE.CylinderGeometry(4.5 * u, 6 * u, 2 * u, 8), 0, 33.2 * u, 0);
      localGeo('plaster', new THREE.CylinderGeometry(1.8 * u, 2.2 * u, 8.5 * u, 8), 0, 38 * u, 0);
      localGeo('flame', new THREE.OctahedronGeometry(2.6 * u, 0), 0, 44 * u, 0);
      localGeo('gold-accent', new THREE.CylinderGeometry(2.8 * u, 3.2 * u, 6.5 * u, 8), -20 * u, 35.5 * u, 8 * u);
      localGeo('gold-accent', new THREE.CylinderGeometry(2.8 * u, 3.2 * u, 6.5 * u, 8), 22 * u, 35.5 * u, -7 * u);
      localGeo('wood-dark', new THREE.CylinderGeometry(7.5 * u, 6.5 * u, 1.4 * u, 10), -18 * u, 33 * u, -8 * u);
      localGeo('wood-dark', new THREE.CylinderGeometry(7.5 * u, 6.5 * u, 1.4 * u, 10), 18 * u, 33 * u, 9 * u);
      torches.push({
        id: `${id}:candle`,
        position: new THREE.Vector3(x, elev + 46 * u, z),
        radius: Math.max(115, 220 * u),
      });
      aoDiscs.push({ x, y: elev + 0.14, z, radius: 58 * u });
      break;
    }
    case 'stuhl': {
      // Carved medieval high-back oak chair with legs, cross-stretchers & slatted back
      localBox('wood', 0, 17 * u, 0, 42 * u, 5 * u, 40 * u);
      for (const xx of [-17, 17]) {
        for (const zz of [-16, 16]) {
          localBox('wood-dark', xx * u, 8.5 * u, zz * u, 5 * u, 17 * u, 5 * u);
        }
      }
      localBox('wood-dark', -17 * u, 35 * u, -17 * u, 5 * u, 36 * u, 5 * u);
      localBox('wood-dark', 17 * u, 35 * u, -17 * u, 5 * u, 36 * u, 5 * u);
      localBox('wood', 0, 48 * u, -17 * u, 40 * u, 8 * u, 5 * u);
      localBox('wood', 0, 32 * u, -17 * u, 34 * u, 6 * u, 4 * u);
      aoDiscs.push({ x, y: elev + 0.14, z, radius: 28 * u });
      break;
    }
    case 'fass': {
      // Iron-banded oak ale barrel + brass spigot + companion small keg
      localGeo('wood', new THREE.CylinderGeometry(23 * u, 25 * u, 50 * u, 12), 0, 25 * u, 0);
      localGeo('iron-dark', new THREE.CylinderGeometry(26 * u, 26 * u, 4.5 * u, 12), 0, 12 * u, 0);
      localGeo('iron-dark', new THREE.CylinderGeometry(26 * u, 26 * u, 4.5 * u, 12), 0, 38 * u, 0);
      localGeo('gold-accent', new THREE.CylinderGeometry(2.2 * u, 2.2 * u, 10 * u, 6), 0, 20 * u, 26 * u);
      localGeo('wood-dark', new THREE.CylinderGeometry(16 * u, 17 * u, 32 * u, 10), 34 * u, 16 * u, 12 * u);
      localGeo('iron-dark', new THREE.CylinderGeometry(18 * u, 18 * u, 3.5 * u, 10), 34 * u, 8 * u, 12 * u);
      localGeo('iron-dark', new THREE.CylinderGeometry(18 * u, 18 * u, 3.5 * u, 10), 34 * u, 24 * u, 12 * u);
      aoDiscs.push({ x, y: elev + 0.14, z, radius: 42 * u });
      break;
    }
    case 'bett':
      localBox('wood-dark', 0, 12 * u, 0, 82 * u, 22 * u, 62 * u);
      localBox('fabric-crimson', 0, 24 * u, 6 * u, 74 * u, 6 * u, 44 * u);
      localBox('plaster', 0, 26 * u, -18 * u, 64 * u, 7 * u, 16 * u);
      localBox('wood-dark', 0, 26 * u, -30 * u, 84 * u, 32 * u, 5 * u);
      break;
    case 'teppich':
      localBox('fabric-crimson', 0, 0.9 * u, 0, 84 * u, 1.6 * u, 52 * u);
      break;
    case 'treppe': {
      // Multi-floor wooden staircase connector (#1315):
      // `*-stair-top` renders as a flush stairwell landing collar (never extruding upward into OG+2),
      // while `*-stair-base` or standalone stairs render the full 8-tread upward flight.
      const stairW = 36 * u;
      const runLen = 68 * u;
      if (id.endsWith('-stair-top')) {
        localBox('wood-dark', 0, 1.2 * u, 0, stairW + 8 * u, 2.4 * u, runLen + 8 * u);
        localBox('wood', 0, 2.6 * u, 0, stairW, 1.2 * u, runLen);
        for (const side of [-1, 1]) {
          localBox('wood-dark', side * (stairW * 0.5 + 2.5 * u), 7 * u, 0, 3 * u, 11 * u, runLen + 4 * u);
        }
        aoDiscs.push({ x, y: elev + 0.14, z, radius: 40 * u });
        break;
      }
      const steps = 8;
      const riseTotal =
        opts.stairRiseTotal && opts.stairRiseTotal > 1 ? opts.stairRiseTotal : 32 * u;
      const treadH = riseTotal / steps;
      const treadD = runLen / steps;
      for (let si = 0; si < steps; si += 1) {
        const sy = (si + 0.5) * treadH;
        const sz = -runLen * 0.5 + (si + 0.5) * treadD;
        localBox('wood', 0, sy, sz, stairW, treadH * 0.95, treadD * 1.06);
      }
      for (const side of [-1, 1]) {
        localBox('wood-dark', side * (stairW * 0.5 + 1.5 * u), riseTotal * 0.5, 0, 3 * u, riseTotal * 0.35, runLen * 1.04);
      }
      aoDiscs.push({ x, y: elev + 0.14, z, radius: 40 * u });
      break;
    }
    case 'lampe': {
      localBox('wood-dark', 0, 20 * u, 0, 6 * u, 40 * u, 6 * u);
      localGeo('flame', new THREE.OctahedronGeometry(5 * u, 0), 0, 44 * u, 0);
      torches.push({
        id,
        position: new THREE.Vector3(x, elev + 46 * u, z),
        radius: Math.max(125, 420 * u),
      });
      break;
    }
    default:
      localBox('wood', 0, 22 * u, 0, 44 * u, 44 * u, 44 * u);
      localBox('wood-dark', 0, 44.5 * u, 0, 46 * u, 2.5 * u, 46 * u);
  }
}

export type SharedWorldTerrainBinding = {
  /** Sample the single authoritative world elevation at `(worldX, worldZ)`. */
  readonly sampleElevationWorld: (worldX: number, worldZ: number) => number;
  /** Map this map's local `(x, z)` into World Space `(worldX, worldZ)`. */
  readonly mapToWorld: (localX: number, localZ: number) => readonly [number, number];
  /** Group pivot's vertical scale factor and Y lift so local Y lands flush on the world terrain. */
  readonly verticalScale: number;
  readonly depthLiftY: number;
  readonly waterLevel: number;
};

export type BuildAtlasThreeSceneOptions = {
  readonly mapScale: AtlasMapScale;
  readonly look: AtlasThreeLook;
  readonly span: number;
  readonly presetId: AtlasGraphicsPresetId;
  readonly seed: string;
  readonly hideRoofs?: boolean;
  /** Play / explore mode: hide path/border wire ribbons (keep water). */
  readonly hideRoads?: boolean;
  readonly warmWindows?: boolean;
  /** Active cutaway story ceiling (#1315): null = show all stories; integer = cut above level. */
  readonly activeFloorLevel?: number | null;
  /**
   * Phase 1.3: When present (Multi-Map outdoor maps), this map renders ONLY overlays
   * (borders, roads, rivers, plazas, buildings, props) sampled onto the single shared
   * chunked world terrain — NEVER generating a second separate landmass terrain mesh.
   */
  readonly sharedWorldTerrain?: SharedWorldTerrainBinding;
  /** Local-space rects occupied by active child maps (keeps coarse parent scatter clear of settlements). */
  readonly exclusionRects?: ReadonlyArray<{
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
    readonly oriented?: {
      readonly centerX: number;
      readonly centerY: number;
      readonly extentX: number;
      readonly extentY: number;
      readonly rotationRad: number;
    };
  }>;
};

export function buildAtlasThreeScenePlan(
  doc: UnifiedCanvasDoc,
  opts: BuildAtlasThreeSceneOptions,
): AtlasThreeScenePlan {
  const plan = buildAtlasProductGeometryPlan(doc, { mapScale: opts.mapScale });
  const builders = new Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>();
  const midDetailBuilders = new Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>();
  const nearDetailBuilders = new Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>();
  const initialLodTier = resolveAtlasGeometryLodTier(opts.span, opts.mapScale, opts.presetId);
  const ensureBuilder = (
    map: Map<AtlasThreeSurfaceKey, AtlasThreeGeoBuilder>,
    k: AtlasThreeSurfaceKey,
  ): AtlasThreeGeoBuilder => {
    let b = map.get(k);
    if (!b) {
      b = new AtlasThreeGeoBuilder(ATLAS_THREE_SURFACES[k].tile);
      map.set(k, b);
    }
    return b;
  };
  const get = (k: AtlasThreeSurfaceKey): AtlasThreeGeoBuilder => ensureBuilder(builders, k);
  const getMid = (k: AtlasThreeSurfaceKey): AtlasThreeGeoBuilder =>
    ensureBuilder(midDetailBuilders, k);
  const getNear = (k: AtlasThreeSurfaceKey): AtlasThreeGeoBuilder =>
    ensureBuilder(nearDetailBuilders, k);
  const water = new AtlasThreeGeoBuilder(56);
  const ids = new Set<string>();
  const torches: { id: string; position: THREE.Vector3; radius: number }[] = [];
  const aoDiscs: AtlasThreeAoDisc[] = [];
  const smokePoints: THREE.Vector3[] = [];
  const mistPoints: { position: THREE.Vector3; scale: number }[] = [];
  const doorInstances: { matrices: THREE.Matrix4[]; ids: string[] } = { matrices: [], ids: [] };
  const up = new THREE.Vector3(0, 1, 0);

  // Phase 1.3: When shared world terrain is active on outdoor Multi-Map maps, sample
  // directly from the ONE chunked world heightfield and NEVER build a per-map terrain mesh!
  const sharedTerrain = opts.look === 'outdoor' ? opts.sharedWorldTerrain ?? null : null;
  const syntheticRelief =
    !sharedTerrain && opts.look === 'outdoor' && !doc.heightfield && doc.layers.terrain !== false
      ? synthesizeWorldReliefHeightfield(doc, opts.seed)
      : null;
  const activeTerrainHf = sharedTerrain ? null : (doc.heightfield ?? syntheticRelief);
  const waterLevel = sharedTerrain
    ? sharedTerrain.waterLevel
    : activeTerrainHf
      ? activeTerrainHf.waterLevel
      : -0.52;
  const sampleGroundY = (x: number, z: number, fallback: number): number => {
    if (sharedTerrain) {
      const [wx, wz] = sharedTerrain.mapToWorld(x, z);
      const worldY = sharedTerrain.sampleElevationWorld(wx, wz);
      if (!Number.isFinite(worldY)) return fallback;
      const safeScale = Math.max(1e-4, sharedTerrain.verticalScale);
      return (worldY - sharedTerrain.depthLiftY) / safeScale;
    }
    if (!activeTerrainHf) return fallback;
    const sampled = sampleHeightfield(activeTerrainHf, x, z);
    if (sampled === null || !Number.isFinite(sampled)) return fallback;
    return syntheticRelief ? Math.max(0.2, sampled) : sampled > fallback ? sampled : fallback;
  };
  const terrainDrivenElevation = Boolean(sharedTerrain || syntheticRelief);

  // NOTE: Infinite ocean / infinite meadow / infinite dark cavern horizon surround is rendered
  // by AtlasThreeRuntime (camera-following 28k×28k plane + sky dome + FogExp2) so zero
  // rectangular edges ever appear when zooming out!

  const maxFloorLevel =
    typeof opts.activeFloorLevel === 'number' && Number.isFinite(opts.activeFloorLevel)
      ? Math.round(opts.activeFloorLevel)
      : null;
  const floorVisible = (lvl: number): boolean => maxFloorLevel === null || lvl <= maxFloorLevel;

  const rooms = plan.primitives.filter(
    (q): q is Extract<AtlasProductGeometryPrimitive, { kind: 'area' | 'room' }> =>
      (q.kind === 'area' || q.kind === 'room') && floorVisible(q.floorLevel),
  );
  const dyR = Math.min(0.075, 0.3 / Math.max(1, rooms.length));
  const roomMaterial = new Map(doc.rooms.map((r) => [r.id, r.material] as const));
  rooms.forEach((rm, i) => {
    ids.add(rm.id);
    const matName = roomMaterial.get(rm.id);
    // Skip ocean backdrop polygons — handled seamlessly by the infinite camera-following surround.
    if (rm.id === 'g.ocean' || rm.id === 'w.ocean') {
      return;
    }
    // When shared chunked world terrain (or standalone suggestive relief) renders the ground,
    // skip landmass/biome polygons so zero stacked island slabs ever appear.
    // On settlement maps, preserve built architectural ground surfaces (`pflaster`, `holz`, `stein`)
    // such as paved plazas, timber docks/platforms, and stone courtyards!
    const isBuiltSettlementSurface =
      opts.mapScale === 'settlement' &&
      (matName === 'pflaster' || matName === 'holz' || matName === 'stein');
    const keepOverlaySurface = matName === 'pflaster' || isBuiltSettlementSurface;
    if (terrainDrivenElevation && !keepOverlaySurface) {
      return;
    }
    const cx = rm.points.reduce((a, p) => a + p[0], 0) / Math.max(1, rm.points.length);
    const cz = rm.points.reduce((a, p) => a + p[1], 0) / Math.max(1, rm.points.length);
    const baseY =
      terrainDrivenElevation && keepOverlaySurface
        ? sampleGroundY(cx, cz, 4.5) +
        (sharedTerrain
          ? (0.04 + i * 0.004) / Math.max(1e-4, sharedTerrain.verticalScale)
          : 0.38 + i * dyR)
        : -0.45 + i * dyR;
    const y = baseY + rm.floorElevationY;
    const surface: AtlasThreeSurfaceKey | 'water' = atlasThreeFloorSurface(matName, opts.mapScale);
    const b = surface === 'water' ? water : get(surface);
    for (const [ia, ib, ic] of rm.triangles) {
      const a = rm.points[ia];
      const c = rm.points[ib];
      const d = rm.points[ic];
      if (!a || !c || !d) continue;
      const va = new THREE.Vector3(a[0], y, a[1]);
      const vb = new THREE.Vector3(c[0], y, c[1]);
      const vc = new THREE.Vector3(d[0], y, d[1]);
      const n = new THREE.Vector3().subVectors(vb, va).cross(new THREE.Vector3().subVectors(vc, va));
      if (n.y >= 0) b.tri(va, vb, vc, rm.id, up);
      else b.tri(va, vc, vb, rm.id, up);
      if (rm.floorLevel > 0 && surface !== 'water') {
        const slabY = y - 1.4;
        const ua = new THREE.Vector3(a[0], slabY, a[1]);
        const ub = new THREE.Vector3(c[0], slabY, c[1]);
        const uc = new THREE.Vector3(d[0], slabY, d[1]);
        const down = new THREE.Vector3(0, -1, 0);
        if (n.y >= 0) get('wood-dark').tri(ua, uc, ub, rm.id, down);
        else get('wood-dark').tri(ua, ub, uc, rm.id, down);
      }
    }

    // V7/V8 Dornhain touch: stone village fountain, glowing corner lanterns, striped market stall & fences on plazas!
    if (opts.mapScale === 'settlement' && matName === 'pflaster' && opts.presetId !== 'lite') {
      const minX = Math.min(...rm.points.map((p) => p[0]));
      const maxX = Math.max(...rm.points.map((p) => p[0]));
      const minZ = Math.min(...rm.points.map((p) => p[1]));
      const maxZ = Math.max(...rm.points.map((p) => p[1]));
      if (maxX - minX >= 100 && maxZ - minZ >= 80) {
        const fx = (minX + maxX) * 0.5;
        const fz = (minZ + maxZ) * 0.5;
        const rimGeo = new THREE.CylinderGeometry(12, 13.8, 5, 14);
        get('wall').geometry(rimGeo, composeMatrix(fx, y + 2.5, fz, 1, 1, 1), '__fountain');
        rimGeo.dispose();
        const spireGeo = new THREE.CylinderGeometry(2.3, 3.8, 11.5, 8);
        get('wall').geometry(spireGeo, composeMatrix(fx, y + 5.7, fz, 1, 1, 1), '__fountain');
        spireGeo.dispose();
        const capGeo = new THREE.CylinderGeometry(5.8, 2.5, 2.6, 12);
        get('wall').geometry(capGeo, composeMatrix(fx, y + 10.2, fz, 1, 1, 1), '__fountain');
        capGeo.dispose();
        const poolGeo = new THREE.CylinderGeometry(10.2, 10.2, 0.7, 14);
        water.geometry(poolGeo, composeMatrix(fx, y + 4.3, fz, 1, 1, 1), '__fountain-water');
        poolGeo.dispose();
        aoDiscs.push({ x: fx, y: y + 0.14, z: fz, radius: 19 });

        // Warm medieval wooden street lanterns at plaza corners (V7/V8 evening magic!)
        const lampCorners: readonly [number, number][] = [
          [minX + 12, minZ + 12],
          [maxX - 12, minZ + 12],
          [minX + 12, maxZ - 12],
          [maxX - 12, maxZ - 12],
        ];
        for (let lc = 0; lc < lampCorners.length; lc += 1) {
          const [lx, lz] = lampCorners[lc]!;
          get('wood-dark').geometry(UNIT_BOX, composeMatrix(lx, y + 11, lz, 2.6, 22, 2.6), '__streetlamp');
          get('iron-dark').geometry(UNIT_BOX, composeMatrix(lx + 2.2, y + 21, lz, 6, 1.4, 1.8), '__streetlamp');
          get('flame').geometry(UNIT_BOX, composeMatrix(lx + 4.2, y + 19, lz, 3.2, 4, 3.2), '__streetlamp');
          torches.push({
            id: `__streetlamp-${lc}`,
            position: new THREE.Vector3(lx + 4.2, y + 19.5, lz),
            radius: 68,
          });
        }

        // Festive crimson & oak market stall tucked near the northeast plaza edge
        const sx = maxX - 30;
        const sz = minZ + 22;
        get('wood').geometry(UNIT_BOX, composeMatrix(sx, y + 5.5, sz, 24, 11, 12), '__market-stall');
        for (const px of [-11, 11]) {
          for (const pz of [-5, 5]) {
            get('wood-dark').geometry(UNIT_BOX, composeMatrix(sx + px, y + 13, sz + pz, 2, 16, 2), '__market-stall');
          }
        }
        get('fabric-crimson').geometry(UNIT_BOX, composeMatrix(sx, y + 21.5, sz, 28, 2.6, 16), '__market-stall');
        aoDiscs.push({ x: sx, y: y + 0.14, z: sz, radius: 18 });
      }
    }

    // Dungeon-Alchemist Interior Dressing: transform bare wooden/stone ground-floor rooms into rich cozy taverns!
    if (opts.mapScale === 'interior' && opts.presetId !== 'lite' && rm.floorLevel === 0) {
      const minX = Math.min(...rm.points.map((p) => p[0]));
      const maxX = Math.max(...rm.points.map((p) => p[0]));
      const minZ = Math.min(...rm.points.map((p) => p[1]));
      const maxZ = Math.max(...rm.points.map((p) => p[1]));
      const rw = maxX - minX;
      const rh = maxZ - minZ;

      // 1) Main wooden tavern hall: grand stone fireplace, crimson hearth rug, oak benches, bookshelves, wall sconces & entrance double door!
      if (matName === 'holz' && rw >= 180 && rh >= 160) {
        // Grand stone hearth fireplace on the east-north wall
        const hx = maxX - 18;
        const hz = minZ + rh * 0.48;
        get('wall-indoor').geometry(UNIT_BOX, composeMatrix(hx + 6, y + 16, hz, 24, 32, 64), '__hearth');
        get('iron-dark').geometry(UNIT_BOX, composeMatrix(hx - 2, y + 9, hz, 12, 17, 36), '__hearth');
        get('wood-dark').geometry(UNIT_BOX, composeMatrix(hx - 2, y + 21, hz, 18, 4, 72), '__hearth');
        get('wood-dark').geometry(UNIT_BOX, composeMatrix(hx - 4, y + 3, hz, 8, 5, 22), '__hearth-logs');
        get('flame').geometry(UNIT_BOX, composeMatrix(hx - 4, y + 8, hz, 7, 10, 20), '__hearth-fire');
        // Mantlepiece candles
        for (const mz of [-22, 22]) {
          get('gold-accent').geometry(UNIT_BOX, composeMatrix(hx - 4, y + 24, hz + mz, 3.5, 2, 3.5), '__hearth');
          get('plaster').geometry(UNIT_BOX, composeMatrix(hx - 4, y + 27.5, hz + mz, 2.2, 6, 2.2), '__hearth');
          get('flame').geometry(UNIT_BOX, composeMatrix(hx - 4, y + 31.5, hz + mz, 2.4, 3, 2.4), '__hearth');
        }
        torches.push({
          id: '__hearth-light',
          position: new THREE.Vector3(hx - 14, y + 18, hz),
          radius: 290,
        });

        // Cozy woven crimson-gold hearth rug in front of fireplace + central hall runner
        get('fabric-crimson').geometry(
          UNIT_BOX,
          composeMatrix(hx - 54, y + 0.7, hz, 64, 1.2, 92),
          '__tavern-rug',
        );
        get('fabric-crimson').geometry(
          UNIT_BOX,
          composeMatrix(minX + rw * 0.44, y + 0.65, maxZ - 64, 118, 1.1, 46),
          '__tavern-runner',
        );

        // Second cozy tavern booth (oak trestle table + dual wooden benches + glowing candle) in southeast corner
        const bx = maxX - 88;
        const bz = maxZ - 68;
        const boothClear = !doc.objects.some((o) => Math.hypot(o.x - bx, o.y - bz) < 75);
        if (boothClear) {
          get('wood').geometry(UNIT_BOX, composeMatrix(bx, y + 18, bz, 62, 4.5, 34), '__booth');
          get('wood-dark').geometry(UNIT_BOX, composeMatrix(bx - 22, y + 9, bz, 5, 18, 28), '__booth');
          get('wood-dark').geometry(UNIT_BOX, composeMatrix(bx + 22, y + 9, bz, 5, 18, 28), '__booth');
          get('wood').geometry(UNIT_BOX, composeMatrix(bx, y + 10.5, bz - 28, 56, 3.5, 12), '__booth');
          get('wood').geometry(UNIT_BOX, composeMatrix(bx, y + 10.5, bz + 28, 56, 3.5, 12), '__booth');
          get('gold-accent').geometry(UNIT_BOX, composeMatrix(bx + 12, y + 22.5, bz + 4, 4, 5, 4), '__booth');
          get('plaster').geometry(UNIT_BOX, composeMatrix(bx - 4, y + 23.5, bz, 2.4, 7, 2.4), '__booth');
          get('flame').geometry(UNIT_BOX, composeMatrix(bx - 4, y + 28, bz, 2.8, 3.4, 2.8), '__booth');
          torches.push({
            id: '__booth-candle',
            position: new THREE.Vector3(bx - 4, y + 30, bz),
            radius: 175,
          });
          aoDiscs.push({ x: bx, y: y + 0.14, z: bz, radius: 46 });
        }

        // Tall oak wall bookshelf / trophy cabinet along the north wall (east of bar)
        const sx = maxX - 96;
        const sz = minZ + 14;
        get('wood-dark').geometry(UNIT_BOX, composeMatrix(sx, y + 15, sz, 66, 30, 14), '__shelf');
        get('wood').geometry(UNIT_BOX, composeMatrix(sx, y + 8, sz + 3, 58, 2, 10), '__shelf');
        get('wood').geometry(UNIT_BOX, composeMatrix(sx, y + 17, sz + 3, 58, 2, 10), '__shelf');
        get('bottle-emerald').geometry(UNIT_BOX, composeMatrix(sx - 18, y + 12.5, sz + 3, 4.5, 8, 4.5), '__shelf');
        get('fabric-crimson').geometry(UNIT_BOX, composeMatrix(sx + 4, y + 12.5, sz + 3, 14, 7.5, 8), '__shelf');
        get('gold-accent').geometry(UNIT_BOX, composeMatrix(sx + 20, y + 21, sz + 3, 5, 6, 5), '__shelf');

        // Heavy carved oak tavern double entrance doors on south wall
        const dxDoor = minX + rw * 0.44;
        get('wood-dark').geometry(UNIT_BOX, composeMatrix(dxDoor, y + 13, maxZ - 3, 52, 26, 11), '__tavern-door');
        get('iron-dark').geometry(UNIT_BOX, composeMatrix(dxDoor, y + 8, maxZ - 8.5, 48, 2.2, 1.2), '__tavern-door');
        get('iron-dark').geometry(UNIT_BOX, composeMatrix(dxDoor, y + 19, maxZ - 8.5, 48, 2.2, 1.2), '__tavern-door');
        get('gold-accent').geometry(UNIT_BOX, composeMatrix(dxDoor - 4, y + 13, maxZ - 9, 2.4, 2.4, 2.4), '__tavern-door');
        get('gold-accent').geometry(UNIT_BOX, composeMatrix(dxDoor + 4, y + 13, maxZ - 9, 2.4, 2.4, 2.4), '__tavern-door');

        // Warm wrought-iron wall sconces around perimeter for rich golden-amber ambiance
        const sconces: readonly [number, number][] = [
          [minX + 12, minZ + rh * 0.52],
          [minX + 12, maxZ - 48],
          [minX + rw * 0.55, minZ + 12],
          [maxX - 48, maxZ - 12],
        ];
        for (let sc = 0; sc < sconces.length; sc += 1) {
          const [scx, scz] = sconces[sc]!;
          get('iron-dark').geometry(UNIT_BOX, composeMatrix(scx, y + 17, scz, 4, 8, 4), '__sconce');
          get('flame').geometry(UNIT_BOX, composeMatrix(scx, y + 22, scz, 3.6, 4.5, 3.6), '__sconce');
          torches.push({
            id: `__sconce-${sc}`,
            position: new THREE.Vector3(scx, y + 24, scz),
            radius: 195,
          });
        }
      }

      // 2) Tavern stone bar corner (e.g. `g.tav.bar`): carved L-shaped oak counter, tap kegs, bottle shelf & barstools!
      if (matName === 'stein' && rw >= 80 && rw <= 200 && rh >= 50 && rh <= 130) {
        const hasWoodHall = doc.rooms.some((r) => r.material === 'holz' && r.w >= 180);
        if (hasWoodHall) {
          // Main front bar counter along south edge + return along east edge
          get('wood-dark').geometry(UNIT_BOX, composeMatrix(minX + rw * 0.5, y + 10, maxZ - 6, rw - 8, 20, 14), '__bar-counter');
          get('wood').geometry(UNIT_BOX, composeMatrix(minX + rw * 0.5, y + 20.8, maxZ - 6, rw - 2, 3, 18), '__bar-counter');
          get('gold-accent').geometry(UNIT_BOX, composeMatrix(minX + rw * 0.5, y + 3.5, maxZ + 3, rw - 10, 1.8, 1.8), '__bar-counter');
          get('wood-dark').geometry(UNIT_BOX, composeMatrix(maxX - 6, y + 10, minZ + rh * 0.5, 14, 20, rh - 10), '__bar-counter');
          get('wood').geometry(UNIT_BOX, composeMatrix(maxX - 6, y + 20.8, minZ + rh * 0.5, 18, 3, rh - 4), '__bar-counter');

          // 3 brass-tapped ale kegs + emerald bottles along the back bar
          for (let k = 0; k < 3; k += 1) {
            const kx = minX + 26 + k * 34;
            const kz = minZ + 18;
            const kegGeo = new THREE.CylinderGeometry(8.5, 9, 18, 10);
            get('wood').geometry(kegGeo, composeMatrix(kx, y + 11, kz, 1, 1, 1), '__bar-keg');
            kegGeo.dispose();
            const hoopGeo = new THREE.CylinderGeometry(9.4, 9.4, 2, 10);
            get('iron-dark').geometry(hoopGeo, composeMatrix(kx, y + 16, kz, 1, 1, 1), '__bar-keg');
            hoopGeo.dispose();
            get('bottle-emerald').geometry(UNIT_BOX, composeMatrix(kx + 14, y + 25.5, maxZ - 6, 3.2, 8.5, 3.2), '__bar-bottle');
          }
          // 3 carved oak barstools along the front of the bar
          for (let s = 0; s < 3; s += 1) {
            const stx = minX + 28 + s * 38;
            const stz = maxZ + 18;
            const seatGeo = new THREE.CylinderGeometry(8, 8, 2.5, 10);
            get('wood').geometry(seatGeo, composeMatrix(stx, y + 14, stz, 1, 1, 1), '__barstool');
            seatGeo.dispose();
            const legGeo = new THREE.CylinderGeometry(2.4, 4.5, 13, 6);
            get('wood-dark').geometry(legGeo, composeMatrix(stx, y + 7, stz, 1, 1, 1), '__barstool');
            legGeo.dispose();
            aoDiscs.push({ x: stx, y: y + 0.14, z: stz, radius: 11 });
          }
          // Warm bar lantern
          get('gold-accent').geometry(UNIT_BOX, composeMatrix(maxX - 8, y + 25, maxZ - 6, 5, 6, 5), '__bar-lamp');
          get('flame').geometry(UNIT_BOX, composeMatrix(maxX - 8, y + 29, maxZ - 6, 3.5, 4, 3.5), '__bar-lamp');
          torches.push({
            id: '__bar-lantern',
            position: new THREE.Vector3(maxX - 8, y + 31, maxZ - 6),
            radius: 210,
          });
        }
      }
    }
  });

  if (doc.layers.roads !== false) {
    const paths = plan.primitives.filter(
      (q): q is Extract<AtlasProductGeometryPrimitive, { kind: 'path' }> =>
        q.kind === 'path' && floorVisible(q.floorLevel),
    );
    const dyS = Math.min(0.03, 0.12 / Math.max(1, paths.length));
    const strokeMaterial = new Map(doc.strokes.map((s) => [s.id, s.material] as const));
    const hideRoadWires = Boolean(opts.hideRoads);
    paths.forEach((pt, i) => {
      ids.add(pt.id);
      const matName = strokeMaterial.get(pt.id);
      // Rivers & mountain ridges are already sculpted directly into the suggestive 3D terrain!
      if (syntheticRelief && (matName === 'wasser' || matName === 'stein')) {
        return;
      }
      const surface = atlasThreeFloorSurface(matName, opts.mapScale);
      // Play mode: drop world path/border wire clutter; keep settlement streets + water.
      if (hideRoadWires && opts.mapScale !== 'settlement' && surface !== 'water') {
        return;
      }
      // World shared terrain: political stein borders are cartography, not 3D wire fences.
      if (sharedTerrain && opts.mapScale === 'world' && matName === 'stein') {
        return;
      }
      const isSharedMacroStroke = Boolean(sharedTerrain && opts.mapScale === 'world');
      const effectiveWidth = isSharedMacroStroke
        ? Math.min(pt.width, surface === 'water' ? 3.2 : 4.8)
        : pt.width;
      // Skip hairline strokes that read as debug wires even in edit mode.
      if (effectiveWidth < 2.4 && surface !== 'water') {
        return;
      }
      const lift = 0.55 + i * dyS;
      const strokeBaseY = -0.14 + i * dyS + pt.floorElevationY;
      buildRibbon(
        surface === 'water' ? water : get(surface),
        pt.points,
        effectiveWidth,
        strokeBaseY,
        pt.id,
        terrainDrivenElevation && pt.floorElevationY === 0
          ? (rx, rz) =>
            sampleGroundY(rx, rz, 4.5) +
            (sharedTerrain ? (0.18 + i * 0.015) / Math.max(1e-4, sharedTerrain.verticalScale) : lift)
          : undefined,
      );
    });
  }

  const defaultWallH = opts.mapScale === 'interior' ? 24 : opts.mapScale === 'settlement' ? 9 : 4;
  const doorsByWall = new Map<string, Extract<AtlasProductGeometryPrimitive, { kind: 'door' }>[]>();
  for (const q of plan.primitives) {
    if (q.kind !== 'door' || !floorVisible(q.floorLevel)) continue;
    const list = doorsByWall.get(q.wallId) ?? [];
    list.push(q);
    doorsByWall.set(q.wallId, list);
  }
  const wallKey: AtlasThreeSurfaceKey = opts.look === 'indoor' ? 'wall-indoor' : 'wall';
  for (const q of plan.primitives) {
    if (q.kind !== 'wall' || !floorVisible(q.floorLevel)) continue;
    ids.add(q.id);
    const wallH = typeof q.height === 'number' && q.height > 0 ? q.height : defaultWallH;
    const wallBaseY = -0.42 + q.floorElevationY;
    const dx = q.end[0] - q.start[0];
    const dz = q.end[1] - q.start[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.02) continue;
    const thick = Math.max(0.4, q.width);
    const doors = (doorsByWall.get(q.id) ?? []).slice().sort((a, b) => a.t - b.t);
    const pt = (t: number): readonly [number, number] => [
      q.start[0] + dx * t,
      q.start[1] + dz * t,
    ];
    let cursor = 0;
    for (const dr of doors) {
      ids.add(dr.id);
      const half = Math.min(0.45, Math.max(0.2, dr.width) / (2 * length));
      const a = Math.max(cursor, dr.t - half);
      const b = Math.min(1, dr.t + half);
      if (a - cursor > 1e-3) wallBox(get(wallKey), pt(cursor), pt(a), thick, wallBaseY, wallH, q.id);
      const rot = Math.atan2(-dz, dx);
      const jambW = Math.max(0.25, thick * 0.45);
      const [mx, mz] = pt((a + b) / 2);
      const spanW = Math.max(0.2, (b - a) * length);

      if (dr.openingKind === 'window') {
        const sillH = wallH * 0.34;
        const winTop = wallH * 0.78;
        const lintelH = wallH - winTop;
        wallBox(get(wallKey), pt(a), pt(b), thick, wallBaseY, sillH, q.id);
        if (lintelH > 0.2) wallBox(get(wallKey), pt(a), pt(b), thick, wallBaseY + winTop, lintelH, q.id);
        const winH = winTop - sillH;
        const winCenterY = wallBaseY + sillH + winH * 0.5;
        get(opts.warmWindows ? 'window-warm' : 'window').geometry(
          UNIT_BOX,
          composeMatrix(mx, winCenterY, mz, spanW, winH * 0.88, Math.max(0.2, thick * 0.28), rot),
          dr.id,
        );
        get('wood-dark').geometry(
          UNIT_BOX,
          composeMatrix(mx, winCenterY, mz, jambW, winH, thick * 1.15, rot),
          dr.id,
        );
        get('wood-dark').geometry(
          UNIT_BOX,
          composeMatrix(mx, wallBaseY + sillH, mz, spanW + jambW, jambW, thick * 1.24, rot),
          dr.id,
        );
      } else {
        const doorH = dr.openingKind === 'arch' ? wallH * 0.84 : wallH * 0.72;
        const lintelH = wallH - doorH;
        if (lintelH > 0.2) wallBox(get(wallKey), pt(a), pt(b), thick, wallBaseY + doorH, lintelH, q.id);
        for (const endT of [a, b]) {
          const [jx, jz] = pt(endT);
          doorInstances.matrices.push(
            composeMatrix(jx, wallBaseY + doorH / 2, jz, jambW, doorH, thick * 1.18, rot),
          );
          doorInstances.ids.push(dr.id);
        }
        doorInstances.matrices.push(
          composeMatrix(mx, wallBaseY + doorH, mz, spanW, jambW, thick * 1.2, rot),
        );
        doorInstances.ids.push(dr.id);
      }
      cursor = Math.max(cursor, b);
    }
    if (1 - cursor > 1e-3) wallBox(get(wallKey), pt(cursor), pt(1), thick, wallBaseY, wallH, q.id);

    // Architectural interior detailing: oak wainscoting baseboard, beveled capstone & corner timber pilasters!
    if (opts.mapScale === 'interior' && opts.presetId !== 'lite') {
      const capKey: AtlasThreeSurfaceKey = doc.rooms.some((r) => r.material === 'holz') ? 'wood-dark' : 'rock';
      wallBox(get(capKey), q.start, q.end, thick * 1.24, wallBaseY + wallH, 1.8, '__wall-cap');
      wallBox(get(capKey), q.start, q.end, thick * 1.22, wallBaseY, 4.2, '__wall-base');
      const postCount = Math.max(2, Math.round(length / 95) + 1);
      for (let pi = 0; pi < postCount; pi += 1) {
        const [px, pz] = pt(pi / Math.max(1, postCount - 1));
        get(capKey).geometry(
          UNIT_BOX,
          composeMatrix(px, wallBaseY + wallH * 0.5, pz, thick * 1.45, wallH + 2.4, thick * 1.45),
          '__wall-pilaster',
        );
      }
    }
  }

  const objAngles = new Map(doc.objects.map((o) => [o.id, o.angle ?? 0] as const));
  const resolvedFloors = resolveDocFloors(doc);
  // Settlement outdoor must keep full fachwerk stamps even when localSpan is inflated by tiny world scale.
  const fullDetail =
    opts.presetId === 'high' || opts.span < 380 || opts.mapScale === 'settlement';
  const showCanonicalObjects =
    opts.mapScale === 'world' ? doc.layers.terrain !== false : doc.layers.objects !== false;
  if (showCanonicalObjects) {
    for (const q of plan.primitives) {
      if (q.kind !== 'prop' && q.kind !== 'building_footprint') continue;
      if (!floorVisible(q.floorLevel)) continue;
      if (sharedTerrain && opts.mapScale === 'world') {
        const [wx, wz] = sharedTerrain.mapToWorld(q.x, q.y);
        const worldElev = sharedTerrain.sampleElevationWorld(wx, wz);
        // Prevent legacy world-overview landmarks from floating in open deep ocean
        if (worldElev < sharedTerrain.waterLevel - 0.6) continue;
      }
      ids.add(q.id);
      const groundElevation = sampleGroundY(q.x, q.y, -0.35) + q.floorElevationY;
      if (sharedTerrain && opts.mapScale === 'world') {
        emitMacroLandmarkMarker(get, q, { groundElevation });
      } else {
        let stairRiseTotal: number | undefined;
        if (q.stamp === 'treppe' && !q.id.endsWith('-stair-top')) {
          const upperFloor = resolvedFloors.find((fl) => fl.level > q.floorLevel);
          if (upperFloor) {
            const span = floorElevationY(resolvedFloors, upperFloor.level) - q.floorElevationY;
            if (span > 1) stairRiseTotal = span;
          }
        }
        emitCanonicalProp(get, getMid, getNear, q, objAngles.get(q.id) ?? 0, torches, aoDiscs, smokePoints, mistPoints, {
          fullDetail,
          hideRoofs: Boolean(opts.hideRoofs),
          warmWindows: Boolean(opts.warmWindows),
          groundElevation,
          stairRiseTotal,
          sampleGroundY,
        });
      }
    }
  }

  const terrain =
    !sharedTerrain && doc.layers.terrain !== false && activeTerrainHf
      ? buildBlendedTerrain(activeTerrainHf, opts.span)
      : null;

  // Suggestive scenery scatter (ATL3-D01 #1327) grouped by kind for InstancedMesh rendering.
  // On macro world/continent/country maps in continuous Shared World Space, skip giant macro
  // scatter trees/mountains completely so real 4-WE settlements never sit beside 40-WE macro props.
  const scatter =
    sharedTerrain && opts.mapScale === 'world'
      ? { format: 'atl3-d01-scatter-plan-v1' as const, seed: opts.seed, presetId: opts.presetId, maxBudget: 0, instances: [] }
      : buildAtlasSceneScatter({
          doc,
          seed: opts.seed,
          mapScale: opts.mapScale,
          presetId: opts.presetId,
          elevationSampler:
            sharedTerrain || activeTerrainHf ? (x, y) => sampleGroundY(x, y, 0) : undefined,
          exclusionRects: opts.exclusionRects,
        });
  const scatterByGroup = new Map<string, {
    readonly kind: AtlasScatterKind;
    readonly minLodTier: AtlasGeometryLodTier;
    readonly matrices: THREE.Matrix4[];
  }>();
  for (const inst of scatter.instances) {
    const minLodTier = inst.minLodTier ?? 'far';
    const groupKey = `${inst.kind}|${minLodTier}`;
    let group = scatterByGroup.get(groupKey);
    if (!group) {
      group = { kind: inst.kind, minLodTier, matrices: [] };
      scatterByGroup.set(groupKey, group);
    }
    group.matrices.push(
      composeMatrix(
        inst.x,
        inst.elevation,
        inst.y,
        inst.scale,
        inst.scale,
        inst.scale,
        inst.rotationRad,
      ),
    );
    if (inst.kind === 'oak' || inst.kind === 'birch' || inst.kind === 'pine' || inst.kind === 'mountain') {
      aoDiscs.push({
        x: inst.x,
        y: inst.elevation + 0.14,
        z: inst.y,
        radius: inst.kind === 'mountain' ? inst.scale * 46 : inst.scale * 24,
      });
    }
    if (inst.kind === 'mountain' && mistPoints.length < 18) {
      mistPoints.push({
        position: new THREE.Vector3(inst.x, inst.elevation + inst.scale * 36, inst.y),
        scale: inst.scale * 72,
      });
    }
  }
  const scatterBatches: AtlasThreeScatterBatch[] = [];
  for (const group of scatterByGroup.values()) {
    if (group.matrices.length > 0) scatterBatches.push(group);
  }

  // Compute exact content bounding box so every map (e.g. Taverne at 200..600) frames dead-center!
  let minCX = Infinity;
  let maxCX = -Infinity;
  let minCZ = Infinity;
  let maxCZ = -Infinity;
  for (const r of doc.rooms) {
    if (r.id === 'w.ocean' || r.id === 'g.ocean') continue;
    const pts = r.points && r.points.length >= 3
      ? r.points
      : [
        [r.x, r.y],
        [r.x + r.w, r.y + r.h],
      ];
    for (const [px, pz] of pts) {
      if (px < minCX) minCX = px;
      if (px > maxCX) maxCX = px;
      if (pz < minCZ) minCZ = pz;
      if (pz > maxCZ) maxCZ = pz;
    }
  }
  for (const o of doc.objects) {
    if (o.x < minCX) minCX = o.x;
    if (o.x > maxCX) maxCX = o.x;
    if (o.y < minCZ) minCZ = o.y;
    if (o.y > maxCZ) maxCZ = o.y;
  }
  const hasBounds = Number.isFinite(minCX) && Number.isFinite(maxCX) && maxCX > minCX;
  const contentBounds: AtlasThreeContentBounds = hasBounds
    ? {
      centerX: (minCX + maxCX) * 0.5,
      centerZ: (minCZ + maxCZ) * 0.5,
      fitSpan:
        opts.mapScale === 'world'
          ? Math.max(360, Math.min(500, Math.max(maxCX - minCX, maxCZ - minCZ) * 0.54))
          : opts.mapScale === 'settlement'
            ? Math.max(175, Math.min(280, Math.max(maxCX - minCX, maxCZ - minCZ) * 0.58))
            : // Interior: prefer a room-scale frame (not the entire 0..1000 floor plate).
              Math.max(95, Math.min(165, Math.max(maxCX - minCX, maxCZ - minCZ) * 0.28)),
    }
    : {
      centerX: 500,
      centerZ: 500,
      fitSpan: opts.mapScale === 'world' ? 430 : opts.mapScale === 'settlement' ? 210 : 130,
    };

  return {
    builders,
    midDetailBuilders,
    nearDetailBuilders,
    initialLodTier,
    water,
    terrain,
    waterLevel,
    contentBounds,
    doorInstances,
    scatterBatches,
    aoDiscs,
    smokePoints,
    mistPoints,
    torches,
    ids,
    look: opts.look,
    mapScale: opts.mapScale,
  };
}

/** Build shared multi-cluster geometry for instanced suggestive scatter kinds across far/mid/near LOD tiers. */
export function buildAtlasScatterGeometry(
  kind: AtlasScatterKind,
  lodTier: AtlasGeometryLodTier = 'near',
): {
  readonly parts: readonly { readonly geo: THREE.BufferGeometry; readonly surface: AtlasThreeSurfaceKey }[];
} {
  switch (kind) {
    case 'pine': {
      const segs = lodTier === 'far' ? 5 : 8;
      const trunk = new THREE.CylinderGeometry(2.2, 4.6, 17, 6);
      trunk.translate(0, 8.5, 0);
      const c1 = new THREE.ConeGeometry(23, 28, segs);
      c1.scale(1.08, 1, 0.94);
      c1.translate(0, 22, 0);
      const parts: Array<{ readonly geo: THREE.BufferGeometry; readonly surface: AtlasThreeSurfaceKey }> = [
        { geo: trunk, surface: 'wood-dark' },
        { geo: c1, surface: 'leaf-pine' },
      ];
      if (lodTier !== 'far') {
        const c2 = new THREE.ConeGeometry(18.5, 26, segs);
        c2.rotateY(0.42);
        c2.translate(0.8, 36, -0.6);
        parts.push({ geo: c2, surface: 'leaf-pine' });
      }
      if (lodTier === 'near') {
        const c3 = new THREE.ConeGeometry(13.5, 22, 7);
        c3.rotateY(0.85);
        c3.translate(-0.6, 49, 0.5);
        const c4 = new THREE.ConeGeometry(7.8, 16, 6);
        c4.translate(0, 59, 0);
        parts.push({ geo: c3, surface: 'leaf' }, { geo: c4, surface: 'leaf-sun' });
      }
      return { parts };
    }
    case 'birch': {
      const detail = lodTier === 'far' ? 0 : 1;
      const trunk = new THREE.CylinderGeometry(2.0, 3.8, 21, 6);
      trunk.translate(0, 10.5, 0);
      const c1 = new THREE.DodecahedronGeometry(16.5, detail);
      c1.scale(1.12, 0.95, 1.04);
      c1.translate(0, 28, 0);
      const parts: Array<{ readonly geo: THREE.BufferGeometry; readonly surface: AtlasThreeSurfaceKey }> = [
        { geo: trunk, surface: 'bark-birch' },
        { geo: c1, surface: 'leaf-birch' },
      ];
      if (lodTier !== 'far') {
        const c2 = new THREE.DodecahedronGeometry(13, detail);
        c2.translate(8, 34, 4);
        parts.push({ geo: c2, surface: 'leaf-sun' });
      }
      if (lodTier === 'near') {
        const c3 = new THREE.DodecahedronGeometry(11, 1);
        c3.translate(-7, 35, -5);
        parts.push({ geo: c3, surface: 'leaf-birch' });
      }
      return { parts };
    }
    case 'oak': {
      const detail = lodTier === 'far' ? 0 : 1;
      const trunk = new THREE.CylinderGeometry(3.4, 5.8, 18, 7);
      trunk.translate(0, 9, 0);
      const base = new THREE.DodecahedronGeometry(19, detail);
      base.scale(1.16, 0.88, 1.08);
      base.translate(0, 27, 0);
      const parts: Array<{ readonly geo: THREE.BufferGeometry; readonly surface: AtlasThreeSurfaceKey }> = [
        { geo: trunk, surface: 'wood-dark' },
        { geo: base, surface: 'leaf' },
      ];
      if (lodTier !== 'far') {
        const sideA = new THREE.DodecahedronGeometry(13.5, detail);
        sideA.translate(-11, 29, 7);
        const sideB = new THREE.DodecahedronGeometry(12.5, detail);
        sideB.translate(10, 28, -8);
        parts.push({ geo: sideA, surface: 'leaf' }, { geo: sideB, surface: 'leaf' });
      }
      if (lodTier === 'near') {
        const top = new THREE.DodecahedronGeometry(14.5, 1);
        top.translate(4, 37, -2);
        parts.push({ geo: top, surface: 'leaf-sun' });
      }
      return { parts };
    }
    case 'bush': {
      const g = new THREE.DodecahedronGeometry(11, lodTier === 'near' ? 1 : 0);
      g.scale(1.28, 0.72, 1.12);
      g.translate(0, 6, 0);
      return { parts: [{ geo: g, surface: 'leaf-sun' }] };
    }
    case 'flower': {
      const g = new THREE.DodecahedronGeometry(5.5, 0);
      g.scale(1.3, 0.48, 1.3);
      g.translate(0, 2.4, 0);
      return { parts: [{ geo: g, surface: 'flower' }] };
    }
    case 'mountain': {
      const segs = lodTier === 'far' ? 5 : 7;
      const base = new THREE.ConeGeometry(46, 78, segs);
      base.scale(1.22, 1, 0.92);
      base.translate(0, 35, 0);
      const parts: Array<{ readonly geo: THREE.BufferGeometry; readonly surface: AtlasThreeSurfaceKey }> = [
        { geo: base, surface: 'rock' },
      ];
      if (lodTier !== 'far') {
        const shoulder = new THREE.ConeGeometry(31, 56, 6);
        shoulder.rotateY(0.5);
        shoulder.translate(23, 24, -14);
        const capMain = new THREE.ConeGeometry(16, 30, segs);
        capMain.scale(1.18, 1, 0.9);
        capMain.translate(0, 61, 0);
        parts.push({ geo: shoulder, surface: 'rock' }, { geo: capMain, surface: 'snow' });
      }
      if (lodTier === 'near') {
        const ridge = new THREE.ConeGeometry(25, 44, 6);
        ridge.rotateY(-0.4);
        ridge.translate(-20, 19, 13);
        const capSub = new THREE.ConeGeometry(10.5, 19, 6);
        capSub.translate(23, 44, -14);
        parts.push({ geo: ridge, surface: 'rock' }, { geo: capSub, surface: 'snow' });
      }
      return { parts };
    }
    case 'fence': {
      const postL = new THREE.BoxGeometry(2.6, 13, 2.6);
      postL.translate(-9, 6.5, 0);
      const postR = new THREE.BoxGeometry(2.6, 13, 2.6);
      postR.translate(9, 6.5, 0);
      const railTop = new THREE.BoxGeometry(21, 2.2, 1.8);
      railTop.translate(0, 10.5, 0);
      const railLow = new THREE.BoxGeometry(21, 2.0, 1.8);
      railLow.translate(0, 5.2, 0);
      return {
        parts: [
          { geo: postL, surface: 'wood-dark' },
          { geo: postR, surface: 'wood-dark' },
          { geo: railTop, surface: 'wood' },
          { geo: railLow, surface: 'wood' },
        ],
      };
    }
    case 'milestone': {
      const plinth = new THREE.BoxGeometry(9.5, 4, 7.5);
      plinth.translate(0, 2, 0);
      const stele = new THREE.CylinderGeometry(3.2, 4.2, 14, 6);
      stele.translate(0, 10, 0);
      return {
        parts: [
          { geo: plinth, surface: 'rock' },
          { geo: stele, surface: 'wall' },
        ],
      };
    }
    case 'scree': {
      const a = new THREE.DodecahedronGeometry(8.5, 0);
      a.scale(1.4, 0.55, 1.1);
      a.translate(-3, 3.2, 1.5);
      const b = new THREE.DodecahedronGeometry(6.2, 0);
      b.scale(1.25, 0.5, 1.15);
      b.translate(5.5, 2.4, -2.5);
      return {
        parts: [
          { geo: a, surface: 'rock' },
          { geo: b, surface: 'rock' },
        ],
      };
    }
    case 'barrel': {
      const g = new THREE.CylinderGeometry(7, 8, 15, 8);
      g.translate(0, 7.5, 0);
      return { parts: [{ geo: g, surface: 'wood' }] };
    }
    case 'crate': {
      const g = new THREE.BoxGeometry(13, 13, 13);
      g.translate(0, 6.5, 0);
      return { parts: [{ geo: g, surface: 'wood-dark' }] };
    }
    case 'rubble': {
      const g = new THREE.DodecahedronGeometry(6.5, 0);
      g.scale(1.3, 0.48, 1.1);
      g.translate(0, 2.5, 0);
      return { parts: [{ geo: g, surface: 'rock' }] };
    }
    case 'rock':
    default: {
      const g = new THREE.DodecahedronGeometry(13, lodTier === 'near' ? 1 : 0);
      g.scale(1.25, 0.75, 1.05);
      g.translate(0, 7, 0);
      return { parts: [{ geo: g, surface: 'rock' }] };
    }
  }
}
