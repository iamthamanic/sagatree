#!/usr/bin/env node
/**
 * auenwelt-terra-cona-convert — Azgaar Terra Cona → Auenwelt unified canvas fixture.
 * Location: scripts/auenwelt-terra-cona-convert.mjs
 *
 * Usage:
 *   node scripts/auenwelt-terra-cona-convert.mjs \
 *     --json /path/to/Terra_Cona_Full.json \
 *     --png /path/to/Terra_Cona.png
 *
 * Writes:
 *   .qa/fixtures/auenwelt-v1/unified-canvas/terra-cona-world.json (incl. heightfield)
 *   .qa/fixtures/auenwelt-v1/unified-canvas/vlonvhel-settlement.json
 *   .qa/fixtures/auenwelt-v1/terra-cona-meta.json
 *   .qa/fixtures/auenwelt-v1/terra-cona-hierarchy.json
 *   .qa/fixtures/auenwelt-v1/basemap/terra-cona.png
 *   public/auenwelt/terra-cona-basemap.png
 */
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  if (i >= 0 && process.argv[i + 1]) return resolve(process.argv[i + 1]);
  return fallback;
}

const azPath = arg(
  '--json',
  resolve(
    process.env.HOME || '',
    '.cursor/projects/Users-halteverbotsocialmacpro-Desktop-arsvivai-2-DEV-PROJEKTE-sagatree/attachments/92e5e0cf-a692-4df8-8e98-2e6d48a52d2e/Terra_Cona_Full_2026-11-30-21-32.json',
  ),
);
const pngPath = arg(
  '--png',
  resolve(
    process.env.HOME || '',
    '.cursor/projects/Users-halteverbotsocialmacpro-Desktop-arsvivai-2-DEV-PROJEKTE-sagatree/assets/Terra_Cona_2026-11-30-21-32-5430b72c-9868-4090-895e-dda5a2775642.png',
  ),
);

const data = JSON.parse(readFileSync(azPath, 'utf8'));
const { cells, vertices, states, burgs, rivers, routes } = data.pack;
const W = data.info.width;
const H = data.info.height;
const sx = (x) => (x / W) * 1000;
const sy = (y) => (y / H) * 1000;
const MATERIALS = ['gras', 'erde', 'sand', 'stein', 'holz', 'pflaster'];

function round1(n) {
  return Math.round(n * 10) / 10;
}



function materialForState(state) {
  const t = String(state.type || '').toLowerCase();
  if (t.includes('naval') || t.includes('river')) return 'sand';
  if (t.includes('nomadic')) return 'erde';
  if (t.includes('hunting')) return 'holz';
  return MATERIALS[(state.i || 0) % MATERIALS.length];
}

function edgeKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function stateRings(cellIds) {
  const edges = new Map();
  for (const ci of cellIds) {
    const cell = cells[ci];
    if (!cell?.v || cell.v.length < 3) continue;
    const vs = cell.v;
    for (let i = 0; i < vs.length; i += 1) {
      const a = vs[i];
      const b = vs[(i + 1) % vs.length];
      const k = edgeKey(a, b);
      const prev = edges.get(k);
      if (prev) prev.count += 1;
      else edges.set(k, { a, b, count: 1 });
    }
  }
  const adj = new Map();
  for (const { a, b, count } of edges.values()) {
    if (count !== 1) continue;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b);
    adj.get(b).push(a);
  }
  const used = new Set();
  const rings = [];
  for (const start of adj.keys()) {
    for (const firstNb of adj.get(start) || []) {
      const ek0 = edgeKey(start, firstNb);
      if (used.has(ek0)) continue;
      const ring = [start];
      let prev = start;
      let cur = firstNb;
      used.add(ek0);
      let guard = 0;
      while (cur !== start && guard++ < 20000) {
        ring.push(cur);
        const nbs = adj.get(cur) || [];
        let next = null;
        for (const n of nbs) {
          const ek = edgeKey(cur, n);
          if (n !== prev && !used.has(ek)) {
            next = n;
            break;
          }
        }
        if (next == null) {
          for (const n of nbs) {
            if (n === start) {
              next = start;
              break;
            }
          }
        }
        if (next == null) break;
        used.add(edgeKey(cur, next));
        prev = cur;
        cur = next;
      }
      if (ring.length >= 3) rings.push(ring);
    }
  }
  return rings
    .map((ring) =>
      ring
        .map((vi) => {
          const p = vertices[vi]?.p;
          return p ? [p[0], p[1]] : null;
        })
        .filter(Boolean),
    )
    .filter((r) => r.length >= 3);
}

function simplifyRing(pts, maxPts) {
  if (pts.length <= maxPts) return pts;
  const step = Math.ceil(pts.length / maxPts);
  const out = [];
  for (let i = 0; i < pts.length; i += step) out.push(pts[i]);
  const first = out[0];
  const last = out[out.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) out.push([first[0], first[1]]);
  return out.length >= 3 ? out : pts;
}

function bbox(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}


/** Azgaar sea level (~20). SagaTree waterLevel = 0. */
const AZ_SEA = 20;
const HF_COLS = 81;
const HF_ROWS = 81;
const HF_CELL = 1000 / (HF_COLS - 1);

function hash2(x, z, seed) {
  let n = (Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ (seed | 0)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return (n >>> 0) / 4294967295;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, z, seed) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = fade(x - x0);
  const fz = fade(z - z0);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x, z, seed) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < 4; o += 1) {
    sum += valueNoise(x * freq, z * freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / norm;
}

/**
 * Height→Mesh: interpolate Azgaar cell.h onto SagaTree heightfield; FBM fills
 * micro-relief gaps (SagaTree generator), rivers carve valleys.
 */
function buildTerraConaHeightfield() {
  const samples = [];
  for (const c of cells) {
    if (!c?.p || typeof c.h !== 'number') continue;
    samples.push({ x: sx(c.p[0]), z: sy(c.p[1]), h: c.h });
  }
  const raw = new Float32Array(HF_COLS * HF_ROWS);
  const searchR = HF_CELL * 3.5;
  for (let r = 0; r < HF_ROWS; r += 1) {
    const z = r * HF_CELL;
    for (let c = 0; c < HF_COLS; c += 1) {
      const x = c * HF_CELL;
      let wSum = 0;
      let hSum = 0;
      let bestD = Infinity;
      let bestH = AZ_SEA;
      for (const s of samples) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bestD) {
          bestD = d;
          bestH = s.h;
        }
        if (d > searchR) continue;
        const w = 1 / (d * d + 0.35);
        wSum += w;
        hSum += s.h * w;
      }
      const azH = wSum > 0 ? hSum / wSum : bestH;
      // Map Azgaar → world units (Dornhain-class relief ~±12…35)
      let elev = (azH - AZ_SEA) * 0.72;
      const detail = (fbm(x * 0.018, z * 0.018, 803099) - 0.5) * (azH >= AZ_SEA ? 3.2 : 1.4);
      elev += detail;
      raw[r * HF_COLS + c] = elev;
    }
  }
  // River valley carve (reuse stroke points already in world space after build — applied later)
  return raw;
}

function finalizeHeightfield(rawElev, riverStrokes, settlementCenters) {
  const heights = new Array(HF_COLS * HF_ROWS);
  for (let r = 0; r < HF_ROWS; r += 1) {
    const z = r * HF_CELL;
    for (let c = 0; c < HF_COLS; c += 1) {
      const x = c * HF_CELL;
      let h = rawElev[r * HF_COLS + c];
      for (const rv of riverStrokes) {
        let bestD = Infinity;
        for (let i = 0; i + 1 < rv.points.length; i += 1) {
          const a = rv.points[i];
          const b = rv.points[i + 1];
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const len2 = dx * dx + dz * dz || 1;
          let t = ((x - a[0]) * dx + (z - a[1]) * dz) / len2;
          t = Math.max(0, Math.min(1, t));
          const px = a[0] + dx * t;
          const pz = a[1] + dz * t;
          bestD = Math.min(bestD, Math.hypot(x - px, z - pz));
        }
        const riverW = Math.max(6, (rv.width || 1.2) * 1.1);
        if (bestD < riverW * 1.9 && h > 0.4) {
          const t = Math.max(0, 1 - bestD / (riverW * 1.9));
          h = h * (1 - t * t * 0.5) + 0.55 * (t * t * 0.5);
        }
      }
      for (const [sx0, sz0] of settlementCenters) {
        const d = Math.hypot(x - sx0, z - sz0);
        if (d < 18) {
          const t = 1 - d / 18;
          const plateau = Math.max(3.5, Math.min(10, h));
          h = h * (1 - t * 0.55) + plateau * (t * 0.55);
        }
      }
      // Kill square-world shelf: sink outer AABB rim under waterLevel for infinite ocean blend.
      const edgeDist = Math.min(c, HF_COLS - 1 - c, r, HF_ROWS - 1 - r) * HF_CELL;
      const rim = 70;
      if (edgeDist < rim) {
        const et = Math.max(0, edgeDist / rim);
        const smoothEdge = et * et * (3 - 2 * et);
        h = -13 * (1 - smoothEdge) + h * smoothEdge;
      }
      heights[r * HF_COLS + c] = Math.round(h * 10) / 10;
    }
  }
  return {
    format: 'sagatree-atlas-heightfield-v1',
    version: 1,
    assetRef: { kind: 'inline', version: 1 },
    originX: 0,
    originZ: 0,
    cellSize: HF_CELL,
    cols: HF_COLS,
    rows: HF_ROWS,
    heights,
    waterLevel: 0,
  };
}

/** Deterministic forest/veg stamps from Azgaar biomes (mid/local LOD density via cartography). */
function buildForestStamps(maxCount = 90) {
  const FOREST = new Set([5, 6, 7, 8, 9]);
  const out = [];
  for (const c of cells) {
    if (!c?.p || !FOREST.has(c.biome) || !(c.h >= AZ_SEA)) continue;
    const x = round1(sx(c.p[0]));
    const y = round1(sy(c.p[1]));
    const n = hash2(Math.round(x * 10), Math.round(y * 10), 42);
    if (n > 0.22) continue; // thin sample
    const pine = c.biome === 9 || n > 0.14;
    out.push({
      id: `w.tc.veg.${c.i}`,
      type: pine ? 'tanne' : 'baum',
      x,
      y,
      size: pine ? 0.42 : 0.48,
    });
    if (out.length >= maxCount) break;
  }
  return out;
}

/**
 * Dornhain-class settlement exterior for the spike capital (Vlonvhel).
 * Local 0…1000 canvas; Herberge at (328,528) matching demo building anchor.
 */
function buildVlonvhelSettlementCanvas() {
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
  const heights = [];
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
      // Keep town pad dry/flat under plaza/buildings
      if (x >= 220 && x <= 560 && z >= 380 && z <= 560) {
        h = Math.min(h, -0.8);
      }
      heights.push(Math.round(h * 10) / 10);
    }
  }
  return {
    format: 'sagatree-unified-atlas-v1',
    layers: {
      terrain: true,
      roads: true,
      region: true,
      city: true,
      interior: true,
      drawings: true,
      objects: true,
      grid: false,
    },
    layerLocks: {},
    rooms: [
      { id: 'v.plaza', material: 'pflaster', x: 300, y: 420, w: 180, h: 140 },
      { id: 'v.block-a', material: 'stein', x: 220, y: 380, w: 90, h: 80 },
      { id: 'v.block-b', material: 'holz', x: 460, y: 400, w: 100, h: 90 },
      { id: 'v.block-c', material: 'erde', x: 500, y: 520, w: 70, h: 60 },
      { id: 'v.yard', material: 'gras', x: 180, y: 520, w: 80, h: 70 },
      { id: 'v.orchard', material: 'gras', x: 560, y: 380, w: 90, h: 70 },
      { id: 'v.dock-pad', material: 'holz', x: 160, y: 600, w: 70, h: 40 },
      { id: 'v.green', material: 'gras', x: 400, y: 560, w: 100, h: 60 },
    ],
    strokes: [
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
          [400, 560],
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
    ],
    objects: [
      { id: 'v.herberge', type: 'haus', x: 328, y: 528, size: 0.65, height: 2.4 },
      { id: 'v.market', type: 'haus', x: 378, y: 488, size: 0.52, height: 1.8 },
      { id: 'v.hall', type: 'haus', x: 430, y: 450, size: 0.58, height: 2.1 },
      { id: 'v.watch', type: 'turm', x: 452, y: 430, size: 0.48, height: 3.2 },
      { id: 'v.smith', type: 'haus', x: 290, y: 460, size: 0.45, height: 1.6 },
      { id: 'v.cottage-a', type: 'haus', x: 510, y: 540, size: 0.4, height: 1.4 },
      { id: 'v.cottage-b', type: 'haus', x: 250, y: 560, size: 0.38, height: 1.3 },
      { id: 'v.cottage-c', type: 'haus', x: 470, y: 560, size: 0.36, height: 1.25 },
      { id: 'v.cottage-d', type: 'haus', x: 540, y: 470, size: 0.37, height: 1.3 },
      { id: 'v.cottage-e', type: 'haus', x: 210, y: 430, size: 0.35, height: 1.2 },
      { id: 'v.mill', type: 'haus', x: 190, y: 610, size: 0.42, height: 1.7 },
      { id: 'v.chapel', type: 'haus', x: 490, y: 410, size: 0.5, height: 2.0 },
      { id: 'v.oak-a', type: 'baum', x: 280, y: 460, size: 0.55 },
      { id: 'v.oak-b', type: 'baum', x: 500, y: 520, size: 0.5 },
      { id: 'v.oak-c', type: 'baum', x: 200, y: 480, size: 0.48 },
      { id: 'v.oak-d', type: 'baum', x: 420, y: 580, size: 0.46 },
      { id: 'v.oak-e', type: 'baum', x: 580, y: 420, size: 0.5 },
      { id: 'v.pine-a', type: 'tanne', x: 250, y: 540, size: 0.48 },
      { id: 'v.pine-b', type: 'tanne', x: 540, y: 400, size: 0.45 },
      { id: 'v.pine-c', type: 'tanne', x: 600, y: 500, size: 0.44 },
      { id: 'v.pine-d', type: 'tanne', x: 170, y: 540, size: 0.42 },
      { id: 'v.rock', type: 'fels', x: 430, y: 540, size: 0.4 },
      { id: 'v.rock-b', type: 'fels', x: 560, y: 560, size: 0.35 },
      { id: 'v.crate', type: 'kiste', x: 350, y: 505, size: 0.28 },
      { id: 'v.crate-b', type: 'kiste', x: 365, y: 498, size: 0.24 },
      { id: 'v.barrel', type: 'fass', x: 340, y: 515, size: 0.26 },
      { id: 'v.barrel-b', type: 'fass', x: 355, y: 520, size: 0.24 },
      { id: 'v.barrel-c', type: 'fass', x: 300, y: 510, size: 0.22 },
      { id: 'v.lamp-a', type: 'lampe', x: 360, y: 480, size: 0.22 },
      { id: 'v.lamp-b', type: 'lampe', x: 420, y: 500, size: 0.22 },
      { id: 'v.stall-crate', type: 'kiste', x: 390, y: 470, size: 0.3 },
    ],
    walls: [],
    doors: [],
    demoSeed: false,
    heightfield: {
      format: 'sagatree-atlas-heightfield-v1',
      version: 1,
      assetRef: { kind: 'inline', version: 1 },
      originX,
      originZ,
      cellSize,
      cols: hfCols,
      rows: hfRows,
      heights,
      waterLevel: -3,
    },
    _auenweltSource: 'terra-cona-vlonvhel-settlement-v2',
  };
}


// Heightfield owns land/ocean mesh — no flat state fill slabs (Dornhain Visumaxx rule:
// countries = overlays/borders on ONE shared heightfield, never stacked landmass islands).
const rooms = [];
const stateBorderStrokes = [];
const stateList = states.filter((s) => s && s.i > 0);
const cellsByState = new Map();
for (const c of cells) {
  if (!c?.state) continue;
  if (!cellsByState.has(c.state)) cellsByState.set(c.state, []);
  cellsByState.get(c.state).push(c.i);
}

const labels = [];
for (const st of stateList) {
  const ids = cellsByState.get(st.i) || [];
  const rings = stateRings(ids)
    .map((r) => simplifyRing(r, 180))
    .sort((a, b) => b.length - a.length)
    .slice(0, 4);
  rings.forEach((ring, ri) => {
    const pts = ring.map(([x, y]) => [Math.round(sx(x) * 10) / 10, Math.round(sy(y) * 10) / 10]);
    const cleaned = [];
    for (const p of pts) {
      const prev = cleaned[cleaned.length - 1];
      if (!prev || Math.hypot(prev[0] - p[0], prev[1] - p[1]) > 0.4) cleaned.push(p);
    }
    if (cleaned.length < 3) return;
    // Close ring for stroke border
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    const closed =
      first[0] === last[0] && first[1] === last[1] ? cleaned : [...cleaned, [first[0], first[1]]];
    stateBorderStrokes.push({
      id: `w.tc.border.${st.i}${ri ? `.i${ri}` : ''}`,
      material: 'stein',
      width: 1.6,
      points: closed,
    });
  });
  const burg = burgs.find((b) => b && b.i === st.capital);
  let lx;
  let ly;
  if (burg) {
    lx = sx(burg.x);
    ly = sy(burg.y);
  } else {
    const centerCell = cells[st.center];
    if (centerCell?.p) {
      lx = sx(centerCell.p[0]);
      ly = sy(centerCell.p[1]);
    }
  }
  if (lx != null) {
    labels.push({
      id: `w.tc.label.state.${st.i}`,
      text: st.fullName || st.name,
      x: Math.round(lx * 10) / 10,
      y: Math.round(ly * 10) / 10,
      kind: 'state',
      rank: ids.length,
      stateId: st.i,
    });
  }
}

const strokes = [...stateBorderStrokes];
for (const r of rivers) {
  if (!r?.cells || r.cells.length < 2) continue;
  const pts = [];
  for (const ci of r.cells) {
    const c = cells[ci];
    if (!c?.p) continue;
    pts.push([Math.round(sx(c.p[0]) * 10) / 10, Math.round(sy(c.p[1]) * 10) / 10]);
  }
  if (pts.length < 2) continue;
  strokes.push({
    id: `w.tc.river.${r.i}`,
    material: 'wasser',
    width: Math.max(1.2, Math.min(4.5, (r.width || 0.1) * 12)),
    points: pts,
  });
}

let roadN = 0;
for (const rt of routes) {
  if (!rt || rt.group !== 'roads' || !rt.points || rt.points.length < 2) continue;
  if (roadN >= 80) break;
  strokes.push({
    id: `w.tc.road.${rt.i}`,
    material: 'pflaster',
    width: 1.4,
    points: rt.points.map((p) => [Math.round(sx(p[0]) * 10) / 10, Math.round(sy(p[1]) * 10) / 10]),
  });
  roadN += 1;
}

const provinces = data.pack.provinces || [];
const CANVAS_REVISION = 8;
const TERRA_CONA_CANVAS = 'unified-canvas/terra-cona-world.json';
const VLONVHEL_SETTLEMENT_CANVAS = 'unified-canvas/vlonvhel-settlement.json';
const mapName = data.info.mapName || 'Terra Cona';

function countrySubtype(st) {
  const blob = `${st.form || ''} ${st.fullName || st.name || ''}`.toLowerCase();
  if (blob.includes('empire')) return 'empire';
  if (blob.includes('republic')) return 'republic';
  return 'kingdom';
}


const namedBurgs = burgs.filter((b) => b && b.i > 0 && b.name);
/** Indoor demo host: largest capital by population (Vlonvhel / Rhauzelyrr). */
const demoCapital = [...namedBurgs]
  .filter((b) => b.capital)
  .sort((a, b) => (b.population || 0) - (a.population || 0))[0];
const skipped = [];
for (const b of burgs) {
  if (!b || !(b.i > 0)) continue;
  if (!b.name) skipped.push({ kind: 'burg', i: b.i, reason: 'empty_name' });
  if (!b.state) skipped.push({ kind: 'burg', i: b.i, name: b.name, reason: 'no_state' });
}

const objects = [];
for (const b of namedBurgs) {
  const isCap = Boolean(b.capital);
  const pop = b.population || 0;
  // Capitals always; other burgs get a pin when pop is meaningful (keeps canvas light).
  if (!isCap && pop < 2) continue;
  objects.push({
    id: isCap ? `w.tc.capital.${b.i}` : `w.tc.burg.${b.i}`,
    type: 'haus',
    x: round1(sx(b.x)),
    y: round1(sy(b.y)),
    size: Math.max(
      isCap ? 0.35 : 0.22,
      Math.min(isCap ? 0.9 : 0.55, Math.sqrt(pop || 1) * (isCap ? 0.18 : 0.12)),
    ),
  });
}

for (const b of namedBurgs) {
  labels.push({
    id: `w.tc.label.burg.${b.i}`,
    text: b.name,
    x: round1(sx(b.x)),
    y: round1(sy(b.y)),
    kind: b.capital ? 'capital' : 'burg',
    rank: b.population || 0,
    stateId: b.state || null,
    burgId: b.i,
  });
}

// Province labels (center cell) — mid-zoom Draufsicht only.
for (const p of provinces) {
  if (!p || !(p.i > 0) || !p.name) continue;
  const center = cells[p.center];
  if (!center?.p) {
    skipped.push({ kind: 'province', i: p.i, name: p.name, reason: 'no_center' });
    continue;
  }
  labels.push({
    id: `w.tc.label.province.${p.i}`,
    text: p.fullName || p.name,
    x: round1(sx(center.p[0])),
    y: round1(sy(center.p[1])),
    kind: 'province',
    rank: 1,
    stateId: p.state || null,
    provinceId: p.i,
  });
}

const forestStamps = buildForestStamps(90);
objects.push(...forestStamps);

const capitalCenters = namedBurgs
  .filter((b) => b.capital)
  .map((b) => [round1(sx(b.x)), round1(sy(b.y))]);
const rawElev = buildTerraConaHeightfield();
const heightfield = finalizeHeightfield(
  rawElev,
  strokes.filter((s) => s.material === 'wasser'),
  capitalCenters,
);

const doc = {
  format: 'sagatree-unified-atlas-v1',
  layers: {
    terrain: true,
    roads: true,
    region: true,
    city: true,
    interior: true,
    drawings: true,
    objects: true,
    grid: false,
  },
  layerLocks: {},
  strokes,
  objects,
  rooms,
  walls: [],
  doors: [],
  demoSeed: false,
  heightfield,
  _auenweltSource: 'terra-cona-azgaar-1.160.0',
};

const canvasDir = join(root, '.qa/fixtures/auenwelt-v1/unified-canvas');
const fixtureRoot = join(root, '.qa/fixtures/auenwelt-v1');
const publicDir = join(root, 'public/auenwelt');
mkdirSync(canvasDir, { recursive: true });
mkdirSync(join(fixtureRoot, 'basemap'), { recursive: true });
mkdirSync(publicDir, { recursive: true });

const worldPath = join(canvasDir, 'terra-cona-world.json');
writeFileSync(worldPath, JSON.stringify(doc));
const settlementPath = join(canvasDir, 'vlonvhel-settlement.json');
writeFileSync(settlementPath, JSON.stringify(buildVlonvhelSettlementCanvas()));
// Honest empty stub for non-Vlonvhel capital settlement maps (no world-HF fake city).
writeFileSync(
  join(canvasDir, 'stamp-settlement-empty.json'),
  JSON.stringify({
    format: 'sagatree-unified-atlas-v1',
    layers: {
      terrain: true,
      roads: false,
      region: true,
      city: true,
      interior: false,
      drawings: true,
      objects: true,
      grid: false,
    },
    layerLocks: {},
    rooms: [{ id: 's.empty-pad', material: 'gras', x: 400, y: 400, w: 200, h: 200 }],
    strokes: [],
    objects: [],
    walls: [],
    doors: [],
    demoSeed: false,
    _auenweltSource: 'terra-cona-stamp-settlement-empty-v1',
  }),
);

const labelKindRank = { state: 3, capital: 2, province: 1, burg: 0 };
const atlasLabels = labels.sort(
  (a, b) =>
    (labelKindRank[b.kind] ?? 0) - (labelKindRank[a.kind] ?? 0) || (b.rank || 0) - (a.rank || 0),
);

const continentSourceId = 'terra-cona';
const continentSeed = 'auenwelt.v1.continent.terra-cona';
const places = [
  {
    sourceId: continentSourceId,
    seedKey: continentSeed,
    name: mapName,
    kind: 'continent',
    subtype: null,
    description: `${mapName} (Azgaar ${data.info.version}).`,
    parentSourceId: null,
    sortOrder: 0,
    anchor: { x: 500, y: 500 },
  },
];

const maps = [
  {
    sourceId: 'map:world',
    seedKey: 'auenwelt.v1.map.world',
    placeSeedKey: null,
    title: mapName,
    kind: 'world',
    parentMapSourceId: null,
    parentAnchor: { centerX: 500, centerY: 500, extentX: 500, extentY: 500 },
    canvasRelPath: TERRA_CONA_CANVAS,
    sortOrder: 0,
  },
  {
    sourceId: 'map:continent',
    seedKey: 'auenwelt.v1.map.continent.terra-cona',
    placeSeedKey: continentSeed,
    title: mapName,
    kind: 'region',
    parentMapSourceId: 'map:world',
    parentAnchor: { centerX: 500, centerY: 500, extentX: 500, extentY: 500 },
    canvasRelPath: TERRA_CONA_CANVAS,
    sortOrder: 10,
  },
];

let sortCountry = 100;
let sortPlace = 1000;
for (const st of stateList) {
  const stateSourceId = `state:${st.i}`;
  const stateSeed = `auenwelt.v1.country.state.${st.i}`;
  const capital = namedBurgs.find((b) => b.i === st.capital);
  const cx = capital ? round1(sx(capital.x)) : 500;
  const cy = capital ? round1(sy(capital.y)) : 500;
  const displayName = st.fullName || st.name;
  places.push({
    sourceId: stateSourceId,
    seedKey: stateSeed,
    name: displayName,
    kind: 'country',
    subtype: countrySubtype(st),
    description: `${displayName} (Azgaar state ${st.i}${st.name && st.fullName ? `; short: ${st.name}` : ''}).`,
    parentSourceId: continentSourceId,
    sortOrder: sortCountry++,
    anchor: { x: cx, y: cy },
    azgaar: { stateId: st.i, shortName: st.name, form: st.form || null, type: st.type || null },
  });
  maps.push({
    sourceId: `map:state:${st.i}`,
    seedKey: `auenwelt.v1.map.country.state.${st.i}`,
    placeSeedKey: stateSeed,
    title: displayName,
    kind: 'region',
    parentMapSourceId: 'map:continent',
    parentAnchor: { centerX: cx, centerY: cy, extentX: 90, extentY: 90 },
    canvasRelPath: TERRA_CONA_CANVAS,
    sortOrder: 100 + st.i,
  });
}

for (const b of namedBurgs) {
  if (!b.state) continue;
  const stateSourceId = `state:${b.state}`;
  const placeSourceId = `burg:${b.i}`;
  const placeSeed = `auenwelt.v1.place.burg.${b.i}`;
  const x = round1(sx(b.x));
  const y = round1(sy(b.y));
  const cell = cells[b.cell];
  const provinceId = cell?.province || null;
  const province = provinceId ? provinces[provinceId] : null;
  places.push({
    sourceId: placeSourceId,
    seedKey: placeSeed,
    name: b.name,
    kind: 'place',
    subtype: b.capital || (b.population || 0) >= 8 ? 'city' : 'village',
    description: province
      ? `${b.name} — ${province.fullName || province.name} (Azgaar burg ${b.i}).`
      : `${b.name} (Azgaar burg ${b.i}).`,
    parentSourceId: stateSourceId,
    sortOrder: sortPlace++,
    anchor: { x, y },
    /** Capitals own a settlement map; other burgs pin on the parent state map. */
    primaryMapSourceId: b.capital ? `map:burg:${b.i}` : `map:state:${b.state}`,
    azgaar: {
      burgId: b.i,
      stateId: b.state,
      capital: Boolean(b.capital),
      population: b.population || 0,
      provinceId,
      provinceName: province?.name || null,
    },
  });
  if (b.capital) {
    const isDemoHost =
      demoCapital && b.i === demoCapital.i;
    maps.push({
      sourceId: `map:burg:${b.i}`,
      seedKey: `auenwelt.v1.map.place.burg.${b.i}`,
      placeSeedKey: placeSeed,
      title: b.name,
      kind: 'settlement',
      parentMapSourceId: `map:state:${b.state}`,
      parentAnchor: { centerX: x, centerY: y, extentX: 40, extentY: 40 },
      // Non-demo capitals: empty settlement stub (honest UI) — never reuse world HF as a fake city.
      canvasRelPath: isDemoHost ? VLONVHEL_SETTLEMENT_CANVAS : 'unified-canvas/stamp-settlement-empty.json',
      sortOrder: 500 + b.i,
    });
  }
}

const demoBurgSourceId = demoCapital ? `burg:${demoCapital.i}` : null;
const demoStateId = demoCapital?.state || null;
if (demoBurgSourceId) {
  // Keep Phase-B sourceIds/seedKeys so existing crosswalk rows refresh in place (no runtime_id clash).
  places.push(
    {
      sourceId: 'p01-b01',
      seedKey: 'auenwelt.v1.building.herberge',
      name: 'Herberge (Demo)',
      kind: 'building',
      subtype: 'house',
      description: `Optionale Indoor-Demo unter ${demoCapital.name} (nicht Azgaar).`,
      parentSourceId: demoBurgSourceId,
      sortOrder: 9000,
      anchor: { x: 328, y: 528 },
    },
    {
      sourceId: 'p01-b01-f0-r01',
      seedKey: 'auenwelt.v1.room.gastraum',
      name: 'Gastraum',
      kind: 'room',
      subtype: 'hall',
      description: 'Indoor-Demo Gastraum (Fixture p01-b01-f0).',
      parentSourceId: 'p01-b01',
      sortOrder: 9010,
      anchor: { x: 225, y: 200 },
    },
  );
  maps.push(
    {
      // Stable sourceIds so existing installs refresh titles instead of orphaning Phase-B maps.
      sourceId: 'map:building',
      seedKey: 'auenwelt.v1.map.building.herberge',
      placeSeedKey: 'auenwelt.v1.building.herberge',
      title: 'Herberge (Demo)',
      kind: 'scene',
      parentMapSourceId: `map:burg:${demoCapital.i}`,
      parentAnchor: {
        // Local settlement canvas coords (Herberge stamp on Vlonvhel map).
        centerX: 328,
        centerY: 528,
        extentX: 20,
        extentY: 20,
      },
      canvasRelPath: 'unified-canvas/p01-b01-f0.json',
      sortOrder: 9100,
    },
    {
      sourceId: 'map:gastraum',
      seedKey: 'auenwelt.v1.map.room.gastraum',
      placeSeedKey: 'auenwelt.v1.room.gastraum',
      title: 'Gastraum',
      kind: 'scene',
      parentMapSourceId: 'map:building',
      parentAnchor: { centerX: 225, centerY: 200, extentX: 225, extentY: 200 },
      canvasRelPath: 'unified-canvas/p01-b01-f0.json',
      sortOrder: 9110,
    },
  );
}

const journey = [
  mapName,
  demoCapital?.name || '—',
  'Herberge (Demo)',
  'Gastraum',
];

const hierarchy = {
  mapName,
  hierarchyRevision: CANVAS_REVISION,
  worldTitle: mapName,
  journey,
  demoHost: demoCapital
    ? {
        burgId: demoCapital.i,
        name: demoCapital.name,
        stateId: demoStateId,
        sourceId: demoBurgSourceId,
      }
    : null,
  counts: {
    states: stateList.length,
    burgs: namedBurgs.length,
    provinces: provinces.filter((p) => p && p.i > 0 && p.name).length,
    places: places.length,
    maps: maps.length,
  },
  skipped,
  /** Phase-B fantasy placeholders to archive on refresh. */
  obsoleteSourceIds: ['westbogen', 'lindenmark', 'p01'],
  obsoleteMapSourceIds: ['map:country', 'map:place'],
  places,
  maps,
};

const meta = {
  mapName,
  azgaarVersion: data.info.version,
  width: W,
  height: H,
  seed: data.info.seed,
  basemapPublicUrl: '/auenwelt/terra-cona-basemap.png',
  /** Hi-res Azgaar export tiles (A1–M21); gitignored under public/auenwelt/terra-cona-tiles/. */
  basemapTileLayer: {
    urlTemplate: '/auenwelt/terra-cona-tiles/{id}.png',
    rows: 13,
    cols: 21,
    rowLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'],
    azgaarWidth: W,
    azgaarHeight: H,
  },
  atlasLabels,
  canvasRevision: CANVAS_REVISION,
  hierarchyRevision: CANVAS_REVISION,
  counts: hierarchy.counts,
  demoHost: hierarchy.demoHost,
};
writeFileSync(join(fixtureRoot, 'terra-cona-meta.json'), JSON.stringify(meta, null, 2));
writeFileSync(join(fixtureRoot, 'terra-cona-hierarchy.json'), JSON.stringify(hierarchy));
copyFileSync(pngPath, join(publicDir, 'terra-cona-basemap.png'));
copyFileSync(pngPath, join(fixtureRoot, 'basemap/terra-cona.png'));

console.log(
  JSON.stringify(
    {
      worldPath,
      settlementPath,
      bytes: statSync(worldPath).size,
      heightfield: { cols: HF_COLS, rows: HF_ROWS, cells: heightfield.heights.length },
      forestStamps: forestStamps.length,
      rooms: rooms.length,
      strokes: strokes.length,
      objects: objects.length,
      labels: meta.atlasLabels.length,
      states: hierarchy.counts.states,
      burgs: hierarchy.counts.burgs,
      provinces: hierarchy.counts.provinces,
      places: hierarchy.counts.places,
      maps: hierarchy.counts.maps,
      demoHost: hierarchy.demoHost?.name ?? null,
      skipped: skipped.length,
      canvasRevision: CANVAS_REVISION,
    },
    null,
    2,
  ),
);
