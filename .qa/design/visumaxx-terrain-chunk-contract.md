# Visumaxx Terrain-Chunk-Vertrag (`sagatree-world-terrain-chunks-v1`)

- **Status:** Verbindlich für Shared Chunked World Terrain (Phase 1, 2026-11-26)
- **Domain-Quelle:** `src/domains/world/atlas/atlas-world-terrain-chunks.ts`
- **Renderer-Konsument:** `src/infrastructure/world/atlas-three/atlas-three-world-terrain.ts`
- **Bridge-Zugang:** `window.__sagatreeAtlas.getState().terrain`

---

## 1. Grundprinzip: EINE Welt, EIN Boden — regionenfähig (UA-HF-STREAM)

Die **Existenz** der Welt liegt in Places/Maps/Hierarchy (kein zweiter World Store).
**Generiertes Terrain** kommt als eine oder mehrere Heightfield-**Regionen** mit eigenen
Welt-AABBs (beliebige `originX/originZ` — **kein** Hardcode „Welt ≡ `[0..1000]`“).

- **Landmassen / Kontinente** = Zellen mit `h >= waterLevel` **innerhalb einer Region**
- **Ozean-Boden** = Zellen mit `h < waterLevel` im **selben** Regions-Raster
- **Außerhalb aller Regionen** = tiefer Ozean ohne erfundene Geografie (nicht begehbar ohne Mesh)
- **Küstenlinie** = physikalischer Nulldurchgang `h = waterLevel` (kein separates Land-Polygon-System)
- **Länder & Orte** = Overlays auf dem Regions-Boden — niemals gestapelte Landmassen-Inseln
- **Lokale Detail-Reliefs** = `AtlasWorldHeightfieldOverlay` in `sampleWorldHeight(...)`
- **Multi-Region (Option A):** `atlas-world-terrain-regions.ts` wählt aktive Regionen und ruft
  `planWorldTerrainChunks` **pro Region** auf (Quadtree/LOD/Keep-Coarse unverändert)

---

## 2. Quadtree-Chunk-Layout & LOD-Stufen

Kachelgröße = `regionSpan / 2^lod` (Beispiel unten: Regions-Spannweite **1000** wie Terra Cona;
andere Regionen z. B. Isle Nordlicht ~320 haben proportional kleinere Kacheln).

| `lodLevel` | Gitter (`2^lod × 2^lod`) | Kachelgröße @ span=1000 | Logische Zellen | Typische Skala |
|---:|---:|---:|---:|---|
| `0` | `1 × 1` | `1000.0` | `64 × 64` | Region / Keep-Coarse-Basis (pro Region) |
| `1` | `2 × 2` | `500.0` | `64 × 64` | Kontinent-Sektor |
| `2` | `4 × 4` | `250.0` | `64 × 64` | Land / Region |
| `3` | `8 × 8` | `125.0` | `64 × 64` | Provinz / Tal |
| `4` | `16 × 16` | `62.5` | `64 × 64` | Umland / Siedlungsgürtel |
| `5` | `32 × 32` | `31.25` | `64 × 64` | Ort / Straße (Dornhain) |

### Deterministische Chunk-ID

```text
L<lodLevel>:<gridX>:<gridZ>                 (single-region / lokal)
R<regionId>:L<lodLevel>:<gridX>:<gridZ>     (multi-region Option A)
```

Beispiele: `"L0:0:0"`, `"Rterra-cona:L2:1:2"`, `"Rsynthetic.isle-nordlicht:L0:0:0"`.

### `AtlasTerrainChunkDescriptor` (Visumaxx-GPU-Culling-Vertrag)

```ts
type AtlasTerrainChunkDescriptor = {
  readonly chunkId: string;
  readonly lodLevel: number;
  readonly gridX: number;
  readonly gridZ: number;
  readonly resolution: number;     // aktuelle Triangulierung (z. B. 16 / 32)
  readonly logicalCells: number;   // 64 (kanonische Kachel-Größe)
  readonly boundsWorld: { minX: number; minZ: number; maxX: number; maxZ: number };
  readonly minY: number;           // konservative vertikale AABB für GPU-Frustum-Culling
  readonly maxY: number;
  readonly centerX: number;
  readonly centerZ: number;
  readonly worldSize: number;
  readonly isCoarseBase: boolean;  // Keep-Coarse-Basis (nie durch Marker ersetzt)
  readonly distanceToFocus: number;
  readonly screenSizePx: number;
  readonly regionId?: string;      // gesetzt bei Multi-Region Option A
};
```

---

## 3. Nahtfreiheit, Speicher & Visumaxx-Anschluss

1. **Kein monolithisches RAM-Array:** Chunks werden erst on-demand über `sampleWorldChunkHeightGrid(source, descriptor)` innerhalb des gepolsterten Frustums (`frustumPadRatio = 0.45`) erzeugt und beim Verlassen sauber disposed (`liveGeometryCount → 0` beim Teardown).
2. **Rissfreie LOD-Übergänge:** Jede Chunk-Kachel trägt einen abwärts gefalteten Rand-Skirt (`-1.2` Welt-Einheiten), sodass grobe und feine Nachbar-Chunks ohne T-Junction-Spalten aneinanderliegen.
3. **Keep-Coarse-Garantie:** `L0:0:0` bleibt als grobe Basis immer aktiv (tiefere LOD-Kacheln heben sich um winziges LOD-Offset `+0.03 * lodLevel` ohne Z-Fighting ab).
4. **Visumaxx-GPU-Drop-In:** Ein künftiger Visumaxx-Renderer liest exakt dieselben `AtlasTerrainChunkDescriptor`-Objekte aus `planWorldTerrainChunks(...)` (bzw. `getState().terrain.chunks`), bindet je Chunk `boundsWorld` + `[minY, maxY]` in den GPU-Frustum-Culler und lädt dieselben `sampleWorldChunkHeightGrid`-Kacheln als Height-Textur / Storage-Buffer.
