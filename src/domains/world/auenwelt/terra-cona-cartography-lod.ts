/**
 * terra-cona-cartography-lod — Google-Maps-style zoom tiers for Terra Cona Draufsicht.
 * Location: src/domains/world/auenwelt/terra-cona-cartography-lod.ts
 *
 * Pure domain (no React / DOM / Three). Span is half-visible height in world units (WE),
 * matching `atlasSpanFromScale` / the on-canvas `~N WE` readout (~1149 WE ≈ full overview).
 *
 * Tiers (progressive reveal — evoke, don't dump every burg at once):
 *  - out  (world):   basemap + 23 state labels; soft borders; no burg clutter
 *  - mid  (region):  clearer borders, provinces, capitals + major burgs
 *  - in   (local):   all nearby burg labels; rivers/roads at full weight; hi-res tiles
 */

export type TerraConaCartographyTier = 'out' | 'mid' | 'in';

export type TerraConaLabelKind = 'state' | 'province' | 'capital' | 'burg';

export type TerraConaLabelPresentation = {
  readonly opacity: number;
  readonly visible: boolean;
  readonly showText: boolean;
};

/** Validated atlas label from generator_meta (Azgaar / Terra Cona). */
export type AtlasGeneratorLabel = {
  readonly id: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly kind?: string;
  readonly rank?: number;
};

/**
 * Boundary parse for `generator_meta.atlasLabels`. Rejects malformed entries
 * instead of casting stored JSON into the render path (domains stay Zod-free).
 */
export function parseAtlasGeneratorLabels(raw: unknown): readonly AtlasGeneratorLabel[] | null {
  if (!Array.isArray(raw)) return null;
  const out: AtlasGeneratorLabel[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const o = entry as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id.trim() : '';
    const text = typeof o.text === 'string' ? o.text.trim() : '';
    const x = typeof o.x === 'number' && Number.isFinite(o.x) ? o.x : NaN;
    const y = typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : NaN;
    if (!id || !text || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    const kind = typeof o.kind === 'string' ? o.kind : undefined;
    const rank = typeof o.rank === 'number' && Number.isFinite(o.rank) ? o.rank : undefined;
    out.push({
      id,
      text,
      x,
      y,
      ...(kind ? { kind } : {}),
      ...(rank !== undefined ? { rank } : {}),
    });
  }
  return out.length > 0 ? out : null;
}

export type TerraConaOverlayWeights = {
  readonly tier: TerraConaCartographyTier;
  readonly stateFillAlpha: number;
  readonly stateBorderAlpha: number;
  readonly stateBorderWidth: number;
  readonly riverAlpha: number;
  readonly riverWidthScale: number;
  readonly roadAlpha: number;
  readonly roadWidthScale: number;
  readonly capitalStampAlpha: number;
  readonly burgStampAlpha: number;
};

/**
 * Span thresholds in WE. Calibrated against the product overview camera (~1100–1200 WE)
 * and local settlement zoom (< ~300 WE).
 */
export const TERRA_CONA_CARTOGRAPHY_LOD = {
  /** World overview → region. */
  outToMidSpan: 820,
  /** Region → local. */
  midToInSpan: 340,

  /** Province labels fade in as span shrinks. */
  provinceFadeStart: 780,
  provinceFadeFull: 520,

  /** Capitals appear slightly earlier than provinces (landmarks). */
  capitalFadeStart: 920,
  capitalFadeFull: 600,

  /** Major burgs (high Azgaar rank) in mid tier. */
  majorBurgRankMin: 12,
  majorBurgFadeStart: 520,
  majorBurgFadeFull: 340,

  /** Ordinary burgs only when zoomed in locally. */
  burgFadeStart: 300,
  burgFadeFull: 160,

  /** State names soften once deep in a province (local still shows nearby). */
  stateFadeOutStart: 240,
  stateFadeOutFull: 100,
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Inverted: 0 when span >= fadeStart, 1 when span <= fadeFull. */
function fadeInBySpan(span: number, fadeStart: number, fadeFull: number): number {
  return 1 - smoothstep(fadeFull, fadeStart, span);
}

export function terraConaCartographyTier(span: number): TerraConaCartographyTier {
  if (!(span > 0) || !Number.isFinite(span)) return 'out';
  if (span >= TERRA_CONA_CARTOGRAPHY_LOD.outToMidSpan) return 'out';
  if (span >= TERRA_CONA_CARTOGRAPHY_LOD.midToInSpan) return 'mid';
  return 'in';
}

export function normalizeTerraConaLabelKind(kind: string | null | undefined): TerraConaLabelKind {
  const k = (kind ?? 'burg').toLowerCase();
  if (k === 'state') return 'state';
  if (k === 'province') return 'province';
  if (k === 'capital') return 'capital';
  return 'burg';
}

/**
 * Progressive label opacity for Azgaar atlasLabels on the Draufsicht canvas.
 * `rank` is optional Azgaar importance (higher = more important); used for major burgs.
 */
export function computeTerraConaLabelPresentation(input: {
  readonly kind: string | null | undefined;
  readonly span: number;
  readonly rank?: number | null;
}): TerraConaLabelPresentation {
  const kind = normalizeTerraConaLabelKind(input.kind);
  const span = Number.isFinite(input.span) ? Math.max(0, input.span) : 1200;
  const L = TERRA_CONA_CARTOGRAPHY_LOD;

  if (kind === 'state') {
    // Fully opaque at overview/mid; softens only when deeply zoomed into a locale.
    const fade = smoothstep(L.stateFadeOutFull, L.stateFadeOutStart, span);
    // Keep a readable floor so empire names never vanish completely at local zoom.
    const opacity = Math.round(Math.max(0.35, fade) * 1000) / 1000;
    return { opacity, visible: opacity > 0.05, showText: opacity > 0.12 };
  }

  if (kind === 'province') {
    const opacity = Math.round(fadeInBySpan(span, L.provinceFadeStart, L.provinceFadeFull) * 1000) / 1000;
    return { opacity, visible: opacity > 0.04, showText: opacity > 0.16 };
  }

  if (kind === 'capital') {
    const opacity = Math.round(fadeInBySpan(span, L.capitalFadeStart, L.capitalFadeFull) * 1000) / 1000;
    return { opacity, visible: opacity > 0.04, showText: opacity > 0.16 };
  }

  const rank = typeof input.rank === 'number' && Number.isFinite(input.rank) ? input.rank : 0;
  const isMajor = rank >= L.majorBurgRankMin;
  if (isMajor) {
    const opacity =
      Math.round(fadeInBySpan(span, L.majorBurgFadeStart, L.majorBurgFadeFull) * 1000) / 1000;
    return { opacity, visible: opacity > 0.04, showText: opacity > 0.18 };
  }

  const opacity = Math.round(fadeInBySpan(span, L.burgFadeStart, L.burgFadeFull) * 1000) / 1000;
  return { opacity, visible: opacity > 0.04, showText: opacity > 0.18 };
}

/** Vector overlay weights (fills, borders, rivers, roads, stamps) by zoom span. */
export function computeTerraConaOverlayWeights(span: number): TerraConaOverlayWeights {
  const s = Number.isFinite(span) ? Math.max(0, span) : 1200;
  const tier = terraConaCartographyTier(s);
  const L = TERRA_CONA_CARTOGRAPHY_LOD;

  // Borders: soft wash at overview → crisp mid → slightly softer when deep local (basemap carries).
  const borderClarity = fadeInBySpan(s, 1100, L.midToInSpan);
  const stateFillAlpha = Math.round((0.1 + 0.14 * borderClarity) * 1000) / 1000;
  const stateBorderAlpha = Math.round((0.35 + 0.45 * borderClarity) * 1000) / 1000;
  const stateBorderWidth = Math.round((1.2 + 1.4 * borderClarity) * 100) / 100;

  const riverAlpha = Math.round(fadeInBySpan(s, 900, 380) * 1000) / 1000;
  const riverWidthScale = Math.round((0.55 + 0.55 * riverAlpha) * 100) / 100;

  const roadAlpha = Math.round(fadeInBySpan(s, 420, 200) * 1000) / 1000;
  const roadWidthScale = Math.round((0.7 + 0.5 * roadAlpha) * 100) / 100;

  const capitalStampAlpha =
    Math.round(fadeInBySpan(s, L.capitalFadeStart, L.capitalFadeFull) * 1000) / 1000;
  const burgStampAlpha = Math.round(fadeInBySpan(s, L.burgFadeStart, L.burgFadeFull) * 1000) / 1000;

  return {
    tier,
    stateFillAlpha,
    stateBorderAlpha,
    stateBorderWidth,
    riverAlpha,
    riverWidthScale,
    roadAlpha,
    roadWidthScale,
    capitalStampAlpha,
    burgStampAlpha,
  };
}
