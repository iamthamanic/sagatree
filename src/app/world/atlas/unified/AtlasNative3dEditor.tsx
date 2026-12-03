/**
 * AtlasNative3dEditor — SagaTree-native host for the Unified Atlas 3D runtime.
 * Location: src/app/world/atlas/unified/AtlasNative3dEditor.tsx
 *
 * Mounts the in-repo WebGL runtime and applies SagaTree skin (no iframe).
 * Map-first reveal: land surface must be sized+painted before Ebenen/Werkzeuge chrome.
 * Product path (#721): controlled mount — seed/persist via generator_meta, not localStorage SoT.
 * Product nav (#747): external WorldNode tree replaces demo NAV_CHILDREN in #nav.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  MAX_BUILDING_FLOOR_LEVEL,
  resolveAtlasDioramaLightProfile,
  resolveAtlasGraphicsPreset,
  type DungeonThemeKey,
  webglToolChromeForKind,
  type AtlasGraphicsPresetId,
  type AtlasMapPin,
  type AtlasMapScale,
  type AtlasWorldCameraState,
  type AtlasWorldSceneMapInput,
  type UnifiedCanvasDoc,
  type WebglRuntimeState,
} from '../../../../domains/world/atlas';
import type { AtlasThreeWorldMapSource } from '../../../../infrastructure/world/atlas-three';
import type { WorldNodeKind } from '../../../../domains/world/hierarchy';
import type { AtlasWebglNavTree } from '../../../../domains/world/places';
import { mountAtlasPrototype3d } from './prototype3d/atlas-prototype-runtime.mjs';
import {
  atlasNative3dDungeonLookKey,
  resolveAtlasNative3dDungeonLook,
} from './atlas-native-3d-look';
import { AtlasThreeWorkstation } from './AtlasThreeWorkstation';
import type { AtlasSpatialContainmentAdapter } from './useSpatialEditPreferences';
import './prototype3d/atlas-sagatree-skin.css';

export type AtlasNativeNavSelectPayload = {
  readonly placeId: string | null;
  readonly mapId: string | null;
  readonly worldRoot: boolean;
};

type AtlasNativeMountHandle = {
  readonly dispose: () => void;
  readonly updateExternalNav: (tree: AtlasWebglNavTree | null) => void;
  readonly setActiveNavPlaceId: (placeId: string | null) => void;
  readonly setToolChrome: (
    rows: ReturnType<typeof webglToolChromeForKind> | null,
  ) => void;
  readonly setCanEdit: (canEdit: boolean) => void;
  readonly setMapSketchStatus: (status: string | null) => void;
  readonly setMapScale: (scale: AtlasMapScale | null) => void;
  readonly setMapPins: (pins: readonly AtlasMapPin[] | null) => void;
  readonly applyNavCamera?: (
    raw: {
      readonly mode?: string;
      readonly x?: number;
      readonly z?: number;
      readonly span?: number;
      readonly yawRad?: number;
      readonly pitchRad?: number;
    },
    opts?: { readonly animate?: boolean; readonly draw?: boolean },
  ) => void;
  readonly getNavCamera?: () => {
    readonly mode: string;
    readonly x: number;
    readonly z: number;
    readonly span: number;
    readonly yawRad: number;
    readonly pitchRad: number;
  } | null;
};
export type AtlasNative3dEditorProps = {
  readonly className?: string;
  /** Remount key (active map id + revision). */
  readonly mapKey?: string;
  /**
   * Undo/redo scope (G05). Defaults to `mapKey`. Runtime remounts with the same key
   * (edit-driven look change, forge preview toggle) keep the edit history.
   */
  readonly historyKey?: string;
  /** When true, runtime never uses localStorage as world SoT. */
  readonly controlled?: boolean;
  readonly seedState?: WebglRuntimeState | null;
  readonly onPersist?: (state: WebglRuntimeState) => void;
  /** Persisted world tree for product #nav (#747). */
  readonly externalNav?: AtlasWebglNavTree | null;
  readonly activePlaceId?: string | null;
  readonly onNavSelect?: (payload: AtlasNativeNavSelectPayload) => void;
  readonly onNavRename?: (payload: { readonly placeId: string; readonly label: string }) => void;
  /** Product #748 — server create / mutation bridge from WebGL #nav. */
  readonly onNavAdd?: (payload: { readonly uiKind: string; readonly parentId: string }) => void;
  readonly onNavDuplicate?: (payload: { readonly placeId: string }) => void;
  readonly onNavArchive?: (payload: { readonly placeId: string }) => void;
  readonly onNavReparent?: (payload: { readonly placeId: string }) => void;
  /** Hierarchy tip for ATLAS_TOOL_REGISTRY chrome (#750). */
  readonly activeNodeKind?: WorldNodeKind | null;
  /** Client-side mutation gate; RPC/RLS remain authority. */
  readonly canEdit?: boolean;
  /** Lock interactive mutations & floor creation while a forge preview overlay is shown. */
  readonly previewLocked?: boolean;
  /** Active map sketch status for honest empty / drill gates (#752). */
  readonly mapSketchStatus?: 'unlocated' | 'unsketched' | 'ready' | null;
  /** Content scale of the active product map (terrain vs floor plan rendering). */
  readonly mapScale?: AtlasMapScale;
  /** Persisted place labels anchored on the active map. */
  readonly mapPins?: readonly AtlasMapPin[] | null;
  /** Explicit physical calibration (`metersPerUnit`) for the active map/world, or null if uncalibrated. */
  readonly metersPerUnit?: number | null;
  /** ATL2-D01 graphics quality preset (default balanced). */
  readonly graphicsPresetId?: AtlasGraphicsPresetId;
  /** ATL2-F04 dungeon theme (atmospheric); geometry IDs stay canonical. */
  readonly dungeonThemeKey?: DungeonThemeKey | null;
  /** Canvas doc used to build dungeon instance budgets (optional). */
  readonly dungeonLookDoc?: UnifiedCanvasDoc | null;
  /** ATL2-E03: restore product camera after hierarchy back/breadcrumb. */
  readonly navRestoreView?: {
    readonly centerX: number;
    readonly centerY: number;
    readonly span: number;
    readonly mode: 'ortho-topdown' | 'diorama-oblique' | 'perspective';
  } | null;
  readonly onNavViewChange?: (view: {
    readonly centerX: number;
    readonly centerY: number;
    readonly span: number;
    readonly mode: 'ortho-topdown' | 'diorama-oblique' | 'perspective';
  }) => void;
  /** ATL2-G03 — mount failure so workbench can enter webgl-fallback + switch to 2D. */
  readonly onWebglMountError?: (message: string | null) => void;
  /** Optional React content portaled cleanly inside the collapsible Werkzeuge (#inspector) drawer. */
  readonly toolsSlot?: ReactNode;
  /** Canonical UnifiedCanvasDoc driving the productive Three.js PBR Workstation (ADR-ST-11). */
  readonly doc?: UnifiedCanvasDoc | null;
  readonly activeFloorLevel?: number | null;
  readonly floors?: readonly { readonly level: number; readonly label: string }[];
  readonly onChangeActiveFloorLevel?: (level: number | null) => void;
  readonly onAddFloor?: () => void;
  readonly canUndo?: boolean;
  readonly canRedo?: boolean;
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
  readonly onCommitDoc?: (next: UnifiedCanvasDoc, recordHistory: boolean) => void;
  readonly onBeginEditBatch?: () => void;
  readonly onCommitEditBatch?: () => void;
  readonly onCancelEditBatch?: () => void;
  readonly sharedWorldCamera?: AtlasWorldCameraState | null;
  readonly onSharedWorldCameraChange?: (next: AtlasWorldCameraState) => void;
  readonly worldSceneGraph?: {
    readonly maps: readonly AtlasWorldSceneMapInput[];
    readonly sources: readonly AtlasThreeWorldMapSource[];
  } | null;
  readonly onHierarchyBack?: () => void;
  readonly forcedTopDown?: boolean;
  readonly topBarExtra?: ReactNode;
  readonly spatialContainment?: AtlasSpatialContainmentAdapter | null;
  readonly isChildDocumentEditMode?: boolean;
  readonly onRequestEditMap?: (payload: {
    readonly mapId: string;
    readonly placeId: string | null;
    readonly worldCamera: AtlasWorldCameraState | null;
    readonly focusedMapId: string | null;
  }) => void;
  readonly onReturnToWorld?: () => void;
  readonly restoreWorldFocus?: {
    readonly camera: AtlasWorldCameraState;
    readonly focusedMapId: string | null;
    readonly focusedPlaceId: string | null;
  } | null;
  readonly onRestoreWorldFocusConsumed?: () => void;
};
/** Rebrand leftover prototype copy to SagaTree product wording. */
function applySagaTreeCopy(host: HTMLElement): void {
  const eyebrow = host.querySelector('.side .eyebrow');
  if (eyebrow && /Eldoria/i.test(eyebrow.textContent ?? '')) {
    eyebrow.textContent = 'Zoom-Stufen';
  }
  const crumbRoot = host.querySelector('.subbar .crumb');
  if (crumbRoot) {
    crumbRoot.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE && /Eldoria/i.test(node.textContent ?? '')) {
        node.textContent = (node.textContent ?? '').replace(/Eldoria/gi, 'Welt');
      }
    });
  }
  // Hide standalone-prototype disclaimer — SagaTree chrome owns product context.
  host.querySelectorAll('.inspector .atlas-panel-body > p.small, .inspector > p.small').forEach((el) => {
    if (/Technikprototyp|Datenbankintegration|CDN/i.test(el.textContent ?? '')) {
      el.setAttribute('hidden', '');
    }
  });
  const saveState = host.querySelector('#saveState');
  if (saveState && /Lokal gespeichert/i.test(saveState.textContent ?? '')) {
    saveState.textContent = 'Atlas bereit';
  }
}

type PanelFoldKey = 'layers' | 'tools';

/** Inline icons for panel folds (no extra deps; stroke matches currentColor). */
const PANEL_FOLD_ICONS: Record<PanelFoldKey, string> = {
  layers:
    '<svg class="atlas-panel-fold-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/></svg>',
  tools:
    '<svg class="atlas-panel-fold-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>',
};

/** True when the WebGL buffer is large enough to show land (not the parked 260×240 stub). */
function isSurfaceSized(atlasRoot: Element): boolean {
  const canvas = atlasRoot.querySelector<HTMLCanvasElement>('canvas:not(.hidden)');
  if (!canvas) return false;
  const clientW = canvas.clientWidth;
  const clientH = canvas.clientHeight;
  if (clientW < 200 || clientH < 160) return false;
  // Buffer must track the visible stage — keep-alive park used to leave 260×240.
  return canvas.width >= Math.min(400, clientW * 0.5) && canvas.height >= Math.min(300, clientH * 0.5);
}

/**
 * Hide chrome until the map surface is actually presentable, then fade chips in.
 * Re-arms on keep-alive resume (IntersectionObserver) so UI never leads a tiny/blank canvas.
 */
function installMapFirstReveal(atlasRoot: HTMLElement): () => void {
  let settleTimer = 0;
  let raf = 0;
  let armed = false;

  const clearChrome = () => {
    armed = false;
    window.clearTimeout(settleTimer);
    window.cancelAnimationFrame(raf);
    atlasRoot.removeAttribute('data-atlas-chrome-ready');
    atlasRoot.removeAttribute('data-atlas-surface-ready');
  };

  const finishReveal = () => {
    atlasRoot.removeAttribute('data-atlas-boot');
    atlasRoot.setAttribute('data-atlas-surface-ready', 'true');
    settleTimer = window.setTimeout(() => {
      atlasRoot.setAttribute('data-atlas-chrome-ready', 'true');
    }, 60);
  };

  const armReveal = () => {
    if (armed) return;
    armed = true;
    window.clearTimeout(settleTimer);
    window.cancelAnimationFrame(raf);
    atlasRoot.removeAttribute('data-atlas-chrome-ready');
    atlasRoot.removeAttribute('data-atlas-surface-ready');
    // Nudge layout/resize observers after keep-alive resume.
    window.dispatchEvent(new Event('resize'));
    const poll = () => {
      if (!atlasRoot.isConnected) return;
      if (atlasRoot.hasAttribute('data-atlas-ready') && isSurfaceSized(atlasRoot)) {
        // Two paints after sized buffer so land presents before chrome.
        raf = window.requestAnimationFrame(() => {
          raf = window.requestAnimationFrame(finishReveal);
        });
        return;
      }
      raf = window.requestAnimationFrame(poll);
    };
    raf = window.requestAnimationFrame(poll);
  };

  // Initial mount.
  armReveal();

  // Keep-alive park/resume is driven by data-atlas-keepalive-host on an ancestor
  // (opacity:0 park still "intersects", so IntersectionObserver is the wrong signal).
  const parkHost = atlasRoot.closest('[data-atlas-keepalive-host]');
  const onParkAttr = () => {
    const state = parkHost?.getAttribute('data-atlas-keepalive-host');
    if (state === 'parked') {
      clearChrome();
      return;
    }
    if (state === 'active') {
      armed = false;
      armReveal();
    }
  };
  const mo =
    parkHost && typeof MutationObserver !== 'undefined'
      ? new MutationObserver(onParkAttr)
      : null;
  mo?.observe(parkHost, { attributes: true, attributeFilter: ['data-atlas-keepalive-host'] });

  return () => {
    mo?.disconnect();
    window.clearTimeout(settleTimer);
    window.cancelAnimationFrame(raf);
  };
}

/** Layers / Tools fold controls — collapse each aside upward to a slim toggle. */
function installCollapsiblePanels(host: HTMLElement): {
  readonly dispose: () => void;
  readonly toolsSlotEl: HTMLElement | null;
} {
  const atlasRoot = host.querySelector('#atlas3d');
  const cleanups: Array<() => void> = [];
  // Boot: collapsed before first paint — no open→close transition flash.
  atlasRoot?.setAttribute('data-atlas-boot', 'true');

  const wire = (
    panel: HTMLElement | null,
    label: string,
    key: PanelFoldKey,
  ): void => {
    if (!panel || panel.querySelector(`[data-atlas-panel-fold="${key}"]`)) return;

    // Collapse before children re-enter the tree so first paint is map-only.
    panel.setAttribute('data-collapsed', 'true');
    atlasRoot?.setAttribute(`data-${key}-collapsed`, 'true');

    const body = document.createElement('div');
    body.className = 'atlas-panel-body';
    body.dataset.atlasPanelBody = key;
    body.id = `atlas-panel-body-${key}`;
    const inner = document.createElement('div');
    inner.className = 'atlas-panel-body-inner';
    while (panel.firstChild) {
      inner.appendChild(panel.firstChild);
    }
    body.appendChild(inner);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'atlas-panel-fold';
    btn.dataset.atlasPanelFold = key;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', `atlas-panel-body-${key}`);
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `<span class="atlas-panel-fold-main">${PANEL_FOLD_ICONS[key]}<span class="atlas-panel-fold-label">${label}</span></span><span class="atlas-panel-fold-chevron" aria-hidden="true">▾</span>`;

    panel.appendChild(btn);
    panel.appendChild(body);

    const onToggle = () => {
      const next = panel.getAttribute('data-collapsed') !== 'true';
      panel.setAttribute('data-collapsed', next ? 'true' : 'false');
      btn.setAttribute('aria-expanded', next ? 'false' : 'true');
      atlasRoot?.setAttribute(`data-${key}-collapsed`, next ? 'true' : 'false');
    };
    btn.addEventListener('click', onToggle);
    cleanups.push(() => btn.removeEventListener('click', onToggle));
  };

  wire(host.querySelector('#side'), 'Ebenen', 'layers');
  wire(host.querySelector('#inspector'), 'Werkzeuge', 'tools');

  // Move tools into Werkzeuge BEFORE revealing panels (never flash stage tool rail).
  const actionTools = host.querySelector('#tools');
  const toolsInner = host.querySelector<HTMLElement>(
    '[data-atlas-panel-body="tools"] .atlas-panel-body-inner',
  );
  if (actionTools && toolsInner) {
    const kartEyebrow = Array.from(toolsInner.querySelectorAll('.eyebrow')).find((el) =>
      /Kartenwerkzeuge/i.test(el.textContent ?? ''),
    );
    if (kartEyebrow) {
      kartEyebrow.insertAdjacentElement('afterend', actionTools);
    } else {
      toolsInner.insertBefore(actionTools, toolsInner.firstChild);
    }
    actionTools.classList.add('atlas-tools-in-panel');
    actionTools.classList.remove('atlas-tools-on-canvas');
  }

  let toolsSlotEl: HTMLElement | null = null;
  if (toolsInner) {
    const slot = document.createElement('div');
    slot.className = 'atlas-tools-slot';
    slot.dataset.atlasToolsSlot = 'true';
    toolsInner.appendChild(slot);
    toolsSlotEl = slot;
  }

  atlasRoot?.setAttribute('data-panels-ready', 'true');

  if (atlasRoot instanceof HTMLElement) {
    cleanups.push(installMapFirstReveal(atlasRoot));
  }

  return {
    dispose: () => {
      for (const fn of cleanups) fn();
    },
    toolsSlotEl,
  };
}

/** Host-owned undo/redo stacks (runtime JSON snapshots), mutated in place by the runtime. */
type AtlasPrototypeHistoryStore = { undo: string[]; redo: string[] };

const MAX_HISTORY_SCOPES = 4;

/** Get or create the undo/redo store for `key`; evicts the oldest scopes beyond the cap. */
function resolveHistoryStore(
  stores: Map<string, AtlasPrototypeHistoryStore>,
  key: string,
): AtlasPrototypeHistoryStore {
  const existing = stores.get(key);
  if (existing) return existing;
  const created: AtlasPrototypeHistoryStore = { undo: [], redo: [] };
  stores.set(key, created);
  while (stores.size > MAX_HISTORY_SCOPES) {
    const oldest = stores.keys().next().value;
    if (oldest === undefined) break;
    stores.delete(oldest);
  }
  return created;
}

export function AtlasNative3dEditor(props: AtlasNative3dEditorProps) {
  const {
    className,
    mapKey = 'default',
    controlled = false,
    externalNav = null,
    activePlaceId = null,
    onNavSelect,
    onNavAdd,
    canEdit = true,
    previewLocked = false,
    mapScale = 'world',
    mapPins = null,
    metersPerUnit = null,
    graphicsPresetId = 'balanced',
    navRestoreView = null,
    onNavViewChange,
    onWebglMountError,
    toolsSlot = null,
    doc = null,
    activeFloorLevel = null,
    floors = [],
    onChangeActiveFloorLevel,
    onAddFloor,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    onCommitDoc,
    onBeginEditBatch,
    onCommitEditBatch,
    onCancelEditBatch,
    sharedWorldCamera = null,
    onSharedWorldCameraChange,
    worldSceneGraph = null,
    onHierarchyBack,
    forcedTopDown = false,
    topBarExtra = null,
    spatialContainment = null,
    isChildDocumentEditMode = false,
    onRequestEditMap,
    onReturnToWorld,
    restoreWorldFocus = null,
    onRestoreWorldFocusConsumed,
  } = props;
  const [threeFailed, setThreeFailed] = useState(false);
  const effectiveCanEdit = canEdit !== false && !previewLocked;

  // ADR-ST-11: Three.js PBR Workstation is the productive 3D engine for high/balanced;
  // lite preset or WebGL failure falls back cleanly to Custom WebGL / AtlasLite3D.
  const useThreeWorkstation = Boolean(doc) && graphicsPresetId !== 'lite' && !threeFailed;

  if (useThreeWorkstation && doc) {
    return (
      <div
        className={`flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden ${className ?? ''}`}
        data-atlas-native-3d
        data-atlas-proto-exact="true"
        data-atlas-renderer="three-js"
        data-atlas-controlled={controlled ? 'true' : undefined}
        data-atlas-product-nav={externalNav ? 'true' : undefined}
        style={{ background: '#10252f' }}
      >
        <AtlasThreeWorkstation
          doc={doc}
          activeFloorLevel={activeFloorLevel}
          floors={floors}
          onChangeActiveFloorLevel={onChangeActiveFloorLevel}
          onAddFloor={onAddFloor}
          canEdit={effectiveCanEdit}
          mapKey={mapKey}
          mapScale={mapScale}
          graphicsPresetId={graphicsPresetId}
          externalNav={externalNav}
          activePlaceId={activePlaceId}
          mapPins={mapPins ?? []}
          metersPerUnit={metersPerUnit}
          navRestoreView={navRestoreView}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={() => onUndo?.()}
          onRedo={() => onRedo?.()}
          onCommitDoc={(next, recordHistory) => onCommitDoc?.(next, recordHistory)}
          onBeginEditBatch={onBeginEditBatch}
          onCommitEditBatch={onCommitEditBatch}
          onCancelEditBatch={onCancelEditBatch}
          sharedWorldCamera={sharedWorldCamera}
          onSharedWorldCameraChange={onSharedWorldCameraChange}
          worldSceneGraph={worldSceneGraph}
          onNavSelect={onNavSelect}
          onNavAdd={onNavAdd}
          onNavViewChange={onNavViewChange}
          onHierarchyBack={onHierarchyBack}
          onWebglMountError={(msg) => {
            if (msg) setThreeFailed(true);
            onWebglMountError?.(msg);
          }}
          toolsSlot={toolsSlot}
          forcedTopDown={forcedTopDown}
          topBarExtra={topBarExtra}
          spatialContainment={spatialContainment}
          isChildDocumentEditMode={isChildDocumentEditMode}
          onRequestEditMap={onRequestEditMap}
          onReturnToWorld={onReturnToWorld}
          restoreWorldFocus={restoreWorldFocus}
          onRestoreWorldFocusConsumed={onRestoreWorldFocusConsumed}
        />
      </div>
    );
  }

  return <AtlasNative3dLegacyHost {...props} canEdit={effectiveCanEdit} />;
}

function AtlasNative3dLegacyHost({
  className,
  mapKey = 'default',
  historyKey,
  controlled = false,
  seedState = null,
  onPersist,
  externalNav = null,
  activePlaceId = null,
  onNavSelect,
  onNavRename,
  onNavAdd,
  onNavDuplicate,
  onNavArchive,
  onNavReparent,
  activeNodeKind = null,
  canEdit = true,
  previewLocked = false,
  activeFloorLevel = null,
  floors = [],
  onChangeActiveFloorLevel,
  onAddFloor,
  mapSketchStatus = null,
  mapScale = 'world',
  mapPins = null,
  graphicsPresetId = 'balanced',
  dungeonThemeKey = null,
  dungeonLookDoc = null,
  navRestoreView = null,
  onNavViewChange,
  onWebglMountError,
  toolsSlot = null,
}: AtlasNative3dEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<AtlasNativeMountHandle | null>(null);
  const persistRef = useRef(onPersist);
  persistRef.current = onPersist;
  const onNavViewChangeRef = useRef(onNavViewChange);
  onNavViewChangeRef.current = onNavViewChange;
  const onWebglMountErrorRef = useRef(onWebglMountError);
  onWebglMountErrorRef.current = onWebglMountError;
  const navRestoreViewRef = useRef(navRestoreView);
  navRestoreViewRef.current = navRestoreView;
  const navSelectRef = useRef(onNavSelect);
  navSelectRef.current = onNavSelect;
  const navRenameRef = useRef(onNavRename);
  navRenameRef.current = onNavRename;
  const navAddRef = useRef(onNavAdd);
  navAddRef.current = onNavAdd;
  const navDuplicateRef = useRef(onNavDuplicate);
  navDuplicateRef.current = onNavDuplicate;
  const navArchiveRef = useRef(onNavArchive);
  navArchiveRef.current = onNavArchive;
  const navReparentRef = useRef(onNavReparent);
  navReparentRef.current = onNavReparent;
  const externalNavRef = useRef(externalNav);
  externalNavRef.current = externalNav;
  const activePlaceIdRef = useRef(activePlaceId);
  activePlaceIdRef.current = activePlaceId;
  const activeNodeKindRef = useRef(activeNodeKind);
  activeNodeKindRef.current = activeNodeKind;
  const effectiveCanEdit = canEdit !== false && !previewLocked;
  const canEditRef = useRef(effectiveCanEdit);
  canEditRef.current = effectiveCanEdit;
  const mapSketchStatusRef = useRef(mapSketchStatus);
  mapSketchStatusRef.current = mapSketchStatus;
  const mapScaleRef = useRef(mapScale);
  mapScaleRef.current = mapScale;
  const mapPinsRef = useRef(mapPins);
  mapPinsRef.current = mapPins;
  const mapKeyRef = useRef(mapKey);
  const seedRef = useRef(seedState);
  if (mapKeyRef.current !== mapKey) {
    mapKeyRef.current = mapKey;
    seedRef.current = seedState;
  }
  /*
   * G05 Undo/Redo: host-owned stacks per history key survive runtime remounts of the same
   * map. Keys are kept (bounded) so a forge preview (own key, never persisted) does not
   * erase the base map's history, and preview snapshots never leak into the base map.
   */
  const effectiveHistoryKey = historyKey ?? mapKey;
  const historyStoresRef = useRef(new Map<string, AtlasPrototypeHistoryStore>());
  const historyStore = resolveHistoryStore(historyStoresRef.current, effectiveHistoryKey);
  const historyStoreRef = useRef(historyStore);
  historyStoreRef.current = historyStore;
  /*
   * Remount only when the dungeon look *value* changes — the doc object identity changes on
   * every edit and used to remount the runtime (wiping undo history).
   */
  const dungeonLook = useMemo(
    () => resolveAtlasNative3dDungeonLook(dungeonLookDoc, dungeonThemeKey, graphicsPresetId),
    [dungeonLookDoc, dungeonThemeKey, graphicsPresetId],
  );
  const dungeonLookKey = atlasNative3dDungeonLookKey(dungeonLook);
  const dungeonLookRef = useRef(dungeonLook);
  dungeonLookRef.current = dungeonLook;
  const [error, setError] = useState<string | null>(null);
  const [toolsSlotEl, setToolsSlotEl] = useState<HTMLElement | null>(null);

  // Layout effect: mount + collapse panels before the browser paints (no open→close flash).
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    host.setAttribute('data-atlas-boot', 'true');
    if (controlled) {
      host.setAttribute('data-atlas-controlled', 'true');
    } else {
      host.removeAttribute('data-atlas-controlled');
    }
    let mount: AtlasNativeMountHandle | null = null;
    let disposePanels: (() => void) | null = null;
    let copyTimer = 0;
    let sampleTimer = 0;
    try {
      const restore = navRestoreViewRef.current;
      const seeded =
        restore && seedRef.current
          ? {
            ...seedRef.current,
            camera: {
              mode: restore.mode,
              x: restore.centerX,
              z: restore.centerY,
              span: restore.span,
              yawRad: 0,
              pitchRad:
                restore.mode === 'ortho-topdown'
                  ? Math.PI / 2
                  : restore.mode === 'diorama-oblique'
                    ? 1.05
                    : 0.95,
            },
          }
          : restore
            ? {
              props: [],
              strokes: [],
              walls: [],
              layers: {},
              camera: {
                mode: restore.mode,
                x: restore.centerX,
                z: restore.centerY,
                span: restore.span,
                yawRad: 0,
                pitchRad:
                  restore.mode === 'ortho-topdown'
                    ? Math.PI / 2
                    : restore.mode === 'diorama-oblique'
                      ? 1.05
                      : 0.95,
              },
            }
            : (seedRef.current ?? null);
      mount = mountAtlasPrototype3d(host, {
        controlled,
        historyStore: historyStoreRef.current,
        seedState: seeded,
        onPersist: controlled
          ? (state) => {
            const next = state as WebglRuntimeState;
            persistRef.current?.(next);
            const cam = mountRef.current?.getNavCamera?.();
            if (cam && onNavViewChangeRef.current) {
              const mode =
                cam.mode === 'diorama-oblique' || cam.mode === 'perspective'
                  ? cam.mode
                  : 'ortho-topdown';
              onNavViewChangeRef.current({
                centerX: cam.x,
                centerY: cam.z,
                span: cam.span,
                mode,
              });
            }
          }
          : undefined,
        externalNav: externalNavRef.current ?? null,
        activePlaceId: activePlaceIdRef.current ?? null,
        onNavSelect: (payload) => {
          navSelectRef.current?.(payload);
        },
        onNavRename: (payload) => {
          navRenameRef.current?.(payload);
        },
        onNavAdd: (payload) => {
          navAddRef.current?.(payload);
        },
        onNavDuplicate: (payload) => {
          navDuplicateRef.current?.(payload);
        },
        onNavArchive: (payload) => {
          navArchiveRef.current?.(payload);
        },
        onNavReparent: (payload) => {
          navReparentRef.current?.(payload);
        },
        toolChrome: [...webglToolChromeForKind(activeNodeKindRef.current ?? null)],
        canEdit: canEditRef.current !== false,
        mapSketchStatus: mapSketchStatusRef.current ?? null,
        mapScale: mapScaleRef.current,
        mapPins: mapPinsRef.current ? [...mapPinsRef.current] : null,
        graphicsPreset: resolveAtlasGraphicsPreset(graphicsPresetId),
        /* ATL2-D06 — daylight / fog / detail tied to the same graphics preset. */
        dioramaLight: resolveAtlasDioramaLightProfile(graphicsPresetId),
        /* ATL2-F04 — dungeon theme look (Custom WebGL only; no Three.js). */
        dungeonLook: dungeonLookRef.current,
      });
      mountRef.current = mount;
      const panels = installCollapsiblePanels(host);
      disposePanels = panels.dispose;
      setToolsSlotEl(panels.toolsSlotEl);
      applySagaTreeCopy(host);
      // Nav is rendered async after mount — rebrand once levels paint.
      copyTimer = window.setTimeout(() => applySagaTreeCopy(host), 0);
      if (restore) {
        mount.applyNavCamera?.(
          {
            mode: restore.mode,
            x: restore.centerX,
            z: restore.centerY,
            span: restore.span,
          },
          { animate: false, draw: true },
        );
      }
      // Sample live 3D camera for hierarchy snapshots (Codex P1).
      sampleTimer = window.setInterval(() => {
        const cam = mountRef.current?.getNavCamera?.();
        if (!cam || !onNavViewChangeRef.current) return;
        const mode =
          cam.mode === 'diorama-oblique' || cam.mode === 'perspective'
            ? cam.mode
            : 'ortho-topdown';
        onNavViewChangeRef.current({
          centerX: cam.x,
          centerY: cam.z,
          span: cam.span,
          mode,
        });
      }, 500);
      setError(null);
      onWebglMountErrorRef.current?.(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '3D-Atlas konnte nicht gestartet werden.';
      setError(message);
      onWebglMountErrorRef.current?.(message);
    }
    return () => {
      window.clearTimeout(copyTimer);
      window.clearInterval(sampleTimer);
      const cam = mountRef.current?.getNavCamera?.();
      if (cam && onNavViewChangeRef.current) {
        const mode =
          cam.mode === 'diorama-oblique' || cam.mode === 'perspective'
            ? cam.mode
            : 'ortho-topdown';
        onNavViewChangeRef.current({
          centerX: cam.x,
          centerY: cam.z,
          span: cam.span,
          mode,
        });
      }
      mountRef.current = null;
      setToolsSlotEl(null);
      try {
        disposePanels?.();
      } catch {
        /* ignore */
      }
      try {
        mount?.dispose();
      } catch {
        /* ignore */
      }
      host.replaceChildren();
      host.removeAttribute('data-atlas-boot');
      host.removeAttribute('data-atlas-controlled');
    };
  }, [mapKey, controlled, graphicsPresetId, dungeonLookKey]);

  // Push tree / selection updates without remounting WebGL.
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.updateExternalNav(externalNav ?? null);
  }, [externalNav]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setActiveNavPlaceId(activePlaceId ?? null);
  }, [activePlaceId]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setToolChrome([...webglToolChromeForKind(activeNodeKind ?? null)]);
  }, [activeNodeKind]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setCanEdit(effectiveCanEdit);
  }, [effectiveCanEdit]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setMapSketchStatus(mapSketchStatus ?? null);
  }, [mapSketchStatus]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setMapScale(mapScale);
  }, [mapScale]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    mount.setMapPins(mapPins ?? null);
  }, [mapPins]);

  const maxFloorLevel =
    floors && floors.length > 0 ? Math.max(...floors.map((fl) => fl.level)) : 0;
  const showLegacyFloorSwitcher =
    Boolean(onChangeActiveFloorLevel) &&
    (mapScale === 'interior' || (floors && floors.length > 1));

  return (
    <div
      className={`flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden ${className ?? ''}`}
      data-atlas-native-3d
      data-atlas-proto-exact="true"
      data-atlas-controlled={controlled ? 'true' : undefined}
      data-atlas-product-nav={externalNav ? 'true' : undefined}
      style={{ background: '#123e4a' }}
    >
      {error ? (
        <p
          className="m-3 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <div ref={hostRef} className="min-h-0 min-w-0 flex-1" data-atlas-native-3d-host />
      {toolsSlotEl && (showLegacyFloorSwitcher || toolsSlot)
        ? createPortal(
            <>
              {showLegacyFloorSwitcher ? (
                <div
                  className="mb-3 space-y-2 border-b border-border/80 pb-3"
                  data-atlas-floor-switcher
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">Stockwerk</span>
                    {onAddFloor && effectiveCanEdit ? (
                      <button
                        type="button"
                        data-atlas-floor-add
                        disabled={maxFloorLevel >= MAX_BUILDING_FLOOR_LEVEL}
                        className="min-h-11 rounded border border-border px-2.5 text-xs font-medium hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                        onClick={onAddFloor}
                      >
                        + Stockwerk
                      </button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      data-atlas-floor-btn="all"
                      aria-pressed={activeFloorLevel === null}
                      className={`min-h-11 rounded border px-2.5 text-xs font-semibold transition-colors ${activeFloorLevel === null
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:border-accent hover:text-accent'
                        }`}
                      onClick={() => onChangeActiveFloorLevel?.(null)}
                    >
                      Alle
                    </button>
                    {(floors ?? []).map((fl) => (
                      <button
                        key={fl.level}
                        type="button"
                        data-atlas-floor-btn={String(fl.level)}
                        aria-pressed={activeFloorLevel === fl.level}
                        className={`min-h-11 rounded border px-2.5 text-xs font-semibold transition-colors ${activeFloorLevel === fl.level
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border text-muted-foreground hover:border-accent hover:text-accent'
                          }`}
                        onClick={() => onChangeActiveFloorLevel?.(fl.level)}
                      >
                        {fl.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {toolsSlot}
            </>,
            toolsSlotEl,
          )
        : null}
    </div>
  );
}
