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
  rmSync,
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

const pngs = readdirSync(src).filter((f) => /^[A-M]([1-9]|1\d|2[01])\.png$/i.test(f));
if (pngs.length < 273) {
  console.error(
    JSON.stringify({ ok: false, error: 'incomplete-pack', found: pngs.length, expected: 273, src }, null, 2),
  );
  process.exit(1);
}

mkdirSync(dirname(dest), { recursive: true });
if (existsSync(dest)) {
  const st = lstatSync(dest);
  if (st.isSymbolicLink()) unlinkSync(dest);
  else if (st.isDirectory()) rmSync(dest, { recursive: true, force: true });
  else {
    console.error(JSON.stringify({ ok: false, error: 'dest-not-link', dest }, null, 2));
    process.exit(1);
  }
}
symlinkSync(src, dest, 'dir');
console.log(JSON.stringify({ ok: true, dest, src, tiles: pngs.length }, null, 2));
