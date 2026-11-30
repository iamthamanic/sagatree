# Auenwelt / Terra Cona public assets

- `terra-cona-basemap.png` — committed overview (~1024×528) for far zoom / first paint.
- `terra-cona-tiles/` — **local only**, gitignored. Symlink to the Azgaar hi-res pack
  (273 tiles A1–M21, ~525MB):

```bash
node scripts/auenwelt-link-terra-cona-tiles.mjs \
  --src "$HOME/Downloads/Terra Cona 2026-11-30-21-44"
```

Draufsicht loads tiles when zoomed in; overview PNG stays the fallback.
