/**
 * terra-cona-tiles — Azgaar Terra Cona hi-res PNG tile grid math (Draufsicht).
 * Location: src/domains/world/auenwelt/terra-cona-tiles.ts
 *
 * Pack layout: rows A–M (13) × cols 1–21 (273 tiles). World bounds map to
 * DEFAULT_ATLAS_BOUNDS (0…1000); overview PNG stays the far-zoom fallback.
 */

export const TERRA_CONA_TILE_ROWS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
] as const;

export const TERRA_CONA_TILE_COL_COUNT = 21;
export const TERRA_CONA_TILE_ROW_COUNT = TERRA_CONA_TILE_ROWS.length;

/**
 * Screen px a single tile must cover before hi-res tiles start drawing over the overview.
 * Tuned for Maps-smooth mid→local: tiles fade in earlier than the old hard 220px cut.
 */
export const TERRA_CONA_TILE_MIN_SCREEN_PX = 140;

/** Prefetch tiles into cache before they are large enough to draw (adjacent + upcoming zoom). */
export const TERRA_CONA_TILE_PREFETCH_SCREEN_PX = 90;

/** Tile opacity reaches 1.0 at this on-screen size (smooth crossfade from overview PNG). */
export const TERRA_CONA_TILE_FULL_OPACITY_SCREEN_PX = 220;

/** Extra tile rings to keep loaded around the viewport (anti-flicker while panning). */
export const TERRA_CONA_TILE_PRELOAD_PAD_TILES = 1.75;

/** Max concurrent tile Image() downloads. */
export const TERRA_CONA_TILE_MAX_INFLIGHT = 10;

/** Soft LRU cache size for decoded tile bitmaps. */
export const TERRA_CONA_TILE_CACHE_MAX = 48;

export type TerraConaTileLayerSpec = {
  readonly urlTemplate: string;
  readonly rows: number;
  readonly cols: number;
  readonly rowLetters: readonly string[];
  /** Azgaar native map size (informational; canvas uses 0…1000). */
  readonly azgaarWidth: number;
  readonly azgaarHeight: number;
};

export type TerraConaTileRect = {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly url: string;
};

export const DEFAULT_TERRA_CONA_TILE_LAYER: TerraConaTileLayerSpec = {
  urlTemplate: '/auenwelt/terra-cona-tiles/{id}.png',
  rows: TERRA_CONA_TILE_ROW_COUNT,
  cols: TERRA_CONA_TILE_COL_COUNT,
  rowLetters: TERRA_CONA_TILE_ROWS,
  azgaarWidth: 1512,
  azgaarHeight: 781,
};

export function parseTerraConaTileLayer(raw: unknown): TerraConaTileLayerSpec | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const urlTemplate = typeof o.urlTemplate === 'string' ? o.urlTemplate.trim() : '';
  const rows = typeof o.rows === 'number' && Number.isFinite(o.rows) ? Math.floor(o.rows) : 0;
  const cols = typeof o.cols === 'number' && Number.isFinite(o.cols) ? Math.floor(o.cols) : 0;
  if (!urlTemplate.includes('{id}') || rows < 1 || cols < 1) return null;
  const letters = Array.isArray(o.rowLetters)
    ? o.rowLetters.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [...TERRA_CONA_TILE_ROWS];
  if (letters.length < rows) return null;
  return {
    urlTemplate,
    rows,
    cols,
    rowLetters: letters.slice(0, rows),
    azgaarWidth:
      typeof o.azgaarWidth === 'number' && Number.isFinite(o.azgaarWidth)
        ? o.azgaarWidth
        : DEFAULT_TERRA_CONA_TILE_LAYER.azgaarWidth,
    azgaarHeight:
      typeof o.azgaarHeight === 'number' && Number.isFinite(o.azgaarHeight)
        ? o.azgaarHeight
        : DEFAULT_TERRA_CONA_TILE_LAYER.azgaarHeight,
  };
}

export function terraConaTileId(rowLetter: string, col1Based: number): string {
  return `${rowLetter}${col1Based}`;
}

export function terraConaTileUrl(spec: TerraConaTileLayerSpec, id: string): string {
  return spec.urlTemplate.replace('{id}', id);
}

/**
 * List tiles intersecting a canvas-space AABB. World rect is typically 0…1000.
 */
export function listVisibleTerraConaTiles(input: {
  readonly spec: TerraConaTileLayerSpec;
  readonly worldX: number;
  readonly worldY: number;
  readonly worldW: number;
  readonly worldH: number;
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}): readonly TerraConaTileRect[] {
  const { spec, worldX, worldY, worldW, worldH, minX, minY, maxX, maxY } = input;
  if (worldW <= 0 || worldH <= 0 || maxX <= minX || maxY <= minY) return [];
  const tw = worldW / spec.cols;
  const th = worldH / spec.rows;
  const col0 = Math.max(0, Math.floor((minX - worldX) / tw));
  const col1 = Math.min(spec.cols - 1, Math.floor((maxX - worldX) / tw));
  const row0 = Math.max(0, Math.floor((minY - worldY) / th));
  const row1 = Math.min(spec.rows - 1, Math.floor((maxY - worldY) / th));
  if (col1 < col0 || row1 < row0) return [];
  const out: TerraConaTileRect[] = [];
  for (let r = row0; r <= row1; r += 1) {
    const letter = spec.rowLetters[r];
    if (!letter) continue;
    for (let c = col0; c <= col1; c += 1) {
      const id = terraConaTileId(letter, c + 1);
      out.push({
        id,
        row: r,
        col: c,
        x: worldX + c * tw,
        y: worldY + r * th,
        w: tw,
        h: th,
        url: terraConaTileUrl(spec, id),
      });
    }
  }
  return out;
}

/** On-screen width of one grid tile at the current camera scale. */
export function terraConaTileScreenPx(
  pixelsPerUnit: number,
  worldW: number,
  cols: number,
): number {
  if (!(pixelsPerUnit > 0) || cols < 1 || worldW <= 0) return 0;
  return (worldW / cols) * pixelsPerUnit;
}

/** True when zoomed in enough that hi-res tiles should draw over the overview PNG. */
export function shouldLoadTerraConaTiles(
  pixelsPerUnit: number,
  worldW: number,
  cols: number,
  minScreenPx: number = TERRA_CONA_TILE_MIN_SCREEN_PX,
): boolean {
  return terraConaTileScreenPx(pixelsPerUnit, worldW, cols) >= minScreenPx;
}

/** True when tiles should be fetched into cache (earlier than draw threshold). */
export function shouldPrefetchTerraConaTiles(
  pixelsPerUnit: number,
  worldW: number,
  cols: number,
  prefetchScreenPx: number = TERRA_CONA_TILE_PREFETCH_SCREEN_PX,
): boolean {
  return terraConaTileScreenPx(pixelsPerUnit, worldW, cols) >= prefetchScreenPx;
}

/**
 * Smooth 0…1 opacity for drawing tiles over the overview (avoids hard pop-in).
 * 0 below min draw size; 1 at/above full-opacity size.
 */
export function terraConaTileDrawOpacity(
  screenPx: number,
  minScreenPx: number = TERRA_CONA_TILE_MIN_SCREEN_PX,
  fullScreenPx: number = TERRA_CONA_TILE_FULL_OPACITY_SCREEN_PX,
): number {
  if (!(screenPx > 0) || screenPx < minScreenPx) return 0;
  if (fullScreenPx <= minScreenPx) return 1;
  const t = Math.max(0, Math.min(1, (screenPx - minScreenPx) / (fullScreenPx - minScreenPx)));
  // smoothstep
  return Math.round(t * t * (3 - 2 * t) * 1000) / 1000;
}
