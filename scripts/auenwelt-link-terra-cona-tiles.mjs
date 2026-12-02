#!/usr/bin/env node
/**
 * auenwelt-link-terra-cona-tiles — Symlink Azgaar hi-res tile pack into public/ (gitignored).
 * Location: scripts/auenwelt-link-terra-cona-tiles.mjs
 *
 * Usage:
 *   node scripts/auenwelt-link-terra-cona-tiles.mjs \
 *     --src "/Users/…/Downloads/Terra Cona 2026-11-30-21-44"
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'public/auenwelt/terra-cona-tiles');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  if (i >= 0 && process.argv[i + 1]) return resolve(process.argv[i + 1]);
  return fallback;
}

const src = arg(
  '--src',
  resolve(process.env.HOME || '', 'Downloads/Terra Cona 2026-11-30-21-44'),
);

if (!existsSync(src)) {
  console.error(JSON.stringify({ ok: false, error: 'src-missing', src }, null, 2));
  process.exit(1);
}
if (resolve(src) === resolve(dest)) {
  console.error(JSON.stringify({ ok: false, error: 'src-equals-dest', src, dest }, null, 2));
  process.exit(1);
}

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
const EXPECTED_TILES = [];
for (const row of ROW_LETTERS) {
  for (let col = 1; col <= 21; col += 1) {
    EXPECTED_TILES.push(`${row}${col}.png`);
  }
}
const actualFiles = new Set(readdirSync(src));
const missingTiles = EXPECTED_TILES.filter((name) => !actualFiles.has(name));
if (missingTiles.length > 0) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: 'incomplete-or-miscased-pack',
        missingCount: missingTiles.length,
        missingSample: missingTiles.slice(0, 10),
        expected: EXPECTED_TILES.length,
        src,
      },
      null,
      2,
    ),
  );
  process.exit(1);
}

mkdirSync(dirname(dest), { recursive: true });
let destStat = null;
try {
  destStat = lstatSync(dest);
} catch {
  destStat = null;
}
if (destStat) {
  if (destStat.isSymbolicLink()) {
    unlinkSync(dest);
  } else {
    console.error(
      JSON.stringify(
        {
          ok: false,
          error: 'dest-exists-not-symlink',
          reason: 'Refusing to delete an existing non-symlink tile directory or file.',
          dest,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }
}
symlinkSync(src, dest, 'dir');
console.log(
  JSON.stringify({ ok: true, dest, src, tiles: EXPECTED_TILES.length }, null, 2),
);
