/**
 * atlas-prototype-runtime — Native mount of Unified Atlas 3D (from HTML v3).
 * Location: src/app/world/atlas/unified/prototype3d/atlas-prototype-runtime.mjs
 *
 * Editable in-repo (not an iframe). Pass a host element; returns { dispose }.
 */
const SHELL_HTML = '\n<header class="bar"><button class="pill mobile-toggle" data-action="side" aria-label="Navigation öffnen">☰</button><span class="fill"></span><span class="save-state" id="saveState">Lokal gespeichert</span><button class="pill" data-action="undo" title="Rückgängig">↶</button><button class="pill" data-action="import">Import</button><input id="importFile" type="file" accept=".json,application/json" hidden><button class="pill" data-action="png">PNG</button><button class="pill primary" data-action="export">JSON</button><button class="pill mobile-toggle" data-action="inspect">Werkzeuge</button></header>\n<div class="core">\n<aside class="side" id="side"><div class="nav-toolbar" id="navToolbar"><label class="nav-search-wrap"><span class="sr-only">Ebenen durchsuchen</span><input type="search" id="navSearch" class="nav-search" placeholder="Suchen…" autocomplete="off" spellcheck="false" aria-label="Ebenen durchsuchen"></label><div class="nav-filter" id="navFilter" role="group" aria-label="Ebenen-Typ filtern"></div></div><nav class="nav" id="nav"></nav></aside>\n<main class="center"><div class="subbar"><div class="crumb"><strong id="crumb">Welt</strong></div><span class="level" id="level">WELTKARTE</span></div><div class="stage" id="stage"><canvas id="scene" aria-label="Interaktive Welt, Stadt und Dungeon"></canvas><canvas id="fallback" class="hidden" aria-label="Perspektivische Software-3D-Darstellung bei fehlendem WebGL"></canvas><div class="action-tools" id="tools"></div><div class="map-labels" id="mapLabels" aria-label="Kartenbeschriftungen"></div><button class="hotspot hidden" id="worldHotspot" data-focus="nordreich">◆ Nordreich</button><button class="hotspot hidden" id="cityHotspot" data-focus="city">◆ Dornhain</button><button class="hotspot hidden" id="dungeonHotspot" data-focus="dungeon">◆ Alte Festung</button><div class="stage-message hidden" id="notice"></div><div class="viewport-note" id="help">Mausrad: nahtlos zoomen · Ziehen: Karte bewegen · Shift-Ziehen: Perspektive</div><div class="scale-widget"><button type="button" class="scale-coords scale-edit-trigger" id="coords" title="Koordinaten tippen" aria-label="Koordinaten bearbeiten">X 0 · Z 0</button><button data-action="minus" aria-label="Herauszoomen">−</button><button type="button" class="scale-zoom scale-edit-trigger" id="zoom" title="Zoom tippen" aria-label="Zoom bearbeiten">100%</button><button data-action="plus" aria-label="Hineinzoomen">+</button><button type="button" class="scale-grid" id="gridToggle" data-layer-toggle="grid" aria-pressed="false" aria-label="Kampfgrid ein-/ausblenden" title="Kampfgrid">▦</button><button type="button" class="scale-yaw-dial" id="yawDial" role="slider" aria-label="Kartendrehung in Grad" title="Ziehen: drehen · Klick: Grad tippen · Mausrad" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0" aria-valuetext="0 Grad"><span class="scale-yaw-ring" aria-hidden="true"></span><span class="scale-yaw-needle" aria-hidden="true"></span><span class="scale-yaw-deg" id="yawDeg">0°</span></button></div></div><div class="map-info" hidden><span id="engineState">Three.js wird geladen…</span></div></main>\n<aside class="inspector" id="inspector"><div class="eyebrow" style="margin-top:0">Kartenwerkzeuge</div><h2 class="caption-title" id="sectionTitle">Welt gestalten</h2><div class="small" id="sectionInfo">Wähle einen Kartenbereich und gestalte ihn direkt im Viewport.</div><div class="section-line"></div><div class="eyebrow">Materialien</div><div class="grid-palette" id="palette"></div><label class="lbl" for="brushSize">Pinselgröße <span id="brushText">35</span></label><input class="slider" type="range" id="brushSize" min="8" max="90" value="35"><div class="section-line"></div><div class="eyebrow">3D-Stempel</div><div class="toolset" id="stamps"></div><div class="section-line"></div><div data-atlas-demo-only="dungeon-generator"><div class="eyebrow">Dungeon-Generator · Forge-Inspiration</div><label class="lbl" for="dungeonSeed">Seed</label><input id="dungeonSeed" type="number" min="1" max="999999999" value="42817" class="field"><label class="lbl" for="dungeonTheme">Dungeon-Stil</label><select class="field" id="dungeonTheme"><option value="ancient">Ancient · Stein</option><option value="molten">Molten · Lava</option><option value="frost">Frost · Eis</option><option value="grim">Grim · Krypta</option><option value="verdant">Verdant · Bewachsen</option></select><label class="lbl" for="roomCount">Räume <span id="roomText">22</span></label><input type="range" class="slider" id="roomCount" min="10" max="48" value="22"><button class="btn-full" data-action="generate">Dungeon neu generieren</button></div><button type="button" class="mode3d" id="cameraModeBtn" data-action="cameraMode" aria-label="Kameramodus wechseln">Kamera: Draufsicht (Ortho)</button><div class="section-line"></div><div class="eyebrow">Dokument</div><div class="stat-row"><span id="statRoomsLabel">Dungeon-Räume</span><b id="statRooms">22</b></div><div class="stat-row"><span>Objekte</span><b id="statObjects">0</b></div><div class="stat-row"><span>Zeichnungen</span><b id="statBrush">0</b></div><div class="footer-actions"><button class="pill" data-action="redo">Wiederholen ↷</button><button class="pill" data-action="home">Übersicht</button></div><p class="small" style="margin-top:17px">Interaktiver Technikprototyp. Lokale Speicherung; noch keine Datenbankintegration. Der Renderer ist vollständig offlinefähig und benötigt kein CDN. GPU-WebGL mit perspektivischer Software-3D-Ausweichdarstellung.</p></aside>\n</div>';
const SHELL_CSS = "\n*{box-sizing:border-box}html,body{margin:0;height:100%;background:#07121b;color:#dfeced;font:13px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif}button,input,select{font:inherit}button{cursor:pointer;color:inherit}button:disabled{opacity:.4;cursor:not-allowed}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #45c8d0;outline-offset:2px}\n#atlas3d{--bg:#091722;--panel:#10222c;--line:#29434b;--muted:#8ba7ae;--bright:#e7f5f4;--cyan:#53c7cb;--gold:#d6af65;width:100%;height:100%;min-height:100%;display:flex;flex-direction:column;border:0;border-radius:0;overflow:hidden;background:var(--bg);isolation:isolate}\n.bar{height:58px;min-height:58px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:11px;padding:0 17px;background:#0b1a24}.brand{display:flex;align-items:center;gap:10px;font-weight:830;letter-spacing:1.15px;font-size:14px}.brand .sigil{display:grid;place-items:center;border:1px solid #36717c;color:#c5f5ef;background:#153a43;border-radius:9px;width:35px;height:35px;font-size:24px;font-family:Georgia,serif;font-weight:400}.brand small{display:block;font-size:9px;color:#70a5ab;letter-spacing:2px}.divider{width:1px;height:25px;background:#37515e}.view-tabs{display:flex;background:#0c202b;border:1px solid #37545e;padding:3px;border-radius:8px;gap:2px}.view-tabs button{background:transparent;border:0;border-radius:5px;padding:7px 13px;font-size:11px;color:#a9c4c8}.view-tabs button.active{background:#20505d;color:white}.fill{flex:1}.pill{border:1px solid #476771;padding:7px 10px;border-radius:7px;color:#b3d6d7;background:#14313d;font-size:11px;font-weight:680}.pill.primary{background:#137588;border-color:#269dae;color:white}.save-state{font-size:10px;color:#8fb0b5;white-space:nowrap}.core{display:grid;grid-template-columns:215px minmax(0,1fr) 242px;flex:1;min-height:0}.side{background:#10212b;padding:16px 12px;border-right:1px solid var(--line);overflow:auto}.inspector{background:#10232e;padding:15px 13px;border-left:1px solid var(--line);overflow:auto}.eyebrow{font-size:10px;font-weight:760;letter-spacing:1.7px;color:#78a8ae;text-transform:uppercase;margin:9px 0}.section-line{border-top:1px solid #2b4854;margin:16px 0}.nav{display:flex;flex-direction:column;gap:6px;width:100%;min-width:0}.nav-focus{border:1px solid transparent;background:transparent;width:100%;text-align:left;border-radius:8px;padding:10px;display:flex;gap:10px;align-items:center;font-size:11px;color:#b8ccd0;min-height:42px;box-sizing:border-box}.nav-focus:hover{background:#1c3a45}.nav-focus.current{background:#1d4753;border-color:#39727b;color:#e9fdfd}.node-icon{width:22px;height:22px;border:1px solid #416672;border-radius:7px;display:grid;place-items:center;color:#c5d4d6;font-size:13px;flex:none}.nav-focus.current .node-icon{background:#146a7a;border-color:#27b4be}.node-text{min-width:0;flex:1}.node-text strong{display:block;font-size:11px;font-weight:730}.node-text small{font-size:10px;color:#7eacb3}.node-chevron{font-size:16px;color:#56818a}.info{font-size:11px;color:#93b2bb;line-height:1.62;background:#15323d;border:1px solid #2c616c;border-radius:8px;padding:11px}.info strong{display:block;color:#d1eef0;margin-bottom:4px}.switches{display:grid;gap:1px}.switches label{display:flex;align-items:center;gap:8px;padding:8px 3px;font-size:11px;border-bottom:1px solid #233c46;color:#bcd3d4;cursor:pointer}.switches input{accent-color:#20a8b8}.switches label span{flex:1}.switches small{color:#628d97}\n.center{display:flex;flex-direction:column;min-width:0;background:#142b31}.subbar{min-height:45px;height:45px;display:flex;align-items:center;justify-content:space-between;gap:9px;padding:0 12px;background:#132a33;border-bottom:1px solid #37525a}.crumb{color:#8cadb5;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.crumb strong{color:#d8eff0}.level{font-size:10px;color:#8ee1e3;border:1px solid #2c8490;background:#16404b;padding:5px 9px;border-radius:99px;font-weight:720;letter-spacing:.5px}.stage{position:relative;flex:1;min-height:0;background:#101f28;overflow:hidden;touch-action:none;cursor:grab}.stage.tool-paint,.stage.tool-stamp,.stage.tool-wall{cursor:crosshair}.stage.drag{cursor:grabbing}.stage canvas{display:block;width:100%;height:100%;touch-action:none}.viewport-note{position:absolute;bottom:14px;left:13px;pointer-events:none;z-index:3;color:#b2d0d3;font-size:10px;background:#0b2230df;border:1px solid #375e68;border-radius:7px;padding:7px 10px;max-width:65%}.action-tools{display:flex;gap:3px;position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:6;background:#0a1d29e9;border:1px solid #426974;border-radius:10px;padding:4px;max-width:calc(100% - 24px);overflow:auto;box-shadow:0 8px 35px #0008}.action-tools button{border:1px solid transparent;border-radius:6px;padding:8px 10px;min-height:34px;background:transparent;color:#b0cbd0;white-space:nowrap;font-size:11px;font-weight:680}.action-tools button.current{background:#136f80;border-color:#3496a6;color:white}.action-tools button:hover:not(.current){background:#1d4551}.scale-widget{position:absolute;right:13px;bottom:12px;z-index:6;display:inline-flex;flex-wrap:nowrap;gap:4px;align-items:center;width:max-content;border:1px solid #416270;border-radius:9px;background:#0a202ce8;padding:4px 6px}.scale-widget button[data-action]{width:30px;height:30px;border:0;border-radius:6px;background:transparent;font-size:17px;color:#bee2e6;flex:0 0 auto}.scale-widget button:hover{background:#27515d}.scale-widget strong{font-size:10px;width:52px;text-align:center;color:#e6f9f8;font-family:ui-monospace,monospace}.hotspot{position:absolute;z-index:5;transform:translate(-50%,-50%);border:1px solid #edce87a6;border-radius:99px;padding:6px 10px;font-size:10px;font-weight:750;color:#fff4d3;background:#193038de;white-space:nowrap;box-shadow:0 2px 12px #0008}.hotspot:hover{background:#345761}.hotspot:before{content:'';width:6px;height:6px;border-radius:50%;background:#e8bd70;display:inline-block;margin-right:6px}.stage-message{position:absolute;top:62px;left:50%;transform:translateX(-50%);z-index:8;background:#0b303ccf;border:1px solid #438d9b;color:#d6fcfb;padding:10px 12px;border-radius:8px;pointer-events:none;max-width:84%;font-size:11px;text-align:center}.hidden{display:none!important}.map-info{display:flex;gap:5px;align-items:center;justify-content:space-between;background:#10262d;border-top:1px solid #34505b;min-height:32px;padding:0 11px;color:#7da3aa;font-size:10px}.map-info strong{color:#c1e0df}.caption-title{font:700 22px/1.1 Georgia,serif;margin:8px 0;color:#eef8f4}.small{font-size:11px;color:#8daeb5;line-height:1.55}.lbl{display:block;font-size:11px;color:#c3dadb;font-weight:720;margin:15px 0 7px}.grid-palette{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.swatch{min-height:56px;border:1px solid #345761;border-radius:7px;background:#15343e;color:#b4ced1;padding:7px 4px;font-size:10px;display:grid;justify-items:center;gap:5px}.swatch.active{border-color:#3bd3d6;background:#185361;color:white}.swatch i{width:35px;height:21px;background:var(--c);border:1px solid #ffffff37;border-radius:4px;box-shadow:inset 0 2px 8px #0005}.stat-row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #243f47;color:#a7c2c7;font-size:11px}.stat-row b{color:#e8f9f4;font-variant-numeric:tabular-nums}.field{width:100%;border:1px solid #3a5962;border-radius:7px;background:#0b202b;color:#e0f5f4;padding:9px}.slider{width:100%;accent-color:#3fc6cf}.btn-full{width:100%;border:1px solid #348997;background:#145e70;border-radius:8px;padding:10px;color:#effffe;font-size:11px;font-weight:750;margin-top:12px}.btn-full:hover{background:#187d91}.toolset{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.toolset button{background:#193845;border:1px solid #3c5e69;border-radius:7px;min-height:53px;color:#c4dadd;font-size:10px}.toolset button.active{background:#176476;border-color:#3cbaca;color:white}.toolset button b{display:block;font-size:18px;margin-bottom:1px;font-weight:500}.mode3d{display:flex;align-items:center;gap:8px;padding:8px 9px;border:1px solid #355b67;background:#15333e;border-radius:7px;font-size:11px;margin-top:11px}.mode3d input{accent-color:#47cad3}.mobile-toggle{display:none}.footer-actions{display:flex;gap:8px;flex-wrap:wrap}.footer-actions button{flex:1}\n@media(max-width:1050px){.core{grid-template-columns:185px minmax(0,1fr) 218px}.side,.inspector{padding:12px 9px}.action-tools button{padding:8px 7px}}\n@media(max-width:790px){#atlas3d{height:765px;min-height:650px}.core{display:block;position:relative}.center{height:100%}.side,.inspector{position:absolute;top:0;bottom:0;z-index:12;width:min(280px,82vw);box-shadow:0 0 40px #0009;transition:transform .18s}.side{left:0;transform:translateX(-105%)}.inspector{right:0;transform:translateX(105%)}.side.open,.inspector.open{transform:translateX(0)}.mobile-toggle{display:inline-block}.brand small,.save-state,.divider{display:none}.bar{padding:0 9px;gap:7px}.brand{font-size:12px}.brand .sigil{width:29px;height:29px;font-size:20px}.view-tabs button{padding:6px 8px}.pill{padding:7px 8px}.action-tools{left:8px;transform:none}.action-tools button{font-size:10px}.viewport-note{max-width:53%}}\n@media(prefers-reduced-motion:reduce){.side,.inspector{transition:none}}\n\\n\n[data-atlas-native-3d] #atlas3d{height:100%!important;min-height:0!important;border:0!important;border-radius:0!important;background:hsl(var(--background))!important;color:hsl(var(--foreground))!important;font-family:inherit!important}\n[data-atlas-native-3d] .brand,[data-atlas-native-3d] .brand .sigil,[data-atlas-native-3d] .view-tabs,[data-atlas-native-3d] .divider{display:none!important}\n[data-atlas-native-3d] .bar{height:48px;min-height:48px;background:hsl(var(--card));border-bottom:1px solid hsl(var(--border));padding:0 12px}\n[data-atlas-native-3d] .pill{border:1px solid hsl(var(--border));background:hsl(var(--muted));color:hsl(var(--foreground));border-radius:8px;min-height:44px}\n[data-atlas-native-3d] .pill.primary,[data-atlas-native-3d] .action-tools button.current,[data-atlas-native-3d] .nav-focus.current{background:hsl(var(--primary))!important;border-color:hsl(var(--primary))!important;color:hsl(var(--primary-foreground))!important}\n[data-atlas-native-3d] .pill:hover,[data-atlas-native-3d] .action-tools button:hover:not(.current),[data-atlas-native-3d] .nav-focus:hover:not(.current){background:hsl(var(--accent));color:hsl(var(--accent-foreground))}\n[data-atlas-native-3d] .side,[data-atlas-native-3d] .inspector{background:hsl(var(--card));border-color:hsl(var(--border))}\n[data-atlas-native-3d] .center{background:hsl(var(--background))}\n[data-atlas-native-3d] .subbar{background:hsl(var(--card));border-bottom:1px solid hsl(var(--border))}\n[data-atlas-native-3d] .level{border-color:hsl(var(--primary)/0.45);background:hsl(var(--primary)/0.12);color:hsl(var(--primary))}\n[data-atlas-native-3d] .action-tools{background:hsl(var(--card)/0.95);border:1px solid hsl(var(--border));border-radius:10px}\n[data-atlas-native-3d] .stage{background:#10212a;border-radius:8px;min-height:0;flex:1}\n[data-atlas-native-3d] .btn-full{background:hsl(var(--primary));border-color:hsl(var(--primary));color:hsl(var(--primary-foreground));min-height:44px}\n[data-atlas-native-3d] .swatch.active,[data-atlas-native-3d] .toolset button.active{border-color:hsl(var(--primary));background:hsl(var(--primary)/0.18)}\n[data-atlas-native-3d] .caption-title{font-family:inherit;font-size:1.125rem;font-weight:700;color:hsl(var(--foreground))}\n[data-atlas-native-3d] .field{border-color:hsl(var(--border));background:hsl(var(--background));color:hsl(var(--foreground));min-height:44px}\n[data-atlas-native-3d] button:focus-visible,[data-atlas-native-3d] input:focus-visible,[data-atlas-native-3d] select:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px}\n[data-atlas-native-3d] .mobile-toggle{display:inline-flex!important}\n@media(min-width:790px){[data-atlas-native-3d] .mobile-toggle{display:none!important}}\n";

/**
 * Scope prototype CSS to #atlas3d. Never leave unlayered document/button
 * resets in the page — they beat Tailwind tab utilities (styleguide leak).
 */
function scopeShellCssForEmbed(css) {
  const marker = '[data-atlas-native-3d]';
  const idx = css.indexOf(marker);
  let proto = (idx >= 0 ? css.slice(0, idx) : css).trim();
  let skin = (idx >= 0 ? css.slice(idx) : '')
    // Hex tokens are not hsl() components — use var() directly.
    .replace(/hsl\(var\(--primary-foreground\)\)/g, 'var(--primary-foreground)')
    .replace(/hsl\(var\(--accent-foreground\)\)/g, 'var(--accent-foreground)')
    .replace(/hsl\(var\(--foreground\)\)/g, 'var(--foreground)')
    .replace(/hsl\(var\(--muted-foreground\)\)/g, 'var(--muted-foreground)')
    .replace(/hsl\(var\(--background\)\)/g, 'var(--background)')
    .replace(/hsl\(var\(--card\)\)/g, 'var(--card)')
    .replace(/hsl\(var\(--border\)\)/g, 'var(--border)')
    .replace(/hsl\(var\(--muted\)\)/g, 'var(--muted)')
    .replace(/hsl\(var\(--primary\)\)/g, 'var(--primary)')
    .replace(/hsl\(var\(--accent\)\)/g, 'var(--accent)')
    .replace(/hsl\(var\(--ring\)\)/g, 'var(--ring)');
  // Drop inline-skin action-tools rules — external atlas-sagatree-skin.css owns them.
  skin = dropCssRulesMatching(skin, /\.action-tools/);

  // Drop document-level poison entirely (html/body color + bare button inherit).
  proto = proto
    .replace(/\*?\{box-sizing:border-box\}/, '#atlas3d,#atlas3d *{box-sizing:border-box}')
    .replace(/html,body\{[^}]*\}/, '')
    .replace(/button,input,select\{font:inherit\}/g, '#atlas3d button,#atlas3d input,#atlas3d select{font:inherit}')
    .replace(/button\{cursor:pointer;color:inherit\}/g, '#atlas3d button{cursor:pointer}')
    .replace(/button:disabled\{/g, '#atlas3d button:disabled{')
    .replace(
      /button:focus-visible,input:focus-visible,select:focus-visible\{/g,
      '#atlas3d button:focus-visible,#atlas3d input:focus-visible,#atlas3d select:focus-visible{',
    )
    .replace(/\.hidden\{display:none!important\}/g, '#atlas3d .hidden{display:none!important}');

  // Prefix remaining selectors with #atlas3d (skip @media/@keyframes and already-scoped).
  proto = prefixSelectorsWithAtlasRoot(proto);

  return `${proto}\n${skin}`;
}

/** Drop CSS rules whose selector matches `re` (flat + one @media level). */
function dropCssRulesMatching(css, re) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    if (css.startsWith('@media', i) || css.startsWith('@supports', i)) {
      const start = i;
      const open = css.indexOf('{', i);
      if (open < 0) break;
      let depth = 0;
      let j = open;
      for (; j < css.length; j++) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}') {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
      }
      const head = css.slice(start, open + 1);
      const body = dropCssRulesMatching(css.slice(open + 1, j - 1), re);
      if (body.trim()) out += head + body + '}';
      i = j;
      continue;
    }
    const open = css.indexOf('{', i);
    if (open < 0) {
      out += css.slice(i);
      break;
    }
    let depth = 0;
    let j = open;
    for (; j < css.length; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
    }
    const selector = css.slice(i, open).trim();
    const body = css.slice(open, j);
    if (selector && re.test(selector)) {
      i = j;
      continue;
    }
    out += (selector ? selector : '') + body;
    i = j;
  }
  return out;
}

function prefixSelectorsWithAtlasRoot(css) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    if (css.startsWith('@media', i) || css.startsWith('@supports', i) || css.startsWith('@keyframes', i)) {
      const start = i;
      const open = css.indexOf('{', i);
      if (open < 0) break;
      let depth = 0;
      let j = open;
      for (; j < css.length; j++) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}') {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
      }
      const head = css.slice(start, open + 1);
      const body = css.slice(open + 1, j - 1);
      out += head + prefixSelectorsWithAtlasRoot(body) + '}';
      i = j;
      continue;
    }
    const open = css.indexOf('{', i);
    if (open < 0) {
      out += css.slice(i);
      break;
    }
    let depth = 0;
    let j = open;
    for (; j < css.length; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
    }
    const selector = css.slice(i, open).trim();
    const body = css.slice(open, j);
    if (!selector) {
      out += body;
      i = j;
      continue;
    }
    // SagaTree skin owns .action-tools — drop prototype rules so #atlas3d
    // specificity cannot beat [data-atlas-native-3d] tab chrome.
    if (/\.action-tools/.test(selector)) {
      i = j;
      continue;
    }
    const scoped = selector
      .split(',')
      .map((part) => {
        const s = part.trim();
        if (!s) return s;
        if (s.startsWith('#atlas3d') || s.startsWith('[data-atlas')) return s;
        return `#atlas3d ${s}`;
      })
      .join(',');
    out += scoped + body;
    i = j;
  }
  return out;
}

/** Map content scale of a product map: drives how rooms/walls/props render. */
const ATLAS_MAP_SCALES = ['world', 'settlement', 'interior'];

function normalizeAtlasMapScale(value) {
  return ATLAS_MAP_SCALES.includes(value) ? value : 'world';
}

/**
 * Place labels anchored on the active map (from world_place_map_links).
 * Accepts only finite coordinates inside a generous frame and bounded text.
 */
function normalizeAtlasMapPins(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list.slice(0, 400)) {
    if (!raw || typeof raw !== 'object') continue;
    const id = typeof raw.id === 'string' ? raw.id.slice(0, 80) : '';
    const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 64) : '';
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (!id || !label || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (Math.abs(x) > 5000 || Math.abs(y) > 5000) continue;
    out.push({ id, label, kind: typeof raw.kind === 'string' ? raw.kind : 'place', x, y });
  }
  return out;
}

/**
 * Undo/redo stacks for one map that survive runtime remounts (G05 / #1233).
 * The host owns `store` ({ undo: string[], redo: string[] }) and passes the same
 * object to every mount of the same map, so rebuilding the WebGL runtime after an
 * edit (seed/look change, context restore) never wipes the edit history.
 * Entries are JSON snapshots of the runtime state; arrays are mutated in place.
 * @param {{undo?: string[], redo?: string[]}|null|undefined} store
 * @param {number} [limit]
 */
function createAtlasEditHistory(store, limit = 45) {
  const undo = store && Array.isArray(store.undo) ? store.undo : [];
  const redo = store && Array.isArray(store.redo) ? store.redo : [];
  return {
    undo,
    redo,
    /** Record the state *before* an edit; a new edit clears the redo branch. */
    snapshot(json) {
      undo.push(json);
      while (undo.length > limit) undo.shift();
      redo.length = 0;
    },
    /** @returns {string|null} state to restore, or null when nothing to undo */
    undoFrom(currentJson) {
      if (!undo.length) return null;
      redo.push(currentJson);
      return undo.pop();
    },
    /** @returns {string|null} state to restore, or null when nothing to redo */
    redoFrom(currentJson) {
      if (!redo.length) return null;
      undo.push(currentJson);
      return redo.pop();
    },
  };
}

/**
 * @param {HTMLElement} host
 * @param {{
 *   controlled?: boolean,
 *   historyStore?: {undo: string[], redo: string[]}|null,
 *   seedState?: object|null,
 *   onPersist?: (state: object) => void,
 *   externalNav?: object|null,
 *   activePlaceId?: string|null,
 *   onNavSelect?: (payload: object) => void,
 *   onNavRename?: (payload: object) => void,
 *   onNavAdd?: (payload: object) => void,
 *   onNavDuplicate?: (payload: object) => void,
 *   onNavArchive?: (payload: object) => void,
 *   onNavReparent?: (payload: object) => void,
 *   toolChrome?: object[]|null,
 *   canEdit?: boolean,
 *   mapSketchStatus?: string|null,
 *   mapScale?: 'world'|'settlement'|'interior',
 *   mapPins?: Array<{id:string,label:string,kind?:string,x:number,y:number}>,
 *   graphicsPreset?: {id:string,maxPixelRatio:number,preferSoftwareFallback:boolean,antialias:boolean}|null,
 *   dioramaLight?: {presetId:string,daylightDir:readonly [number,number,number]|number[],ambient:number,fogDensity:number,fogColor:string,clearColor:readonly [number,number,number,number]|number[],shadowStrength:number,detailLevel:'full'|'reduced'|'minimal'|string}|null,
 *   dungeonLook?: {themeKey:string,floor:string,wall:string,door:string,accent:string,light:string,torchIntensity:number,bloomEnabled:boolean,particlesEnabled:boolean,maxTorchInstances:number,maxInstances:number,fogDensity:number,fogColor:string,clearColor:readonly [number,number,number,number]|number[],ambient:number,daylightDir:readonly [number,number,number]|number[],shadowStrength:number,geometryFingerprint:string,lookFingerprint:string,floorIds:readonly string[],wallIds:readonly string[],doorIds:readonly string[],torchIds:readonly string[],propIds:readonly string[]}|null,
 * }=} options
 *   controlled=true: do not use localStorage as world SoT (#721); persist via onPersist.
 *   historyStore: host-owned undo/redo stacks reused across remounts of the same map.
 *   externalNav: product WorldNode tree for #nav (#747) — disables demo NAV_CHILDREN as SoT.
 *   onNavAdd/Duplicate/Archive/Reparent: product #748 server mutation bridge (no localStorage SoT).
 *   toolChrome: ATLAS_TOOL_REGISTRY-derived rows (#750); canEdit gates map mutations.
 *   mapSketchStatus: unlocated ⇒ honest empty ocean, no demo continents (#752).
 *   mapScale / mapPins: product map scale (terrain vs interior rendering) and DB place labels.
 *   graphicsPreset: ATL2-D01 high/balanced/lite DPR + antialias + software prefer.
 *   dioramaLight: ATL2-D06 daylight / fog / facade detail profile.
 *   dungeonLook: ATL2-F04 dungeon theme materials / light / instance budget (Custom WebGL).
 * @returns {{ dispose: () => void, updateExternalNav: (tree: object|null) => void, setActiveNavPlaceId: (id: string|null) => void, setToolChrome: (rows: object[]|null) => void, setCanEdit: (ok: boolean) => void, setMapSketchStatus: (status: string|null) => void, setMapScale: (scale: string|null) => void, setMapPins: (pins: object[]|null) => void }}
 */
export function mountAtlasPrototype3d(host, options = {}) {
  const controlled = options && options.controlled === true;
  const editHistory = createAtlasEditHistory(options && options.historyStore);
  const onExternalPersist = typeof options.onPersist === 'function' ? options.onPersist : null;
  const seedState = options && options.seedState && typeof options.seedState === 'object' ? options.seedState : null;
  const onNavSelect = typeof options.onNavSelect === 'function' ? options.onNavSelect : null;
  const onNavRename = typeof options.onNavRename === 'function' ? options.onNavRename : null;
  const onNavAdd = typeof options.onNavAdd === 'function' ? options.onNavAdd : null;
  const onNavDuplicate = typeof options.onNavDuplicate === 'function' ? options.onNavDuplicate : null;
  const onNavArchive = typeof options.onNavArchive === 'function' ? options.onNavArchive : null;
  const onNavReparent = typeof options.onNavReparent === 'function' ? options.onNavReparent : null;
  let externalNav = options && options.externalNav && typeof options.externalNav === 'object' ? options.externalNav : null;
  let selectedExternalId = typeof options.activePlaceId === 'string' ? options.activePlaceId : null;
  /** @type {Array<{runtimeId:string,labelDe:string,enabled?:boolean,disabledReason?:string|null,atlasId?:string,role?:string}>|null} */
  let toolChrome = Array.isArray(options.toolChrome) ? options.toolChrome.slice() : null;
  let canEditMaps = options.canEdit !== false;
  let mapSketchStatus =
    typeof options.mapSketchStatus === 'string' ? options.mapSketchStatus : null;
  /**
   * Product maps (controlled mount): generator_meta is the only content source — no demo
   * geography, demo meshes or demo labels. Doc coordinates map 1:1 onto x/z (0…1000).
   */
  const productMap = controlled;
  let mapScale = normalizeAtlasMapScale(options.mapScale);
  let mapPins = normalizeAtlasMapPins(options.mapPins);
  /** ATL2-D01 graphics preset (high|balanced|lite) — DPR / antialias / software prefer. */
  const graphicsPresetRaw =
    options && options.graphicsPreset && typeof options.graphicsPreset === 'object'
      ? options.graphicsPreset
      : null;
  const graphicsPreset = {
    id:
      typeof graphicsPresetRaw?.id === 'string' && graphicsPresetRaw.id
        ? graphicsPresetRaw.id
        : 'balanced',
    maxPixelRatio:
      typeof graphicsPresetRaw?.maxPixelRatio === 'number' &&
      Number.isFinite(graphicsPresetRaw.maxPixelRatio) &&
      graphicsPresetRaw.maxPixelRatio > 0
        ? graphicsPresetRaw.maxPixelRatio
        : 1.5,
    preferSoftwareFallback: graphicsPresetRaw?.preferSoftwareFallback === true,
    antialias: graphicsPresetRaw?.antialias !== false,
  };
  host.setAttribute('data-atlas-graphics-preset', graphicsPreset.id);
  /** ATL2-D06 — diorama daylight / fog / facade detail (domain light profile). */
  const dioramaLightRaw =
    options && options.dioramaLight && typeof options.dioramaLight === 'object'
      ? options.dioramaLight
      : null;
  const dioramaLight = {
    presetId:
      typeof dioramaLightRaw?.presetId === 'string' && dioramaLightRaw.presetId
        ? dioramaLightRaw.presetId
        : graphicsPreset.id,
    daylightDir: Array.isArray(dioramaLightRaw?.daylightDir) && dioramaLightRaw.daylightDir.length === 3
      ? [
          Number(dioramaLightRaw.daylightDir[0]) || -0.45,
          Number(dioramaLightRaw.daylightDir[1]) || 1,
          Number(dioramaLightRaw.daylightDir[2]) || -0.48,
        ]
      : [-0.45, 1, -0.48],
    ambient:
      typeof dioramaLightRaw?.ambient === 'number' && Number.isFinite(dioramaLightRaw.ambient)
        ? dioramaLightRaw.ambient
        : 0.34,
    fogDensity:
      typeof dioramaLightRaw?.fogDensity === 'number' && Number.isFinite(dioramaLightRaw.fogDensity)
        ? Math.max(0, dioramaLightRaw.fogDensity)
        : 0.00045,
    fogColor:
      typeof dioramaLightRaw?.fogColor === 'string' && dioramaLightRaw.fogColor
        ? dioramaLightRaw.fogColor
        : '#5f8f9c',
    clearColor: Array.isArray(dioramaLightRaw?.clearColor) && dioramaLightRaw.clearColor.length >= 3
      ? [
          Number(dioramaLightRaw.clearColor[0]) || 0.065,
          Number(dioramaLightRaw.clearColor[1]) || 0.22,
          Number(dioramaLightRaw.clearColor[2]) || 0.27,
          Number(dioramaLightRaw.clearColor[3]) || 1,
        ]
      : [0.065, 0.22, 0.27, 1],
    shadowStrength:
      typeof dioramaLightRaw?.shadowStrength === 'number' && Number.isFinite(dioramaLightRaw.shadowStrength)
        ? Math.max(0, Math.min(1, dioramaLightRaw.shadowStrength))
        : 0.42,
    detailLevel:
      dioramaLightRaw?.detailLevel === 'full' ||
      dioramaLightRaw?.detailLevel === 'reduced' ||
      dioramaLightRaw?.detailLevel === 'minimal'
        ? dioramaLightRaw.detailLevel
        : graphicsPreset.id === 'high'
          ? 'full'
          : graphicsPreset.id === 'lite'
            ? 'minimal'
            : 'reduced',
  };
  host.setAttribute('data-atlas-diorama-detail', dioramaLight.detailLevel);
  host.setAttribute('data-atlas-diorama-preset', dioramaLight.presetId);
  /** ATL2-F04 — dungeon theme look (Custom WebGL; atmospheric; no Three.js). */
  const dungeonLookRaw =
    options && options.dungeonLook && typeof options.dungeonLook === 'object'
      ? options.dungeonLook
      : null;
  const dungeonLook = dungeonLookRaw
    ? {
        themeKey: typeof dungeonLookRaw.themeKey === 'string' ? dungeonLookRaw.themeKey : 'ancient',
        floor: typeof dungeonLookRaw.floor === 'string' ? dungeonLookRaw.floor : '#777b82',
        wall: typeof dungeonLookRaw.wall === 'string' ? dungeonLookRaw.wall : '#505963',
        door: typeof dungeonLookRaw.door === 'string' ? dungeonLookRaw.door : '#8a745b',
        accent: typeof dungeonLookRaw.accent === 'string' ? dungeonLookRaw.accent : '#d4a96b',
        light: typeof dungeonLookRaw.light === 'string' ? dungeonLookRaw.light : '#ffc17b',
        torchIntensity:
          typeof dungeonLookRaw.torchIntensity === 'number' && Number.isFinite(dungeonLookRaw.torchIntensity)
            ? dungeonLookRaw.torchIntensity
            : 0.75,
        bloomEnabled: dungeonLookRaw.bloomEnabled === true,
        particlesEnabled: dungeonLookRaw.particlesEnabled === true,
        maxTorchInstances:
          typeof dungeonLookRaw.maxTorchInstances === 'number' && Number.isFinite(dungeonLookRaw.maxTorchInstances)
            ? Math.max(0, Math.floor(dungeonLookRaw.maxTorchInstances))
            : 48,
        maxInstances:
          typeof dungeonLookRaw.maxInstances === 'number' && Number.isFinite(dungeonLookRaw.maxInstances)
            ? Math.max(0, Math.floor(dungeonLookRaw.maxInstances))
            : 1024,
        /* Visual contract #1295 round 3 — torch point-light falloff (radius in dungeon cells, lights per preset). */
        torchRadiusCells:
          typeof dungeonLookRaw.torchRadiusCells === 'number' && Number.isFinite(dungeonLookRaw.torchRadiusCells)
            ? Math.max(0.5, Math.min(12, dungeonLookRaw.torchRadiusCells))
            : 4,
        maxTorchLights:
          typeof dungeonLookRaw.maxTorchLights === 'number' && Number.isFinite(dungeonLookRaw.maxTorchLights)
            ? Math.max(0, Math.min(8, Math.floor(dungeonLookRaw.maxTorchLights)))
            : 4,
        fogDensity:
          typeof dungeonLookRaw.fogDensity === 'number' && Number.isFinite(dungeonLookRaw.fogDensity)
            ? Math.max(0, dungeonLookRaw.fogDensity)
            : dioramaLight.fogDensity,
        fogColor:
          typeof dungeonLookRaw.fogColor === 'string' && dungeonLookRaw.fogColor
            ? dungeonLookRaw.fogColor
            : dioramaLight.fogColor,
        clearColor: Array.isArray(dungeonLookRaw.clearColor) && dungeonLookRaw.clearColor.length >= 3
          ? [
              Number(dungeonLookRaw.clearColor[0]) || dioramaLight.clearColor[0],
              Number(dungeonLookRaw.clearColor[1]) || dioramaLight.clearColor[1],
              Number(dungeonLookRaw.clearColor[2]) || dioramaLight.clearColor[2],
              Number(dungeonLookRaw.clearColor[3]) || 1,
            ]
          : dioramaLight.clearColor,
        ambient:
          typeof dungeonLookRaw.ambient === 'number' && Number.isFinite(dungeonLookRaw.ambient)
            ? dungeonLookRaw.ambient
            : dioramaLight.ambient,
        daylightDir: Array.isArray(dungeonLookRaw.daylightDir) && dungeonLookRaw.daylightDir.length === 3
          ? [
              Number(dungeonLookRaw.daylightDir[0]) || -0.35,
              Number(dungeonLookRaw.daylightDir[1]) || 1,
              Number(dungeonLookRaw.daylightDir[2]) || -0.25,
            ]
          : dioramaLight.daylightDir,
        shadowStrength:
          typeof dungeonLookRaw.shadowStrength === 'number' && Number.isFinite(dungeonLookRaw.shadowStrength)
            ? Math.max(0, Math.min(1, dungeonLookRaw.shadowStrength))
            : dioramaLight.shadowStrength,
        geometryFingerprint:
          typeof dungeonLookRaw.geometryFingerprint === 'string' ? dungeonLookRaw.geometryFingerprint : '',
        lookFingerprint: typeof dungeonLookRaw.lookFingerprint === 'string' ? dungeonLookRaw.lookFingerprint : '',
        floorIds: Array.isArray(dungeonLookRaw.floorIds)
          ? dungeonLookRaw.floorIds.filter((id) => typeof id === 'string').slice(0, 4096)
          : [],
        wallIds: Array.isArray(dungeonLookRaw.wallIds)
          ? dungeonLookRaw.wallIds.filter((id) => typeof id === 'string').slice(0, 4096)
          : [],
        doorIds: Array.isArray(dungeonLookRaw.doorIds)
          ? dungeonLookRaw.doorIds.filter((id) => typeof id === 'string').slice(0, 4096)
          : [],
        torchIds: Array.isArray(dungeonLookRaw.torchIds)
          ? dungeonLookRaw.torchIds.filter((id) => typeof id === 'string').slice(0, 256)
          : [],
        propIds: Array.isArray(dungeonLookRaw.propIds)
          ? dungeonLookRaw.propIds.filter((id) => typeof id === 'string').slice(0, 4096)
          : [],
      }
    : null;
  const isDungeonFeatureId = (id) =>
    typeof id === 'string' && /^(droom-|dwall-|dcorr-|dgrid-|dlamp-|dchest-|ddoor-)/.test(id);
  /** Budget allowlist: empty array denies all of that kind when dungeonLook is active. */
  const dungeonAllow = (id, ids) => {
    if (!dungeonLook || !isDungeonFeatureId(id)) return true;
    return Array.isArray(ids) && ids.includes(id);
  };
  if (dungeonLook) {
    host.setAttribute('data-atlas-dungeon-theme', dungeonLook.themeKey);
    host.setAttribute('data-atlas-dungeon-bloom', dungeonLook.bloomEnabled ? '1' : '0');
    host.setAttribute('data-atlas-dungeon-particles', dungeonLook.particlesEnabled ? '1' : '0');
    host.setAttribute('data-atlas-dungeon-budget', String(dungeonLook.maxInstances));
    host.setAttribute('data-atlas-dungeon-look-fp', dungeonLook.lookFingerprint);
    host.setAttribute('data-atlas-dungeon-geom-fp', dungeonLook.geometryFingerprint);
  }
  const envLight = dungeonLook
    ? {
        daylightDir: dungeonLook.daylightDir,
        ambient: dungeonLook.ambient,
        fogDensity: dungeonLook.fogDensity,
        fogColor: dungeonLook.fogColor,
        clearColor: dungeonLook.clearColor,
        shadowStrength: dungeonLook.shadowStrength,
      }
    : {
        daylightDir: dioramaLight.daylightDir,
        ambient: dioramaLight.ambient,
        fogDensity: dioramaLight.fogDensity,
        fogColor: dioramaLight.fogColor,
        clearColor: dioramaLight.clearColor,
        shadowStrength: dioramaLight.shadowStrength,
      };
  if (dungeonLook && dungeonLook.bloomEnabled) {
    host.setAttribute('data-atlas-dungeon-bloom-active', '1');
    /* Soft emissive lift in WebGL light uniforms + torch flame (no Three.js post-FX). */
    host.style.setProperty('--atlas-dungeon-bloom-gain', '1.25');
    envLight.ambient = Math.min(0.85, Number(envLight.ambient) * 1.18);
  } else {
    host.removeAttribute('data-atlas-dungeon-bloom-active');
    host.style.removeProperty('--atlas-dungeon-bloom-gain');
  }
  if (dungeonLook && dungeonLook.particlesEnabled) {
    host.setAttribute('data-atlas-dungeon-particles-active', '1');
  } else {
    host.removeAttribute('data-atlas-dungeon-particles-active');
  }

  /** Keep fitting the whole map frame on resize until the user moves the camera. */
  let productFitPending = productMap;
  /** Select tool: selected prop id + active drag ({ id, dx, dz, moved }). */
  let productSelectedPropId = null;
  let productDrag = null;
  /** Area (Fläche) tool draft vertices in map XY (= world XZ). */
  let productAreaDraft = [];
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-atlas-prototype-style', 'true');
  styleEl.textContent = scopeShellCssForEmbed(SHELL_CSS);
  host.appendChild(styleEl);

  const wrap = document.createElement('div');
  wrap.id = 'atlas3d';
  wrap.setAttribute('data-atlas-native-runtime', 'true');
  if (externalNav) wrap.setAttribute('data-atlas-product-nav', 'true');
  if (mapSketchStatus) wrap.setAttribute('data-atlas-map-status', mapSketchStatus);
  if (productMap) {
    wrap.setAttribute('data-atlas-product-map', 'true');
    wrap.setAttribute('data-atlas-map-scale', mapScale);
  }
  wrap.innerHTML = SHELL_HTML;
  host.appendChild(wrap);

  let disposed = false;
  const hostRoot = wrap;
  let disposeRuntime = () => {};
  /** @type {(tree: object|null) => void} */
  let updateExternalNavImpl = () => {};
  /** @type {(id: string|null) => void} */
  let setActiveNavPlaceIdImpl = () => {};
  /** @type {(rows: object[]|null) => void} */
  let setToolChromeImpl = () => {};
  /** @type {(ok: boolean) => void} */
  let setCanEditImpl = () => {};
  /** @type {(status: string|null) => void} */
  let setMapSketchStatusImpl = () => {};
  /** @type {(scale: string|null) => void} */
  let setMapScaleImpl = () => {};
  /** @type {(pins: object[]|null) => void} */
  let setMapPinsImpl = () => {};
  /** @type {(raw: object, opts?: object) => void} */
  let applyNavCameraImpl = () => {};
  /** @type {() => object|null} */
  let getNavCameraImpl = () => null;

  {

    const root=hostRoot; if(!root) throw new Error('atlas host root missing');
    const $=id=>root.querySelector('#'+id), stage=$('stage'), renderCanvas=$('scene'), fallbackCanvas=$('fallback');
    const WORLD_TEX_W=1400,WORLD_TEX_H=910;
    const landDefs=[
      {id:'westmark',label:'Die Westmark',sub:'Land',tag:'LAND',glyph:'◇',mapLabel:'DIE WESTMARK',coast:[[330,30],[450,53],[530,123],[520,210],[625,240],[660,350],[600,455],[515,470],[490,594],[379,710],[255,700],[178,594],[118,452],[167,336],[125,227],[215,128]]},
      {id:'nordreich',label:'Das Nordreich',sub:'Land',tag:'LAND',glyph:'◇',mapLabel:'DAS NORDREICH',coast:[[690,125],[780,74],[905,105],[1021,81],[1154,169],[1215,286],[1172,404],[1265,493],[1166,589],[1057,584],[993,726],[843,795],[709,696],[763,537],[701,440],[788,344],[698,240]]},
      {id:'asteria',label:'Asteria',sub:'Insel',tag:'LAND',glyph:'◇',mapLabel:'ASTERIA',coast:[[106,752],[187,764],[211,844],[128,886],[48,859]]},
    ];
    /** Group between Welt and Länder (domain: continent). */
    const SEED_CONTINENT_ID='kontinent';
    const continentDefs=[
      {id:SEED_CONTINENT_ID,label:'Kontinent',sub:'Kontinent',tag:'KONTINENT',glyph:'◈',x:0,z:0,span:380,kind:'kontinent'},
    ];
    const levels=[
     {id:'world',label:'Welt',sub:'Welt',tag:'WELT',glyph:'◎',x:0,z:0,span:440,kind:'world'},
     {id:'city',label:'Dornhain',sub:'Ort',tag:'ORT',glyph:'⌂',x:183,z:-66,span:27,kind:'stage'},
     {id:'dungeon',label:'Alte Festung',sub:'Gebäude',tag:'GEBÄUDE',glyph:'♜',x:188,z:-64,span:5.9,kind:'stage'},
     {id:'room',label:'Bossraum',sub:'Räume & Objekte',tag:'RAUM',glyph:'▧',x:189.8,z:-62.8,span:1.85,kind:'stage'},
    ];
    /* Product doc frame is 0…1000 on both axes (DEFAULT_ATLAS_BOUNDS) — centre the overview on it. */
    if(productMap){levels[0].x=500;levels[0].z=500;levels[0].span=530;}
    const PLACE_NAME_DEFAULTS={
      [SEED_CONTINENT_ID]:{label:'Kontinent',sub:'Kontinent'},
      westmark:{label:'Die Westmark',sub:'Land'},
      nordreich:{label:'Das Nordreich',sub:'Land'},
      asteria:{label:'Asteria',sub:'Insel'},
      city:{label:'Dornhain',sub:'Ort'},
      dungeon:{label:'Alte Festung',sub:'Gebäude'},
      room:{label:'Bossraum',sub:'Räume & Objekte'},
    };
    const NAV_FILTERS=['world','kontinent','land','ort','gebaeude','raum'];
    const NAV_FILTER_LABELS={world:'Welt',kontinent:'Kontinent',land:'Land',ort:'Ort',gebaeude:'Gebäude',raum:'Raum'};
    const NAV_CAT_PLURAL={world:'Welt/Dimension',kontinent:'Kontinente',land:'Länder',ort:'Orte',gebaeude:'Gebäude',raum:'Räume'};
    /** Kinds that get a category + button (world root + asset categories). */
    const NAV_ADD_KINDS=['world','kontinent','land','ort','gebaeude','raum'];
    /** Parent place kind → child asset category (shown as group folder with +). */
    const NAV_CHILD_KIND={world:'kontinent',kontinent:'land',land:'ort',ort:'gebaeude',gebaeude:'raum'};
    /** Demo hierarchy: lands hang under Kontinent; stages under lands. Product path ignores this (#747). */
    const NAV_CHILDREN={[SEED_CONTINENT_ID]:['westmark','nordreich','asteria'],westmark:[],nordreich:['city'],asteria:[],city:['dungeon'],dungeon:['room']};
    const NAV_KIND_RANK={world:0,kontinent:1,land:2,ort:3,gebaeude:4,raum:5};
    /** Virtual atlas root — owns the Welt/Dimension category group. */
    const NAV_ROOT='atlas';
    const DEMO_NAV_IDS=new Set(['westmark','nordreich','asteria','city','dungeon','room',SEED_CONTINENT_ID]);
    function productNavActive(){return !!externalNav;}
    function syncProductNavChrome(){
      if(productNavActive()){
        NAV_CAT_PLURAL.world='Welt';
        wrap.setAttribute('data-atlas-product-nav','true');
      }else{
        NAV_CAT_PLURAL.world='Welt/Dimension';
        wrap.removeAttribute('data-atlas-product-nav');
      }
    }
    syncProductNavChrome();
    function extNodeById(id){
      if(!externalNav||!id)return null;
      if(id===externalNav.worldId){
        return{id:externalNav.worldId,label:externalNav.worldLabel||'Welt',sub:externalNav.worldSub||'Welt',tag:'WELT',glyph:'◎',kind:'world',primaryMapId:externalNav.worldPrimaryMapId||null,x:0,z:0,span:440,empty:false};
      }
      const nodes=Array.isArray(externalNav.nodes)?externalNav.nodes:[];
      const n=nodes.find(x=>x&&x.id===id);
      if(!n)return null;
      const tag=n.kind==='kontinent'?'KONTINENT':n.kind==='land'?'LAND':n.kind==='ort'?'ORT':n.kind==='gebaeude'?'GEBÄUDE':n.kind==='raum'?'RAUM':'ORT';
      return{id:n.id,label:n.label||'—',sub:n.sub||'',tag,glyph:'◇',kind:n.kind||'ort',primaryMapId:n.primaryMapId??null,located:n.located===true,x:0,z:0,span:120,empty:false};
    }
    function extChildIds(parentId){
      if(!externalNav)return[];
      const map=externalNav.childrenByParentId&&typeof externalNav.childrenByParentId==='object'?externalNav.childrenByParentId:{};
      const list=map[parentId];
      return Array.isArray(list)?list.filter(Boolean):[];
    }
    function navCatKey(kind,parentId){return `cat:${kind}:${parentId}`;}
    const navSvg=(inner,filled=false)=>`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="${filled?0:2}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    const NAV_CHEVRON_SVG=navSvg('<path d="m6 9 6 6 6-6"/>');
    const NAV_MENU_SVG=navSvg('<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',true);
    let navMenuOpenId=null;
    const NAV_KIND_ICONS={
      world:navSvg('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'),
      kontinent:navSvg('<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>'),
      land:navSvg('<path d="M3 16.5c.2-3.8 2.1-7.2 5.4-8.1 1.6-.4 2.4-2.2 4.6-2.8 2.3-.6 4.1.7 5.8-.3 1.4-.8 3.2.1 3.7 2.1.7 2.6-.4 4.6-2.2 5.8-1.2.8-1.6 2.5-3.5 3.1-2.2.7-3.6-.6-5.5-.2-1.6.3-2.5 1.9-4.3 1.9-2.4 0-3.9-1.7-4-5.5Z"/>',true),
      ort:navSvg('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'),
      gebaeude:navSvg('<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>'),
      raum:navSvg('<path d="M4 3h16v18h-5"/><path d="M4 3v18h5"/><rect x="8" y="8" width="5" height="4" rx="0.5"/><path d="M15 21v-5h5"/>'),
      other:navSvg('<circle cx="12" cy="12" r="3"/>'),
    };
    let navQuery='';
    let navFilter=null;
    let navFilterMounted=false;
    let navPlaceOpen={};
    try{const raw=JSON.parse(localStorage.getItem('sagatree-atlas-nav-places')||'null');if(raw&&typeof raw==='object')navPlaceOpen={...raw};}catch{}
    function persistNavPlaces(){try{localStorage.setItem('sagatree-atlas-nav-places',JSON.stringify(navPlaceOpen));}catch{}}
    function navPlaceIsOpen(key,childKind){if(navQuery)return true;if(navFilter&&childKind&&NAV_KIND_RANK[navFilter]>=NAV_KIND_RANK[childKind])return true;return navPlaceOpen[key]!==false;}
    const MAP_LABEL_DEFAULTS={
      westmark:{layer:'world',x:354,y:410,size:28},
      nordreich:{layer:'world',x:956,y:277,size:32},
      asteria:{layer:'world',x:615,y:870,size:20},
      city:{layer:'world',x:985,y:354,size:18},
      dungeon:{layer:'city',x:566,y:165,size:22},
      room:{layer:'level',id:'room',size:16},
    };
    let selectedLandId=null;
    let selectedContinentId=null;
    let labelDrag=null;
    const palettes={grass:['Gras','#5d8360'],earth:['Erde','#94795b'],sand:['Sand','#c3ae81'],water:['Wasser','#366f80'],stone:['Stein','#a7a396'],wood:['Holz','#926444']};
    const propDefs={tree:['Baum','♠'],pine:['Tanne','♣'],house:['Haus','⌂'],rock:['Fels','◆'],crate:['Kiste','▣'],table:['Tisch','▤'],torch:['Fackel','✧'],crystal:['Kristall','◈'],pillar:['Säule','♜']};
    /* Product maps: same material + stamp vocabulary and colours as the 2D Draufsicht. */
    const PRODUCT_FRAME={x:500,z:500,w:1000,h:1000};
    const PRODUCT_MATERIALS={grass:['Gras','#6f9a68'],earth:['Erde','#c4896a'],sand:['Sand','#d4c28a'],water:['Wasser','#1a5f8a'],stone:['Stein','#a39bb0'],wood:['Holz','#5d8a55'],paving:['Pflaster','#b0a898']};
    /** Interior floors read as built surfaces (wood planks, flagstones), not landscape. */
    const PRODUCT_INTERIOR_COLORS={wood:'#9a7350',stone:'#8f8d86',paving:'#a59c8c'};
    const PRODUCT_STAMPS={baum:['Baum','♠'],tanne:['Tanne','♣'],fels:['Fels','◆'],haus:['Haus','⌂'],turm:['Turm','♜'],tisch:['Tisch','▤'],stuhl:['Stuhl','⊓'],fass:['Fass','◍'],bett:['Bett','▭'],kiste:['Kiste','▣'],lampe:['Lampe','✧'],teppich:['Teppich','▦']};
    const PRODUCT_STAMP_TO_PROP={baum:'tree',tanne:'pine',fels:'rock',haus:'house',turm:'pillar',tisch:'table',stuhl:'crate',fass:'crate',bett:'table',kiste:'crate',lampe:'torch',teppich:'crate'};
    const PRODUCT_PROP_TO_STAMP={tree:'baum',pine:'tanne',rock:'fels',house:'haus',pillar:'turm',table:'tisch',crate:'kiste',torch:'lampe',crystal:'fels'};
    const PRODUCT_SCALE_TEXT={world:['WELTKARTE','Weltkarte gestalten','Kontinente, Küsten, Flüsse und Wege auf der gespeicherten Weltkarte bearbeiten.'],settlement:['ORTSKARTE','Ortskarte gestalten','Wege, Plätze und Gebäude-Stempel auf der gespeicherten Ortskarte setzen.'],interior:['INNENRAUM','Innenraum gestalten','Räume, Wände und Einrichtung setzen. Das Raster dient als Kampfkarte.']};
    // Demo fallback only — product path passes ATLAS_TOOL_REGISTRY chrome (#750).
    const DEMO_TOOL_CHROME=[
      {runtimeId:'hand',labelDe:'Verschieben',enabled:true,atlasId:'hand',role:'navigate'},
      {runtimeId:'paint',labelDe:'Gelände',enabled:true,atlasId:'brush',role:'terrain'},
      {runtimeId:'height',labelDe:'Höhe',enabled:true,atlasId:'height',role:'terrain'},
      {runtimeId:'stamp',labelDe:'Footprint / Stempel',enabled:true,atlasId:'stamp',role:'structure'},
      {runtimeId:'wall',labelDe:'Wand',enabled:true,atlasId:'wall',role:'structure'},
      {runtimeId:'room',labelDe:'Raumumriss',enabled:true,atlasId:'room',role:'structure'},
      {runtimeId:'erase',labelDe:'Radierer',enabled:true,atlasId:'erase',role:'erase'},
    ];
    function activeToolChrome(){return toolChrome&&toolChrome.length?toolChrome:DEMO_TOOL_CHROME;}
    function toolRow(runtimeId){return activeToolChrome().find(t=>t.runtimeId===runtimeId)||null;}
    function trySetTool(runtimeId){
      const row=toolRow(runtimeId);
      if(!row){toast('Werkzeug nicht verfügbar');return false;}
      if(row.enabled===false){toast(row.disabledReason||'In 3D noch nicht verfügbar');return false;}
      if(tool==='area'&&runtimeId!=='area')productClearAreaDraft();
      tool=runtimeId;renderTools();return true;
    }
    function allowMutation(runtimeToolId){
      if(!canEditMaps){toast('Keine Bearbeitungsrechte');return false;}
      const row=toolRow(runtimeToolId);
      if(!row||row.enabled===false){toast('Werkzeug für diese Ebene nicht erlaubt');return false;}
      return true;
    }
    function syncToolToChrome(){
      const row=toolRow(tool);
      if(!row||row.enabled===false){tool='hand';}
    }
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
    const WORLD_SUB_DEFAULT='Welt';
    const SEED_WORLD_ID='world';
    const defaultState=()=>({context:'welt',worldLabel:'Welt',worldSub:WORLD_SUB_DEFAULT,activeWorldId:SEED_WORLD_ID,worlds:[{id:SEED_WORLD_ID,label:'Welt',empty:false}],placeHidden:{},placeNames:JSON.parse(JSON.stringify(PLACE_NAME_DEFAULTS)),mapLabelPos:{},layers:{world:true,region:true,city:true,dungeon:true,stamps:true,grid:false},seed:42817,roomCount:22,theme:'ancient',props:[],strokes:[],walls:[],rooms:[],doors:[],heightfield:null});
    let state=defaultState();
    if(controlled&&seedState){
      const s=seedState;
      if(s&&Array.isArray(s.props)&&Array.isArray(s.strokes)&&Array.isArray(s.walls)&&s.layers){
        state={...defaultState(),...s,placeNames:{...PLACE_NAME_DEFAULTS,...(s.placeNames||{})},mapLabelPos:{...(s.mapLabelPos&&typeof s.mapLabelPos==='object'?s.mapLabelPos:{})},layers:{...defaultState().layers,...s.layers}};
        state.worldSub=WORLD_SUB_DEFAULT;
        for(const id of Object.keys(PLACE_NAME_DEFAULTS)){const saved=state.placeNames[id]||{};state.placeNames[id]={...PLACE_NAME_DEFAULTS[id],...saved,sub:PLACE_NAME_DEFAULTS[id].sub};}
      }
    }else if(!controlled){
      try{const s=JSON.parse(localStorage.getItem('sagatree-atlas-webgl-v3')||'null');if(s&&Array.isArray(s.props)&&Array.isArray(s.strokes)&&Array.isArray(s.walls)&&s.layers){state={...defaultState(),...s,placeNames:{...PLACE_NAME_DEFAULTS,...(s.placeNames||{})},mapLabelPos:{...(s.mapLabelPos&&typeof s.mapLabelPos==='object'?s.mapLabelPos:{})},layers:{...defaultState().layers,...s.layers}};state.worldSub=WORLD_SUB_DEFAULT;for(const id of Object.keys(PLACE_NAME_DEFAULTS)){const saved=state.placeNames[id]||{};state.placeNames[id]={...PLACE_NAME_DEFAULTS[id],...saved,sub:PLACE_NAME_DEFAULTS[id].sub};}}}catch{}
    }
    function ensureWorlds(){if(!Array.isArray(state.worlds)||!state.worlds.length){state.worlds=[{id:SEED_WORLD_ID,label:state.worldLabel||'Welt',empty:false}];}const seed=state.worlds.find(w=>w.id===SEED_WORLD_ID);if(!seed)state.worlds.unshift({id:SEED_WORLD_ID,label:state.worldLabel||'Welt',empty:false});if(!state.worlds.some(w=>w.id===state.activeWorldId))state.activeWorldId=SEED_WORLD_ID;return state.worlds;}
    function getActiveWorld(){const worlds=ensureWorlds();return worlds.find(w=>w.id===state.activeWorldId)||worlds[0];}
    function isWorldId(id){if(productNavActive()&&externalNav&&id===externalNav.worldId)return true;return ensureWorlds().some(w=>w.id===id);}
    function worldById(id){if(productNavActive()&&externalNav&&id===externalNav.worldId)return{id:externalNav.worldId,label:externalNav.worldLabel||'Welt',empty:false};return ensureWorlds().find(w=>w.id===id)||null;}
    function isUnlocatedProductMap(){return productNavActive()&&mapSketchStatus==='unlocated';}
    function isEmptyWorldActive(){return !!getActiveWorld()?.empty||isUnlocatedProductMap();}
    function applyPlaceNames(){const pn=state.placeNames||PLACE_NAME_DEFAULTS;for(const cont of continentDefs){const def=PLACE_NAME_DEFAULTS[cont.id];const p=pn[cont.id]||def;if(p?.label)cont.label=p.label;cont.sub=(def&&def.sub)||cont.sub;}for(const land of landDefs){const def=PLACE_NAME_DEFAULTS[land.id];const p=pn[land.id]||def;if(p?.label){land.label=p.label;land.mapLabel=String(p.label).toLocaleUpperCase('de-DE');}land.sub=(def&&def.sub)||land.sub;}const active=getActiveWorld();for(const lv of levels){if(lv.id==='world'){lv.label=(active&&active.label)||state.worldLabel||'Welt';lv.sub=state.worldSub||WORLD_SUB_DEFAULT;continue;}const def=PLACE_NAME_DEFAULTS[lv.id];const p=pn[lv.id]||def;if(p?.label)lv.label=p.label;lv.sub=(def&&def.sub)||lv.sub;}}
    ensureWorlds();
    applyPlaceNames();

    let engine=null,textureWorld=null,textureRegion=null,textureCity=null,canvasDpr=1,stageWidth=760,stageHeight=540;
    const SPAN_MIN=.5,SPAN_MAX=8000;let cameraState=productMap?{x:500,z:500,span:530}:{x:0,z:0,span:450},tool='hand',material='grass',propType=productMap?'haus':'tree',brushSize=35,pointer=null,animID=null,noticeTimer=null,lastMouse=null,activeLevel='world',dungeon=null;
    /** ATL2-D03: ortho-topdown | diorama-oblique | perspective — same meshes, view matrix only. */
    const CAMERA_MODES=['ortho-topdown','diorama-oblique','perspective'];
    const CAMERA_MODE_LABEL={
      'ortho-topdown':'Draufsicht (Ortho)',
      'diorama-oblique':'Diorama (Schräg)',
      'perspective':'Perspektive',
    };
    let cameraMode='ortho-topdown';
    let mapCanvases={},baseMapCanvases={};

    const hashseed=n=>{let a=(n>>>0)||1;return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}};
    const rnd=(r,a,b)=>lerp(a,b,r());
    const randi=(r,a,b)=>Math.floor(rnd(r,a,b+1));
    const inside=(x,z,cx,cz,w,h)=>Math.abs(x-cx)<=w/2&&Math.abs(z-cz)<=h/2;
    function snapshot(){editHistory.snapshot(JSON.stringify(state));}
    function persist(opts){
      const bootstrap=!!(opts&&opts.bootstrap);
      try{writeCameraToState();}catch{ /* camera helpers may not exist during early bootstrap */ }
      if(controlled){
        try{
          if(!bootstrap){
            onExternalPersist?.(JSON.parse(JSON.stringify(state)));
            const el=$('saveState');
            if(el)el.textContent='Änderungen ausstehend';
          }else{
            const el=$('saveState');
            if(el)el.textContent='Atlas bereit';
          }
        }catch{ /* ignore */ }
        updateStats();
        return;
      }
      try{localStorage.setItem('sagatree-atlas-webgl-v3',JSON.stringify(state));$('saveState').textContent='Lokal gespeichert';}catch{$('saveState').textContent='Speicher voll · Export nutzen';}updateStats();
    }
    function toast(message){$('notice').textContent=message;$('notice').classList.remove('hidden');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.add('hidden'),3100);}
    function undo(){const prev=editHistory.undoFrom(JSON.stringify(state));if(prev==null)return;state=JSON.parse(prev);syncControls();rebuildAll();persist();}
    function redo(){const next=editHistory.redoFrom(JSON.stringify(state));if(next==null)return;state=JSON.parse(next);syncControls();rebuildAll();persist();}
    function createTexture(width,height,seed,bg){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const c=canvas.getContext('2d');const r=hashseed(seed);c.fillStyle=bg;c.fillRect(0,0,width,height);for(let i=0;i<14500;i++){const x=r()*width,y=r()*height,sz=r()*3+.4;c.fillStyle=r()>.46?'rgba(244,232,186,.045)':'rgba(11,31,31,.055)';c.fillRect(x,y,sz,sz);}return {canvas,c,r};}
    function coastalPath(c,pts){c.beginPath();let n=pts.length;for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];if(i===0)c.moveTo(mid[0],mid[1]);c.quadraticCurveTo(p[0],p[1],mid[0],mid[1]);}c.closePath();}
    function drawTree(c,x,y,sz=9){c.fillStyle='#356454';c.strokeStyle='#203f3b';c.lineWidth=1;c.beginPath();c.moveTo(x,y-sz);c.lineTo(x-sz*.75,y+sz*.65);c.lineTo(x+sz*.75,y+sz*.65);c.closePath();c.fill();c.stroke();c.strokeStyle='#e9e3ba88';c.beginPath();c.moveTo(x,y-sz+3);c.lineTo(x-sz*.3,y+sz*.3);c.stroke();}
    function drawMountain(c,x,y,s){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#6e8076';c.strokeStyle='#435e5a';c.lineWidth=1.4;c.beginPath();c.moveTo(-20,15);c.lineTo(-5,-19);c.lineTo(4,-8);c.lineTo(12,-15);c.lineTo(24,15);c.closePath();c.fill();c.stroke();c.fillStyle='#d9d7bf';c.beginPath();c.moveTo(-5,-19);c.lineTo(2,-9);c.lineTo(-2,-10);c.lineTo(-8,-5);c.closePath();c.fill();c.restore();}
    function drawLabel(c,label,x,y,size=18){c.save();c.textAlign='center';c.font=`700 ${size}px Georgia,serif`;c.fillStyle='#f3e8ca';c.shadowColor='#0c342f';c.shadowBlur=7;c.fillText(label,x,y);c.shadowBlur=0;c.strokeStyle='#264748aa';c.lineWidth=1;c.strokeText(label,x,y);c.restore();}
    function productBlankCanvas(){const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;return canvas;}
    function worldTexture(){if(productMap)return productBlankCanvas();const canvas=document.createElement('canvas');canvas.width=WORLD_TEX_W;canvas.height=WORLD_TEX_H;const c=canvas.getContext('2d');c.clearRect(0,0,WORLD_TEX_W,WORLD_TEX_H);
    if(isEmptyWorldActive())return canvas;
    const r=hashseed(1900);
    for(const land of landDefs){if(isPlaceHidden(land.id))continue;coastalPath(c,land.coast);c.fillStyle='#637e64';c.fill();c.lineWidth=9;c.strokeStyle='#214951';c.stroke();c.lineWidth=2;c.strokeStyle='#c6b48c77';c.stroke();}
    for(let i=0;i<570;i++){const x=r()*1200+130,y=r()*710+50;if(c.getImageData(Math.floor(x),Math.floor(y),1,1).data[1]>85){if(r()>.37)drawTree(c,x,y,rnd(r,2.1,6.8));}}
    for(let i=0;i<90;i++){const x=310+r()*790,y=165+r()*550;if(c.getImageData(Math.floor(x),Math.floor(y),1,1).data[1]>81)drawMountain(c,x,y,rnd(r,.3,.9));}
    c.lineCap='round';c.strokeStyle='#c1c6ae';c.lineWidth=5;c.beginPath();c.moveTo(830,140);c.bezierCurveTo(770,259,1010,306,971,432);c.bezierCurveTo(922,520,1125,549,1093,610);c.stroke();c.strokeStyle='#49849a';c.lineWidth=2.4;c.stroke();
    for(let j=0;j<7;j++){c.strokeStyle='#e6d7ad17';c.lineWidth=1;c.beginPath();c.arc(140,123,18+j*5,0,Math.PI*2);c.stroke();}
    c.fillStyle='#edcc88';c.beginPath();c.arc(955,362,7,0,Math.PI*2);c.fill();c.strokeStyle='#21373a';c.lineWidth=2;c.stroke();return canvas;}
    function regionTexture(){if(productMap)return productBlankCanvas();const {canvas,c,r}=createTexture(1000,740,4371,'#647d62');c.fillStyle='#8fa587';c.beginPath();c.ellipse(580,350,360,245,.3,0,Math.PI*2);c.fill();for(let i=0;i<750;i++){const x=r()*1000,y=r()*740;if(r()>.3)drawTree(c,x,y,rnd(r,2.2,7.6));}for(let i=0;i<40;i++)drawMountain(c,r()*900+50,r()*620+40,rnd(r,.5,1.35));c.strokeStyle='#426f85';c.lineWidth=24;c.beginPath();c.moveTo(20,95);c.bezierCurveTo(250,190,560,190,680,440);c.bezierCurveTo(810,680,980,620,1060,735);c.stroke();c.strokeStyle='#b9ad86';c.lineWidth=12;c.setLineDash([23,12]);c.beginPath();c.moveTo(0,545);c.bezierCurveTo(280,430,375,480,650,390);c.bezierCurveTo(850,360,960,225,1000,185);c.stroke();c.setLineDash([]);c.fillStyle='#c5b383';c.beginPath();c.arc(645,349,20,0,Math.PI*2);c.fill();drawLabel(c,'EISWÄLDER',240,215,27);drawLabel(c,'KÖNIGSSTRASSE',362,486,14);return canvas;}
    function cityTexture(){if(productMap)return productBlankCanvas();const {canvas,c,r}=createTexture(1000,690,5592,'#657a66');c.fillStyle='#9b9d80';c.fillRect(62,60,890,570);for(let i=0;i<170;i++){const x=r()*1000,y=r()*690;drawTree(c,x,y,rnd(r,2,4));}c.strokeStyle='#c1b8a2';c.lineWidth=43;c.beginPath();c.moveTo(502,45);c.bezierCurveTo(450,230,550,440,488,640);c.moveTo(63,355);c.bezierCurveTo(250,335,700,380,940,356);c.stroke();c.strokeStyle='#797a6f';c.lineWidth=2;c.setLineDash([6,12]);c.stroke();c.setLineDash([]);c.strokeStyle='#55665b';c.lineWidth=22;c.strokeRect(75,75,855,540);c.strokeStyle='#d3c6a8';c.lineWidth=4;c.strokeRect(75,75,855,540);drawLabel(c,'ALTSTADT',300,250,27);drawLabel(c,'MARKTPLATZ',677,467,22);return canvas;}
    function rebuildMapBases(){applyPlaceNames();baseMapCanvases={world:worldTexture(),region:regionTexture(),city:cityTexture()};drawStrokes();if(engine){for(const key of Object.keys(mapConfigs)){if(mapCanvases[key])engine.uploadTexture(key,mapCanvases[key]);}}drawFrame();}
    baseMapCanvases={world:worldTexture(),region:regionTexture(),city:cityTexture()};
    const mapConfigs={world:{x:0,z:0,w:1000,h:650},region:{x:145,z:-54,w:240,h:170},city:{x:183,z:-66,w:74,h:51}};
    function texToWorld(px,py){const conf=mapConfigs.world;return{x:conf.x-conf.w/2+(px/WORLD_TEX_W)*conf.w,z:conf.z-conf.h/2+(py/WORLD_TEX_H)*conf.h};}
    function enrichLandCameras(){for(const land of landDefs){let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const[px,py]of land.coast){minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);}const a=texToWorld(minX,minY),b=texToWorld(maxX,maxY);land.x=(a.x+b.x)/2;land.z=(a.z+b.z)/2;const w=Math.abs(b.x-a.x),h=Math.abs(b.z-a.z);land.span=clamp(Math.max(w,h)*0.72,48,220);land.kind='land';}for(const cont of continentDefs){const kids=(NAV_CHILDREN[cont.id]||[]).map(id=>landDefs.find(l=>l.id===id)).filter(Boolean);if(!kids.length){cont.x=0;cont.z=0;cont.span=380;cont.kind='kontinent';continue;}let sx=0,sz=0,span=0;for(const land of kids){sx+=land.x;sz+=land.z;span=Math.max(span,land.span);}cont.x=sx/kids.length;cont.z=sz/kids.length;cont.span=clamp(span*1.85,120,420);cont.kind='kontinent';}}
    enrichLandCameras();
    function paintLandHighlight(c){if(!selectedLandId)return;const land=landDefs.find(l=>l.id===selectedLandId);if(!land)return;coastalPath(c,land.coast);c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle='rgba(6,182,212,.95)';c.lineWidth=16;c.stroke();c.strokeStyle='rgba(240,249,251,.92)';c.lineWidth=5;c.stroke();c.restore();}
    function drawStrokes(){const empty=isEmptyWorldActive();for(const id of Object.keys(baseMapCanvases)){const source=baseMapCanvases[id];if(!mapCanvases[id]){mapCanvases[id]=document.createElement('canvas');mapCanvases[id].width=source.width;mapCanvases[id].height=source.height;}const canvas=mapCanvases[id],c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(source,0,0);/* Product strokes are geometry (buildProductGeometry), not texture paint. */if(productMap)continue;if(id==='world'&&!empty)paintLandHighlight(c);const r=mapConfigs[id];if(empty&&(id==='world'||id==='region'||id==='city'))continue;for(const s of state.strokes){if(s.level!==id)continue;c.save();c.lineCap='round';c.lineJoin='round';c.globalAlpha=.79;c.strokeStyle=palettes[s.material]?.[1]||'#af9679';c.lineWidth=s.size*canvas.width/r.w;c.beginPath();for(let i=0;i<s.points.length;i++){const p=s.points[i],x=(p[0]-(r.x-r.w/2))*canvas.width/r.w,y=(p[1]-(r.z-r.h/2))*canvas.height/r.h;if(i===0)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();c.restore();}}if(textureWorld)textureWorld.needsUpdate=true;if(textureRegion)textureRegion.needsUpdate=true;if(textureCity)textureCity.needsUpdate=true;}
    drawStrokes();
    function dungeonGenerate(seed=state.seed,roomCount=state.roomCount){const r=hashseed(seed);const W=110,H=76;const rooms=[];let trial=0;while(rooms.length<roomCount&&trial++<roomCount*90){const w=randi(r,5,13),h=randi(r,5,11),x=randi(r,3,W-w-3),y=randi(r,3,H-h-3);if(rooms.some(q=>x<q.x+q.w+2&&x+w+2>q.x&&y<q.y+q.h+2&&y+h+2>q.y))continue;rooms.push({x,y,w,h,id:rooms.length,type:'standard'});}if(rooms.length<2){rooms.push({x:26,y:20,w:8,h:9,id:0,type:'standard'},{x:52,y:37,w:9,h:8,id:1,type:'standard'});}const center=q=>({x:q.x+q.w/2,y:q.y+q.h/2});const edges=[],connected=new Set([0]);while(connected.size<rooms.length){let best=null;for(const a of connected)for(let b=0;b<rooms.length;b++){if(connected.has(b))continue;const p=center(rooms[a]),q=center(rooms[b]),dist=Math.hypot(p.x-q.x,p.y-q.y);if(!best||dist<best.dist)best={a,b,dist};}if(!best)break;edges.push({a:best.a,b:best.b});connected.add(best.b);}for(let i=0;i<Math.floor(rooms.length*.22);i++){const a=randi(r,0,rooms.length-1);const nearest=rooms.map((b,j)=>({j,d:Math.hypot(center(rooms[a]).x-center(b).x,center(rooms[a]).y-center(b).y)})).filter(q=>q.j!==a&&!edges.some(e=>(e.a===a&&e.b===q.j)||(e.a===q.j&&e.b===a))).sort((a,b)=>a.d-b.d)[0];if(nearest)edges.push({a,b:nearest.j});}
    const grid=new Uint8Array(W*H);for(const room of rooms)for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)grid[y*W+x]=1;
    function path(ax,ay,bx,by){let x=Math.round(ax),y=Math.round(ay);const mark=()=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<W&&ny<H)grid[ny*W+nx]=1;}};const xy=r()>.5;const moveX=()=>{while(x!==Math.round(bx)){mark();x+=x<bx?1:-1;}};const moveY=()=>{while(y!==Math.round(by)){mark();y+=y<by?1:-1;}};if(xy){moveX();moveY();}else{moveY();moveX();}mark();}
    for(const e of edges){const a=center(rooms[e.a]),b=center(rooms[e.b]);path(a.x,a.y,b.x,b.y);}
    const allEdges=edges.map(e=>[e.a,e.b]);const depth=new Array(rooms.length).fill(-1);depth[0]=0;const q=[0];for(let i=0;i<q.length;i++){for(const [a,b] of allEdges){const n=a===q[i]?b:b===q[i]?a:-1;if(n>=0&&depth[n]<0){depth[n]=depth[q[i]]+1;q.push(n);}}}const maxDepth=Math.max(...depth);rooms.forEach((room,i)=>room.type=i===0?'entrance':depth[i]===maxDepth?'boss':r()>.85?'treasure':'standard');
    const walls=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const idx=y*W+x;if(grid[idx])continue;if(grid[idx-1]||grid[idx+1]||grid[idx-W]||grid[idx+W])walls.push({x,y});}
    return {W,H,rooms,edges,grid,walls,seed,roomCount:rooms.length};}
    dungeon=dungeonGenerate();updateRoomAnchor();
    function updateRoomAnchor(){const rm=dungeon.rooms.find(r=>r.type==='boss')||dungeon.rooms[0];if(!rm)return;const room=levels.find(l=>l.id==='room');if(!room)return;room.x=188+(rm.x+rm.w/2-dungeon.W/2)*.155;room.z=-64+(rm.y+rm.h/2-dungeon.H/2)*.155;}

    /* SagaTree Atlas v3 — self-contained real 3D WebGL renderer (no remote scripts). */
    /**
     * Visual contract #1295 round 3 — torch point lights for the dungeon look: [x, flameY, z, radius] per torch,
     * capped at `max` (preset: high 8 / balanced 4 / lite 2). Radius = torchRadiusCells × cell size,
     * the cell size derived from the torch stamp (forge torch = 1.2 cells ≙ 48·u canvas units).
     */
    function productTorchLights(max) {
      if (!dungeonLook || !productMap || !(max > 0)) return [];
      const out = [];
      for (const p of Array.isArray(state.props) ? state.props : []) {
        if (!p) continue;
        const stamp = PRODUCT_STAMPS[p.stamp] ? p.stamp : PRODUCT_PROP_TO_STAMP[p.type] || '';
        const isTorch = stamp === 'lampe' || p.type === 'torch' || String(p.id).startsWith('dlamp-');
        if (!isTorch || !dungeonAllow(p.id, dungeonLook.torchIds)) continue;
        const u = clamp(Number(p.size) || 1, 0.01, 40);
        const elev = Number.isFinite(Number(p.elevation)) ? Number(p.elevation) : 0;
        out.push([Number(p.x) || 0, elev + 44 * u, Number(p.z) || 0, Math.max(1, dungeonLook.torchRadiusCells * 40 * u)]);
        if (out.length >= max) break;
      }
      return out;
    }
    class AtlasGL {
      constructor(canvas){
        this.canvas=canvas;
        const gl=canvas.getContext('webgl2',{alpha:false,antialias:graphicsPreset.antialias,depth:true,preserveDrawingBuffer:true,powerPreference:'high-performance'}) ||canvas.getContext('webgl',{alpha:false,antialias:graphicsPreset.antialias,depth:true,preserveDrawingBuffer:true});
        if(!gl) throw Error('WebGL nicht verfügbar');
        this.gl=gl;this.meshes=new Map();this.textures=new Map();
        /* ATL2-D06 — daylight / ambient / view-space distance fog from dioramaLight. */
        const vertex=`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;attribute vec2 aUV;
        uniform mat4 uMatrix; uniform mat4 uView; uniform float uFlat; uniform vec3 uLightDir; uniform float uAmbient; uniform float uShadow;
        varying vec3 vCol;varying vec2 vUV;varying float vFogDepth;varying vec3 vWorld;varying vec3 vAlb;
        void main(){vec4 eye=uView*vec4(aPos,1.0);vec4 clip=uMatrix*vec4(aPos,1.0);gl_Position=clip;vFogDepth=length(eye.xyz);float ndl=max(0.0,dot(normalize(aNormal),normalize(uLightDir)));float shade=mix(uAmbient+(1.0-uAmbient)*ndl*(0.55+0.45*uShadow),1.0,uFlat);vCol=aColor*shade;vAlb=aColor;vWorld=aPos;vUV=aUV;}`;
        /* Visual contract #1295 round 3 — per-pixel torch point lights: smooth distance falloff (1-(d/r)²)², up to 8 lights. */
        const fragment=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vCol;varying vec2 vUV;varying float vFogDepth;varying vec3 vWorld;varying vec3 vAlb;uniform sampler2D uSampler;uniform float uTexture;uniform float uAlpha;uniform float uFogDensity;uniform float uFogStart;uniform vec3 uFogColor;
        uniform vec4 uTorch[8];uniform int uTorchCount;uniform vec3 uTorchColor;uniform float uTorchGain;
        void main(){vec4 tex=texture2D(uSampler,vUV);float a=mix(1.0,tex.a,uTexture);if(a<0.08)discard;vec3 texc=mix(vec3(1.),tex.rgb,uTexture);vec3 col=vCol*texc;
        vec3 torchLight=vec3(0.0);for(int i=0;i<8;i++){if(i>=uTorchCount)break;vec3 d=(vWorld-uTorch[i].xyz)/uTorch[i].w;float q=clamp(1.0-dot(d,d),0.0,1.0);torchLight+=uTorchColor*(q*q);}
        col+=vAlb*texc*torchLight*uTorchGain;
        float fog=uFogDensity>0.0?clamp(1.0-exp(-uFogDensity*max(0.0,vFogDepth-uFogStart)),0.0,0.72):0.0;col=mix(col,uFogColor,fog);gl_FragColor=vec4(col,uAlpha*a);}`;
        const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
        const vs=compile(gl.VERTEX_SHADER,vertex);const fs=compile(gl.FRAGMENT_SHADER,fragment);
        const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));this.program=p;this.shaders=[vs,fs];
        this.attribs=['aPos','aNormal','aColor','aUV'].map(n=>gl.getAttribLocation(p,n));
        this.uniforms=Object.fromEntries(['uMatrix','uView','uTexture','uSampler','uAlpha','uFlat','uLightDir','uAmbient','uShadow','uFogDensity','uFogStart','uFogColor','uTorchCount','uTorchColor','uTorchGain'].map(n=>[n,gl.getUniformLocation(p,n)]));
        this.uniforms.uTorch=gl.getUniformLocation(p,'uTorch[0]');this.torchData=new Float32Array(32);
        gl.useProgram(p);gl.uniform1i(this.uniforms.uSampler,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
        const cc=envLight.clearColor;gl.clearColor(cc[0],cc[1],cc[2],cc[3]);gl.disable(gl.CULL_FACE);
        const fogHex=parseInt(String(envLight.fogColor||'#5f8f9c').replace('#',''),16);
        const fogRgb=[((fogHex>>>16)&255)/255,((fogHex>>>8)&255)/255,(fogHex&255)/255];
        this.dioramaUniforms={lightDir:envLight.daylightDir,ambient:envLight.ambient,shadow:envLight.shadowStrength,fogDensity:envLight.fogDensity,fogColor:fogRgb};
        this.identityView=Float32Array.from([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
        this.surface=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.surface);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
      }
      uploadTexture(name,canvas){const gl=this.gl;let t=this.textures.get(name);if(!t){t=gl.createTexture();this.textures.set(name,t);}gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
      setMesh(name,builder,texture=null){const gl=this.gl;const previous=this.meshes.get(name);if(previous?.buffer)gl.deleteBuffer(previous.buffer);const data=new Float32Array(builder.a);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);this.meshes.set(name,{buffer,count:data.length/11,texture});}
      delMesh(name){const gl=this.gl,m=this.meshes.get(name);if(m)gl.deleteBuffer(m.buffer);this.meshes.delete(name);}
      resize(width,height){const w=Math.max(200,Math.round(width*Math.min(devicePixelRatio||1,graphicsPreset.maxPixelRatio))),h=Math.max(180,Math.round(height*Math.min(devicePixelRatio||1,graphicsPreset.maxPixelRatio)));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}this.gl.viewport(0,0,w,h);}
      /* ATL2-G02 — drop buffers/textures/shaders/program so remounts cannot leak GPU handles. */
      dispose(){const gl=this.gl;if(!gl)return;for(const m of this.meshes.values()){if(m?.buffer)gl.deleteBuffer(m.buffer);}this.meshes.clear();for(const t of this.textures.values()){if(t)gl.deleteTexture(t);}this.textures.clear();if(this.surface){gl.deleteTexture(this.surface);this.surface=null;}if(this.program){const shaders=this.shaders||[];for(const s of shaders){if(s)gl.deleteShader(s);}gl.deleteProgram(this.program);this.program=null;this.shaders=null;}this.gl=null;}
      render(matrices,visibility={}){const gl=this.gl;if(!gl)return;const mvp=matrices&&matrices.mvp?matrices.mvp:matrices;const view=matrices&&matrices.view?matrices.view:this.identityView;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.uniformMatrix4fv(this.uniforms.uMatrix,false,mvp);if(this.uniforms.uView)gl.uniformMatrix4fv(this.uniforms.uView,false,view);
        const du=this.dioramaUniforms||{lightDir:[-.45,1,-.48],ambient:.34,shadow:.42,fogDensity:0,fogColor:[.37,.56,.61]};
        if(this.uniforms.uLightDir)gl.uniform3fv(this.uniforms.uLightDir,du.lightDir);
        if(this.uniforms.uAmbient)gl.uniform1f(this.uniforms.uAmbient,du.ambient);
        if(this.uniforms.uShadow)gl.uniform1f(this.uniforms.uShadow,du.shadow);
        if(this.uniforms.uFogDensity)gl.uniform1f(this.uniforms.uFogDensity,du.fogDensity);
        /* ATL3-R01B leftover (a) — perspective fog starts behind the focus point so medium-zoom floors stay readable. */
        if(this.uniforms.uFogStart)gl.uniform1f(this.uniforms.uFogStart,matrices&&typeof matrices.fogStart==='number'?matrices.fogStart:0);
        if(this.uniforms.uFogColor)gl.uniform3fv(this.uniforms.uFogColor,du.fogColor);
        /* Visual contract #1295 round 3 — torch point lights (dungeon look; count per quality preset). */
        const torchLights=dungeonLook?productTorchLights(dungeonLook.maxTorchLights):[];
        if(this.uniforms.uTorchCount)gl.uniform1i(this.uniforms.uTorchCount,torchLights.length);
        if(torchLights.length){this.torchData.fill(0);torchLights.forEach((l,i)=>this.torchData.set(l,i*4));if(this.uniforms.uTorch)gl.uniform4fv(this.uniforms.uTorch,this.torchData);if(this.uniforms.uTorchColor)gl.uniform3fv(this.uniforms.uTorchColor,hexToRgb(dungeonLook.light));if(this.uniforms.uTorchGain)gl.uniform1f(this.uniforms.uTorchGain,torchLightGain());}
        gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);let calls=0;
        for(const [name,m] of this.meshes){if(m.count===0||visibility[name]===false)continue;const alpha=typeof visibility[name]==='number'?visibility[name]:1;gl.uniform1f(this.uniforms.uAlpha,alpha);gl.uniform1f(this.uniforms.uTexture,m.texture?1:0);gl.uniform1f(this.uniforms.uFlat,(m.texture||name==='ocean')?1:0);gl.bindTexture(gl.TEXTURE_2D,m.texture?(this.textures.get(m.texture)||this.surface):this.surface);gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);const stride=44;for(const [i,index] of this.attribs.entries()){if(index<0)continue;gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,i===3?2:3,gl.FLOAT,false,stride,[0,12,24,36][i]);}if(alpha<1){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}else{gl.disable(gl.BLEND);gl.depthMask(true);}/* ATL3-R01B leftover (b) — depth bias pushes the full-frame background planes (ocean / sheet) behind every map layer. */const bias=name==='ocean'?8:name==='product_sheet'?4:0;if(bias){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,bias);}gl.drawArrays(gl.TRIANGLES,0,m.count);if(bias)gl.disable(gl.POLYGON_OFFSET_FILL);calls++;}
        gl.depthMask(true);gl.disable(gl.BLEND);this.lastCalls=calls;
      }
    }
    const hexToRgb=h=>{if(Array.isArray(h))return h;const t=typeof h==='number'?h:parseInt(String(h).replace('#',''),16);return [((t>>>16)&255)/255,((t>>>8)&255)/255,(t&255)/255];};
    class MeshBuilder {
      constructor(){this.a=[];}
      tri(v1,v2,v3,color,uv1=[0,0],uv2=[1,0],uv3=[1,1],normal){const A=this.a,col=hexToRgb(color);let n=normal;if(!n){const x1=v2[0]-v1[0],y1=v2[1]-v1[1],z1=v2[2]-v1[2],x2=v3[0]-v1[0],y2=v3[1]-v1[1],z2=v3[2]-v1[2],nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2,d=Math.hypot(nx,ny,nz)||1;n=[nx/d,ny/d,nz/d];}for(const [p,uv] of [[v1,uv1],[v2,uv2],[v3,uv3]])A.push(...p,...n,...col,...uv);}
      quad(a,b,c,d,color,normal,uvs){const uv=uvs||[[0,1],[1,1],[1,0],[0,0]];this.tri(a,b,c,color,uv[0],uv[1],uv[2],normal);this.tri(a,c,d,color,uv[0],uv[2],uv[3],normal);}
      plane(x,z,w,d,y,color){this.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],color,[0,1,0]);}
      box(x,y,z,w,h,d,color){if(w<=0||h<=0||d<=0)return;const X=x-w/2,Y=y-h/2,Z=z-d/2,U=x+w/2,V=y+h/2,Q=z+d/2;const faces=[[[X,V,Z],[U,V,Z],[U,V,Q],[X,V,Q],1],[[X,Y,Q],[U,Y,Q],[U,Y,Z],[X,Y,Z],.57],[[X,Y,Z],[U,Y,Z],[U,V,Z],[X,V,Z],.76],[[U,Y,Q],[X,Y,Q],[X,V,Q],[U,V,Q],.63],[[X,Y,Q],[X,Y,Z],[X,V,Z],[X,V,Q],.73],[[U,Y,Z],[U,Y,Q],[U,V,Q],[U,V,Z],.89]];const base=hexToRgb(color);for(const [a,b,c,d,s] of faces)this.quad(a,b,c,d,base.map(k=>k*s));}
      pyramid(x,y,z,w,h,d,color){const base=hexToRgb(color);const top=[x,y+h,z],p=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];for(let i=0;i<4;i++)this.tri(p[i],p[(i+1)%4],top,base.map(v=>v*([.84,.95,.72,.88][i])));}
      cone(x,y,z,r,h,color,sides=7){const base=hexToRgb(color),top=[x,y+h,z];for(let i=0;i<sides;i++){const a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides;this.tri([x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],top,base.map(v=>v*(.83+.18*Math.cos(a+0.4))));}}
      octa(x,y,z,s,color){const t=[x,y+s,z],b=[x,y-s,z],p=[[x-s,y,z],[x,y,z-s],[x+s,y,z],[x,y,z+s]];for(let i=0;i<4;i++){this.tri(t,p[i],p[(i+1)%4],color);this.tri(b,p[(i+1)%4],p[i],color);}}
      tree(x,z,h=1,color='#3c705e'){this.box(x,.12*h,z,.12*h,.24*h,.12*h,'#66584a');this.cone(x,.20*h,z,.65*h,1.03*h,color,7);this.cone(x,.63*h,z,.48*h,.92*h,color,7);}
      torches(x,z,y,themeColor){this.box(x,y+.26,z,.11,.52,.11,'#8a745b');this.octa(x,y+.68,z,.22,themeColor);}
      house(x,z,w,d,h,wall,roof){this.box(x,h*.48+.06,z,w,h,d,wall);this.pyramid(x,h+.06,z,w*1.2,h*.64,d*1.2,roof);this.box(x,h*.35+.10,z+.01*d,w*.18,h*.55,d*.12,'#493f3a');}
    }
    const glm={
      cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
      dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
      norm:v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);},
      lookAt(eye,at,up=[0,1,0]){const z=this.norm(eye.map((v,i)=>v-at[i])),x=this.norm(this.cross(up,z)),y=this.cross(z,x);return Float32Array.from([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-this.dot(x,eye),-this.dot(y,eye),-this.dot(z,eye),1]);},
      ortho(left,right,bottom,top,near,far){return Float32Array.from([2/(right-left),0,0,0,0,2/(top-bottom),0,0,0,0,-2/(far-near),0,-(right+left)/(right-left),-(top+bottom)/(top-bottom),-(far+near)/(far-near),1]);},
      perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return Float32Array.from([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);},
      mul(a,b){const o=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o;},
    };

    /* A fully offline software 3D rasterizer, used only when WebGL is unavailable.
       Geometry is the SAME set of 3D triangles as the GPU renderer; this is not a 2D map fallback. */
    /** Lite painter's algorithm (Visual contract #1295 round 3): split projected edges above this, ≤ 3 levels; ground = y ≤ 0.05. */
    const LITE_MAX_EDGE_PX=96,LITE_MAX_SPLIT=3,LITE_GROUND_Y=0.05;
    /** Inside a torch radius faces split finer (≤ 28 px, ≤ 5 levels) so the per-face falloff reads as a gradient. */
    const LITE_TORCH_EDGE_PX=28,LITE_TORCH_SPLIT=5;
    /** Torch light gain from the preset torch intensity (high 1 / balanced .75 / lite .45) + bloom lift. */
    function torchLightGain(){return dungeonLook?(0.55+0.65*dungeonLook.torchIntensity)*(dungeonLook.bloomEnabled?1.15:1):0;}
    class AtlasLite3D {
      constructor(canvas){
        this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:false});if(!this.ctx)throw Error('Canvas 2D nicht verfügbar');this.meshes=new Map();this.textures=new Map();this.lastCalls=0;this.software3D=true;
        /* ATL2-D06 — same diorama light profile as AtlasGL (lite / WebGL-fail path). */
        const fogHex=parseInt(String(dioramaLight.fogColor||'#5f8f9c').replace('#',''),16);
        this.dioramaUniforms={
          lightDir:dioramaLight.daylightDir,
          ambient:dioramaLight.ambient,
          shadow:dioramaLight.shadowStrength,
          fogDensity:dioramaLight.fogDensity,
          fogColor:[((fogHex>>>16)&255)/255,((fogHex>>>8)&255)/255,(fogHex&255)/255],
        };
        this.clearColor=envLight.clearColor;
      }
      uploadTexture(name,canvas){this.textures.set(name,canvas);}
      setMesh(name,builder,texture=null){const array=new Float32Array(builder.a);this.meshes.set(name,{array,count:array.length/11,texture});}
      delMesh(name){this.meshes.delete(name);}
      resize(width,height){const dpr=Math.min(devicePixelRatio||1,Math.min(1.5,graphicsPreset.maxPixelRatio));const w=Math.max(260,Math.round(width*dpr)),h=Math.max(200,Math.round(height*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}this.ctx.setTransform(dpr,0,0,dpr,0,0);}
      project(x,y,z){
        const {mode}=getCameraAngles();
        if(mode==='perspective'){
          const p=point3dToScreen(x,z,y);
          const depth=p.visible?1:0;
          return [p.x,p.y,depth];
        }
        const {pitch,forward,right}=getCameraAngles(),s=stageHeight/(2*cameraState.span),dx=x-cameraState.x,dz=z-cameraState.z;
        return [stageWidth/2+(right[0]*dx+right[1]*dz)*s,stageHeight/2+((forward[0]*dx+forward[1]*dz)*Math.sin(pitch)-y*Math.cos(pitch))*s,(forward[0]*dx+forward[1]*dz)*Math.cos(pitch)+y*Math.sin(pitch)];
      }
      drawMap(name,m){const ctx=this.ctx,canvas=this.textures.get(m.texture);if(!canvas)return;const conf=mapConfigs[m.texture];if(!conf)return;const {x,z,w,h}=conf;const y=name==='map_world'?-0.3:name==='map_region'?.02:name==='map_city'?.08:.17;const tl=this.project(x-w/2,y,z-h/2),tr=this.project(x+w/2,y,z-h/2),bl=this.project(x-w/2,y,z+h/2);const a=(tr[0]-tl[0])/canvas.width,b=(tr[1]-tl[1])/canvas.width,c=(bl[0]-tl[0])/canvas.height,d=(bl[1]-tl[1])/canvas.height;ctx.save();ctx.setTransform(a,b,c,d,tl[0],tl[1]);ctx.imageSmoothingEnabled=true;ctx.drawImage(canvas,0,0);ctx.restore();}
      render(_matrices,visibility={}){const ctx=this.ctx;const w=stageWidth,h=stageHeight;ctx.save();ctx.setTransform(1,0,0,1,0,0);const dpr=this.canvas.width/w;ctx.setTransform(dpr,0,0,dpr,0,0);
       const cc=this.clearColor||[0.0706,0.2431,0.2902,1];
       ctx.fillStyle=`rgb(${Math.round(cc[0]*255)},${Math.round(cc[1]*255)},${Math.round(cc[2]*255)})`;ctx.fillRect(0,0,w,h);
       for(const name of ['map_world','map_region','map_city','map_dungeon']){const m=this.meshes.get(name);if(m&&visibility[name]!==false)this.drawMap(name,m);}
       // Mesh vertices belong to the shared true 3D scene (painter's algorithm, visual round 3 #1295):
       //  - cull on the projected triangle bbox (not the centroid) so large floors/terrain never vanish;
       //  - split large projected triangles (≤ LITE_MAX_SPLIT levels) so depth keys stay local;
       //  - ground pass first (every vertex at/below LITE_GROUND_Y: terrain base, sheet, floors, roads)
       //    ordered by height, then everything standing on it back-to-front (eye distance in perspective).
       const{forward,pitch,mode}=getCameraAngles();const persp=mode==='perspective';
       const eye=persp?cameraEyeBasis().eye:null;const cosP=Math.cos(pitch),sinP=Math.sin(pitch);
       const du=this.dioramaUniforms||{lightDir:[-.45,1,-.48],ambient:.34,shadow:.42};
       const Lx=du.lightDir[0],Ly=du.lightDir[1],Lz=du.lightDir[2];
       const Llen=Math.hypot(Lx,Ly,Lz)||1;
       const ambient=du.ambient,shadow=du.shadow;
       /* Lite torch falloff: per-face linear (1-d/r), max 2 lights (cheaper than the per-pixel WebGL path). */
       const torches=dungeonLook?productTorchLights(Math.min(2,dungeonLook.maxTorchLights)):[];
       const tCol=torches.length?hexToRgb(dungeonLook.light):null,tGain=torches.length?torchLightGain():0;
       const ground=[],rest=[];const self=this;
       const keyOf=(cx,cy,cz)=>persp?-Math.hypot(cx-eye[0],cy-eye[1],cz-eye[2]):((cx-cameraState.x)*forward[0]+(cz-cameraState.z)*forward[1])*cosP+cy*sinP;
       function addFace(a,b,c,pa,pb,pc,nrm,col,level){
         if(persp&&(!pa[2]||!pb[2]||!pc[2]))return;
         const minX=Math.min(pa[0],pb[0],pc[0]),maxX=Math.max(pa[0],pb[0],pc[0]),minY=Math.min(pa[1],pb[1],pc[1]),maxY=Math.max(pa[1],pb[1],pc[1]);
         if(maxX<0||minX>w||maxY<0||minY>h)return;
         const edge=Math.max(Math.hypot(pb[0]-pa[0],pb[1]-pa[1]),Math.hypot(pc[0]-pb[0],pc[1]-pb[1]),Math.hypot(pa[0]-pc[0],pa[1]-pc[1]));
         let maxEdge=LITE_MAX_EDGE_PX,maxLevel=LITE_MAX_SPLIT;
         if(torches.length&&level<LITE_TORCH_SPLIT){
           const ex=Math.max(Math.abs(a[0]-b[0]),Math.abs(b[0]-c[0]),Math.abs(c[0]-a[0]),Math.abs(a[2]-b[2]),Math.abs(b[2]-c[2]),Math.abs(c[2]-a[2]));
           const mx=(a[0]+b[0]+c[0])/3,my=(a[1]+b[1]+c[1])/3,mz=(a[2]+b[2]+c[2])/3;
           for(const L of torches){if(Math.hypot(mx-L[0],my-L[1],mz-L[2])<L[3]+ex){maxEdge=LITE_TORCH_EDGE_PX;maxLevel=LITE_TORCH_SPLIT;break;}}
         }
         if(edge>maxEdge&&level<maxLevel){
           const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];
           const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
           const pab=self.project(ab[0],ab[1],ab[2]),pbc=self.project(bc[0],bc[1],bc[2]),pca=self.project(ca[0],ca[1],ca[2]);
           addFace(a,ab,ca,pa,pab,pca,nrm,col,level+1);addFace(ab,b,bc,pab,pb,pbc,nrm,col,level+1);
           addFace(ca,bc,c,pca,pbc,pc,nrm,col,level+1);addFace(ab,bc,ca,pab,pbc,pca,nrm,col,level+1);
           return;
         }
         const cx=(a[0]+b[0]+c[0])/3,cy=(a[1]+b[1]+c[1])/3,cz=(a[2]+b[2]+c[2])/3;
         const face=[keyOf(cx,cy,cz),cy,pa,pb,pc,nrm,col,cx,cz];
         (Math.max(a[1],b[1],c[1])<=LITE_GROUND_Y?ground:rest).push(face);
       }
       for(const [name,m] of this.meshes){if(name.startsWith('map_')||name==='ocean'||visibility[name]===false||m.count===0)continue;
        const ar=m.array;const stride=33;for(let i=0;i+stride<=ar.length;i+=stride){
         const a=[ar[i],ar[i+1],ar[i+2]],b=[ar[i+11],ar[i+12],ar[i+13]],c=[ar[i+22],ar[i+23],ar[i+24]];
         addFace(a,b,c,this.project(a[0],a[1],a[2]),this.project(b[0],b[1],b[2]),this.project(c[0],c[1],c[2]),[ar[i+3],ar[i+4],ar[i+5]],[ar[i+6],ar[i+7],ar[i+8]],0);
        }
       }
       ground.sort((p,q)=>(p[1]-q[1])||(p[0]-q[0]));rest.sort((p,q)=>p[0]-q[0]);let rendered=0;
       for(const face of ground.concat(rest)){const[,cy,p0,p1,p2,nrm,alb,cx,cz]=face;
         const area=(p1[0]-p0[0])*(p2[1]-p0[1])-(p2[0]-p0[0])*(p1[1]-p0[1]);if(Math.abs(area)<.2)continue;
         const ndl=Math.max(0,(nrm[0]*Lx+nrm[1]*Ly+nrm[2]*Lz)/Llen);
         const brightness=Math.min(1.08,Math.max(.2,ambient+(1-ambient)*ndl*(0.55+0.45*shadow)));
         let tr=0,tg=0,tb=0;for(const L of torches){const q=Math.max(0,1-Math.hypot(cx-L[0],cy-L[1],cz-L[2])/L[3]);tr+=tCol[0]*q;tg+=tCol[1]*q;tb+=tCol[2]*q;}
         const col=[alb[0]*(brightness+tr*tGain),alb[1]*(brightness+tg*tGain),alb[2]*(brightness+tb*tGain)].map(v=>Math.max(0,Math.min(255,Math.round(v*255))));
         ctx.fillStyle=`rgb(${col[0]},${col[1]},${col[2]})`;
         ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);ctx.lineTo(p2[0],p2[1]);ctx.closePath();ctx.fill();rendered++;
       }
       // Clear label status crosshair handled by the surrounding editor.
       this.lastCalls=rendered;ctx.restore();
      }
    }

    // Same renderer for every scale; generation changes only GPU meshes, not viewport or app shell.
    let renderLoop=0,glError=null,tiltAngle=Math.PI/2,yawAngle=0,lastRender=0,yawDrag=null,cameraAnimActive=false;
    function yawDegrees(){const t=((yawAngle%(Math.PI*2))+Math.PI*2)%(Math.PI*2);return Math.round(t*180/Math.PI)%360;}
    function clampPitchForMode(mode,pitch){
      if(mode==='ortho-topdown')return Math.PI/2;
      if(mode==='diorama-oblique')return clamp(pitch,0.61,1.22);
      return clamp(pitch,0.35,1.35);
    }
    function pitchForMode(mode){if(mode==='ortho-topdown')return Math.PI/2;if(mode==='diorama-oblique')return 1.05;return 0.95;}
    function readCameraSnapshot(){return{mode:cameraMode,x:cameraState.x,z:cameraState.z,span:cameraState.span,yawRad:yawAngle,pitchRad:tiltAngle};}
    function writeCameraToState(){state.camera=readCameraSnapshot();}
    function applyCameraSnapshot(raw,{draw=true,animate=false,persistAfter=false,preserveProductFit=false}={}){
      if(!raw||typeof raw!=='object')return;
      const nextMode=CAMERA_MODES.includes(raw.mode)?raw.mode:cameraMode;
      const target={
        mode:nextMode,
        x:Number.isFinite(raw.x)?raw.x:cameraState.x,
        z:Number.isFinite(raw.z)?raw.z:cameraState.z,
        span:clamp(Number.isFinite(raw.span)?raw.span:cameraState.span,SPAN_MIN,SPAN_MAX),
        yawRad:Number.isFinite(raw.yawRad)?raw.yawRad:yawAngle,
        pitchRad:clampPitchForMode(nextMode,Number.isFinite(raw.pitchRad)?raw.pitchRad:pitchForMode(nextMode)),
      };
      const finish=()=>{
        cameraAnimActive=false;
        cameraMode=target.mode;
        cameraState={x:target.x,z:target.z,span:target.span};
        yawAngle=target.yawRad;
        tiltAngle=target.pitchRad;
        if(preserveProductFit&&Number.isFinite(raw.x)&&Number.isFinite(raw.z)&&Number.isFinite(raw.span))productFitPending=false;
        writeCameraToState();
        syncYawDialUi();
        if(persistAfter)persist();
        if(draw)drawFrame();
      };
      if(!animate){finish();return;}
      if(animID)cancelAnimationFrame(animID);
      const start=readCameraSnapshot();const t0=performance.now(),dur=420;
      cameraAnimActive=true;
      /* Target mode for whole transition so pitch lerp is not mid-clamped by ortho π/2. */
      cameraMode=target.mode;
      const step=t=>{
        const u=smooth(clamp((t-t0)/dur,0,1));
        cameraState={x:lerp(start.x,target.x,u),z:lerp(start.z,target.z,u),span:Math.exp(lerp(Math.log(Math.max(.5,start.span)),Math.log(Math.max(.5,target.span)),u))};
        yawAngle=lerp(start.yawRad,target.yawRad,u);
        tiltAngle=lerp(start.pitchRad,target.pitchRad,u);
        syncYawDialUi();
        drawFrame();
        if(u<1)animID=requestAnimationFrame(step);else finish();
      };
      animID=requestAnimationFrame(step);
    }
    function setCameraMode(mode,{animate=true}={}){
      if(!CAMERA_MODES.includes(mode)||mode===cameraMode){syncYawDialUi();return;}
      applyCameraSnapshot(
        {...readCameraSnapshot(),mode,pitchRad:pitchForMode(mode)},
        {animate,draw:true,persistAfter:true},
      );
      toast(`Kamera: ${CAMERA_MODE_LABEL[mode]||mode}`);
    }
    function cycleCameraMode(){const i=CAMERA_MODES.indexOf(cameraMode);setCameraMode(CAMERA_MODES[(i+1)%CAMERA_MODES.length]);}
    function syncYawDialUi(){const deg=yawDegrees();const label=$('yawDeg');if(label)label.textContent=`${deg}°`;const dial=$('yawDial');if(dial){dial.style.setProperty('--yaw-deg',String(deg));dial.setAttribute('aria-valuenow',String(deg));dial.setAttribute('aria-valuetext',`${deg} Grad`);}const btn=$('cameraModeBtn');if(btn){btn.textContent=`Kamera: ${CAMERA_MODE_LABEL[cameraMode]||cameraMode}`;btn.setAttribute('data-camera-mode',cameraMode);btn.setAttribute('aria-label',`Kameramodus: ${CAMERA_MODE_LABEL[cameraMode]||cameraMode}`);}}
    function applyYawDegrees(deg,{draw=true}={}){const d=((Number(deg)%360)+360)%360;yawAngle=d*Math.PI/180;syncYawDialUi();if(draw)drawFrame();}
    function zoomBaseSpan(){return productMap?530:450;}
    function zoomPercent(){return Math.round(zoomBaseSpan()/cameraState.span*100);}
    function applyZoomPercent(pct,{draw=true}={}){const p=clamp(Math.round(Number(pct)||100),6,90000);cameraState.span=clamp(zoomBaseSpan()*100/p,SPAN_MIN,SPAN_MAX);if(draw)drawFrame();else updateLevel();}
    function applyCameraXZ(x,z,{draw=true}={}){if(!Number.isFinite(x)||!Number.isFinite(z))return;cameraState.x=x;cameraState.z=z;const c=$('coords');if(c&&!c.classList.contains('is-editing'))c.textContent=`X ${x.toFixed(1)} · Z ${z.toFixed(1)}`;if(draw)drawFrame();}
    let scaleEdit=null;
    function endScaleEdit(commit){if(!scaleEdit)return;if(scaleEdit.kind==='placeField'){endPlaceFieldEdit(commit);return;}const{kind,input,host}=scaleEdit;const raw=String(input.value||'').trim();scaleEdit=null;input.replaceWith(host);host.classList.remove('is-editing');if(!commit){if(kind==='yaw')syncYawDialUi();if(kind==='zoom')host.textContent=zoomPercent()+'%';return;}if(kind==='yaw'){const n=parseFloat(raw.replace(',','.').replace(/[^\d.-]/g,''));if(Number.isFinite(n))applyYawDegrees(n);else syncYawDialUi();}else if(kind==='zoom'){const n=parseFloat(raw.replace(',','.').replace(/[^\d.]/g,''));if(Number.isFinite(n))applyZoomPercent(n);else host.textContent=zoomPercent()+'%';}else if(kind==='coords'){const nums=raw.replace(/[xXzZ·,]/g,' ').trim().split(/\s+/).map(Number).filter(Number.isFinite);if(nums.length>=2)applyCameraXZ(nums[0],nums[1]);else{const cur=lastMouse||{x:cameraState.x,z:cameraState.z};host.textContent=`X ${cur.x.toFixed(1)} · Z ${cur.z.toFixed(1)}`;}}}
    function beginScaleEdit(kind,host,initial){if(scaleEdit)endScaleEdit(false);const input=document.createElement('input');input.type='text';input.className='scale-edit-input';input.setAttribute('aria-label',kind==='yaw'?'Grad eingeben':kind==='zoom'?'Zoom in Prozent':'Koordinaten X Z');input.value=initial;host.classList.add('is-editing');host.replaceWith(input);scaleEdit={kind,input,host};input.focus();input.select();const finish=ev=>{if(ev.type==='keydown'){if(ev.key==='Enter'){ev.preventDefault();endScaleEdit(true);}else if(ev.key==='Escape'){ev.preventDefault();endScaleEdit(false);}return;}endScaleEdit(true);};input.addEventListener('keydown',finish);input.addEventListener('blur',()=>endScaleEdit(true));}

    function yawFromPointer(clientX,clientY,cx,cy){return ((Math.atan2(clientX-cx,cy-clientY)*180/Math.PI)+360)%360;}
    const themes={ancient:{floor:'#777b82',wall:'#505963',light:'#ffc17b',accent:'#d4a96b'},molten:{floor:'#80655d',wall:'#55423e',light:'#ff9546',accent:'#e2683c'},frost:{floor:'#9cacb9',wall:'#71869b',light:'#b6ecff',accent:'#72c8f4'},grim:{floor:'#667069',wall:'#424b47',light:'#beef80',accent:'#8fad68'},verdant:{floor:'#758b70',wall:'#495e51',light:'#bcff9b',accent:'#6dcba5'}};
    let oceanCache=null;function syncOceanMesh(){if(!engine)return;const half=Math.max(cameraState.span*14,4000);const cx=cameraState.x,cz=cameraState.z;if(oceanCache&&oceanCache.color==='#123e4a'&&Math.abs(oceanCache.half-half)<half*.2&&Math.hypot(oceanCache.x-cx,oceanCache.z-cz)<half*.15)return;oceanCache={x:cx,z:cz,half,color:'#123e4a'};const b=new MeshBuilder();b.plane(cx,cz,half*2,half*2,-.55,'#123e4a');engine.setMesh('ocean',b,null);}function makeMapMeshes(){if(!engine)return;syncOceanMesh();for(const [name,conf] of Object.entries(mapConfigs)){const b=new MeshBuilder();b.plane(conf.x,conf.z,conf.w,conf.h,name==='world'?-.3:name==='region'?.02:name==='city'?.08:.17,'#ffffff');engine.setMesh('map_'+name,b,name);engine.uploadTexture(name,mapCanvases[name]);}}
    function buildWorldGeometry(){const b=new MeshBuilder(),r=hashseed(1777),cv=baseMapCanvases.world,c=cv.getContext('2d');let mountains=0,forests=0;const ground=(x,z)=>{const px=Math.floor((x+500)/1000*cv.width),py=Math.floor((z+325)/650*cv.height);if(px<0||py<0||px>=cv.width||py>=cv.height)return false;const d=c.getImageData(px,py,1,1).data;return d[3]>80&&d[0]>50&&d[1]>73;};
    for(let i=0;i<260;i++){const x=rnd(r,-420,420),z=rnd(r,-280,280);if(!ground(x,z)||Math.hypot(x-183,z+66)<50)continue;const h=rnd(r,4.5,12);b.cone(x,.45,z,h*.58,h,'#80908a',5);b.cone(x,h*.65,z,h*.35,h*.46,'#c7ccc2',5);mountains++;}
    for(let i=0;i<650;i++){const x=rnd(r,-430,430),z=rnd(r,-290,290);if(!ground(x,z)||Math.hypot(x-183,z+66)<23)continue;b.tree(x,z,rnd(r,2.5,5.7),r()>.55?'#416b58':'#53785e');forests++;}
    b.cone(183,.6,-66,9,14,'#b6ab8a',5);b.box(183,2,-66,5,4,5,'#8d7e67');b.pyramid(183,4,-66,7,3.8,7,'#835c4b');engine.setMesh('world3d',b);}
    function buildRegionGeometry(){const b=new MeshBuilder(),r=hashseed(387);for(let i=0;i<380;i++){const x=rnd(r,35,255),z=rnd(r,-120,15);if(Math.hypot(x-183,z+66)<15||r()<.16)continue;b.tree(x,z,rnd(r,.8,2.5),r()>.5?'#365f52':'#4b7458');}for(let i=0;i<32;i++){const x=rnd(r,42,237),z=rnd(r,-104,6);b.cone(x,.06,z,rnd(r,2,5),rnd(r,3,7),'#84958d',5);}engine.setMesh('region3d',b);}
    function buildCityGeometry(){const b=new MeshBuilder(),r=hashseed(4013),walls='#93907d',roof=['#805b53','#946c5b','#6c5a57','#a47f61'];
    for(let i=0;i<235;i++){const x=rnd(r,152,216),z=rnd(r,-84,-48);if(Math.abs(x-188)<9&&Math.abs(z+64)<7)continue;if(Math.abs(x-183)<2.4||Math.abs(z+66)<2.2||r()<.18)continue;const w=rnd(r,.55,1.75),d=rnd(r,.55,1.9),h=rnd(r,.6,2.4);b.house(x,z,w,d,h,r()>.5?'#a9a18d':'#b7a891',roof[Math.floor(r()*roof.length)]);}
    const left=147,right=219,top=-90,bottom=-42;
    for(let x=left;x<right;x+=2.8){if(Math.abs(x-181)>2.5)b.box(x,.8,top,2.65,1.55,.65,'#7e8172');if(Math.abs(x-184)>2.5)b.box(x,.8,bottom,2.65,1.55,.65,'#85887b');}
    for(let z=top;z<bottom;z+=2.8){b.box(left,.8,z,.65,1.55,2.65,'#858476');b.box(right,.8,z,.65,1.55,2.65,'#8b887d');}
    for(const [x,z] of [[left,top],[right,top],[left,bottom],[right,bottom]]){b.box(x,1.45,z,2.3,2.9,2.3,'#aaa38d');b.cone(x,2.9,z,1.9,2.4,'#675a60',6);}
    // Alte Festung: genuine 3D towers + crenellated curtain wall, with a roof removed when dungeon is visible.
    for(const [x,z] of [[181.5,-69],[194.5,-69],[181.5,-59],[194.5,-59]]){b.box(x,2.6,z,2.4,5.2,2.4,'#b0a994');b.pyramid(x,5.25,z,3.3,2.1,3.3,'#56656b');}
    for(const z of [-69.2,-58.8]){b.box(188,1.4,z,14,2.8,.72,'#96988e');for(let x=182;x<195;x+=1.35)b.box(x,2.96,z,1,.65,.8,'#abb0a5');}
    for(const x of [181.2,194.8]){b.box(x,1.4,-64,.72,2.8,10.7,'#a3a096');for(let z=-68.5;z<-59;z+=1.4)b.box(x,2.96,z,.95,.65,1,'#abb0a5');}
    b.box(188,.3,-64,15,.55,11,'#b3b3a2');b.box(188,.75,-64,4.5,1.4,4.3,'#746d63');b.pyramid(188,1.5,-64,6.2,3.0,6.2,'#654c4a');
    engine.setMesh('city3d',b);}
    function buildDungeonGeometry(){if(!engine)return;const b=new MeshBuilder(),gridBuilder=new MeshBuilder(),r=hashseed(state.seed+12);const t=themes[state.theme]||themes.ancient,d=dungeon,W=d.W,H=d.H,k=.155,cx=188,cz=-64;
    const roomAt=new Int16Array(W*H).fill(-1);d.rooms.forEach((rm,ri)=>{for(let y=rm.y;y<rm.y+rm.h;y++)for(let x=rm.x;x<rm.x+rm.w;x++)roomAt[y*W+x]=ri;});
    let floorCount=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const id=y*W+x;if(!d.grid[id])continue;const fx=cx+(x-W/2)*k,fz=cz+(y-H/2)*k,roomId=roomAt[id],type=roomId>=0?d.rooms[roomId].type:'hall',c=type==='boss'?t.accent:type==='entrance'?'#768c82':t.floor;b.plane(fx,fz,k*1.01,k*1.01,.60,c);floorCount++;
    if(state.layers.grid){gridBuilder.box(fx,.615,fz,k*.992,.006,k*.017,'#54665c');gridBuilder.box(fx,.615,fz,k*.017,.006,k*.992,'#54665c');}}
    for(const wall of d.walls){const fx=cx+(wall.x-W/2)*k,fz=cz+(wall.y-H/2)*k;b.box(fx,.93,fz,k,.76,k,t.wall);if(r()<.02)b.box(fx,1.34,fz,k*.73,.12,k*.7,'#a39b8c');}
    for(const rm of d.rooms){const x=cx+(rm.x+rm.w/2-W/2)*k,z=cz+(rm.y+rm.h/2-H/2)*k;if(rm.type==='boss'){b.box(x,.72,z,1.0,.32,.9,'#5f626a');b.octa(x,1.35,z,.42,t.light);b.octa(x,1.95,z,.18,t.light);for(let k=0;k<5;k++){const a=k*Math.PI*2/5;b.torches(x+Math.cos(a)*.65,z+Math.sin(a)*.65,.7,t.light);}}
    else if(rm.type==='entrance'){b.box(x,.72,z,.8,.28,.8,'#6b7b71');b.octa(x,1.25,z,.34,'#6cdac5');}
    else if(rm.type==='treasure'){b.box(x,.82,z,.6,.48,.4,'#8e683f');b.box(x,1.08,z,.67,.12,.48,'#d5b378');}
    else if(rm.type==='shrine'){b.box(x,.76,z,.85,.18,.85,'#879a92');b.octa(x,1.22,z,.32,t.light);}
    if(r()<.4){const x0=x+k*1.6,z0=z+k*1.1;b.box(x0,.83,z0,k*.7,.53,k*.7,'#8a8476');}}
    for(let i=0;i<72;i++){const rm=d.rooms[Math.floor(r()*d.rooms.length)];if(!rm)continue;const px=rm.x+1+Math.floor(r()*(rm.w-2)),pz=rm.y+1+Math.floor(r()*(rm.h-2));if(!d.grid[pz*W+px])continue;const x=cx+(px-W/2)*k,z=cz+(pz-H/2)*k;if(r()<.48)b.box(x,.7,z,.22,.25,.18,'#988270');else b.torches(x,z,.62,t.light);}
    engine.setMesh('dungeon3d',b);engine.setMesh('grid',gridBuilder);return floorCount;}
    function buildManualGeometry(){if(!engine)return;if(productMap){buildProductGeometry();return;}const byLevel=Object.fromEntries(levels.map(l=>[l.id,new MeshBuilder()]));const floor=byLevel.dungeon;
    for(const p of state.props){const b=byLevel[p.level]||byLevel.world,scale=p.level==='world'?3:p.level==='region'?1.3:p.level==='city'?.8:.16;const s=scale*(p.size||1),x=p.x,z=p.z;
    if(p.type==='tree'||p.type==='pine')b.tree(x,z,s,p.type==='pine'?'#376456':'#527b55');
    else if(p.type==='rock')b.octa(x,.37*s,z,.43*s,'#82928a');
    else if(p.type==='house')b.house(x,z,1.2*s,1.3*s,1.4*s,'#b2aa91','#895e54');
    else if(p.type==='torch')b.torches(x,z,.5*s,'#f6be6e');
    else if(p.type==='crystal')b.octa(x,.66*s,z,.6*s,'#77f0e5');
    else if(p.type==='pillar')b.box(x,1.2*s,z,.7*s,2.4*s,.7*s,'#adb2a4');
    else if(p.type==='table'){b.box(x,.65*s,z,1.5*s,.24*s,.87*s,'#986e49');for(const xx of [-.55,.55])for(const zz of [-.3,.3])b.box(x+xx*s,.27*s,z+zz*s,.15*s,.5*s,.15*s,'#5d4b3a');}
    else b.box(x,.3*s,z,.8*s,.6*s,.8*s,'#a07c58');}
    for(const wall of state.walls){const b=byLevel[wall.level]||byLevel.world,dx=wall.end[0]-wall.start[0],dz=wall.end[1]-wall.start[1],length=Math.hypot(dx,dz);if(length<.02)continue;const cx=(wall.start[0]+wall.end[0])/2,cz=(wall.start[1]+wall.end[1])/2,height=wall.level==='dungeon'?.9:wall.level==='city'?1.7:2.7,thick=height*.15,ux=dx/length,uz=dz/length,vx=-uz,vz=ux;
    const corners=[[cx-ux*length/2-vx*thick/2,cz-uz*length/2-vz*thick/2],[cx+ux*length/2-vx*thick/2,cz+uz*length/2-vz*thick/2],[cx+ux*length/2+vx*thick/2,cz+uz*length/2+vz*thick/2],[cx-ux*length/2+vx*thick/2,cz-uz*length/2+vz*thick/2]];
    const p=corners.map(v=>[v[0],.65,v[1]]),top=corners.map(v=>[v[0],.65+height,v[1]]);b.quad(top[0],top[1],top[2],top[3],'#b5a895');for(let i=0;i<4;i++)b.quad(p[i],p[(i+1)%4],top[(i+1)%4],top[i],'#837c74');}
    for(const rm of (state.rooms||[])){const b=byLevel[rm.level]||byLevel.dungeon;const cx=(rm.start[0]+rm.end[0])/2,cz=(rm.start[1]+rm.end[1])/2,w=Math.abs(rm.end[0]-rm.start[0]),h=Math.abs(rm.end[1]-rm.start[1]);if(w<.02||h<.02)continue;b.box(cx,.62,cz,w,.12,h,rm.material==='wood'?'#a5815b':'#96978e');const th=rm.level==='dungeon'?.1:.2,H=rm.level==='dungeon'?.6:1.8;for(const side of [-1,1]){b.box(cx,.62+H/2,cz+side*h/2,w,H,th,'#a39d92');b.box(cx+side*w/2,.62+H/2,cz,th,H,h,'#8a867d');}}
    for(const stroke of state.strokes){if(stroke.level!=='dungeon'&&stroke.level!=='room')continue;const col=palettes[stroke.material]?.[1]||'#b5a58b';for(const [x,z] of stroke.points.slice(0,800))floor.plane(x,z,Math.max(.06,stroke.size),Math.max(.06,stroke.size),.625,col);}
    for(const [id,b] of Object.entries(byLevel))engine.setMesh('manual_'+id,b);}

    /* ---------- Product map: doc content rendered 1:1 (doc x→x, doc y→z), no demo geography ---------- */
    /** Golden v4 keeps settlement detail (s.*) on the world map; it only shows when zoomed in. */
    function productLodClass(id){const s=String(id||'');if(s.startsWith('s.'))return's';if(s.startsWith('d.')||s.startsWith('room.'))return'd';if(s.startsWith('w.'))return'w';return'u';}
    function productLod(){
      const s=cameraState.span,world=mapScale==='world';
      return{ocean:true,map_world:false,map_region:false,map_city:false,map_dungeon:false,world3d:false,region3d:false,city3d:false,dungeon3d:false,grid:false,
        manual_world:false,manual_region:false,manual_city:false,manual_dungeon:false,manual_room:false,
        product_sheet:true,product_base:true,product_wprops:!world||s>=40,product_s:!world||s<140,product_d:!world||s<45,
        product_heightfield:true,
        product_grid:!!(state.layers&&state.layers.grid),product_sel:true,product_live:true};
    }
    function productContentVisible(id,isProp){const lod=productLod(),c=productLodClass(id);if(c==='s')return lod.product_s;if(c==='d')return lod.product_d;if(c==='w'&&isProp)return lod.product_wprops;return true;}
    function productMaterialColor(mat,stroke){if(mapScale==='interior'&&PRODUCT_INTERIOR_COLORS[mat])return PRODUCT_INTERIOR_COLORS[mat];if(stroke&&mat==='water')return'#3a8ab0';return(PRODUCT_MATERIALS[mat]||PRODUCT_MATERIALS.grass)[1];}
    function productShade(color,amt){const c=hexToRgb(color);return amt>=0?c.map(v=>v+(1-v)*amt):c.map(v=>v*(1+amt));}
    function productStampOf(p){return PRODUCT_STAMPS[p&&p.stamp]?p.stamp:(PRODUCT_PROP_TO_STAMP[p&&p.type]||'kiste');}
    function productRoomPoints(rm){
      if(Array.isArray(rm&&rm.points)&&rm.points.length>=3){
        const pts=[];
        for(const q of rm.points){if(!Array.isArray(q))continue;const x=Number(q[0]),z=Number(q[1]);if(Number.isFinite(x)&&Number.isFinite(z))pts.push([x,z]);}
        return pts.length>=3?pts:null;
      }
      return null;
    }
    function productRect(rm){
      const pts=productRoomPoints(rm);
      if(pts){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const[px,pz]of pts){x0=Math.min(x0,px);x1=Math.max(x1,px);z0=Math.min(z0,pz);z1=Math.max(z1,pz);}return{x0,x1,z0,z1,w:x1-x0,h:z1-z0,points:pts};}
      const a=Array.isArray(rm.start)?rm.start:[0,0],b=Array.isArray(rm.end)?rm.end:[0,0];const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),z0=Math.min(a[1],b[1]),z1=Math.max(a[1],b[1]);return{x0,x1,z0,z1,w:x1-x0,h:z1-z0,points:null};
    }
    function productPointInPoly(x,z,pts){
      let inside=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];
        if(yi===yj)continue;
        if((yi>z)!==(yj>z)&&x<((xj-xi)*(z-yi))/(yj-yi)+xi)inside=!inside;
      }
      return inside;
    }
    function productPolyTriangulate(pts){
      const n=pts.length;if(n<3)return[];if(n===3)return[[0,1,2]];
      let area=0;for(let i=0;i<n;i++){const a=pts[i],c=pts[(i+1)%n];area+=a[0]*c[1]-c[0]*a[1];}
      const ccw=area>=0,idx=[];for(let i=0;i<n;i++)idx.push(i);
      const cross=(i0,i1,i2)=>{const a=pts[i0],b=pts[i1],c=pts[i2];return(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);};
      const inTri=(p,i0,i1,i2)=>{const a=pts[i0],b=pts[i1],c=pts[i2],x=p[0],y=p[1];
        const d1=(x-b[0])*(a[1]-b[1])-(a[0]-b[0])*(y-b[1]);
        const d2=(x-c[0])*(b[1]-c[1])-(b[0]-c[0])*(y-c[1]);
        const d3=(x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]);
        const hasNeg=(d1<0)||(d2<0)||(d3<0),hasPos=(d1>0)||(d2>0)||(d3>0);return!(hasNeg&&hasPos);};
      const tris=[];let guard=0;
      while(idx.length>3&&guard++<n*n){let clipped=false;
        for(let i=0;i<idx.length;i++){const i0=idx[(i+idx.length-1)%idx.length],i1=idx[i],i2=idx[(i+1)%idx.length];
          const earOk=ccw?cross(i0,i1,i2)>1e-9:cross(i0,i1,i2)<-1e-9;if(!earOk)continue;
          let blocked=false;for(const pi of idx){if(pi===i0||pi===i1||pi===i2)continue;if(inTri(pts[pi],i0,i1,i2)){blocked=true;break;}}
          if(blocked)continue;tris.push([i0,i1,i2]);idx.splice(i,1);clipped=true;break;}
        if(!clipped)break;}
      if(idx.length===3){tris.push([idx[0],idx[1],idx[2]]);return tris;}
      const fan=[];for(let i=1;i<n-1;i++)fan.push([0,i,i+1]);return fan;
    }
    function productPolyFill(b,pts,y,color){
      if(!pts||pts.length<3)return;
      const up=[0,1,0];
      const tris=productPolyTriangulate(pts);
      for(const [i0,i1,i2] of tris){const a=pts[i0],c=pts[i1],d=pts[i2];b.tri([a[0],y,a[1]],[c[0],y,c[1]],[d[0],y,d[1]],color,undefined,undefined,undefined,up);}
    }
    /** Flat area (2D parity): terrain patches on world/settlement maps, floor plans on interiors. */
    function productRoomInto(b,rm,y,dy){
      if(!dungeonAllow(rm.id,dungeonLook?dungeonLook.floorIds:null))return;
      const r=productRect(rm);if(!(r.w>.02&&r.h>.02))return;
      const color=(dungeonLook&&isDungeonFeatureId(rm.id)?dungeonLook.floor:null)||productMaterialColor(rm.material,false),interior=mapScale==='interior';
      if(r.points)productPolyFill(b,r.points,y,color);
      else b.plane(r.x0+r.w/2,r.z0+r.h/2,r.w,r.h,y,color);
      if(!interior&&(rm.material==='water'||productLodClass(rm.id)==='s'))return;
      if(r.points){
        /* Soft coast rim as thin ribbon along edges */
        const ec=productShade(color,interior?-.42:.12),ey=y+dy*.5,edge=interior?Math.max(.6,Math.min(r.w,r.h)*.035):Math.max(.8,Math.min(r.w,r.h)*.012);
        for(let i=0;i<r.points.length;i++){
          const a=r.points[i],c=r.points[(i+1)%r.points.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz)||1;
          const nx=-dz/len*(edge/2),nz=dx/len*(edge/2),mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;
          b.quad([a[0]+nx,ey,a[1]+nz],[c[0]+nx,ey,c[1]+nz],[c[0]-nx,ey,c[1]-nz],[a[0]-nx,ey,a[1]-nz],ec,[0,1,0]);
          void mx;void mz;
        }
        return;
      }
      const edge=interior?Math.max(.6,Math.min(r.w,r.h)*.035):Math.max(.8,Math.min(r.w,r.h)*.012),ec=productShade(color,interior?-.42:.12),ey=y+dy*.5;
      b.plane(r.x0+r.w/2,r.z0+edge/2,r.w,edge,ey,ec);b.plane(r.x0+r.w/2,r.z1-edge/2,r.w,edge,ey,ec);
      b.plane(r.x0+edge/2,r.z0+r.h/2,edge,r.h,ey,ec);b.plane(r.x1-edge/2,r.z0+r.h/2,edge,r.h,ey,ec);
    }
    /** Brush/road strokes as flat ribbons with round joins — crisp at every zoom, drawn above areas. */
    function productStrokeInto(b,stroke,y){
      const pts=Array.isArray(stroke&&stroke.points)?stroke.points:[];if(!pts.length)return;
      const r=Math.max(.15,Number(stroke.size)||1)/2,color=productMaterialColor(stroke.material,true),up=[0,1,0],kept=[];
      let last=null,tail=null;
      for(const q of pts){if(!Array.isArray(q))continue;const x=Number(q[0]),z=Number(q[1]);if(!Number.isFinite(x)||!Number.isFinite(z))continue;tail=[x,z];if(last&&Math.hypot(x-last[0],z-last[1])<r*.35)continue;kept.push(tail);last=tail;if(kept.length>=2400)break;}
      if(tail&&kept.length&&kept[kept.length-1]!==tail&&kept.length<2400)kept.push(tail);
      for(let i=0;i<kept.length;i++){
        const [x,z]=kept[i];
        for(let k=0;k<10;k++){const a=k*Math.PI/5,c=(k+1)*Math.PI/5;b.tri([x,y,z],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(c)*r,y,z+Math.sin(c)*r],color,undefined,undefined,undefined,up);}
        if(!i)continue;
        const [px,pz]=kept[i-1],dx=x-px,dz=z-pz,len=Math.hypot(dx,dz)||1,nx=-dz/len*r,nz=dx/len*r;
        b.quad([px+nx,y,pz+nz],[x+nx,y,z+nz],[x-nx,y,z-nz],[px-nx,y,pz-nz],color,up);
      }
    }
    /** Emit one solid wall segment (no door carve). */
    function productWallSegmentInto(b,start,end,thick,baseY,height,wallColor){
      const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz);if(length<.02)return;
      const ux=dx/length,uz=dz/length,vx=-uz*thick/2,vz=ux*thick/2;
      const c=[[start[0]-vx,start[1]-vz],[end[0]-vx,end[1]-vz],[end[0]+vx,end[1]+vz],[start[0]+vx,start[1]+vz]];
      const bot=c.map(v=>[v[0],baseY,v[1]]),top=c.map(v=>[v[0],baseY+height,v[1]]);
      const wc=(typeof wallColor==='string'&&wallColor)?wallColor:'#b4b6aa';
      /* Vertical faces use the same theme wall color (ATL2-F04). */
      const side=(typeof wallColor==='string'&&wallColor)?wallColor:'#6f6a63';
      b.quad(top[0],top[1],top[2],top[3],wc);
      for(let i=0;i<4;i++)b.quad(bot[i],bot[(i+1)%4],top[(i+1)%4],top[i],side);
    }
    /**
     * Wall thickness is the doc width; height depends on the map scale.
     * ATL2-D02: carve door openings (parametric t ± half door width) instead of a sealed prism.
     */
    function productWallInto(b,wall,baseY,height){
      if(!dungeonAllow(wall.id,dungeonLook?dungeonLook.wallIds:null))return;
      const a=Array.isArray(wall.start)?wall.start:[0,0],e=Array.isArray(wall.end)?wall.end:[0,0],dx=e[0]-a[0],dz=e[1]-a[1],length=Math.hypot(dx,dz);if(length<.02)return;
      const thick=Math.max(.3,Number(wall.width)||height*.15);
      const dungeonWallColor=dungeonLook&&isDungeonFeatureId(wall.id)?dungeonLook.wall:null;
      const doors=(Array.isArray(state.doors)?state.doors:[]).filter(d=>d&&d.wallId===wall.id);
      if(!doors.length){productWallSegmentInto(b,a,e,thick,baseY,height,dungeonWallColor);return;}
      const gaps=doors.map(d=>{
        const w=Math.max(.4,Number(d.width)||1.2);
        const halfT=Math.min(0.49,(w/2)/length);
        const t=Math.min(1,Math.max(0,Number(d.t)||0.5));
        return [Math.max(0,t-halfT),Math.min(1,t+halfT)];
      }).sort((p,q)=>p[0]-q[0]);
      const merged=[];
      for(const g of gaps){const last=merged[merged.length-1];if(!last||g[0]>last[1]+1e-4)merged.push([g[0],g[1]]);else last[1]=Math.max(last[1],g[1]);}
      let cursor=0;
      for(const [g0,g1] of merged){
        if(g0-cursor>1e-3)productWallSegmentInto(b,[a[0]+dx*cursor,a[1]+dz*cursor],[a[0]+dx*g0,a[1]+dz*g0],thick,baseY,height,dungeonWallColor);
        cursor=g1;
      }
      if(1-cursor>1e-3)productWallSegmentInto(b,[a[0]+dx*cursor,a[1]+dz*cursor],e,thick,baseY,height,dungeonWallColor);
    }
    /** ATL2-D02 — open doorway: jambs + lintel only (opening carved from wall). */
    function productDoorInto(b,door,baseY,wallHeight){
      if(!dungeonAllow(door.id,dungeonLook?dungeonLook.doorIds:null))return;
      const dungeonDoorColor=dungeonLook&&(isDungeonFeatureId(door.id)||isDungeonFeatureId(door.wallId))?dungeonLook.door:null;
      const x=Number(door.x),z=Number(door.z);if(!Number.isFinite(x)||!Number.isFinite(z))return;
      const width=Math.max(.4,Number(door.width)||1.2),openH=Math.max(1.2,wallHeight*0.82),lintelH=Math.max(.25,wallHeight-openH);
      let tx=Number(door.tx),tz=Number(door.tz),nx=Number(door.nx),nz=Number(door.nz);
      if(!Number.isFinite(tx)||!Number.isFinite(tz)||Math.hypot(tx,tz)<1e-6){tx=1;tz=0;}
      const tlen=Math.hypot(tx,tz)||1;tx/=tlen;tz/=tlen;
      if(!Number.isFinite(nx)||!Number.isFinite(nz)||Math.hypot(nx,nz)<1e-6){nx=-tz;nz=tx;}
      const nlen=Math.hypot(nx,nz)||1;nx/=nlen;nz/=nlen;
      const half=width/2,jamb=Math.max(.18,width*.08),thick=Math.max(.25,width*.12);
      for(const side of[-1,1]){
        const cx=x+tx*side*(half-jamb/2),cz=z+tz*side*(half-jamb/2);
        productWallSegmentInto(b,[cx-tx*jamb/2,cz-tz*jamb/2],[cx+tx*jamb/2,cz+tz*jamb/2],thick*2,baseY,openH,dungeonDoorColor);
      }
      /* lintel above the carved opening */
      const ly=baseY+openH;
      const lintelTop=(typeof dungeonDoorColor==='string'&&dungeonDoorColor)?dungeonDoorColor:'#a8883a';
      const lintelSide=(typeof dungeonDoorColor==='string'&&dungeonDoorColor)?dungeonDoorColor:'#8b6914';
      const c=[
        [x-tx*half-nx*thick,z-tz*half-nz*thick],
        [x+tx*half-nx*thick,z+tz*half-nz*thick],
        [x+tx*half+nx*thick,z+tz*half+nz*thick],
        [x-tx*half+nx*thick,z-tz*half+nz*thick],
      ];
      const bot=c.map(v=>[v[0],ly,v[1]]),top=c.map(v=>[v[0],ly+lintelH,v[1]]);
      b.quad(top[0],top[1],top[2],top[3],lintelTop);
      for(let i=0;i<4;i++)b.quad(bot[i],bot[(i+1)%4],top[(i+1)%4],top[i],lintelSide);
    }
    function productTerrainLodStride(){const s=cameraState.span;if(s>=280)return 4;if(s>=90)return 2;return 1;}
    function productTerrainMaxTriangles(stride){if(stride>=4)return 800;if(stride>=2)return 2500;return 8000;}
    function productTerrainStrideForBudget(cols,rows,preferred,maxTris){
      let stride=Math.max(1,preferred|0||1);
      const estimate=(s)=>{const cc=Math.ceil((cols-1)/s),rr=Math.ceil((rows-1)/s);return cc*rr*2;};
      while(estimate(stride)>maxTris&&stride<Math.max(cols,rows))stride+=1;
      return stride;
    }
    function productHeightfieldFingerprint(){
      const hf=state.heightfield;if(!hf||!Array.isArray(hf.heights))return'hf:none';
      let sum=0;for(let i=0;i<hf.heights.length;i++)sum+=(Number(hf.heights[i])||0)*(i+1);
      const preferred=productTerrainLodStride();
      const maxTris=productTerrainMaxTriangles(preferred);
      const stride=hf.cols>=2&&hf.rows>=2?productTerrainStrideForBudget(hf.cols,hf.rows,preferred,maxTris):preferred;
      return`hf:${hf.cols}x${hf.rows}:${hf.cellSize}:${hf.waterLevel}:${(hf.assetRef&&hf.assetRef.version)||0}:${sum.toFixed(3)}:lod${preferred}:s${stride}`;
    }
    function productGeometryFingerprint(){
      const rooms=Array.isArray(state.rooms)?state.rooms:[],strokes=Array.isArray(state.strokes)?state.strokes:[],walls=Array.isArray(state.walls)?state.walls:[],doors=Array.isArray(state.doors)?state.doors:[],props=Array.isArray(state.props)?state.props:[];
      return [mapScale,rooms.length,strokes.length,walls.length,doors.length,props.length,productSelectedPropId||'',productDrag&&productDrag.id||'',productHeightfieldFingerprint()].join(':')+'|'+
        rooms.map(r=>r&&(r.id+':'+(r.start||[])+':'+(r.end||[])+':'+(Array.isArray(r.points)?r.points.length:0))).join(',')+'|'+
        strokes.map(s=>s&&(s.id+':'+(Array.isArray(s.points)?s.points.length:0)+':'+(s.size??''))).join(',')+'|'+
        walls.map(w=>w&&(w.id+':'+(w.start||[])+':'+(w.end||[])+':'+(w.width??''))).join(',')+'|'+
        doors.map(d=>d&&(d.id+':'+(d.wallId??'')+':'+(d.t??'')+':'+(d.width??'')+':'+(d.x??'')+':'+(d.z??''))).join(',')+'|'+
        props.map(p=>p&&(p.id+':'+(p.x??'')+':'+(p.z??'')+':'+(p.elevation??'')+':'+(p.height??'')+':'+(p.size??'')+':'+(p.stamp||p.type||''))).join(',');
    }
    function productEnsureHeightfield(){
      if(state.heightfield&&Array.isArray(state.heightfield.heights))return state.heightfield;
      /* Cover product 0–1000 frame so edge brushes hit cells. */
      const cols=50,rows=50,cellSize=20,originX=0,originZ=0;
      state.heightfield={format:'sagatree-atlas-heightfield-v1',version:1,assetRef:{kind:'inline',version:1},originX,originZ,cellSize,cols,rows,heights:Array.from({length:cols*rows},()=>0),waterLevel:0};
      return state.heightfield;
    }
    function productApplyShore(h,waterLevel,wasSubmerged){
      const clamped=Math.min(120,Math.max(-80,h));
      if(wasSubmerged)return Math.min(clamped,waterLevel-0.01);
      if(clamped<waterLevel)return Math.min(clamped,waterLevel-0.01);
      return clamped;
    }
    function productApplyHeightBrush(p,mode){
      const hf=productEnsureHeightfield();
      const radius=clamp(cameraState.span*.08*productToolScale(),4,120);
      const strength=mode==='smooth'?0.55:mode==='flatten'?0.85:1.4;
      const next=hf.heights.slice();
      const r2=radius*radius;let changed=false;
      for(let row=0;row<hf.rows;row++){
        for(let col=0;col<hf.cols;col++){
          const cx=hf.originX+(col+.5)*hf.cellSize,cz=hf.originZ+(row+.5)*hf.cellSize;
          const dx=cx-p.x,dz=cz-p.z,d2=dx*dx+dz*dz;if(d2>r2)continue;
          const w=1-Math.sqrt(d2)/radius,falloff=w*w,i=row*hf.cols+col,cur=Number(next[i])||0;
          const wasSubmerged=cur<hf.waterLevel;
          let h=cur;
          if(mode==='raise')h=cur+strength*falloff;
          else if(mode==='lower')h=cur-strength*falloff;
          else if(mode==='flatten')h=cur+(0-cur)*Math.min(1,strength*falloff);
          else{let sum=0,n=0;for(let rr=row-1;rr<=row+1;rr++)for(let cc=col-1;cc<=col+1;cc++){if(rr<0||cc<0||rr>=hf.rows||cc>=hf.cols)continue;sum+=Number(next[rr*hf.cols+cc])||0;n++;}const avg=n?sum/n:cur;h=cur+(avg-cur)*Math.min(1,strength*falloff);}
          h=productApplyShore(h,hf.waterLevel,wasSubmerged);
          if(h!==cur){next[i]=h;changed=true;}
        }
      }
      if(!changed)return;
      state.heightfield={...hf,heights:next,assetRef:{...(hf.assetRef||{kind:'inline'}),version:((hf.assetRef&&hf.assetRef.version)||1)+1}};
    }
    function productHeightfieldInto(b){
      const hf=state.heightfield;if(!hf||!Array.isArray(hf.heights)||hf.cols<2||hf.rows<2)return;
      const water=Number(hf.waterLevel)||0;
      const preferred=productTerrainLodStride();
      const maxTris=productTerrainMaxTriangles(preferred);
      const stride=productTerrainStrideForBudget(hf.cols,hf.rows,preferred,maxTris);
      const coastBudget=Math.max(64,Math.floor(maxTris/4));
      let triCount=0,coastCount=0;
      /* ATL2-D05 — LOD/budget stride covers the full chunk without truncating the tail. */
      for(let row=0;row<hf.rows-1;row+=stride){
        for(let col=0;col<hf.cols-1;col+=stride){
          const c1=Math.min(hf.cols-1,col+stride),r1=Math.min(hf.rows-1,row+stride);
          const x0=hf.originX+col*hf.cellSize,z0=hf.originZ+row*hf.cellSize;
          const x1=hf.originX+c1*hf.cellSize,z1=hf.originZ+r1*hf.cellSize;
          const y00=Number(hf.heights[row*hf.cols+col])||0,y10=Number(hf.heights[row*hf.cols+c1])||0;
          const y01=Number(hf.heights[r1*hf.cols+col])||0,y11=Number(hf.heights[r1*hf.cols+c1])||0;
          const avg=(y00+y10+y01+y11)/4;
          const color=avg<water?'#1a5f8a':avg<water+1.5?'#8fb07a':avg<8?'#527b55':'#80908a';
          const p00=[x0,y00,z0],p10=[x1,y10,z0],p01=[x0,y01,z1],p11=[x1,y11,z1];
          b.tri(p00,p10,p11,color);b.tri(p00,p11,p01,color);triCount+=2;
          if(preferred===1&&stride===1&&coastCount<coastBudget){
            const sub=h=>h<water;
            if(sub(y00)!==sub(y10)){const y=Math.max(y00,y10,water)+.05;b.box((x0+x1)/2,y,z0,Math.max(.4,x1-x0),.12,.4,'#d6af65');coastCount+=1;}
            if(coastCount<coastBudget&&sub(y00)!==sub(y01)){const y=Math.max(y00,y01,water)+.05;b.box(x0,y,(z0+z1)/2,.4,.12,Math.max(.4,z1-z0),'#d6af65');coastCount+=1;}
          }
        }
      }
      void triCount;
      /* Water plane at shore level — same origin/extent as the heightfield chunk. */
      const wx=hf.originX+(hf.cols*hf.cellSize)/2,wz=hf.originZ+(hf.rows*hf.cellSize)/2;
      b.plane(wx,wz,hf.cols*hf.cellSize,hf.rows*hf.cellSize,water-0.02,'#1a5f8a');
    }
    let productGeomFingerprint=null;
    /** ATL2-D06 — stable variant hash (matches domain atlasDiorama*Variant). */
    function productDioramaHash(id){let h=2166136261;const s=String(id||'');for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
    function productHousePalette(id){
      const n=productDioramaHash(id)%3;
      if(n===0)return{wall:'#ae774c',roof:'#5a6b4a',variant:'timber'};
      if(n===1)return{wall:'#d7c6a5',roof:'#794c3c',variant:'plaster'};
      return{wall:'#adb2a4',roof:'#6f4f45',variant:'stone'};
    }
    function productTreePalette(id,stamp){
      if(stamp==='tanne')return{trunk:'#66584a',leaf:'#376456',variant:'pine'};
      return productDioramaHash(id)%2===0
        ?{trunk:'#66584a',leaf:'#527b55',variant:'oak'}
        :{trunk:'#cfc6b4',leaf:'#6a9a62',variant:'birch'};
    }
    /** Stamp footprints match the 2D Draufsicht (drawStamp draws 2D px × size); u = size. */
    function productPropInto(b,p){
      const u=clamp(Number(p.size)||1,.01,40),H=Number(p.height)>0?clamp(Number(p.height),.1,10):1,x=Number(p.x)||0,z=Number(p.z)||0,elev=Number.isFinite(Number(p.elevation))?Number(p.elevation):0;
      const stamp=productStampOf(p),detail=dioramaLight.detailLevel,facades=detail==='full';
      const isTorch=stamp==='lampe'||p.type==='torch'||String(p.id).startsWith('dlamp-');
      if(dungeonLook&&isDungeonFeatureId(p.id)){
        if(isTorch){if(!dungeonAllow(p.id,dungeonLook.torchIds))return;}
        else if(!dungeonAllow(p.id,dungeonLook.propIds))return;
      }
      switch(stamp){
        case'baum':case'tanne':{
          const pal=productTreePalette(p.id,stamp),s=stamp==='tanne'?58:62;
          b.box(x,elev+.12*s*u,z,.12*s*u,.24*s*u,.12*s*u,pal.trunk);
          if(pal.variant==='birch'){b.cone(x,elev+.28*s*u,z,.55*s*u,.85*s*u,pal.leaf,6);b.cone(x,elev+.70*s*u,z,.38*s*u,.70*s*u,pal.leaf,6);}
          else if(pal.variant==='pine'){b.cone(x,elev+.18*s*u,z,.55*s*u,1.15*s*u,pal.leaf,7);b.cone(x,elev+.55*s*u,z,.40*s*u,.95*s*u,pal.leaf,7);b.cone(x,elev+.95*s*u,z,.26*s*u,.70*s*u,pal.leaf,6);}
          else{b.cone(x,elev+.20*s*u,z,.65*s*u,1.03*s*u,pal.leaf,7);b.cone(x,elev+.63*s*u,z,.48*s*u,.92*s*u,pal.leaf,7);}
          break;
        }
        case'fels':{
          if(productDioramaHash(p.id)%2===0){b.octa(x,elev+14*u,z,30*u,'#82928a');}
          else{b.box(x,elev+10*u,z,36*u,20*u,28*u,'#82928a');b.box(x+10*u,elev+16*u,z-6*u,18*u,14*u,16*u,'#6f7f78');b.octa(x-8*u,elev+18*u,z+4*u,12*u,'#8a9a92');}
          break;
        }
        case'haus':{
          const pal=productHousePalette(p.id),bw=80*u,bd=60*u,bh=55*u*H,baseY=elev+bh*.48+.06;
          b.box(x,baseY,z,bw,bh,bd,pal.wall);
          b.pyramid(x,elev+bh+.06,z,bw*1.2,bh*.64,bd*1.2,pal.roof);
          /* Door + optional windows (full detail) — not cubes-only. */
          b.box(x,elev+bh*.35+.10,z+bd*.5-bd*.06,bw*.18,bh*.55,bd*.12,'#493f3a');
          if(facades){
            const wy=elev+bh*.55,wh=bh*.18,ww=bw*.12,wd=bd*.04;
            b.box(x-bw*.28,wy,z+bd*.5-wd,ww,wh,wd,'#2a3a48');
            b.box(x+bw*.28,wy,z+bd*.5-wd,ww,wh,wd,'#2a3a48');
            if(pal.variant==='timber'){b.box(x,elev+bh*.15,z+bd*.5-wd*.5,bw*.92,bh*.04,wd*.5,'#6e422b');b.box(x,elev+bh*.78,z+bd*.5-wd*.5,bw*.92,bh*.04,wd*.5,'#6e422b');}
            if(pal.variant==='stone'){b.box(x-bw*.5+wd,wy,z,wd,wh,bd*.12,'#2a3a48');b.box(x+bw*.5-wd,wy,z,wd,wh,bd*.12,'#2a3a48');}
          }
          break;
        }
        case'turm':{
          const bh=90*u*H,bw=40*u;
          b.box(x,elev+bh*.5,z,bw,bh,bw,'#adb2a4');
          b.pyramid(x,elev+bh,z,52*u,30*u,52*u,'#6f4f45');
          b.box(x,elev+bh*.22,z+bw*.5-bw*.08,bw*.22,bh*.28,bw*.12,'#493f3a');
          if(facades){b.box(x,elev+bh*.62,z+bw*.5-bw*.05,bw*.14,bh*.12,bw*.08,'#2a3a48');b.box(x,elev+bh*.78,z+bw*.5-bw*.05,bw*.14,bh*.12,bw*.08,'#2a3a48');}
          break;
        }
        case'tisch':b.box(x,elev+30*u,z,80*u,6*u,48*u,'#ae774c');for(const xx of[-34,34])for(const zz of[-18,18])b.box(x+xx*u,elev+14*u,z+zz*u,6*u,28*u,6*u,'#6e422b');break;
        case'stuhl':b.box(x,elev+18*u,z,44*u,5*u,44*u,'#805336');b.box(x,elev+36*u,z-19*u,44*u,36*u,6*u,'#6b432b');break;
        case'fass':b.box(x,elev+26*u,z,56*u,52*u,56*u,'#a97b49');b.box(x,elev+52.5*u,z,50*u,u,50*u,'#7d5a35');break;
        case'bett':b.box(x,elev+12*u,z,80*u,24*u,60*u,'#5b3427');b.box(x,elev+26*u,z-15*u,64*u,6*u,18*u,'#ddc7aa');b.box(x,elev+25*u,z+8*u,76*u,4*u,40*u,'#8a5a45');break;
        case'lampe':{
          const torchCol=(dungeonLook&&isDungeonFeatureId(p.id)?dungeonLook.light:null)||'#f6be6e';
          const pole=(dungeonLook&&isDungeonFeatureId(p.id)?dungeonLook.door:null)||'#8a745b';
          const bloomGain=dungeonLook&&isDungeonFeatureId(p.id)&&dungeonLook.bloomEnabled?1.35:1;
          const flame=8*u*(dungeonLook&&isDungeonFeatureId(p.id)?(0.85+0.4*dungeonLook.torchIntensity):1)*bloomGain;
          b.box(x,elev+20*u,z,6*u,40*u,6*u,pole);
          b.octa(x,elev+44*u,z,flame,torchCol);
          /* ATL2-F04 — particlesEnabled draws spark quads above the flame. */
          if(dungeonLook&&isDungeonFeatureId(p.id)&&dungeonLook.particlesEnabled){
            b.octa(x,elev+52*u,z,2.2*u*bloomGain,torchCol);
            b.octa(x+3*u,elev+50*u,z-2*u,1.6*u,'#fff6d0');
            b.octa(x-2*u,elev+54*u,z+2*u,1.4*u,torchCol);
          }
          break;
        }
        case'teppich':b.box(x,elev+u,z,80*u,2*u,48*u,'#854b42');break;
        case'treppe':for(let s=0;s<6;s++){b.box(x,elev+(s*4.2+2.1)*u,z+(s-2.5)*9*u,34*u,4.2*u,10*u,'#a07c58');}break;
        default:b.box(x,elev+22*u,z,44*u,44*u,44*u,'#a07c58');
      }
    }
    function productSheetInto(b){if(mapScale==='world')return;b.plane(PRODUCT_FRAME.x,PRODUCT_FRAME.z,PRODUCT_FRAME.w,PRODUCT_FRAME.h,-.5,mapScale==='interior'?'#1d2529':'#2f4034');}
    function productGridInto(b){const step=mapScale==='interior'?25:mapScale==='settlement'?50:100,t=step*.035;for(let v=0;v<=1000+1e-6;v+=step){b.plane(v,500,t,1000,-.03,'#54665c');b.plane(500,v,1000,t,-.03,'#54665c');}}
    function buildProductGeometry(){
      if(!engine)return;
      const fp=productGeometryFingerprint();
      if(fp===productGeomFingerprint&&!productDrag){productSyncSelectionMesh();return;}
      productGeomFingerprint=fp;
      const mesh={base:new MeshBuilder(),wprops:new MeshBuilder(),s:new MeshBuilder(),d:new MeshBuilder()},live=new MeshBuilder(),sheet=new MeshBuilder(),grid=new MeshBuilder(),hfMesh=new MeshBuilder();
      const pick=(id,isProp)=>{const c=productLodClass(id);if(c==='s')return mesh.s;if(c==='d')return mesh.d;if(c==='w'&&isProp)return mesh.wprops;return mesh.base;};
      productSheetInto(sheet);productGridInto(grid);productHeightfieldInto(hfMesh);
      const rooms=Array.isArray(state.rooms)?state.rooms:[],dyR=Math.min(.075,.3/Math.max(1,rooms.length)); /* ATL3-R01B leftover (c) — .01 spacing let the full-frame water room win depth ties over the plaza. */
      rooms.forEach((rm,i)=>{if(rm)productRoomInto(pick(rm.id,false),rm,-.48+i*dyR,dyR);});
      const strokes=Array.isArray(state.strokes)?state.strokes:[],dyS=Math.min(.03,.11/Math.max(1,strokes.length));
      strokes.forEach((st,i)=>{if(st)productStrokeInto(pick(st.id,false),st,-.16+i*dyS);});
      const wallH=mapScale==='interior'?22:mapScale==='settlement'?8:3;
      for(const w of (Array.isArray(state.walls)?state.walls:[]))if(w)productWallInto(pick(w.id,false),w,-.02,wallH);
      for(const d of (Array.isArray(state.doors)?state.doors:[]))if(d)productDoorInto(pick(d.id,false),d,-.02,wallH);
      for(const p of (Array.isArray(state.props)?state.props:[])){if(!p)continue;productPropInto(productDrag&&productDrag.id===p.id?live:pick(p.id,true),p);}
      engine.setMesh('product_sheet',sheet);
      for(const [key,b] of Object.entries(mesh))engine.setMesh('product_'+key,b);
      engine.setMesh('product_heightfield',hfMesh);
      engine.setMesh('product_grid',grid);engine.setMesh('product_live',live);
      productSyncSelectionMesh();
    }
    function productSyncSelectionMesh(){
      if(!engine)return;const b=new MeshBuilder();
      const p=productSelectedPropId?state.props.find(q=>q&&q.id===productSelectedPropId):null;
      if(p){const u=clamp(Number(p.size)||1,.01,40),r=48*u,t=Math.max(.5,4*u),c='#06b6d4';b.plane(p.x,p.z-r,2*r+t,t,.04,c);b.plane(p.x,p.z+r,2*r+t,t,.04,c);b.plane(p.x-r,p.z,t,2*r+t,.04,c);b.plane(p.x+r,p.z,t,2*r+t,.04,c);}
      else productSelectedPropId=null;
      engine.setMesh('product_sel',b);
    }
    function productPreviewStroke(stroke){if(!engine||!stroke)return;const b=new MeshBuilder();productStrokeInto(b,stroke,-.035);engine.setMesh('product_live',b);drawFrame();}
    function productFitSpan(){const aspect=stageWidth/Math.max(1,stageHeight);return 530*Math.max(1,1/Math.max(.2,aspect));}
    function productFitCamera(animate){const span=productFitSpan();levels[0].x=500;levels[0].z=500;levels[0].span=span;productFitPending=true;if(animate){goToCamera('world',520);return;}cameraState={x:500,z:500,span};}
    /** Spans sit just inside the world-scale LOD gates so the pin's own detail becomes visible. */
    const PRODUCT_PIN_SPAN={continent:420,country:260,place:110,building:34,room:20};
    function productFlyToPin(id){
      const pin=mapPins.find(p=>p.id===id);if(!pin)return false;
      const span=mapScale==='world'?(PRODUCT_PIN_SPAN[pin.kind]||110):Math.min(cameraState.span,mapScale==='interior'?60:160);
      if(animID)cancelAnimationFrame(animID);productFitPending=false;
      const start={...cameraState},end={x:pin.x,z:pin.y,span},t0=performance.now(),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:650;
      const step=t=>{const u=duration>0?smooth(clamp((t-t0)/duration,0,1)):1;cameraState={x:lerp(start.x,end.x,u),z:lerp(start.z,end.z,u),span:Math.exp(lerp(Math.log(Math.max(.5,start.span)),Math.log(Math.max(.5,end.span)),u))};drawFrame();if(u<1)animID=requestAnimationFrame(step);};
      animID=requestAnimationFrame(step);return true;
    }
    /** Tool sizes follow the zoom (and the size slider) so detail work happens by zooming in. */
    function productToolScale(){return(Number($('brushSize')?.value)||35)/35;}
    function productBrushWidth(){return clamp(cameraState.span*.06*productToolScale(),.2,200);}
    function productWallWidth(){return clamp(productBrushWidth()*.18,.3,40);}
    function productStampSize(){return clamp(Math.round(cameraState.span*productToolScale())/1000,.02,4);}
    function productPickRadius(px){return Math.max(.05,px*2*cameraState.span/Math.max(1,stageHeight));}
    function productPickProp(p){let best=null,bestD=Infinity;for(const o of state.props){if(!o||!productContentVisible(o.id,true))continue;const u=clamp(Number(o.size)||1,.01,40),d=Math.hypot(o.x-p.x,o.z-p.z);if(d<=Math.max(productPickRadius(14),42*u)&&d<bestD){best=o;bestD=d;}}return best;}
    function productSegDist(p,a,b){if(!Array.isArray(a)||!Array.isArray(b))return Infinity;const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,t=l2?clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/l2,0,1):0;return Math.hypot(p.x-(a[0]+t*dx),p.z-(a[1]+t*dz));}
    function productLastIndex(list,test){for(let i=list.length-1;i>=0;i--)if(list[i]&&test(list[i]))return i;return -1;}
    function productAfterEdit(message){buildManualGeometry();persist();drawFrame();if(message)toast(message);}
    function productStampAt(p){const stamp=PRODUCT_STAMPS[propType]?propType:'haus';snapshot();state.props.push({id:'o'+Date.now()+'-'+Math.floor(Math.random()*99999),level:'world',x:p.x,z:p.z,type:PRODUCT_STAMP_TO_PROP[stamp]||'crate',stamp,size:productStampSize(),rotation:0});productAfterEdit('');}
    /** Topmost first: object, stroke, wall, then (not on world maps) the smallest area under the cursor. */
    function productErase(p){
      const tol=productPickRadius(14),prop=productPickProp(p);
      if(prop){snapshot();state.props=state.props.filter(o=>o!==prop);if(productSelectedPropId===prop.id)productSelectedPropId=null;productAfterEdit('Objekt entfernt');return;}
      const si=productLastIndex(state.strokes,s=>productContentVisible(s.id,false)&&Array.isArray(s.points)&&s.points.some(q=>Array.isArray(q)&&Math.hypot(q[0]-p.x,q[1]-p.z)<=Math.max((Number(s.size)||1)/2,tol)));
      if(si>=0){snapshot();state.strokes.splice(si,1);productAfterEdit('Strich entfernt');return;}
      const di=productLastIndex(state.doors||[],d=>d&&Number.isFinite(Number(d.x))&&Number.isFinite(Number(d.z))&&Math.hypot(Number(d.x)-p.x,Number(d.z)-p.z)<=Math.max((Number(d.width)||1)/2,tol));
      if(di>=0){snapshot();state.doors.splice(di,1);productAfterEdit('Tür entfernt');return;}
      const wi=productLastIndex(state.walls,w=>productContentVisible(w.id,false)&&productSegDist(p,w.start,w.end)<=Math.max((Number(w.width)||1)/2,tol));
      if(wi>=0){snapshot();const removed=state.walls.splice(wi,1)[0];if(removed&&Array.isArray(state.doors))state.doors=state.doors.filter(d=>!d||d.wallId!==removed.id);productAfterEdit('Wand entfernt');return;}
      let ri=-1,area=Infinity;(state.rooms||[]).forEach((rm,i)=>{
        if(!rm||!productContentVisible(rm.id,false)||rm.id==='w.ocean')return;
        const r=productRect(rm);
        const hit=r.points?productPointInPoly(p.x,p.z,r.points):(p.x>=r.x0&&p.x<=r.x1&&p.z>=r.z0&&p.z<=r.z1);
        if(hit&&r.w*r.h<area){area=r.w*r.h;ri=i;}
      });
      if(ri>=0){snapshot();state.rooms.splice(ri,1);productAfterEdit(mapScale==='world'?'Fläche entfernt':'Raum entfernt');return;}
      if(state.heightfield&&Array.isArray(state.heightfield.heights)&&state.heightfield.heights.some(h=>Math.abs(Number(h)||0)>1e-3)){
        snapshot();
        const hf=state.heightfield;
        state.heightfield={...hf,heights:Array.from({length:hf.cols*hf.rows},()=>0),assetRef:{...(hf.assetRef||{kind:'inline'}),version:((hf.assetRef&&hf.assetRef.version)||1)+1}};
        productAfterEdit('Höhenfeld gelöscht');
        return;
      }
      toast('Hier gibt es nichts zu löschen');
    }
    function productPreviewAreaDraft(){
      if(!engine)return;
      const b=new MeshBuilder(),up=[0,1,0],r=Math.max(.8,cameraState.span*.008);
      if(productAreaDraft.length>=3)productPolyFill(b,productAreaDraft,-.02,'#06b6d4');
      for(const[x,z]of productAreaDraft){for(let k=0;k<10;k++){const a=k*Math.PI/5,c=(k+1)*Math.PI/5;b.tri([x,-.015,z],[x+Math.cos(a)*r,-.015,z+Math.sin(a)*r],[x+Math.cos(c)*r,-.015,z+Math.sin(c)*r],'#22d3ee',undefined,undefined,undefined,up);}}
      for(let i=1;i<productAreaDraft.length;i++){const a=productAreaDraft[i-1],c=productAreaDraft[i],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz)||1,nx=-dz/len*r*.35,nz=dx/len*r*.35;b.quad([a[0]+nx,-.015,a[1]+nz],[c[0]+nx,-.015,c[1]+nz],[c[0]-nx,-.015,c[1]-nz],[a[0]-nx,-.015,a[1]-nz],'#22d3ee',up);}
      engine.setMesh('product_live',b);drawFrame();
    }
    function productCommitAreaDraft(){
      if(!allowMutation('area'))return false;
      if(productAreaDraft.length<3){toast('Noch mindestens 3 Punkte setzen');return false;}
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const[px,pz]of productAreaDraft){x0=Math.min(x0,px);x1=Math.max(x1,px);z0=Math.min(z0,pz);z1=Math.max(z1,pz);}
      if(!(x1-x0>.02&&z1-z0>.02)){toast('Fläche ungültig');return false;}
      snapshot();
      state.rooms=state.rooms||[];
      state.rooms.push({id:'a'+Date.now(),level:'world',start:[x0,z0],end:[x1,z1],material,points:productAreaDraft.map(q=>[q[0],q[1]])});
      productAreaDraft=[];productPreviewAreaDraft();productAfterEdit('Fläche erstellt');return true;
    }
    function productClearAreaDraft(){if(!productAreaDraft.length)return;productAreaDraft=[];productPreviewAreaDraft();}
    /** Returns true when the product tool consumed the pointer-down. */
    function productPointerDown(e,p){
      if(tool==='select'){
        const hit=productPickProp(p);
        if(!hit){productClearSelection();pointer.mode='hand';return false;}
        productSelectedPropId=hit.id;productDrag={id:hit.id,dx:hit.x-p.x,dz:hit.z-p.z,moved:false};pointer.mode='select';
        try{stage.setPointerCapture(e.pointerId);}catch{}stage.classList.add('drag');buildManualGeometry();drawFrame();return true;
      }
      if(tool==='erase'){productErase(p);pointer=null;return true;}
      if(tool==='height'){
        if(mapScale==='interior'){toast('Höhenpinsel nur auf Geländekarten');pointer=null;return true;}
        const mode=e.altKey?'smooth':e.shiftKey?'lower':e.metaKey||e.ctrlKey?'flatten':'raise';
        snapshot();productApplyHeightBrush(p,mode);pointer.mode='height';pointer.heightMode=mode;
        try{stage.setPointerCapture(e.pointerId);}catch{}
        productAfterEdit(mode==='raise'?'Hügel angehoben':mode==='lower'?'Höhe abgesenkt':mode==='smooth'?'Höhe geglättet':'Höhe eingeebnet');
        return true;
      }
      if(tool==='area'){
        if(e.detail>=2){productCommitAreaDraft();pointer=null;return true;}
        productAreaDraft.push([p.x,p.z]);productPreviewAreaDraft();pointer=null;return true;
      }
      if(tool==='road'){snapshot();state.strokes.push({id:'p'+Date.now(),level:'world',material:'paving',size:productBrushWidth()*.62,points:[[p.x,p.z]]});pointer.mode='paint';productPreviewStroke(state.strokes.at(-1));}
      return false;
    }
    function productDragSelected(p){
      if(!productDrag||!engine)return;
      const prop=state.props.find(o=>o&&o.id===productDrag.id);if(!prop){productDrag=null;return;}
      const nx=p.x+productDrag.dx,nz=p.z+productDrag.dz;
      if(!productDrag.moved){if(Math.hypot(nx-prop.x,nz-prop.z)<productPickRadius(3))return;snapshot();productDrag.moved=true;}
      prop.x=nx;prop.z=nz;const live=new MeshBuilder();productPropInto(live,prop);engine.setMesh('product_live',live);productSyncSelectionMesh();drawFrame();
    }
    function productEndSelectDrag(){const drag=productDrag;productDrag=null;buildManualGeometry();if(drag&&drag.moved){persist();toast('Objekt verschoben');}}
    function productClearSelection(){if(!productSelectedPropId&&!productDrag)return;productSelectedPropId=null;productDrag=null;if(engine){buildManualGeometry();drawFrame();}}
    function productDeleteSelected(){if(!allowMutation('select'))return;const id=productSelectedPropId;if(!id||!state.props.some(o=>o&&o.id===id)){productSelectedPropId=null;return;}snapshot();state.props=state.props.filter(o=>!o||o.id!==id);productSelectedPropId=null;productAfterEdit('Objekt entfernt');}
    function productPinVisible(pin){if(mapScale!=='world')return true;const s=cameraState.span;if(pin.kind==='building')return s<140;if(pin.kind==='room')return s<45;return true;}
    /** DB place labels anchored on this map; click opens the place via goTo → onNavSelect. */
    function updateProductPins(){
      const host=$('mapLabels');if(!host)return;
      const want=new Set(mapPins.map(p=>p.id)),stackAt=new Map(),existing=new Map();
      host.querySelectorAll('[data-map-pin]').forEach(el=>{if(want.has(el.dataset.mapPin))existing.set(el.dataset.mapPin,el);else el.remove();});
      for(const pin of mapPins){
        let el=existing.get(pin.id);
        if(!el){el=document.createElement('button');el.type='button';el.className='map-label is-place-pin';el.dataset.mapPin=pin.id;el.dataset.focus=pin.id;host.appendChild(el);existing.set(pin.id,el);}
        if(el.textContent!==pin.label){el.textContent=pin.label;el.setAttribute('aria-label',`${pin.label} öffnen`);}
        const selected=selectedExternalId===pin.id;el.classList.toggle('is-selected',selected);el.setAttribute('aria-pressed',selected?'true':'false');
        if(!productPinVisible(pin)){el.classList.add('hidden');continue;}
        const key=`${Math.round(pin.x)}:${Math.round(pin.y)}`,stack=stackAt.get(key)||0;stackAt.set(key,stack+1);el.classList.toggle('is-stacked',stack>0);
        const p=point3dToScreen(pin.x,pin.y,.35);
        if(!(p.x>-60&&p.y>-30&&p.x<stageWidth+60&&p.y<stageHeight+30)){el.classList.add('hidden');continue;}
        el.classList.remove('hidden');el.style.left=p.x+'px';el.style.top=(p.y-18-stack*28)+'px';
      }
    }
    function updateProductLevelChrome(){
      const t=PRODUCT_SCALE_TEXT[mapScale]||PRODUCT_SCALE_TEXT.world,worldName=(externalNav&&externalNav.worldLabel)||state.worldLabel||'Welt';
      const node=selectedExternalId&&!isWorldId(selectedExternalId)?extNodeById(selectedExternalId):null;
      $('level').textContent=t[0];$('crumb').textContent=node?`${worldName} › ${node.label}`:worldName;
      if(!scaleEdit||scaleEdit.kind!=='zoom'){const z=$('zoom');if(z)z.textContent=zoomPercent()+'%';}
      updateHotspots();
    }
    function rebuildAll(){applyPlaceNames();baseMapCanvases={world:worldTexture(),region:regionTexture(),city:cityTexture()};dungeon=dungeonGenerate(state.seed,state.roomCount);updateRoomAnchor();drawStrokes();if(engine){for(const key of Object.keys(mapConfigs))engine.uploadTexture(key,mapCanvases[key]);if(!productMap)buildDungeonGeometry();buildManualGeometry();}updateStats();drawFrame();}
    function buildEverything(){if(!engine)return;makeMapMeshes();if(productMap){buildProductGeometry();return;}buildWorldGeometry();buildRegionGeometry();buildCityGeometry();buildDungeonGeometry();buildManualGeometry();}
    function syncRendererSize(){const b=stage.getBoundingClientRect();const w=Math.max(260,Math.round(b.width));const h=Math.max(240,Math.round(b.height));if(w===stageWidth&&h===stageHeight)return;stageWidth=w;stageHeight=h;canvasDpr=Math.min(devicePixelRatio||1,graphicsPreset.maxPixelRatio);if(engine)engine.resize(stageWidth,stageHeight);if(productMap&&productFitPending)productFitCamera(false);drawFrame();}
    function getCameraAngles(){
      const pitch=cameraAnimActive?tiltAngle:clampPitchForMode(cameraMode,tiltAngle);
      return{pitch,forward:[Math.sin(yawAngle),Math.cos(yawAngle)],right:[Math.cos(yawAngle),-Math.sin(yawAngle)],mode:cameraMode};
    }
    function cameraEyeBasis(){
      const{pitch,forward,mode}=getCameraAngles();
      const d=cameraState.span*(mode==='perspective'?2.4:3.0);
      const at=[cameraState.x,0,cameraState.z];
      let eye,up;
      if(mode==='ortho-topdown'){eye=[cameraState.x,d+5,cameraState.z];up=[-forward[0],0,-forward[1]];}
      else{eye=[cameraState.x+forward[0]*Math.cos(pitch)*d,Math.sin(pitch)*d+5,cameraState.z+forward[1]*Math.cos(pitch)*d];up=[0,1,0];}
      const zAxis=glm.norm([eye[0]-at[0],eye[1]-at[1],eye[2]-at[2]]);
      const xAxis=glm.norm(glm.cross(up,zAxis));
      const yAxis=glm.cross(zAxis,xAxis);
      return{eye,at,up,d,mode,zAxis,xAxis,yAxis};
    }
    function mulMat4Vec4(m,v){
      return[
        m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*v[3],
        m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*v[3],
        m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*v[3],
        m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]*v[3],
      ];
    }
    function screenToWorld(x,y){
      const{pitch,forward,right,mode}=getCameraAngles();
      if(mode==='perspective'){
        const{eye,xAxis,yAxis,zAxis}=cameraEyeBasis();
        const aspect=Math.max(0.2,stageWidth/Math.max(1,stageHeight));
        const fov=50*Math.PI/180;
        const tanHalf=Math.tan(fov/2);
        const ndcX=(x/Math.max(1,stageWidth))*2-1;
        const ndcY=1-(y/Math.max(1,stageHeight))*2;
        const dir=[
          xAxis[0]*ndcX*tanHalf*aspect+yAxis[0]*ndcY*tanHalf+(-zAxis[0]),
          xAxis[1]*ndcX*tanHalf*aspect+yAxis[1]*ndcY*tanHalf+(-zAxis[1]),
          xAxis[2]*ndcX*tanHalf*aspect+yAxis[2]*ndcY*tanHalf+(-zAxis[2]),
        ];
        if(Math.abs(dir[1])<1e-8)return{x:cameraState.x,z:cameraState.z};
        const t=-eye[1]/dir[1];
        return{x:eye[0]+dir[0]*t,z:eye[2]+dir[2]*t};
      }
      const unit=2*cameraState.span/stageHeight;
      const ox=(x-stageWidth/2)*unit,oy=(y-stageHeight/2)*unit/Math.max(.2,Math.sin(pitch));
      return{x:cameraState.x+right[0]*ox+forward[0]*oy,z:cameraState.z+right[1]*ox+forward[1]*oy};
    }
    function point3dToScreen(x,z,y=0){
      const{pitch,forward,right,mode}=getCameraAngles();
      if(mode==='perspective'){
        const clip=mulMat4Vec4(cameraMatrix(),[x,y,z,1]);
        if(Math.abs(clip[3])<1e-8)return{x:stageWidth/2,y:stageHeight/2,visible:false};
        const ndcX=clip[0]/clip[3],ndcY=clip[1]/clip[3];
        return{
          x:(ndcX*0.5+0.5)*stageWidth,
          y:(0.5-ndcY*0.5)*stageHeight,
          visible:clip[3]>0,
        };
      }
      const dx=x-cameraState.x,dz=z-cameraState.z,unit=stageHeight/(2*cameraState.span);
      return{x:stageWidth/2+(right[0]*dx+right[1]*dz)*unit,y:stageHeight/2+(forward[0]*dx+forward[1]*dz)*Math.sin(pitch)*unit-y*Math.cos(pitch)*unit,visible:true};
    }
    function cameraMatrices(){
      const{eye,at,up,d,mode}=cameraEyeBasis();
      const aspect=Math.max(0.2,stageWidth/Math.max(1,stageHeight));
      const far=Math.max(8000,d*4+200);
      /* ATL3-R01B leftover (b) — a fixed .2 near plane left ~0.1 depth units of precision at medium
         perspective zoom, so stacked flat layers (sheet/ocean/rooms) z-fought into stripes.
         The eye is always >= sin(0.35)*d above ground, so a d-relative near plane is safe. */
      const near=Math.max(.2,d*.02);
      const view=glm.lookAt(eye,at,up);
      const mvp=mode==='perspective'
        ? glm.mul(glm.perspective(50*Math.PI/180,aspect,near,far),view)
        : glm.mul(glm.ortho(-cameraState.span*aspect,cameraState.span*aspect,-cameraState.span,cameraState.span,.1,far),view);
      return {mvp,view,fogStart:mode==='perspective'?d*.75:0};
    }
    /** @deprecated Prefer cameraMatrices(); kept for any local callers of the MVP only. */
    function cameraMatrix(){return cameraMatrices().mvp;}
    function levelFromView(){if(productMap)return'world';const s=cameraState.span,x=cameraState.x,z=cameraState.z;if(s<3.0&&inside(x,z,188,-64,26,20))return'room';if(s<18&&inside(x,z,188,-64,29,25))return'dungeon';if(s<88&&inside(x,z,183,-66,94,82))return'city';if(s<300&&inside(x,z,145,-54,270,210))return'region';return'world';}
    function applyLod(){if(productMap)return productLod();const s=cameraState.span;const empty=isEmptyWorldActive();return{ocean:true,map_world:!empty&&state.layers.world&&s>=18,world3d:!empty&&state.layers.world&&s>90,map_region:!empty&&state.layers.region&&s<300&&s>=18,map_city:!empty&&state.layers.city&&s<100&&s>=18,map_dungeon:!empty&&state.layers.dungeon&&s<19,region3d:!empty&&state.layers.region&&s<200&&s>35,city3d:!empty&&state.layers.city&&s<80&&s>16,dungeon3d:!empty&&state.layers.dungeon&&s<19,grid:!empty&&state.layers.grid&&s<14,manual_world:!empty&&state.layers.stamps&&s>80,manual_region:!empty&&state.layers.stamps&&s<300&&s>32,manual_city:!empty&&state.layers.stamps&&s<95&&s>14,manual_dungeon:!empty&&state.layers.stamps&&s<24,manual_room:!empty&&state.layers.stamps&&s<10};}
    function updateLevel(){const now=levelFromView();if(now!==activeLevel){activeLevel=now;renderNavigation();updateInspector();}if(productMap){updateProductLevelChrome();return;}const land=!isEmptyWorldActive()&&selectedLandId?landDefs.find(l=>l.id===selectedLandId):null;const cont=!isEmptyWorldActive()&&!land&&selectedContinentId?continentDefs.find(c=>c.id===selectedContinentId):null;const current=levels.find(l=>l.id===now);$('level').textContent=land?.tag||cont?.tag||(isEmptyWorldActive()?'OZEAN':(current?.tag||'WELT'));const worldName=(getActiveWorld()?.label)||state.worldLabel||'Welt';$('crumb').textContent=land?`${worldName} › ${land.label}`:cont?`${worldName} › ${cont.label}`:(now==='world'?worldName:[worldName,...levels.filter(l=>l.kind==='stage').slice(0,Math.max(0,['city','dungeon','room'].indexOf(now)+1)).map(x=>x.label)].join(' › '));if(!scaleEdit||scaleEdit.kind!=='zoom'){const z=$('zoom');if(z)z.textContent=zoomPercent()+'%';}updateHotspots();}
    function drawFrame(){if(engine){/* ATL2-D05 — rebuild product meshes when LOD/fingerprint changes (zoom crosses bands). */if(productMap)buildProductGeometry();syncOceanMesh();engine.render(cameraMatrices(),applyLod());const label=$('engineState');if(label&&label.textContent==='WEBGL wird gestartet')label.textContent=engine.software3D?'3D · SOFTWARE-RENDERER · OFFLINE':'WEBGL · ECHTES 3D · OFFLINE';}updateLevel();}
    function updateHotspots(){const opts=[['worldHotspot',145,-54,340,85],['cityHotspot',183,-66,120,24],['dungeonHotspot',188,-64,44,9]];for(const[id,x,z,max,min]of opts){const el=$(id);if(!el)continue;/* Product path: demo hotspots invent geography — hide (#752). */if(productMap||productNavActive()||isEmptyWorldActive()){el.classList.add('hidden');continue;}const ok=cameraState.span<max&&cameraState.span>min;const p=point3dToScreen(x,z,.5);if(ok&&p.x>-10&&p.y>-20&&p.x<stageWidth+10&&p.y<stageHeight+10){el.classList.remove('hidden');el.style.left=p.x+'px';el.style.top=p.y+'px';}else el.classList.add('hidden');}updateMapLabels();}
    function layerTexSize(layer){if(layer==='world')return{w:WORLD_TEX_W,h:WORLD_TEX_H};const cv=baseMapCanvases[layer]||mapCanvases[layer];if(cv)return{w:cv.width,h:cv.height};if(layer==='city')return{w:1000,h:690};if(layer==='region')return{w:1000,h:740};if(layer==='dungeon')return{w:1200,h:800};return{w:1000,h:700};}
    function resolveMapLabelPos(id){const def=MAP_LABEL_DEFAULTS[id];if(!def)return null;const saved=state.mapLabelPos?.[id];if(def.layer==='level'){const lv=levels.find(l=>l.id===(def.id||id));const x=Number.isFinite(saved?.x)?saved.x:(lv?.x??0);const z=Number.isFinite(saved?.z)?saved.z:(lv?.z??0);if(lv&&Number.isFinite(saved?.x)&&Number.isFinite(saved?.z)){lv.x=x;lv.z=z;}return{layer:'level',x,z,size:Number.isFinite(saved?.size)?saved.size:def.size};}return{layer:def.layer,x:Number.isFinite(saved?.x)?saved.x:def.x,y:Number.isFinite(saved?.y)?saved.y:def.y,size:Number.isFinite(saved?.size)?saved.size:def.size};}
    function mapLabelWorld(id){const pos=resolveMapLabelPos(id);if(!pos)return null;if(pos.layer==='level')return{x:pos.x,z:pos.z,size:pos.size};const conf=mapConfigs[pos.layer];if(!conf)return null;const tex=layerTexSize(pos.layer);return{x:conf.x-conf.w/2+(pos.x/tex.w)*conf.w,z:conf.z-conf.h/2+(pos.y/tex.h)*conf.h,size:pos.size,layer:pos.layer,texX:pos.x,texY:pos.y};}
    function mapLabelVisible(id){if(isPlaceHidden(id))return false;if(isEmptyWorldActive()&&(navKind(id)==='land'||id==='city'||id==='dungeon'||id==='room'))return false;const span=cameraState.span;const kind=navKind(id);if(kind==='land'||id==='city')return span>70;if(id==='dungeon')return span<=120&&span>18;if(id==='room')return span<=24;return false;}
    function mapLabelText(id){if(id==='world')return state.worldLabel||'Welt';const land=landDefs.find(l=>l.id===id);if(land)return land.mapLabel||land.label;const lv=levels.find(l=>l.id===id);return lv?.label||id;}
    function ensureMapLabels(){const host=$('mapLabels');if(!host)return host;const ids=Object.keys(MAP_LABEL_DEFAULTS);for(const id of ids){let el=host.querySelector(`[data-map-label="${id}"]`);if(el)continue;el=document.createElement('button');el.type='button';el.className='map-label';el.dataset.mapLabel=id;el.dataset.focus=id;el.setAttribute('aria-label',`Beschriftung ${mapLabelText(id)}`);host.appendChild(el);}return host;}
    function updateMapLabels(){if(productMap){updateProductPins();return;}const host=ensureMapLabels();if(!host)return;for(const id of Object.keys(MAP_LABEL_DEFAULTS)){const el=host.querySelector(`[data-map-label="${id}"]`);if(!el)continue;const world=mapLabelWorld(id);const show=!!world&&mapLabelVisible(id);const selected=(landDefs.some(l=>l.id===id)?selectedLandId===id:(!selectedLandId&&activeLevel===id));el.textContent=mapLabelText(id);el.classList.toggle('is-selected',!!selected);el.classList.toggle('is-dragging',!!(labelDrag&&labelDrag.id===id));el.setAttribute('aria-pressed',selected?'true':'false');if(!show||!world){el.classList.add('hidden');continue;}const p=point3dToScreen(world.x,world.z,.35);const onScreen=p.x>-40&&p.y>-30&&p.x<stageWidth+40&&p.y<stageHeight+30;if(!onScreen){el.classList.add('hidden');continue;}el.classList.remove('hidden');el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.fontSize=Math.max(11,Math.min(28,(world.size||18)*(70/Math.max(40,cameraState.span))))+'px';}}
    function worldToLayerTex(wx,wz,layer){const conf=mapConfigs[layer];if(!conf)return null;const tex=layerTexSize(layer);return{x:((wx-(conf.x-conf.w/2))/conf.w)*tex.w,y:((wz-(conf.z-conf.h/2))/conf.h)*tex.h};}
    function beginLabelDrag(id,e,el){const pos=resolveMapLabelPos(id);if(!pos)return;labelDrag={id,pointerId:e.pointerId,x0:e.clientX,y0:e.clientY,moved:0,orig:{...pos}};try{(el||e.target)?.setPointerCapture?.(e.pointerId);}catch{}e.preventDefault();e.stopPropagation();updateMapLabels();}
    function moveLabelDrag(e){if(!labelDrag||e.pointerId!==labelDrag.pointerId)return;const dx=e.clientX-labelDrag.x0,dy=e.clientY-labelDrag.y0;labelDrag.moved=Math.max(labelDrag.moved,Math.hypot(dx,dy));if(labelDrag.moved<4)return;const m=atStageEvent(e),w=screenToWorld(m.x,m.y);const def=MAP_LABEL_DEFAULTS[labelDrag.id];if(!def)return;if(!state.mapLabelPos)state.mapLabelPos={};if(def.layer==='level'){state.mapLabelPos[labelDrag.id]={x:w.x,z:w.z,size:def.size};const lv=levels.find(l=>l.id===(def.id||labelDrag.id));if(lv){lv.x=w.x;lv.z=w.z;}}else{const tex=worldToLayerTex(w.x,w.z,def.layer);if(!tex)return;const size=layerTexSize(def.layer);state.mapLabelPos[labelDrag.id]={x:clamp(tex.x,8,size.w-8),y:clamp(tex.y,8,size.h-8),size:def.size};}updateMapLabels();}
    function endLabelDrag(e){if(!labelDrag||(e&&e.pointerId!==labelDrag.pointerId))return;const{id,moved}=labelDrag;labelDrag=null;if(moved<6){goTo(id);}else{persist();}updateMapLabels();}
    function resolveFocusTarget(id){if(id==='world'||isWorldId(id))return levels.find(l=>l.id==='world');const cont=continentDefs.find(c=>c.id===id);if(cont)return cont;const land=landDefs.find(l=>l.id===id);if(land)return land;return levels.find(l=>l.id===id);}
    function applyLandSelection(id,{redraw=true}={}){const next=landDefs.some(l=>l.id===id)?id:null;if(selectedLandId===next&&!redraw)return;selectedLandId=next;if(next)selectedContinentId=null;if(redraw){drawStrokes();if(engine&&mapCanvases.world)engine.uploadTexture('world',mapCanvases.world);}renderNavigation();}
    function applyContinentSelection(id){const next=continentDefs.some(c=>c.id===id)?id:null;selectedContinentId=next;if(next)selectedLandId=null;renderNavigation();}
    function switchActiveWorld(nextId,{animate=true,after=null}={}){ensureWorlds();if(!isWorldId(nextId))return;const worlds=state.worlds;const fromIdx=worlds.findIndex(w=>w.id===state.activeWorldId);const toIdx=worlds.findIndex(w=>w.id===nextId);if(toIdx<0)return;const same=state.activeWorldId===nextId;const dir=toIdx>=fromIdx?'down':'up';const applyContent=()=>{state.activeWorldId=nextId;const w=worldById(nextId);if(w&&w.id===SEED_WORLD_ID&&w.label)state.worldLabel=w.label;selectedLandId=null;selectedContinentId=null;applyPlaceNames();rebuildMapBases();persist();renderNavigation();};const finish=()=>{if(typeof after==='function')after();};if(same){goToCamera('world',animate?420:0);finish();return;}if(!animate){applyContent();goToCamera('world',0);finish();return;}runWorldLayerTransition(dir,applyContent,finish);}
    function runWorldLayerTransition(dir,midFn,doneFn){const stageEl=$('stage');const worldLv=levels.find(l=>l.id==='world');if(!worldLv){midFn();doneFn?.();return;}if(animID)cancelAnimationFrame(animID);if(stageEl){stageEl.classList.remove('is-world-layer-up','is-world-layer-down');void stageEl.offsetWidth;stageEl.classList.add(dir==='down'?'is-world-layer-down':'is-world-layer-up');}const start={...cameraState};const midSpan=Math.min(SPAN_MAX,Math.max(start.span*2.6,620));const end={x:worldLv.x,z:worldLv.z,span:worldLv.span};const t0=performance.now(),dur=720;let swapped=false,finished=false;const doSwap=()=>{if(swapped)return;swapped=true;try{midFn();}catch(err){console.error(err);}};const doFinish=()=>{if(finished)return;finished=true;if(stageEl)stageEl.classList.remove('is-world-layer-up','is-world-layer-down');cameraState={x:end.x,z:end.z,span:end.span};drawFrame();doneFn?.();};const tSwap=setTimeout(doSwap,Math.floor(dur*0.46));const tDone=setTimeout(()=>{doSwap();doFinish();},dur+40);const step=t=>{if(finished)return;const u=clamp((t-t0)/dur,0,1);if(u>=0.46)doSwap();if(u<0.46){const p=smooth(u/0.46);cameraState={x:start.x,z:start.z,span:Math.exp(lerp(Math.log(Math.max(.5,start.span)),Math.log(midSpan),p))};}else{const p=smooth((u-0.46)/0.54);cameraState={x:lerp(start.x,end.x,p),z:lerp(start.z,end.z,p),span:Math.exp(lerp(Math.log(midSpan),Math.log(Math.max(.5,end.span)),p))};}drawFrame();if(u<1)animID=requestAnimationFrame(step);else{clearTimeout(tSwap);clearTimeout(tDone);doFinish();}};animID=requestAnimationFrame(step);}
    function addWorldDimension(){if(productNavActive()){toast('Dimensionen sind im Produktpfad nicht verfügbar');return;}ensureWorlds();const n=state.worlds.filter(w=>w.empty).length+1;const id='dim-'+Date.now().toString(36);state.worlds.push({id,label:`Dimension ${n}`,empty:true});const catKey=navCatKey('world',NAV_ROOT);navPlaceOpen[catKey]=true;persistNavPlaces();persist();toast('Neue Welt/Dimension — leerer Ozean');switchActiveWorld(id,{animate:true});}
    function syncNavBranchDom(id){const open=navPlaceOpen[id]!==false;const toggleBtn=root.querySelector(`[data-nav-toggle="${CSS.escape(id)}"]`);if(!toggleBtn){renderNavigation();return;}const host=toggleBtn.closest('.nav-place, .nav-cat');if(!host){renderNavigation();return;}host.classList.toggle('is-open',open);host.classList.toggle('is-collapsed',!open);host.setAttribute('data-nav-open',open?'true':'false');toggleBtn.classList.toggle('is-collapsed',!open);toggleBtn.setAttribute('aria-expanded',open?'true':'false');toggleBtn.title=open?'Zuklappen':'Aufklappen';const tab=host.querySelector(':scope > .nav-place-row > .nav-place-tab');if(tab)tab.classList.toggle('is-open',open);}
    function navMenuPortal(){let el=root.querySelector('#atlasNavMenuPortal');if(!el){el=document.createElement('div');el.id='atlasNavMenuPortal';el.className='atlas-nav-menu-portal';el.setAttribute('aria-hidden','true');root.appendChild(el);}return el;}
    function clearNavMenuPopPos(pop){if(!pop)return;pop.style.top='';pop.style.left='';pop.style.right='';pop.style.minWidth='';}
    function placeNavMenuPop(btn,pop){if(!btn||!pop)return;const r=btn.getBoundingClientRect();const pad=6;const minW=Math.max(152,r.width);let top=r.bottom+pad;let left=r.right-minW;const vw=window.innerWidth||0,vh=window.innerHeight||0;if(left<8)left=8;if(left+minW>vw-8)left=Math.max(8,vw-8-minW);const estH=Math.max(pop.offsetHeight||0,88);if(top+estH>vh-8&&r.top>estH+pad)top=r.top-estH-pad;pop.style.top=`${Math.round(top)}px`;pop.style.left=`${Math.round(left)}px`;pop.style.right='auto';pop.style.minWidth=`${Math.round(minW)}px`;}
    function restoreNavMenuPop(pop){if(!pop)return;const home=pop._navMenuHome;clearNavMenuPopPos(pop);if(home&&pop.parentElement!==home)home.appendChild(pop);pop._navMenuHome=null;}
    function syncNavMenuDom(placeId){const open=navMenuOpenId===placeId;const btn=root.querySelector(`[data-nav-menu="${CSS.escape(placeId)}"]`);let pop=root.querySelector(`[data-nav-menu-pop="${CSS.escape(placeId)}"]`);if(!pop)pop=document.querySelector(`#atlasNavMenuPortal [data-nav-menu-pop="${CSS.escape(placeId)}"]`);if(btn){btn.classList.toggle('is-open',open);btn.setAttribute('aria-expanded',open?'true':'false');}if(pop){if(open){if(!pop._navMenuHome)pop._navMenuHome=pop.parentElement;const portal=navMenuPortal();if(pop.parentElement!==portal)portal.appendChild(pop);pop.classList.add('is-open');pop.setAttribute('aria-hidden','false');placeNavMenuPop(btn,pop);requestAnimationFrame(()=>placeNavMenuPop(btn,pop));}else{pop.classList.remove('is-open');pop.setAttribute('aria-hidden','true');restoreNavMenuPop(pop);}}bindNavMenuReposition(!!navMenuOpenId);}
    let navMenuRepoBound=false;function repositionOpenNavMenu(){if(!navMenuOpenId)return;const btn=root.querySelector(`[data-nav-menu="${CSS.escape(navMenuOpenId)}"]`);const pop=document.querySelector(`#atlasNavMenuPortal [data-nav-menu-pop="${CSS.escape(navMenuOpenId)}"]`)||root.querySelector(`[data-nav-menu-pop="${CSS.escape(navMenuOpenId)}"]`);if(btn&&pop)placeNavMenuPop(btn,pop);}
    function bindNavMenuReposition(on){if(on&&!navMenuRepoBound){navMenuRepoBound=true;window.addEventListener('resize',repositionOpenNavMenu);root.querySelector('.atlas-panel-body-inner')?.addEventListener('scroll',repositionOpenNavMenu,{passive:true});$('nav')?.addEventListener('scroll',repositionOpenNavMenu,{passive:true});}if(!on&&navMenuRepoBound){navMenuRepoBound=false;window.removeEventListener('resize',repositionOpenNavMenu);root.querySelector('.atlas-panel-body-inner')?.removeEventListener('scroll',repositionOpenNavMenu);$('nav')?.removeEventListener('scroll',repositionOpenNavMenu);}}
    function closeNavMenu(){if(!navMenuOpenId)return;const id=navMenuOpenId;navMenuOpenId=null;syncNavMenuDom(id);}
    function setNavMenu(placeId){if(!placeId)return;const prev=navMenuOpenId;if(prev===placeId){navMenuOpenId=null;syncNavMenuDom(placeId);return;}if(prev){navMenuOpenId=null;syncNavMenuDom(prev);}navMenuOpenId=placeId;syncNavMenuDom(placeId);}
    function toggleNavBranch(id){if(!id)return;navPlaceOpen[id]=navPlaceOpen[id]===false;persistNavPlaces();if(navQuery||navFilter){renderNavigation();return;}syncNavBranchDom(id);}
    function duplicatePlace(placeId){closeNavMenu();if(productNavActive()){if(isWorldId(placeId)){toast('Welten werden außerhalb des Atlas dupliziert');renderNavigation();return;}if(onNavDuplicate){onNavDuplicate({placeId});}else{toast('Duplizieren nicht verfügbar');}renderNavigation();return;}if(isWorldId(placeId)){const src=worldById(placeId);if(!src)return;const id='dim-'+Date.now().toString(36);const base=(src.label||'Welt').replace(/\s+Kopie$/,'');state.worlds.push({id,label:`${base} Kopie`,empty:true});persist();toast(src.empty?'Dimension dupliziert':'Kopie als leere Dimension');switchActiveWorld(id,{animate:true});return;}toast('Duplizieren für diesen Typ folgt');renderNavigation();}
    function deletePlace(placeId){closeNavMenu();if(productNavActive()){if(isWorldId(placeId)){toast('Welten werden außerhalb des Atlas archiviert');renderNavigation();return;}if(onNavArchive){onNavArchive({placeId});}else{toast('Archivieren nicht verfügbar');}renderNavigation();return;}if(isWorldId(placeId)){if(placeId===SEED_WORLD_ID){toast('Startwelt kann nicht gelöscht werden');renderNavigation();return;}ensureWorlds();if(state.worlds.length<=1){toast('Mindestens eine Welt behalten');renderNavigation();return;}state.worlds=state.worlds.filter(w=>w.id!==placeId);persist();toast('Welt gelöscht');if(state.activeWorldId===placeId)switchActiveWorld(SEED_WORLD_ID,{animate:true});else renderNavigation();return;}if(placeId===SEED_CONTINENT_ID){toast('Startkontinent kann nicht gelöscht werden');renderNavigation();return;}if(!state.placeHidden)state.placeHidden={};state.placeHidden[placeId]=true;for(const pid of Object.keys(NAV_CHILDREN)){NAV_CHILDREN[pid]=NAV_CHILDREN[pid].filter(id=>id!==placeId);}if(selectedLandId===placeId)selectedLandId=null;if(selectedContinentId===placeId)selectedContinentId=null;persist();rebuildMapBases();renderNavigation();toast('Entfernt');}
    function goToCamera(id,duration=730){const level=resolveFocusTarget(id==='world'||isWorldId(id)?'world':id);if(!level)return;if(animID)cancelAnimationFrame(animID);if(duration<=0){cameraState={x:level.x,z:level.z,span:level.span};drawFrame();return;}const start={...cameraState},t0=performance.now(),end={x:level.x,z:level.z,span:level.span};const step=t=>{const u=smooth(clamp((t-t0)/duration,0,1));cameraState={x:lerp(start.x,end.x,u),z:lerp(start.z,end.z,u),span:Math.exp(lerp(Math.log(Math.max(.5,start.span)),Math.log(Math.max(.5,end.span)),u))};drawFrame();if(u<1)animID=requestAnimationFrame(step);};animID=requestAnimationFrame(step);if(innerWidth<790){$('side').classList.remove('open');$('inspector').classList.remove('open');}}
    function goTo(id,duration=730){
      if(productNavActive()){
        const node=extNodeById(id);
        if(!node){toast('Ort nicht gefunden');return;}
        selectedExternalId=id;
        const worldRoot=isWorldId(id);
        const mapId=worldRoot?(externalNav.worldPrimaryMapId||null):(node.primaryMapId??null);
        const located=worldRoot?true:node.located===true;
        const drillOk=worldRoot||(!!mapId&&located);
        renderNavigation();
        if(onNavSelect)onNavSelect({placeId:worldRoot?null:id,mapId,worldRoot,located:drillOk,drillAllowed:drillOk});
        if(!mapId)toast(worldRoot?'Keine Welt-Primärkarte':'Keine Primärkarte für diesen Ort');
        else if(!worldRoot&&!located)toast('Ausschnitt noch nicht festgelegt — zuerst auf der Elternkarte verorten');
        // Map swap is owned by React/editor; on this map only the camera follows the pin.
        if(productMap){if(worldRoot)productFitCamera(true);else productFlyToPin(id);}
        return;
      }
      if(isWorldId(id)){if(state.activeWorldId!==id)switchActiveWorld(id,{animate:true});else{applyContinentSelection(null);applyLandSelection(null);goToCamera('world',duration);}return;}if(isEmptyWorldActive()&&(continentDefs.some(c=>c.id===id)||landDefs.some(l=>l.id===id)||id==='city'||id==='dungeon'||id==='room')){switchActiveWorld(SEED_WORLD_ID,{animate:true,after:()=>goTo(id,duration)});return;}const level=resolveFocusTarget(id);if(!level)return;if(continentDefs.some(c=>c.id===id)){applyContinentSelection(id);applyLandSelection(null,{redraw:false});}else if(landDefs.some(l=>l.id===id)){applyContinentSelection(null);applyLandSelection(id);}else if(id==='world'||id==='city'||id==='dungeon'||id==='room'){applyContinentSelection(null);applyLandSelection(null);}goToCamera(id,duration);
    }
    function zoomAt(factor,x=stageWidth/2,y=stageHeight/2){if(animID)cancelAnimationFrame(animID);productFitPending=false;const before=screenToWorld(x,y);cameraState.span=clamp(cameraState.span*factor,SPAN_MIN,SPAN_MAX);const now=screenToWorld(x,y);cameraState.x+=before.x-now.x;cameraState.z+=before.z-now.z;drawFrame();}
    function dabAt(p,stroke){if(productMap){productPreviewStroke(stroke);return;}if(!mapConfigs[stroke.level])return;const id=stroke.level,conf=mapConfigs[id],c=mapCanvases[id].getContext('2d'),canvas=mapCanvases[id],x=(p.x-(conf.x-conf.w/2))*canvas.width/conf.w,y=(p.z-(conf.z-conf.h/2))*canvas.height/conf.h,size=stroke.size*canvas.width/conf.w;c.save();c.globalAlpha=.4;c.fillStyle=palettes[stroke.material]?.[1]||'#c4b08f';c.beginPath();c.arc(x,y,Math.max(1,size/2),0,Math.PI*2);c.fill();c.restore();if(engine)engine.uploadTexture(id,canvas);}
    function stampAt(p){if(productMap){productStampAt(p);return;}snapshot();state.props.push({id:'o'+Date.now()+'-'+Math.floor(Math.random()*99999),level:activeLevel==='room'?'dungeon':activeLevel,x:p.x,z:p.z,type:propType,size:1,rotation:0});if(engine)buildManualGeometry();persist();drawFrame();}
    function pointerDown(e){if(e.button!==0||e.target.closest('.action-tools,.scale-widget,.hotspot,.map-label,.map-labels,.stage-message'))return;if(animID)cancelAnimationFrame(animID);productFitPending=false;const m=atStageEvent(e),p=screenToWorld(m.x,m.y);lastMouse=p;if(tool!=='hand'&&!allowMutation(tool)){pointer=null;return;}pointer={mode:tool,point:p,screen:m,last:p,pointerId:e.pointerId};if(productMap&&productPointerDown(e,p))return;if(tool==='stamp'){stampAt(p);pointer=null;return;}if(tool==='erase'){const radius=Math.max(.09,cameraState.span/stageHeight*30);let near=-1,best=radius;state.props.forEach((o,i)=>{const d=Math.hypot(o.x-p.x,o.z-p.z);if(d<best){best=d;near=i;}});if(near!==-1){snapshot();state.props.splice(near,1);buildManualGeometry();persist();toast('Objekt entfernt');}pointer=null;return;}if(tool==='paint'){snapshot();const level=choosePaintLevel();state.strokes.push({id:'p'+Date.now(),level,material,size:brushSizeWorld(level),points:[[p.x,p.z]]});dabAt(p,state.strokes.at(-1));}if(tool==='wall'||tool==='room')snapshot();stage.setPointerCapture?.(e.pointerId);stage.classList.add('drag');drawFrame();}
    function pointerMove(e){if(labelDrag){moveLabelDrag(e);return;}if(e.target.closest('.action-tools,.scale-widget,.hotspot,.map-label'))return;const m=atStageEvent(e),p=screenToWorld(m.x,m.y);lastMouse=p;if(!scaleEdit){const c=$('coords');if(c)c.textContent=`X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)}`;};if(!pointer)return;if(pointer.mode==='select'){productDragSelected(p);return;}if(pointer.mode==='height'){if(Math.hypot(p.x-pointer.last.x,p.z-pointer.last.z)>Math.max(.5,cameraState.span*.01)){productApplyHeightBrush(p,pointer.heightMode||'raise');pointer.last=p;buildManualGeometry();drawFrame();}}else if(pointer.mode==='hand'){cameraState.x+=pointer.last.x-p.x;cameraState.z+=pointer.last.z-p.z;pointer.last=screenToWorld(m.x,m.y);drawFrame();}else if(pointer.mode==='paint'){const stroke=state.strokes.at(-1);if(Math.hypot(p.x-pointer.last.x,p.z-pointer.last.z)>Math.max(.03,stroke.size*.12)){stroke.points.push([p.x,p.z]);dabAt(p,stroke);pointer.last=p;}}}
    function pointerUp(e){if(labelDrag){endLabelDrag(e);return;}if(!pointer)return;if(pointer.mode==='select'){productEndSelectDrag();pointer=null;stage.classList.remove('drag');try{stage.releasePointerCapture(e.pointerId);}catch{}drawFrame();return;}if(pointer.mode==='height'){buildManualGeometry();persist();}else if(pointer.mode==='wall'||pointer.mode==='room'){const m=atStageEvent(e),p=screenToWorld(m.x,m.y),dist=Math.hypot(p.x-pointer.point.x,p.z-pointer.point.z);if(dist>cameraState.span*.015){if(pointer.mode==='wall')state.walls.push({id:'w'+Date.now(),level:activeLevel==='room'?'dungeon':activeLevel,start:[pointer.point.x,pointer.point.z],end:[p.x,p.z],...(productMap?{width:productWallWidth()}:{})});else{state.rooms=state.rooms||[];state.rooms.push({id:'r'+Date.now(),level:activeLevel==='room'?'dungeon':activeLevel,start:[pointer.point.x,pointer.point.z],end:[p.x,p.z],material});}buildManualGeometry();persist();toast(pointer.mode==='wall'?'3D-Wand gezeichnet':'3D-Raum erstellt');}else editHistory.undo.pop();}else if(pointer.mode==='paint'){drawStrokes();for(const k of Object.keys(mapConfigs))engine?.uploadTexture(k,mapCanvases[k]);buildManualGeometry();persist();}pointer=null;stage.classList.remove('drag');try{stage.releasePointerCapture(e.pointerId);}catch{}drawFrame();}
    function generate(){if(productMap){toast('Dungeon-Generator gibt es nur in der Demo-Karte');return;}const seed=clamp(Math.floor(Number($('dungeonSeed').value)||42817),1,999999999),rooms=clamp(Math.floor(Number($('roomCount').value)||22),10,48);snapshot();state.seed=seed;state.roomCount=rooms;state.theme=$('dungeonTheme').value;dungeon=dungeonGenerate(state.seed,state.roomCount);updateRoomAnchor();buildDungeonGeometry();buildManualGeometry();persist();toast(`Dungeon erstellt · ${dungeon.rooms.length} Räume · Seed ${state.seed}`);goTo('dungeon');}
    function animate3d(){/* idle: no continuous RAF — was causing perceived drift with layout/hotspot updates */}
    function activate3D(){/* ATL2-G05 (#1233): a new engine (first mount, context restore, fallback) has no GPU meshes — drop the product geometry + ocean caches so buildEverything() re-uploads instead of short-circuiting on unchanged keys. */productGeomFingerprint=null;oceanCache=null;let gpu=false;try{if(graphicsPreset.preferSoftwareFallback)throw new Error('graphics-preset-lite');if(engine&&typeof engine.dispose==='function'){try{engine.dispose();}catch{}}engine=new AtlasGL(renderCanvas);gpu=true;host.removeAttribute('data-atlas-graphics-fallback');host.setAttribute('data-atlas-webgl-context','ok');host.removeAttribute('data-atlas-webgl-lost');}catch(err){glError=err;console.info('WebGL nicht verfügbar, dieselben 3D-Meshes per Canvas-Projektion gerendert.');if(engine&&typeof engine.dispose==='function'){try{engine.dispose();}catch{}}engine=new AtlasLite3D(fallbackCanvas);host.setAttribute('data-atlas-graphics-fallback','lite3d');host.setAttribute('data-atlas-webgl-context','fallback');}
    renderCanvas.classList.toggle('hidden',!gpu);fallbackCanvas.classList.toggle('hidden',gpu);buildEverything();syncRendererSize();$('engineState').textContent=gpu?'WEBGL · ECHTES 3D · OFFLINE':'3D · SOFTWARE-RENDERER · OFFLINE';window.__sagatree3DReady=true;drawFrame();root.setAttribute('data-atlas-ready','true');
    // Second paint after host layout settles (tab switch often mounts with 0×0 stage first).
    requestAnimationFrame(()=>{if(disposed)return;syncRendererSize();drawFrame();requestAnimationFrame(()=>{if(disposed)return;syncRendererSize();drawFrame();});});}
    /* ATL2-G02 — WebGL context loss: release meshes, mark lost, restore without unbounded growth. */
    function onWebglContextLost(ev){ev.preventDefault();host.setAttribute('data-atlas-webgl-lost','true');host.setAttribute('data-atlas-webgl-context','lost');window.__sagatree3DReady=false;if(engine&&typeof engine.dispose==='function'){try{engine.dispose();}catch{}}engine=null;}
    function onWebglContextRestored(){if(disposed)return;host.removeAttribute('data-atlas-webgl-lost');activate3D();}
    renderCanvas.addEventListener('webglcontextlost',onWebglContextLost,{passive:false});
    renderCanvas.addEventListener('webglcontextrestored',onWebglContextRestored);


    function dungeonTexture(){if(productMap)return productBlankCanvas();const cv=document.createElement('canvas');cv.width=1200;cv.height=800;const ctx=cv.getContext('2d'),r=hashseed(565);ctx.fillStyle='#202a2d';ctx.fillRect(0,0,cv.width,cv.height);for(let i=0;i<34000;i++){const x=r()*1200,y=r()*800,a=r()*.10;ctx.fillStyle=r()>.5?`rgba(165,170,153,${a})`:`rgba(8,17,21,${a})`;ctx.fillRect(x,y,r()*5+1,r()*5+1);}for(let i=0;i<150;i++){const x=r()*1200,y=r()*800;ctx.strokeStyle='rgba(8,16,19,.15)';ctx.lineWidth=r()*1.5+.4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r()*38-19,y+r()*32-16);ctx.stroke();}const grad=ctx.createRadialGradient(600,400,180,600,400,850);grad.addColorStop(0,'#00000000');grad.addColorStop(1,'#00000099');ctx.fillStyle=grad;ctx.fillRect(0,0,1200,800);return cv;}
    mapConfigs.dungeon={x:188,z:-64,w:42,h:28};mapCanvases.dungeon=dungeonTexture();

    function navKind(id){if(productNavActive()){const n=extNodeById(id);return n?n.kind:'other';}if(isWorldId(id))return'world';if(continentDefs.some(c=>c.id===id))return'kontinent';if(landDefs.some(l=>l.id===id))return'land';if(id==='city')return'ort';if(id==='dungeon')return'gebaeude';if(id==='room')return'raum';return'other';}
    function navNodeById(id){if(!id)return null;if(productNavActive())return extNodeById(id);const w=worldById(id);if(w)return{id:w.id,label:w.label||'Welt',sub:WORLD_SUB_DEFAULT,tag:'WELT',glyph:'◎',kind:'world',x:0,z:0,span:440,empty:!!w.empty};const cont=continentDefs.find(c=>c.id===id);if(cont)return cont;const land=landDefs.find(l=>l.id===id);if(land)return land;return levels.find(l=>l.id===id)||null;}
    function isPlaceHidden(id){if(productNavActive())return false;return !!(state.placeHidden&&state.placeHidden[id]);}
    function navChildIds(parentId){
      if(productNavActive()){
        if(parentId===NAV_ROOT)return externalNav.worldId?[externalNav.worldId]:[];
        return extChildIds(parentId);
      }
      if(parentId===NAV_ROOT)return ensureWorlds().map(w=>w.id);if(isWorldId(parentId)){const w=worldById(parentId);return w&&!w.empty?continentDefs.map(c=>c.id).filter(id=>!isPlaceHidden(id)):[];}return(NAV_CHILDREN[parentId]||[]).filter(id=>!isPlaceHidden(id));
    }
    function navNorm(s){return String(s||'').toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu,'').trim();}
    function navHaystack(n){const label=isWorldId(n.id)?(worldById(n.id)?.label||n.label):n.label;const sub=isWorldId(n.id)?(state.worldSub||n.sub):n.sub;return navNorm(`${label} ${sub} ${n.tag||''} ${n.id}`);}
    function navMatchesQuery(n){const q=navNorm(navQuery);if(!q)return true;return navHaystack(n).includes(q);}
    function navMatchesFilter(n){if(!navFilter)return true;return navKind(n.id)===navFilter;}
    function navSubtreeMatches(id){const n=navNodeById(id);if(!n)return false;if(navMatchesFilter(n)&&navMatchesQuery(n))return true;return navChildIds(id).some(cid=>navSubtreeMatches(cid));}
    function navIconHtml(kind){return NAV_KIND_ICONS[kind]||NAV_KIND_ICONS.other;}
    function ensureNavFilter(){const bar=$('navFilter');if(!bar)return bar;const keys=NAV_FILTERS.join(',')+(productNavActive()?':product':'');if(navFilterMounted&&bar.dataset.filterKeys===keys)return bar;bar.innerHTML=NAV_FILTERS.map(id=>{const label=NAV_FILTER_LABELS[id]||id;const title=id==='world'?(productNavActive()?'Welt':'Welt/Dimension'):id==='kontinent'?'Kontinent':label;return`<button type="button" data-nav-filter="${id}" class="nav-filter-btn" aria-pressed="false" title="${title}"><span class="nav-filter-icon">${navIconHtml(id)}</span><span class="nav-filter-text">${label}</span></button>`;}).join('');bar.dataset.filterKeys=keys;navFilterMounted=true;return bar;}
    function syncNavFilterUi(){const bar=ensureNavFilter();if(!bar)return;bar.querySelectorAll('[data-nav-filter]').forEach(btn=>{const on=btn.dataset.navFilter===navFilter;btn.classList.toggle('is-on',on);btn.setAttribute('aria-pressed',on?'true':'false');});const search=$('navSearch');if(search&&search.value!==navQuery)search.value=navQuery;}
    function navIsCurrent(id){if(productNavActive()){if(!id)return false;if(selectedExternalId)return selectedExternalId===id;return isWorldId(id);}if(isWorldId(id))return state.activeWorldId===id&&!selectedLandId&&!selectedContinentId&&(activeLevel==='world'||activeLevel==='region');if(continentDefs.some(c=>c.id===id))return!isEmptyWorldActive()&&selectedContinentId===id&&!selectedLandId;if(landDefs.some(l=>l.id===id))return!isEmptyWorldActive()&&selectedLandId===id;if(id==='city')return!isEmptyWorldActive()&&!selectedLandId&&activeLevel==='city';if(id==='dungeon')return!isEmptyWorldActive()&&!selectedLandId&&activeLevel==='dungeon';if(id==='room')return!isEmptyWorldActive()&&!selectedLandId&&activeLevel==='room';return false;}
    function renderCategoryGroup(kind,parentId,depth){if(navFilter&&NAV_KIND_RANK[kind]>NAV_KIND_RANK[navFilter])return'';const catKey=navCatKey(kind,parentId);const open=navPlaceIsOpen(catKey,kind);const label=NAV_CAT_PLURAL[kind]||kind;const addTitle=`${kind==='world'?(productNavActive()?'Welt': 'Welt/Dimension'):(NAV_FILTER_LABELS[kind]||kind)} hinzufügen`;let body='';for(const cid of navChildIds(parentId)){if(productNavActive()&&navKind(cid)!==kind&&!(kind==='world'&&isWorldId(cid)))continue;const chunk=renderPlaceNode(cid,depth+1);if(chunk)body+=chunk;}if((navQuery||navFilter)&&!body&&navFilter!==kind)return'';let html=`<div class="nav-cat ${open?'is-open':'is-collapsed'}" data-nav-cat="${kind}" data-nav-cat-parent="${parentId}" data-nav-open="${open?'true':'false'}" style="--nav-depth:${depth}">`;html+=`<div class="nav-place-row nav-cat-row">`;html+=`<div class="nav-place-tab nav-cat-tab ${open?'is-open':''}">`;html+=`<button type="button" class="nav-place-toggle nav-cat-toggle ${open?'':'is-collapsed'}" data-nav-toggle="${catKey}" aria-expanded="${open?'true':'false'}" title="${open?'Zuklappen':'Aufklappen'}"><span class="nav-place-chevron" aria-hidden="true">${NAV_CHEVRON_SVG}</span><span class="node-icon nav-cat-icon" aria-hidden="true">${navIconHtml(kind)}</span><span class="nav-cat-label">${label}</span></button>`;html+=`<button type="button" class="nav-place-add" data-nav-add="${kind}" data-nav-add-parent="${parentId}" title="${addTitle}" aria-label="${addTitle}"><span aria-hidden="true">+</span></button>`;html+=`</div>`;html+=`</div>`;html+=`<div class="nav-branch"><div class="nav-branch-clip"><div class="nav-nest">${body}</div></div></div>`;html+='</div>';return html;}
    function renderPlaceNode(placeId,depth){const n=navNodeById(placeId);if(!n)return'';const kind=navKind(placeId);if(navFilter&&NAV_KIND_RANK[kind]>NAV_KIND_RANK[navFilter])return'';if((navQuery||navFilter)&&!navSubtreeMatches(placeId)&&!(navMatchesFilter(n)&&navMatchesQuery(n)))return'';const childKind=NAV_CHILD_KIND[kind]||null;const expandable=!!childKind&&(!navFilter||NAV_KIND_RANK[childKind]<=NAV_KIND_RANK[navFilter]);const open=expandable&&navPlaceIsOpen(placeId,childKind);const label=isWorldId(placeId)?(worldById(placeId)?.label||n.label):n.label;const sub=isWorldId(placeId)?(state.worldSub||WORLD_SUB_DEFAULT):n.sub;const current=navIsCurrent(placeId);const menuOpen=navMenuOpenId===placeId;let html=`<div class="nav-place ${open?'is-open':'is-collapsed'} ${expandable?'':'is-leaf'}" data-nav-place="${placeId}" data-nav-kind="${kind}" data-nav-open="${open?'true':'false'}" style="--nav-depth:${depth}">`;html+=`<div class="nav-place-row">`;html+=`<div class="nav-place-tab ${current?'is-current':''} ${open?'is-open':''}">`;if(expandable)html+=`<button type="button" class="nav-place-toggle ${open?'':'is-collapsed'}" data-nav-toggle="${placeId}" aria-expanded="${open?'true':'false'}" title="${open?'Zuklappen':'Aufklappen'}"><span class="nav-place-chevron" aria-hidden="true">${NAV_CHEVRON_SVG}</span></button>`;html+=`<button type="button" data-focus="${placeId}" data-nav-kind="${kind}" class="nav-focus ${current?'current':''}" aria-current="${current?'true':'false'}"><span class="node-icon" aria-hidden="true">${navIconHtml(kind)}</span><span class="node-text"><strong class="nav-edit" data-edit-place="${placeId}" data-edit-field="label" title="Name tippen">${label}</strong><small class="nav-sub">${sub}</small></span></button>`;html+=`<div class="nav-place-actions">`;html+=`<button type="button" class="nav-place-menu ${menuOpen?'is-open':''}" data-nav-menu="${placeId}" aria-haspopup="menu" aria-expanded="${menuOpen?'true':'false'}" title="Aktionen" aria-label="Aktionen für ${label}"><span class="nav-place-menu-icon" aria-hidden="true">${NAV_MENU_SVG}</span></button>`;html+=`<div class="nav-place-menu-pop ${menuOpen?'is-open':''}" data-nav-menu-pop="${placeId}" role="menu" aria-hidden="${menuOpen?'false':'true'}">`;html+=`<button type="button" role="menuitem" class="nav-place-menu-item" data-nav-dup="${placeId}">Duplizieren</button>`;if(productNavActive()&&!isWorldId(placeId))html+=`<button type="button" role="menuitem" class="nav-place-menu-item" data-nav-reparent="${placeId}">Verschieben…</button>`;html+=`<button type="button" role="menuitem" class="nav-place-menu-item is-danger" data-nav-del="${placeId}">${productNavActive()?'Archivieren':'Löschen'}</button>`;html+=`</div>`;html+=`</div>`;html+=`</div>`;html+=`</div>`;if(expandable){const cat=renderCategoryGroup(childKind,placeId,depth+1);if(cat)html+=`<div class="nav-branch"><div class="nav-branch-clip">${cat}</div></div>`;}html+='</div>';return html;}
    function renderNavigation(){if(navMenuOpenId)closeNavMenu();const portal=root.querySelector('#atlasNavMenuPortal');if(portal)portal.replaceChildren();if(productNavActive()&&externalNav&&externalNav.status==='loading'){$('nav').innerHTML=`<p class="nav-empty" role="status" data-atlas-nav-state="loading">Weltstruktur wird geladen…</p>`;syncNavFilterUi();syncGridToggleUi();return;}if(productNavActive()&&externalNav&&externalNav.status==='error'){$('nav').innerHTML=`<p class="nav-empty" role="alert" data-atlas-nav-state="error">${externalNav.errorMessage||'Weltstruktur konnte nicht geladen werden.'}</p>`;syncNavFilterUi();syncGridToggleUi();return;}let html='<div class="nav-tree" data-atlas-nav-source="'+(productNavActive()?'db':'demo')+'">';const rootCat=renderCategoryGroup('world',NAV_ROOT,0);const any=!!rootCat;if(rootCat)html+=rootCat;html+='</div>';if(!any)html=`<p class="nav-empty" role="status">Keine Treffer</p>`;else if(productNavActive()&&externalNav&&externalNav.status==='empty'){html+=`<p class="nav-empty" role="status" data-atlas-nav-state="empty">Keine Orte in dieser Welt.</p>`;}$('nav').innerHTML=html;syncNavFilterUi();syncGridToggleUi();if(productNavActive()){const demoHits=[...$('nav').querySelectorAll('[data-nav-place]')].filter(el=>DEMO_NAV_IDS.has(el.getAttribute('data-nav-place')||''));if(demoHits.length){console.error('[atlas] product nav leaked demo ids',demoHits.map(el=>el.getAttribute('data-nav-place')));}}}
    function readPlaceField(placeId,field){if(productNavActive()){const n=extNodeById(placeId);if(!n)return'';if(field==='label')return n.label||'';return n.sub||'';}if(isWorldId(placeId)){const w=worldById(placeId);if(field==='label')return(w&&w.label)||state.worldLabel||'Welt';return state.worldSub||WORLD_SUB_DEFAULT;}const def=PLACE_NAME_DEFAULTS[placeId];const cur=state.placeNames?.[placeId];return (cur&&cur[field])||(def&&def[field])||'';}
    function beginPlaceFieldEdit(placeId,field,host){if(field!=='label')return;if(scaleEdit){if(scaleEdit.kind==='placeField')endPlaceFieldEdit(false);else endScaleEdit(false);}const input=document.createElement('input');input.type='text';input.className='nav-edit-input';input.setAttribute('aria-label','Name');const initial=String(readPlaceField(placeId,'label')||'');input.value=initial;input.size=Math.max(3,Math.min(48,initial.length||3));input.addEventListener('input',()=>{input.size=Math.max(3,Math.min(48,String(input.value||'').length||3));});host.replaceWith(input);scaleEdit={kind:'placeField',placeId,field:'label',input,host};input.focus();input.select();const finish=ev=>{if(ev.type==='keydown'){if(ev.key==='Enter'){ev.preventDefault();endPlaceFieldEdit(true);}else if(ev.key==='Escape'){ev.preventDefault();endPlaceFieldEdit(false);}return;}endPlaceFieldEdit(true);};input.addEventListener('keydown',finish);input.addEventListener('blur',()=>endPlaceFieldEdit(true));}
    function endPlaceFieldEdit(commit){if(!scaleEdit||scaleEdit.kind!=='placeField')return;const{placeId,field,input,host}=scaleEdit;const raw=String(input.value||'').trim();scaleEdit=null;input.replaceWith(host);if(commit&&raw){const next=raw.slice(0,48);if(productNavActive()){if(field==='label'&&!isWorldId(placeId)&&onNavRename){onNavRename({placeId,label:next});host.textContent=next;renderNavigation();updateLevel();return;}if(isWorldId(placeId)){toast('Weltname wird in den Welteinstellungen gepflegt');}else{toast('Umbenennen nicht verfügbar');}host.textContent=readPlaceField(placeId,field);renderNavigation();updateLevel();return;}if(isWorldId(placeId)){if(field==='label'){const w=worldById(placeId);if(w)w.label=next;if(placeId===SEED_WORLD_ID||state.activeWorldId===placeId)state.worldLabel=next;}else state.worldSub=next;}else{if(!state.placeNames)state.placeNames=JSON.parse(JSON.stringify(PLACE_NAME_DEFAULTS));if(!state.placeNames[placeId])state.placeNames[placeId]={...PLACE_NAME_DEFAULTS[placeId]};state.placeNames[placeId][field]=next;}persist();if(field==='label')rebuildMapBases();else applyPlaceNames();}host.textContent=readPlaceField(placeId,field);renderNavigation();updateLevel();}
    function syncGridToggleUi(){const b=$('gridToggle');if(!b)return;const on=!!state.layers.grid;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('is-on',on);b.title=on?'Kampfgrid ausblenden':'Kampfgrid einblenden';b.setAttribute('aria-label',b.title);}
    function renderLayers(){/* Layer visibility lives on nav AN/AUS toggles. */}
    const toolIcons={
      hand:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
      paint:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.622 17.897-10.68-2.913"/><path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z"/><path d="M9 8c-1.804 2.62-3.8 5.04-5.834 7.566A2.5 2.5 0 0 0 4.5 19.5c1.38.27 2.75-.5 3.5-1.5.75-1 1.5-2.5 2-4"/></svg>',
      stamp:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/><path d="M20 15.5a2.5 2.5 0 0 0-2.5-2.5h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1z"/><path d="M5 22h14"/></svg>',
      wall:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 9v6"/><path d="M15 15v6"/><path d="M15 3v6"/><path d="M9 15v6"/></svg>',
      room:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/></svg>',
      erase:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
      select:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/><path d="M13 13l6 6"/></svg>',
      road:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19 12 5l8 14"/><path d="M9 14h6"/></svg>',
      area:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 9l8 12 8-12z"/><path d="M4 9h16"/></svg>',
    };
    function renderTools(){
      const el=$('tools');
      if(!el)return;
      syncToolToChrome();
      el.setAttribute('role','tablist');
      el.setAttribute('aria-label','Kartenwerkzeuge');
      el.setAttribute('data-atlas-tool-source',toolChrome&&toolChrome.length?'registry':'demo');
      el.innerHTML=activeToolChrome().map(row=>{
        const id=row.runtimeId;
        const label=row.labelDe||id;
        const disabled=row.enabled===false;
        const title=disabled?(row.disabledReason||label):label;
        return `<button type="button" role="tab" data-tool="${id}" data-atlas-tool="${row.atlasId||''}" data-atlas-role="${row.role||''}" data-slot="tabs-trigger" data-state="${id===tool?'active':'inactive'}" class="${id===tool?'current':''}${disabled?' is-disabled':''}" aria-selected="${id===tool}" aria-pressed="${id===tool}" aria-disabled="${disabled?'true':'false'}" ${disabled?'disabled':''} aria-label="${label}" title="${title}"><span class="tool-icon" aria-hidden="true">${toolIcons[id]||''}</span><span class="tool-label">${label}</span></button>`;
      }).join('');
      stage.classList.toggle('tool-paint',tool==='paint');
      stage.classList.toggle('tool-stamp',tool==='stamp');
      stage.classList.toggle('tool-wall',tool==='wall');
      $('help').textContent=({hand:'Mausrad: nahtlos zoomen · Ziehen: Karte bewegen',paint:'Mit gedrückter Maustaste Gelände malen',area:'Klick setzt Küstenpunkte · Doppelklick / Enter schließt · Escape bricht ab',stamp:'Objekt wählen und auf die Karte klicken',wall:'Ziehen, um eine echte 3D-Wand zu setzen',room:'Rechteck ziehen, um einen 3D-Raum zu erstellen',erase:productMap?'Objekt, Strich, Wand oder Fläche anklicken und löschen':'Manuelles Objekt anklicken und löschen',select:'Objekt anklicken und ziehen · Entf löscht die Auswahl',road:'Mit gedrückter Maustaste einen Weg oder eine Grenze zeichnen'})[tool]||'';
    }
    function renderPalette(){$('palette').innerHTML=Object.entries(productMap?PRODUCT_MATERIALS:palettes).map(([id,[title,color]])=>`<button type="button" data-material="${id}" class="swatch ${id===material?'active':''}"><i style="--c:${color}"></i>${title}</button>`).join('');$('stamps').innerHTML=Object.entries(productMap?PRODUCT_STAMPS:propDefs).map(([id,[label,glyph]])=>`<button type="button" data-prop="${id}" class="${id===propType?'active':''}"><b>${glyph}</b>${label}</button>`).join('');}
    function updateInspector(){if(productMap){const t=PRODUCT_SCALE_TEXT[mapScale]||PRODUCT_SCALE_TEXT.world;$('sectionTitle').textContent=t[1];$('sectionInfo').textContent=t[2];return;}const text={world:['Welt gestalten','Kontinente und Ozeane gestalten – eine texturierte Fläche innerhalb der 3D-Szene.'],region:['Region gestalten','Regionalkarte bearbeiten und zusätzliche Wälder, Gelände oder Ruinen anlegen.'],city:['Stadt gestalten','Häuser in 3D und Straßen am Boden. Vergrößern führt unter die alte Festung.'],dungeon:['Dungeon gestalten','Automatisch generierte Räume und Gänge. 3D-Objekte und Wände ergänzen.'],room:['Raum bearbeiten','Der Dungeon bleibt 3D und wird bis auf einzelne Gegenstände vergrößert.']}[activeLevel];$('sectionTitle').textContent=text[0];$('sectionInfo').textContent=text[1];}
    function syncControls(){$('dungeonSeed').value=state.seed;$('roomCount').value=state.roomCount;$('roomText').textContent=state.roomCount;$('dungeonTheme').value=state.theme;syncYawDialUi();root.querySelectorAll('[data-context]').forEach(b=>b.classList.toggle('active',b.dataset.context===state.context));renderLayers();renderPalette();renderNavigation();updateStats();}
    function updateStats(){if(productMap){const lbl=$('statRoomsLabel');if(lbl)lbl.textContent='Flächen & Räume';$('statRooms').textContent=(state.rooms||[]).length;}else $('statRooms').textContent=dungeon?.rooms.length??0;$('statObjects').textContent=state.props.length;$('statBrush').textContent=state.strokes.length;}
    function atStageEvent(e){const b=stage.getBoundingClientRect();return{x:e.clientX-b.left,y:e.clientY-b.top};}

    function choosePaintLevel(){const l=levelFromView();return l==='room'?'dungeon':l;}
    function brushSizeWorld(level){if(productMap)return productBrushWidth();const base={world:28,region:9,city:1.6,dungeon:.35,room:.16};return(base[level]||9)*Number($('brushSize').value)/35;}

    function exportJson(){const b=new Blob([JSON.stringify({format:'sagatree-unified-3d-spike-v1',created:new Date().toISOString(),world:state.worldLabel||'Welt',state,procedural:{seed:state.seed,rooms:dungeon.rooms,edges:dungeon.edges}},null,2)],{type:'application/json'});const a=document.createElement('a'),url=URL.createObjectURL(b);a.href=url;a.download='sagatree-unified-3d-atlas.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1800);toast('Kartenprojekt als JSON exportiert');}

    root.addEventListener('click',e=>{const pedit=e.target.closest('[data-edit-place][data-edit-field="label"]');if(pedit&&!scaleEdit){e.preventDefault();e.stopPropagation();closeNavMenu();beginPlaceFieldEdit(pedit.dataset.editPlace,'label',pedit);return;}const tbtn=e.target.closest('[data-nav-toggle]');if(tbtn){e.preventDefault();e.stopPropagation();if(navMenuOpenId)closeNavMenu();toggleNavBranch(tbtn.dataset.navToggle);return;}const mbtn=e.target.closest('[data-nav-menu]');if(mbtn){e.preventDefault();e.stopPropagation();setNavMenu(mbtn.dataset.navMenu);return;}const dupid=e.target.closest('[data-nav-dup]');if(dupid){e.preventDefault();e.stopPropagation();duplicatePlace(dupid.dataset.navDup);return;}const reparentBtn=e.target.closest('[data-nav-reparent]');if(reparentBtn){e.preventDefault();e.stopPropagation();closeNavMenu();const pid=reparentBtn.dataset.navReparent;if(productNavActive()&&pid&&!isWorldId(pid)&&onNavReparent){onNavReparent({placeId:pid});}else{toast('Verschieben nicht verfügbar');}renderNavigation();return;}const delid=e.target.closest('[data-nav-del]');if(delid){e.preventDefault();e.stopPropagation();deletePlace(delid.dataset.navDel);return;}if(navMenuOpenId&&!e.target.closest('.nav-place-actions, .nav-place-menu-pop, #atlasNavMenuPortal')){closeNavMenu();}const abtn=e.target.closest('[data-nav-add]');if(abtn){e.preventDefault();e.stopPropagation();const kind=abtn.dataset.navAdd;const parentId=abtn.dataset.navAddParent;if(!NAV_ADD_KINDS.includes(kind)||!parentId)return;if(productNavActive()){if(kind==='world'){toast('Neue Welten werden außerhalb des Atlas angelegt');return;}if(onNavAdd){onNavAdd({uiKind:kind,parentId});}else{toast(`${NAV_FILTER_LABELS[kind]||kind} hinzufügen — Server-Dialog fehlt`);}return;}if(kind==='world'){addWorldDimension();return;}const catKey=parentId?navCatKey(kind,parentId):null;if(catKey){navPlaceOpen[catKey]=true;persistNavPlaces();renderNavigation();}toast(`${NAV_FILTER_LABELS[kind]||kind} hinzufügen — Markierung auf der Karte folgt`);return;}const fbtn=e.target.closest('[data-nav-filter]');if(fbtn){e.preventDefault();e.stopPropagation();const next=fbtn.dataset.navFilter;if(!NAV_FILTERS.includes(next))return;navFilter=navFilter===next?null:next;renderNavigation();return;}const edit=e.target.closest('.scale-edit-trigger');if(!edit||scaleEdit)return;e.preventDefault();e.stopPropagation();if(edit.id==='coords'){const cur=lastMouse||{x:cameraState.x,z:cameraState.z};beginScaleEdit('coords',edit,`${cur.x.toFixed(1)} ${cur.z.toFixed(1)}`);}else if(edit.id==='zoom'){beginScaleEdit('zoom',edit,String(zoomPercent()));}},true);
    root.addEventListener('input',e=>{const t=e.target;if(t&&t.id==='navSearch'){navQuery=String(t.value||'');renderNavigation();}});
    root.addEventListener('keydown',e=>{const t=e.target;if(t&&t.id==='navSearch'&&e.key==='Escape'){if(navQuery){e.preventDefault();navQuery='';t.value='';renderNavigation();}}});
    root.addEventListener('click',e=>{const node=e.target.closest('[data-action],[data-tool],[data-material],[data-prop],[data-focus],[data-context],[data-layer-toggle]');if(!node)return;if(node.dataset.layerToggle){const id=node.dataset.layerToggle;if(!Object.prototype.hasOwnProperty.call(state.layers,id))return;state.layers[id]=!state.layers[id];renderNavigation();renderLayers();persist();drawFrame();return;}if(node.dataset.focus){goTo(node.dataset.focus);return;}if(node.dataset.tool){trySetTool(node.dataset.tool);return;}if(node.dataset.material){if(!canEditMaps){toast('Keine Bearbeitungsrechte');return;}material=node.dataset.material;/* Room/area keep their tool; otherwise switch to brush when allowed. */const paintRow=toolRow('paint');if(tool!=='room'&&tool!=='area'&&paintRow&&paintRow.enabled!==false)trySetTool('paint');renderPalette();return;}if(node.dataset.prop){if(!allowMutation('stamp'))return;propType=node.dataset.prop;trySetTool('stamp');renderPalette();return;}if(node.dataset.context){state.context=node.dataset.context;root.querySelectorAll('[data-context]').forEach(b=>b.classList.toggle('active',b===node));persist();toast(state.context==='saga'?'Saga-Ebene ausgewählt (Demo)':'Welt-Ebene ausgewählt');return;}switch(node.dataset.action){case'side':$('side').classList.toggle('open');break;case'inspect':$('inspector').classList.toggle('open');break;case'home':setCameraMode('ortho-topdown',{animate:false});applyYawDegrees(0,{draw:false});if(productMap)productFitCamera(true);else goTo('world');break;case'cameraMode':cycleCameraMode();break;case'plus':zoomAt(.65);break;case'minus':zoomAt(1.55);break;case'undo':undo();break;case'redo':redo();break;case'export':exportJson();break;case'generate':generate();break;}});
    root.addEventListener('change',e=>{const t=e.target;if(t.dataset.layer){state.layers[t.dataset.layer]=t.checked;renderLayers();renderNavigation();persist();drawFrame();}if(t.id==='dungeonTheme'){snapshot();state.theme=t.value;if(engine)buildDungeonGeometry();persist();drawFrame();}});
    // Yaw dial — drag around the button to rotate the map in-plane (degrees visible).
    root.addEventListener('pointerdown',e=>{const dial=e.target.closest('#yawDial');if(!dial)return;if(scaleEdit)return;e.preventDefault();e.stopPropagation();const rect=dial.getBoundingClientRect();const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;yawDrag={cx,cy,pointerId:e.pointerId,x0:e.clientX,y0:e.clientY,moved:0};try{dial.setPointerCapture(e.pointerId);}catch{};},{capture:true});
    root.addEventListener('pointermove',e=>{if(!yawDrag||e.pointerId!==yawDrag.pointerId)return;e.preventDefault();e.stopPropagation();yawDrag.moved=Math.max(yawDrag.moved||0,Math.hypot(e.clientX-yawDrag.x0,e.clientY-yawDrag.y0));if(yawDrag.moved<5)return;applyYawDegrees(yawFromPointer(e.clientX,e.clientY,yawDrag.cx,yawDrag.cy));},{capture:true});
    root.addEventListener('pointerup',e=>{if(!yawDrag||e.pointerId!==yawDrag.pointerId)return;const tap=(yawDrag.moved||0)<5;yawDrag=null;if(tap){const host=$('yawDial');if(host)beginScaleEdit('yaw',host,String(yawDegrees()));}},{capture:true});
    root.addEventListener('pointercancel',e=>{if(!yawDrag||e.pointerId!==yawDrag.pointerId)return;yawDrag=null;},{capture:true});
    root.addEventListener('wheel',e=>{const dial=e.target.closest('#yawDial');if(!dial)return;e.preventDefault();e.stopPropagation();applyYawDegrees(yawDegrees()+Math.sign(e.deltaY||1)*5);},{passive:false,capture:true});
    root.addEventListener('keydown',e=>{const dial=e.target.closest('#yawDial');if(!dial)return;let step=0;if(e.key==='ArrowLeft'||e.key==='ArrowDown')step=-5;else if(e.key==='ArrowRight'||e.key==='ArrowUp')step=5;else if(e.key==='Home'){applyYawDegrees(0);e.preventDefault();return;}else return;e.preventDefault();applyYawDegrees(yawDegrees()+step);});
    $('roomCount').addEventListener('input',e=>{$('roomText').textContent=e.target.value;});$('brushSize').addEventListener('input',e=>{$('brushText').textContent=e.target.value;});
    stage.addEventListener('pointerdown',e=>{const lbl=e.target.closest('.map-label');if(lbl&&e.button===0){/* Place pins are click-only (data-focus); demo labels drag. */if(lbl.dataset.mapLabel)beginLabelDrag(lbl.dataset.mapLabel,e,lbl);return;}pointerDown(e);});stage.addEventListener('pointermove',pointerMove);stage.addEventListener('pointerup',pointerUp);stage.addEventListener('pointercancel',pointerUp);stage.addEventListener('lostpointercapture',e=>{if(labelDrag)endLabelDrag(e);else pointerUp(e);});window.addEventListener('blur',()=>{pointer=null;labelDrag=null;orbit=null;stage.classList.remove('drag');});stage.addEventListener('wheel',e=>{if(e.target.closest('.action-tools,.scale-widget,.map-label'))return;if(Math.abs(e.deltaY)<1.5)return;e.preventDefault();e.stopPropagation();const p=atStageEvent(e);zoomAt(Math.exp(e.deltaY*.00165),p.x,p.y);},{passive:false});stage.addEventListener('dblclick',e=>{if(e.target.closest('.action-tools,.scale-widget,.hotspot,.map-label'))return;/* Product maps: plain camera zoom — entering child maps stays a nav/pin action. */if(productMap){if(tool==='hand'||tool==='select'){const m=atStageEvent(e);zoomAt(.5,m.x,m.y);}return;}if(productNavActive()){toast('Zoom-Einstieg nur über verortete Primärkarten');return;}const ladder=['world','city','dungeon','room'];const cur=ladder.indexOf(levelFromView()==='region'?'world':levelFromView());goTo(ladder[Math.min(ladder.length-1,Math.max(0,cur)+1)]);});
    root.tabIndex=0;root.addEventListener('keydown',e=>{const t=e.target;if(t.matches('input,select,textarea')||t.closest('input,select,textarea'))return;const k=e.key.toLowerCase();if((e.metaKey||e.ctrlKey)&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}if(productMap&&tool==='area'&&e.key==='Enter'){e.preventDefault();productCommitAreaDraft();return;}if(productMap&&tool==='area'&&e.key==='Escape'){e.preventDefault();productClearAreaDraft();return;}if(productMap&&(k==='delete'||k==='backspace')&&productSelectedPropId){e.preventDefault();productDeleteSelected();return;}if(k==='escape'||k==='v'){if(productMap){productClearSelection();productClearAreaDraft();}trySetTool('hand');return;}if(k==='b'){trySetTool('paint');return;}if(k==='h'&&productMap){trySetTool('height');return;}if(k==='a'&&productMap){trySetTool('area');return;}if(k==='s'){trySetTool('stamp');return;}if(k==='w'){trySetTool('wall');return;}if(k==='+'||k==='=')zoomAt(.7);if(k==='-')zoomAt(1.4);renderTools();});


    let orbit=null;
    stage.addEventListener('pointerdown',e=>{if(e.shiftKey || e.button===2){e.stopPropagation(); orbit={x:e.clientX,y:e.clientY};try{stage.setPointerCapture(e.pointerId);}catch{}}},true);
    stage.addEventListener('pointermove',e=>{if(!orbit)return;const dx=e.clientX-orbit.x,dy=e.clientY-orbit.y;orbit.x=e.clientX;orbit.y=e.clientY;yawAngle+=dx*.006;syncYawDialUi();drawFrame();},true);
    stage.addEventListener('pointerup',()=>{orbit=null;},true);stage.addEventListener('pointercancel',()=>{orbit=null;},true);
    stage.addEventListener('contextmenu',e=>e.preventDefault());
    let __resizeTimer=null;const __onStageResize=()=>{if(__resizeTimer)clearTimeout(__resizeTimer);__resizeTimer=setTimeout(()=>{__resizeTimer=null;syncRendererSize();},50);};if('ResizeObserver' in window)new ResizeObserver(__onStageResize).observe(stage);else window.addEventListener('resize',__onStageResize);
    renderNavigation();renderLayers();renderTools();renderPalette();syncControls();
    if(productMap){updateInspector();updateStats();}
    /* ATL2-D03 — hydrate camera presentation extras from seed (not geometry SoT). */
    if(state.camera&&typeof state.camera==='object'){
      applyCameraSnapshot(state.camera,{draw:false,animate:false,preserveProductFit:true});
    }else{
      writeCameraToState();
    }
    persist({bootstrap:true});
    $('engineState').textContent='WEBGL wird gestartet';
    window.__sagatreeAtlas={getState:()=>({level:activeLevel,span:cameraState.span,mode:engine?'webgl':'failed',cameraMode,camera:readCameraSnapshot(),product:productMap?{scale:mapScale,pins:mapPins.length,selected:productSelectedPropId,camera:{x:cameraState.x,z:cameraState.z,mode:cameraMode,pitchRad:tiltAngle,yawRad:yawAngle}}:null,rooms:dungeon.rooms.length,props:state.props.length,strokes:state.strokes.length,shapes:(state.rooms||[]).length,geometry:engine?[...engine.meshes.entries()].map(([name,m])=>({name,triangles:m.count/3})): [],yawDeg:yawDegrees(),undoDepth:editHistory.undo.length,redoDepth:editHistory.redo.length}),focus:id=>goTo(id,0),generate,zoomAt,orbit:(yaw,pitch)=>{yawAngle=yaw;if(Number.isFinite(pitch)){if(cameraMode==='ortho-topdown')cameraMode='diorama-oblique';tiltAngle=clampPitchForMode(cameraMode,pitch);}writeCameraToState();syncYawDialUi();drawFrame();},setYaw:deg=>applyYawDegrees(deg),setCameraMode,cycleCameraMode,getCameraState:readCameraSnapshot};
    activate3D();
    syncYawDialUi();


    function importProject(file){if(!file)return;file.text().then(text=>{try{if(file.size>7*1024*1024)throw Error('Projektdatei ist zu groß (maximal 7 MB)');const project=JSON.parse(text);if(project.format!=='sagatree-unified-3d-spike-v1'||!project.state||!Array.isArray(project.state.props)||!Array.isArray(project.state.strokes)||!Array.isArray(project.state.walls))throw Error('Unbekanntes Kartenformat');snapshot();const incoming=project.state;
    const validPoint=p=>Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.z))&&Math.abs(p.x)<2000&&Math.abs(p.z)<2000;
    state={...defaultState(),...incoming,props:incoming.props.filter(p=>p&&validPoint(p)).slice(0,2500),strokes:incoming.strokes.filter(s=>s&&Array.isArray(s.points)&&s.points.length<2000).slice(0,1500),walls:incoming.walls.filter(w=>w&&Array.isArray(w.start)&&Array.isArray(w.end)).slice(0,1500),rooms:(Array.isArray(incoming.rooms)?incoming.rooms:[]).slice(0,600),layers:{...defaultState().layers,...incoming.layers},placeNames:{...PLACE_NAME_DEFAULTS,...(incoming.placeNames||{})},mapLabelPos:{...(incoming.mapLabelPos&&typeof incoming.mapLabelPos==='object'?incoming.mapLabelPos:{})}};
    for(const id of Object.keys(PLACE_NAME_DEFAULTS)){const saved=state.placeNames[id]||{};state.placeNames[id]={...PLACE_NAME_DEFAULTS[id],...saved,sub:PLACE_NAME_DEFAULTS[id].sub};}
    state.seed=clamp(Math.floor(Number(state.seed)||42817),1,999999999);state.roomCount=clamp(Math.floor(Number(state.roomCount)||22),10,48);if(!themes[state.theme])state.theme='ancient';rebuildAll();syncControls();persist();toast('Kartenprojekt geladen');}catch(err){toast('Import fehlgeschlagen: '+err.message);}});}
    function exportPNG(){const canvas=engine?.software3D?fallbackCanvas:renderCanvas;if(!canvas)return;canvas.toBlob(blob=>{if(!blob){toast('PNG-Export nicht möglich');return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.download='sagatree-atlas-3d.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('PNG exportiert');},'image/png');}
    root.querySelector('#importFile').addEventListener('change',e=>{importProject(e.target.files?.[0]);e.target.value='';});

    root.addEventListener('click',e=>{const n=e.target.closest('[data-action]');if(!n)return;if(n.dataset.action==='import')$('importFile').click();if(n.dataset.action==='png')exportPNG();});
    updateExternalNavImpl = function updateExternalNav(tree) {
      if (disposed) return;
      externalNav = tree && typeof tree === 'object' ? tree : null;
      syncProductNavChrome();
      navFilterMounted = false;
      renderNavigation();
      updateLevel();
    };
    setActiveNavPlaceIdImpl = function setActiveNavPlaceId(id) {
      if (disposed) return;
      selectedExternalId = typeof id === 'string' && id ? id : null;
      renderNavigation();
    };
    setToolChromeImpl = function setToolChrome(rows) {
      if (disposed) return;
      toolChrome = Array.isArray(rows) ? rows.slice() : null;
      syncToolToChrome();
      renderTools();
      renderPalette();
    };
    setCanEditImpl = function setCanEdit(ok) {
      if (disposed) return;
      canEditMaps = ok !== false;
      if (!canEditMaps && tool !== 'hand') {
        tool = 'hand';
        renderTools();
      }
    };
    setMapSketchStatusImpl = function setMapSketchStatus(status) {
      if (disposed) return;
      mapSketchStatus = typeof status === 'string' ? status : null;
      wrap.setAttribute('data-atlas-map-status', mapSketchStatus || 'unknown');
      try { rebuildMapBases(); } catch { /* boot order */ }
      renderNavigation();
      updateLevel();
      drawFrame();
    };
    setMapScaleImpl = function setMapScale(scale) {
      if (disposed) return;
      const next = normalizeAtlasMapScale(scale);
      if (next === mapScale) return;
      mapScale = next;
      if (productMap) wrap.setAttribute('data-atlas-map-scale', mapScale);
      updateInspector();
      buildManualGeometry();
      drawFrame();
    };
    setMapPinsImpl = function setMapPins(pins) {
      if (disposed) return;
      mapPins = normalizeAtlasMapPins(pins);
      updateMapLabels();
    };
    applyNavCameraImpl = function applyNavCamera(raw, opts = {}) {
      if (disposed) return;
      applyCameraSnapshot(raw, {
        draw: opts.draw !== false,
        animate: !!opts.animate,
        persistAfter: false,
        preserveProductFit: true,
      });
    };
    getNavCameraImpl = function getNavCamera() {
      if (disposed) return null;
      try {
        return readCameraSnapshot();
      } catch {
        return null;
      }
    };
    disposeRuntime = function __disposeAtlasPrototype() {
      try { if (typeof renderLoop !== 'undefined' && renderLoop) cancelAnimationFrame(renderLoop); } catch (e) {}
      try { if (typeof animID !== 'undefined' && animID) cancelAnimationFrame(animID); } catch (e) {}
      try {
        renderCanvas.removeEventListener('webglcontextlost', onWebglContextLost);
        renderCanvas.removeEventListener('webglcontextrestored', onWebglContextRestored);
      } catch (e) {}
      try { if (engine && typeof engine.dispose === 'function') engine.dispose(); } catch (e) {}
      engine = null;
      try { delete window.__sagatreeAtlas; delete window.__sagatree3DReady; } catch (e) {}
      try {
        host.removeAttribute('data-atlas-webgl-lost');
        host.setAttribute('data-atlas-webgl-context', 'disposed');
      } catch (e) {}
    };
  }

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      try { disposeRuntime(); } catch (e) {}
      styleEl.remove();
      wrap.remove();
    },
    updateExternalNav(tree) {
      updateExternalNavImpl(tree);
    },
    setActiveNavPlaceId(id) {
      setActiveNavPlaceIdImpl(id);
    },
    setToolChrome(rows) {
      setToolChromeImpl(rows);
    },
    setCanEdit(ok) {
      setCanEditImpl(ok);
    },
    setMapSketchStatus(status) {
      setMapSketchStatusImpl(status);
    },
    setMapScale(scale) {
      setMapScaleImpl(scale);
    },
    setMapPins(pins) {
      setMapPinsImpl(pins);
    },
    applyNavCamera(raw, opts = {}) {
      applyNavCameraImpl(raw, opts);
    },
    getNavCamera() {
      return getNavCameraImpl();
    },
  };
}

// Named export kept separate: classic-script loaders strip `export {…}` (db-tree / tree-actions checks).
export { createAtlasEditHistory };
