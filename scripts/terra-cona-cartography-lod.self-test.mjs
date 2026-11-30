/**
 * terra-cona-cartography-lod.self-test — Maps-style zoom tiers for Terra Cona Draufsicht.
 * Location: scripts/terra-cona-cartography-lod.self-test.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const lodUrl = pathToFileURL(
  join(root, 'src/domains/world/auenwelt/terra-cona-cartography-lod.ts'),
).href;
const tilesUrl = pathToFileURL(join(root, 'src/domains/world/auenwelt/terra-cona-tiles.ts')).href;

const lod = await import(lodUrl);
const tiles = await import(tilesUrl);

const {
  TERRA_CONA_CARTOGRAPHY_LOD,
  computeTerraConaLabelPresentation,
  computeTerraConaOverlayWeights,
  terraConaCartographyTier,
} = lod;

assert.equal(terraConaCartographyTier(1149), 'out', 'overview ~1149 WE is out');
assert.equal(terraConaCartographyTier(600), 'mid', 'region span is mid');
assert.equal(terraConaCartographyTier(200), 'in', 'local span is in');

const outState = computeTerraConaLabelPresentation({ kind: 'state', span: 1149 });
assert.ok(outState.visible && outState.showText && outState.opacity >= 0.9, 'states at world');

const outProv = computeTerraConaLabelPresentation({ kind: 'province', span: 1149 });
assert.equal(outProv.visible, false, 'no provinces at world overview');

const outBurg = computeTerraConaLabelPresentation({ kind: 'burg', span: 1149, rank: 3 });
assert.equal(outBurg.visible, false, 'no ordinary burgs at world');

const midCap = computeTerraConaLabelPresentation({ kind: 'capital', span: 600 });
assert.ok(midCap.visible && midCap.showText, 'capitals at mid');

const midMajor = computeTerraConaLabelPresentation({
  kind: 'burg',
  span: 400,
  rank: TERRA_CONA_CARTOGRAPHY_LOD.majorBurgRankMin + 1,
});
assert.ok(midMajor.visible, 'major burgs appear in mid/local');

const midOrdinary = computeTerraConaLabelPresentation({ kind: 'burg', span: 400, rank: 3 });
assert.equal(midOrdinary.visible, false, 'ordinary burgs stay hidden at mid');

const inBurg = computeTerraConaLabelPresentation({ kind: 'burg', span: 150, rank: 3 });
assert.ok(inBurg.visible && inBurg.showText, 'ordinary burgs at local zoom');

const outOverlay = computeTerraConaOverlayWeights(1149);
assert.ok(outOverlay.riverAlpha < 0.2, 'rivers faint at overview');
assert.ok(outOverlay.roadAlpha < 0.05, 'roads hidden at overview');
assert.ok(outOverlay.burgStampAlpha < 0.05, 'burg stamps hidden at overview');

const inOverlay = computeTerraConaOverlayWeights(180);
assert.ok(inOverlay.riverAlpha > 0.85, 'rivers full at local');
assert.ok(inOverlay.roadAlpha > 0.7, 'roads visible at local');

assert.ok(
  tiles.TERRA_CONA_TILE_MIN_SCREEN_PX < tiles.TERRA_CONA_TILE_FULL_OPACITY_SCREEN_PX,
  'tile fade ramp',
);
assert.equal(tiles.terraConaTileDrawOpacity(100), 0, 'below min → opacity 0');
assert.ok(tiles.terraConaTileDrawOpacity(180) > 0 && tiles.terraConaTileDrawOpacity(180) < 1);
assert.equal(tiles.terraConaTileDrawOpacity(220), 1);

assert.equal(
  tiles.shouldPrefetchTerraConaTiles(2, 1000, 21),
  true,
  'prefetch earlier than draw',
);

// Sanity: fixture label mix still matches expected cartography counts.
const meta = require(join(root, '.qa/fixtures/auenwelt-v1/terra-cona-meta.json'));
const by = {};
for (const l of meta.atlasLabels) {
  by[l.kind] = (by[l.kind] || 0) + 1;
}
assert.equal(by.state, 23, '23 states');
assert.ok(by.burg >= 500, 'hundreds of burgs exist (must be LOD-gated)');

console.log('terra-cona-cartography-lod.self-test OK', {
  tiers: { out: 1149, mid: 600, in: 200 },
  labels: by,
  tileMinPx: tiles.TERRA_CONA_TILE_MIN_SCREEN_PX,
});
