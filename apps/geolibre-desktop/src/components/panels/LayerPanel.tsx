import { ContentsContextMenu, useContentsContextMenu } from "./layer-panel/ContentsContextMenu";
import { useTouchUi } from "../../hooks/useTouchUi";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";
import {
  BLANK_BASEMAP,
  DEFAULT_BASEMAP,
  getPlanetaryBasemapById,
  getPlanetaryBasemapByStyleUrl,
  PLANET_SWITCHER_OPTIONS,
  normalizeArcgisWkid,
  useAppStore,
  layerGroupDepth,
  layerGroupMoveability,
  layerGroupSortability,
  layerPanelGroupHeaders,
  readNamedMapViews,
} from "@geolibre/core";
import type { EllipsoidId, GeoLibreLayer, LayerGroup } from "@geolibre/core";
import { BASEMAP_CONTROL_PLUGIN_ID } from "@geolibre/plugins/plugin-ids";
import {
  getTemporalLayersVersion,
  subscribeTemporalLayers,
} from "@geolibre/plugins/temporal-layers";
import { arcgisSceneMode, rendererCapabilities, type MapEngine } from "@geolibre/map";
import { getIsMobileViewport } from "../../hooks/useIsMobileViewport";
import { useSideSheet } from "../../hooks/useSideSheet";
import type { ThemeMode } from "../../hooks/useThemeMode";
import { usePluginRegistry } from "../../hooks/usePlugins";
import { useDesktopSettingsStore } from "../../hooks/useDesktopSettings";
import { useLayoutOptions } from "../../hooks/useLayoutOptions";
import { entryMenuOffered } from "../../lib/deployment-gates";
import { isMobile } from "../../lib/is-mobile";
import { masHidesDataSource } from "../../lib/mas-build";
import {
  activeInterfaceProfile,
  isDataSourceVisible,
  isMenuVisible,
  isPluginVisible,
} from "../../lib/ui-profile";
import { Button, DropdownMenuItem, ScrollArea, Separator } from "@geolibre/ui";
import { Database, Filter, Layers, Map as MapIcon, Magnet, MousePointer2, PanelLeftOpen, Pencil, Search, Tags, X } from "lucide-react";
import { ContentsAlternateView, type ContentsView } from "./layer-panel/ContentsAlternateView";
import { filterContents, type ContentsMode } from "./layer-panel/contents-filter";
import { PasteStyleDialog } from "./PasteStyleDialog";
import { participantCanEditLayer } from "../../lib/collab-protocol";
import type { CollaborationApi } from "../../hooks/useCollaboration";
import { BasemapPickerDialog } from "./BasemapPickerDialog";
import { LayerPanelPlaceSearch } from "./LayerPanelPlaceSearch";
import { useMapCapabilities } from "../../hooks/useMapCapabilities";
import {
  ADD_DATA_DIALOG_SOURCES,
  BACKGROUND_SELECTION_ID,
  emptyLayersHintKey,
} from "./layer-panel/layer-panel-utils";
import { BackgroundAppearanceDialog, BackgroundLayerRow } from "./layer-panel/BackgroundLayerRow";
import { BindTimeSliderDialog } from "./layer-panel/BindTimeSliderDialog";
import type { LayerActionsMenuShared } from "./layer-panel/LayerActionsMenu";
import { LayerGroupHeader } from "./layer-panel/LayerGroupHeader";
import { LayerHoverControls } from "./layer-panel/LayerHoverControls";
import { LayerMetadataDialog, useLayerMetadataDialog } from "./layer-panel/LayerMetadataDialog";
import { LayerPanelHeader } from "./layer-panel/LayerPanelHeader";
import { LayerRow } from "./layer-panel/LayerRow";
import { useCompactLayerList } from "./layer-panel/useCompactLayerList";
import {
  RefreshSettingsDialog,
  useRefreshSettingsDialog,
} from "./layer-panel/RefreshSettingsDialog";
import { RemoveLayerDialog } from "./layer-panel/RemoveLayerDialog";
import { useLayerActions } from "./layer-panel/useLayerActions";
import { useLayerDragAndDrop } from "./layer-panel/useLayerDragAndDrop";
import type { LayerRefresh } from "./layer-panel/useLayerRefresh";
import { useLayerRename } from "./layer-panel/useLayerRename";
import { useLayerSelection } from "./layer-panel/useLayerSelection";
import { useTimeSliderBinding } from "./layer-panel/useTimeSliderBinding";
import { setLayersPanelCollapsed } from "../../lib/layer-panel-collapse";

interface LayerPanelProps {
  themeMode: ThemeMode;
  mapControllerRef: RefObject<MapEngine | null>;
  refresh: LayerRefresh;
  collaborationApi?: CollaborationApi;
  onResizeStart: (event: ReactPointerEvent<HTMLDivElement>) => void;
  /** Id of the layer currently in a geometry-edit session, or null. */
  geometryEditLayerId: string | null;
  /** Toggle in-place geometry editing for a layer (toggling off saves). */
  onToggleGeometryEdit: (layerId: string) => void;
  /** Discard the active geometry-edit session without saving. */
  onCancelGeometryEdit: () => void;
  /** Materialize a DuckDB query layer into an editable GeoJSON layer. */
  onMaterializeDuckDBLayer: (layer: GeoLibreLayer) => void;
  /** Open the floating Add Raster Layer panel for advanced raster styling. */
  onOpenRasterStylePanel: () => void;
  /**
   * Select the target layer and expand the built-in Style panel. Left undefined
   * when that panel is hidden (Settings → "Show Style panel"), which also hides
   * the menu item — the panel is not mounted then, so the request would be
   * dropped rather than queued.
   */
  onOpenStylePanel?: () => void;
  /**
   * Open the floating Extract Subset panel for a COG/WMS/XYZ layer, letting the
   * user draw a bounding box and export a clipped GeoTIFF.
   */
  onOpenRasterSubset: (layer: GeoLibreLayer) => void;
  /**
   * When this flips to `true` the panel collapses to its thin rail (it is not
   * unmounted). Used to clear room for a story map presentation; the user can
   * still expand it again, and the prior state is restored when it flips off.
   */
  autoCollapse?: boolean;
  /** Requests to expand the standalone Contents pane from the View ribbon. */
  openRequest?: number;
  /**
   * Controlled collapse state for the shared left-sidebar (`replace-layers`)
   * mode. When defined, the panel's own collapse state is ignored and the parent
   * fully owns expand/collapse (the buttons call {@link onCollapsedChange} and
   * `autoCollapse` no longer applies). Mirrors StylePanel. Leave undefined for
   * the standalone panel.
   */
  collapsed?: boolean;
  /** Notify the parent of a collapse/expand request in controlled mode. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * In the shared left-sidebar mode, suppress the panel's own collapsed rail:
   * when collapsed the panel renders nothing because a single shared rail (owned
   * by the host) lists the Layers entry instead of two adjacent rails.
   */
  hideOwnRail?: boolean;
}

export function LayerPanel({
  themeMode,
  mapControllerRef,
  refresh,
  collaborationApi,
  onResizeStart,
  geometryEditLayerId,
  onToggleGeometryEdit,
  onCancelGeometryEdit,
  onMaterializeDuckDBLayer,
  onOpenRasterStylePanel,
  onOpenStylePanel,
  onOpenRasterSubset,
  autoCollapse = false,
  openRequest = 0,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  hideOwnRail = false,
}: LayerPanelProps) {
  const { i18n, t } = useTranslation();
  const isBeginnerProfile = useDesktopSettingsStore(
    (s) => activeInterfaceProfile(s.desktopSettings.uiProfile) === "beginner",
  );
  const uiProfile = useDesktopSettingsStore((s) => s.desktopSettings.uiProfile);
  // The empty-panel hint names the Add data and Plugins menus, so it follows
  // the same gate TopToolbar applies before rendering them.
  const deploymentCapabilities = useAppStore((s) => s.deploymentCapabilities);
  const { viewer } = useLayoutOptions();
  const emptyHintKey = emptyLayersHintKey({
    beginner: isBeginnerProfile,
    canAddData: entryMenuOffered("addData", {
      viewer,
      capabilities: deploymentCapabilities,
      menuVisible: isMenuVisible(uiProfile, "addData"),
    }),
    // The hint names Plugins → Basemaps, so the profile must also list that plugin.
    canAddBasemaps:
      entryMenuOffered("plugins", {
        viewer,
        capabilities: deploymentCapabilities,
        menuVisible: isMenuVisible(uiProfile, "plugins"),
      }) && isPluginVisible(uiProfile, BASEMAP_CONTROL_PLUGIN_ID),
  });

  const [compactLayerList, setCompactLayerList] = useCompactLayerList();
  // Same visibility rules the Add Data menu applies (profile, Mac App Store,
  // and the mobile-only database rule); the user agent is stable for the
  // session, so evaluate it once.
  const mobile = useMemo(() => isMobile(), []);
  // PMTiles, raster and Zarr are added through their own panels where those
  // can mount, so the Add Data group lists their forms only where they cannot.
  const controlLayerPanels = useAppStore(
    (s) => rendererCapabilities(s.primaryRenderer).controlLayerPanels,
  );
  const addDataGroupSources = useMemo(
    () =>
      ADD_DATA_DIALOG_SOURCES.filter(
        (entry) =>
          isDataSourceVisible(uiProfile, entry.id) &&
          (!["pmtiles", "raster", "zarr"].includes(entry.id) || !controlLayerPanels) &&
          !((entry.id === "postgres" || entry.id === "mssql") && mobile) &&
          !masHidesDataSource(entry.id),
      ),
    [uiProfile, mobile, controlLayerPanels],
  );
  const layers = useAppStore((s) => s.layers);
  const layerGroups = useAppStore((s) => s.layerGroups);
  // The 3D globe draws a subset of the layer kinds MapLibre does, so rows it
  // cannot render are flagged while it owns the primary map area (#2217).
  // eslint-disable-next-line local/no-renderer-kind-checks -- selects the engine's layer support table
  const cesiumPrimary = useAppStore((s) => s.primaryRenderer === "cesium");
  // Likewise the Mapbox engine only compiles native Mapbox sources, so a layer
  // it rejects (a MapLibre custom protocol, deck.gl, COG, ...) is flagged here
  // rather than only reported by the map's error banner once it is visible.
  // eslint-disable-next-line local/no-renderer-kind-checks -- selects the engine's layer support table
  const mapboxPrimary = useAppStore((s) => s.primaryRenderer === "mapbox");
  const arcgisScene = useAppStore(
    (s) =>
      arcgisSceneMode(
        s.preferences.map.projection,
        s.preferences.map.terrainEnabled,
        normalizeArcgisWkid(s.preferences.map.arcgisWkid) !== undefined,
      ) !== "2d",
  );
  // Same for the ArcGIS view's support table.
  // eslint-disable-next-line local/no-renderer-kind-checks -- selects the engine's layer support table
  const arcgisPrimary = useAppStore((s) => s.primaryRenderer === "arcgis");
  // The subset panel draws its extract box on the map surface, so it needs an
  // engine the user can draw on — not merely "not the globe".
  const capabilities = useMapCapabilities(mapControllerRef);
  const setLayerGroupVisibility = useAppStore((s) => s.setLayerGroupVisibility);
  const selectedLayerId = useAppStore((s) => s.selectedLayerId);
  const selectLayer = useAppStore((s) => s.selectLayer);
  const selectedFeatureCount = useAppStore((s) => s.selectedFeatureIds.length);
  // Select by Location needs a second layer to compare against (see EditMenu).
  const hasTwoSelectableLayers = useAppStore(
    (s) => s.layers.filter((layer) => (layer.geojson?.features?.length ?? 0) > 0).length >= 2,
  );
  const identifyLayerId = useAppStore((s) => s.identifyLayerId);
  const basemapVisible = useAppStore((s) => s.basemapVisible);
  const setBasemapVisible = useAppStore((s) => s.setBasemapVisible);
  const applyPlanetaryBasemap = useAppStore((s) => s.applyPlanetaryBasemap);
  const restoreEarthBasemap = useAppStore((s) => s.restoreEarthBasemap);
  const basemapStyleUrl = useAppStore((s) =>
    // eslint-disable-next-line local/no-renderer-kind-checks -- Mapbox keeps its own persisted style URL
    s.primaryRenderer === "mapbox"
      ? (s.preferences.map.mapboxStyleUrl ?? s.basemapStyleUrl)
      : s.basemapStyleUrl,
  );
  // The body the switcher reflects, derived from the active *basemap* — not the
  // ellipsoid, which Settings lets diverge from the basemap (e.g. Mars scale
  // under an Earth style). Any planetary basemap resolves to its body: the
  // Moon/Mars mosaics (from this switcher or the full picker) and Earth's own
  // imagery. A normal Earth basemap (e.g. Liberty) resolves to nothing, so
  // nothing is selected until a planetary basemap is applied.
  const selectedPlanet = getPlanetaryBasemapByStyleUrl(basemapStyleUrl)?.ellipsoidId;
  // The Earth basemap to fall back to when a planet is deselected — the last one
  // active while no planet was selected (e.g. Liberty). Tracked in a ref so it
  // survives the planet round-trip. Starts undefined (not seeded from the mount
  // value, which could be a planetary basemap if the panel mounted while off
  // Earth) and is only ever set to a genuine Earth basemap by the guard below,
  // so a deselect never restores a planetary sentinel.
  const previousEarthBasemap = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!selectedPlanet) previousEarthBasemap.current = basemapStyleUrl;
  }, [selectedPlanet, basemapStyleUrl]);
  const setLayerVisibility = useAppStore((s) => s.setLayerVisibility);
  const copiedLayerStyle = useAppStore((s) => s.copiedLayerStyle);
  const updateLayer = useAppStore((s) => s.updateLayer);
  const collaboration = useAppStore((s) => s.collaboration);
  const selfParticipant = useMemo(() => {
    if (!collaboration.isActive || !collaboration.clientId) return null;
    return collaboration.participants.find((p) => p.clientId === collaboration.clientId) ?? null;
  }, [collaboration.isActive, collaboration.clientId, collaboration.participants]);

  const canEditLayer = useCallback(
    (layerId: string): boolean => {
      if (!collaboration.isActive) return true;
      if (collaborationApi?.canEditLayer) return collaborationApi.canEditLayer(layerId);
      if (!selfParticipant) {
        if (collaboration.role === "host") return true;
        return (
          collaboration.mode === "co-edit" &&
          !(collaboration.lockedLayerIds ?? []).includes(layerId)
        );
      }
      return participantCanEditLayer(
        selfParticipant,
        collaboration.mode,
        layerId,
        collaboration.lockedLayerIds ?? [],
      );
    },
    [
      collaboration.isActive,
      collaboration.role,
      collaboration.mode,
      collaboration.lockedLayerIds,
      selfParticipant,
      collaborationApi,
    ],
  );

  const [basemapPickerOpen, setBasemapPickerOpen] = useState(false);
  const [backgroundAppearanceOpen, setBackgroundAppearanceOpen] = useState(false);
  const metadata = useLayerMetadataDialog();
  const [layerPendingRemoval, setLayerPendingRemoval] = useState<GeoLibreLayer | null>(null);
  // The layer a pasted style is destined for, or null when the box is closed. Keyed by id
  // rather than a boolean so text pasted for one layer can never land on another.
  const [pasteStyleLayerId, setPasteStyleLayerId] = useState<string | null>(null);
  // A layer becomes temporal when its renderer finishes resolving a time axis
  // (a Zarr cube loads its `time` coordinate asynchronously), which happens
  // outside the store, so the menu subscribes to the adapter registry to offer
  // "Bind to Time Slider" as soon as one appears.
  useSyncExternalStore(subscribeTemporalLayers, getTemporalLayersVersion, getTemporalLayersVersion);
  const { isActive: isPluginActive, toggle: togglePlugin } = usePluginRegistry();
  const [internalCollapsed, setInternalCollapsed] = useState(getIsMobileViewport);
  // In the shared left-sidebar mode the parent owns collapse (controlled);
  // otherwise the panel manages it locally. `setIsCollapsed` routes to whichever
  // owner applies so every existing call site keeps working.
  const isControlled = controlledCollapsed !== undefined;
  const isCollapsed = isControlled ? controlledCollapsed : internalCollapsed;

  const setIsCollapsed = useCallback(
    (value: boolean) => {
      if (isControlled) onCollapsedChange?.(value);
      else setInternalCollapsed(value);
    },
    [isControlled, onCollapsedChange],
  );
  // Collapse to the rail when `autoCollapse` flips on (a story map starts
  // presenting), and restore the prior expand/collapse state when it flips back
  // off. Both act only on the transition so the user can still toggle the panel
  // manually while `autoCollapse` stays on. `internalCollapsed` is in the deps
  // only to keep the captured value fresh; the guards make pure collapse changes
  // a no-op while `autoCollapse` is stable. Mirrors StylePanel's behavior. The
  // ref starts as null (not `autoCollapse`) so a mount with `autoCollapse`
  // already true reads as a null→true transition and still collapses. Skipped in
  // controlled mode, where the parent (shared rail) owns collapse.
  // Publish the collapse state for Export as HTML (see layer-panel-collapse).
  useEffect(() => {
    setLayersPanelCollapsed(isCollapsed);
    return () => setLayersPanelCollapsed(false);
  }, [isCollapsed]);
  // On a narrow viewport, fold back to the rail when Style opens after us.
  useSideSheet("layers", isCollapsed, setIsCollapsed);
  const prevAutoCollapse = useRef<boolean | null>(null);
  const collapsedBeforeAuto = useRef(internalCollapsed);
  useEffect(() => {
    if (isControlled) return;
    const wasAuto = prevAutoCollapse.current;
    prevAutoCollapse.current = autoCollapse;
    if (autoCollapse && !wasAuto) {
      collapsedBeforeAuto.current = internalCollapsed;
      setInternalCollapsed(true);
    } else if (!autoCollapse && wasAuto) {
      setInternalCollapsed(collapsedBeforeAuto.current);
    }
  }, [autoCollapse, internalCollapsed, isControlled]);
  const visibleLayers = useMemo(() => [...layers].reverse(), [layers]);
  const [layerSearch, setLayerSearch] = useState("");
  const searchTerm = layerSearch.trim().toLocaleLowerCase();
  const lastOpenRequest = useRef(openRequest);
  useEffect(() => {
    if (lastOpenRequest.current === openRequest) return;
    lastOpenRequest.current = openRequest;
    setIsCollapsed(false);
  }, [openRequest, setIsCollapsed]);
  const [contentsMode, setContentsMode] = useState<ContentsMode>("drawing");
  const [contentsView, setContentsView] = useState<ContentsView>("drawing");
  const [filterOpen, setFilterOpen] = useState(false);
  const primaryMapLabel = useAppStore((s) => s.primaryMapLabel);
  const projectMetadata = useAppStore((s) => s.metadata);
  const activeMapName = useMemo(() => {
    const collection = readNamedMapViews(projectMetadata);
    return collection.documents.find((doc) => doc.id === collection.activeId)?.name;
  }, [projectMetadata]);
  const filtering = Boolean(searchTerm) || contentsMode !== "drawing";
  const { layerIds: matchingLayerIds, groupIds: matchingGroupIds } = useMemo(
    () => filterContents(layers, layerGroups, searchTerm, contentsMode),
    [layers, layerGroups, searchTerm, contentsMode],
  );
  const selectionLayers = useMemo(() => {
    if (filtering) return visibleLayers.filter((layer) => matchingLayerIds.has(layer.id));
    if (contentsView !== "drawing") return visibleLayers;
    const groups = new Map(layerGroups.map((group) => [group.id, group]));
    return visibleLayers.filter((layer) => {
      const seen = new Set<string>();
      let id = layer.groupId;
      while (id && !seen.has(id)) {
        seen.add(id);
        const group = groups.get(id);
        if (group?.collapsed) return false;
        id = group?.parentId;
      }
      return true;
    });
  }, [filtering, visibleLayers, matchingLayerIds, contentsView, layerGroups]);
  const selection = useLayerSelection({ layers, visibleLayers: selectionLayers, selectedLayerId, selectLayer });
  // Delete opens the removal prompt for the selected layer. Bound to the
  // expanded panel (not the document) so the key only acts while focus is in
  // the layer list, never on the map, the attribute table or other panels.
  // React keydowns bubble through portals, so menus and dialogs opened from
  // the panel are excluded alongside text fields.
  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (
      event.key !== "Delete" ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.closest(
        '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="combobox"], input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]',
      )
    ) {
      return;
    }
    const layer = layers.find((candidate) => candidate.id === selectedLayerId);
    if (!layer || !canEditLayer(layer.id)) return;
    event.preventDefault();
    setLayerPendingRemoval(layer);
  };
  const drag = useLayerDragAndDrop({
    layers,
    visibleLayers,
    selectedLayerIds: selection.selectedLayerIds,
    selectedMoveIds: (id) => selection.selectedMoveIds(id).filter(canEditLayer),
    selectOnlyLayer: selection.selectOnlyLayer,
  });
  const rename = useLayerRename(layers, layerGroups);
  const [selectedTreeNode, setSelectedTreeNode] = useState<string | null>(null);
  const selectTreeNode = (id: string) => {
    setSelectedTreeNode(id);
    selectLayer(null);
  };
  const rootMenu = useContentsContextMenu(() => selectTreeNode("root"));
  const { touchUi } = useTouchUi();
  const createGroup = () => {
    setLayerSearch("");
    setContentsMode("drawing");
    rename.handleCreateGroup();
  };
  const actions = useLayerActions({
    mapControllerRef,
    canEditLayer,
    setRefreshStatuses: refresh.setRefreshStatuses,
    clearRefreshStatusTimer: refresh.clearRefreshStatusTimer,
    scheduleStatusClear: refresh.scheduleStatusClear,
    markMssqlRefreshRequired: refresh.markMssqlRefreshRequired,
    isPluginActive,
    togglePlugin,
  });
  const binding = useTimeSliderBinding({ layers, mapControllerRef });
  const refreshSettings = useRefreshSettingsDialog(layers);
  // Group lookup + the top-most member of each group in display order. Members
  // are kept contiguous in `layers`, so the first occurrence walking the
  // reversed list is where the group's header is drawn inline. Memoized so they
  // are not rebuilt on renders caused by unrelated state (hover, slider drag).
  const groupById = useMemo(
    () => new Map(layerGroups.map((g) => [g.id, g] as const)),
    [layerGroups],
  );
  const groupDepth = useCallback(
    (group: LayerGroup) => layerGroupDepth(group, groupById),
    [groupById],
  );
  const hasCollapsedAncestor = useCallback(
    (group: LayerGroup) => {
      let parentId = group.parentId;
      const visited = new Set([group.id]);
      while (parentId && !visited.has(parentId)) {
        visited.add(parentId);
        const parent = groupById.get(parentId);
        if (!parent) return false;
        if (parent.collapsed) return true;
        parentId = parent.parentId;
      }
      return false;
    },
    [groupById],
  );
  const groupMoveTargets = useCallback(
    (group: LayerGroup) =>
      layerGroups.filter((candidate) => {
        if (candidate.id === group.id) return false;
        let parentId: string | undefined = candidate.parentId;
        const visited = new Set<string>();
        while (parentId && !visited.has(parentId)) {
          if (parentId === group.id) return false;
          visited.add(parentId);
          parentId = groupById.get(parentId)?.parentId;
        }
        return true;
      }),
    [groupById, layerGroups],
  );
  // Every group header — the group a row belongs to, the organizers above it
  // whose layers all live in child groups, and the folders holding no layer at
  // all — comes from one core walk, anchored to the layer row it is drawn
  // above. Deriving them together is what keeps a nested folder below the
  // parent it sits in, and lets an empty folder keep its spot relative to its
  // siblings when one of them gains a layer (GeoLibre#1739).
  const groupHeaders = useMemo(
    () => layerPanelGroupHeaders(layers, layerGroups),
    [layers, layerGroups],
  );
  const groupMoveability = useMemo(
    () => layerGroupMoveability(layers, layerGroups),
    [layers, layerGroups],
  );
  const groupSortability = useMemo(
    () => layerGroupSortability(layers, layerGroups, i18n.language),
    [layers, layerGroups, i18n.language],
  );

  const backgroundSelected = selectedLayerId === BACKGROUND_SELECTION_ID;
  const blankBackgroundActive = basemapStyleUrl === BLANK_BASEMAP;
  const allLayersVisible =
    basemapVisible &&
    layers.every((layer) => layer.visible) &&
    layerGroups.every((group) => group.visible);
  const toggleAllLayers = () => {
    const nextVisible = !allLayersVisible;
    for (const layer of layers) {
      setLayerVisibility(layer.id, nextVisible);
    }
    for (const group of layerGroups) {
      setLayerGroupVisibility(group.id, nextVisible);
    }
    setBasemapVisible(nextVisible);
  };

  // Toggle a celestial body in the switcher (like Google Earth's planet
  // dropdown). Selecting a body applies its basemap and syncs the ellipsoid;
  // deselecting the active body returns to Earth and restores the basemap that
  // was showing before (e.g. Liberty).
  const togglePlanet = (body: EllipsoidId, selected: boolean) => {
    if (!selected) {
      restoreEarthBasemap(previousEarthBasemap.current ?? DEFAULT_BASEMAP);
      return;
    }
    const option = PLANET_SWITCHER_OPTIONS.find((o) => o.ellipsoidId === body);
    const basemap = option && getPlanetaryBasemapById(option.basemapId);
    if (basemap) applyPlanetaryBasemap(basemap);
  };

  const renderGroupHeader = (group: LayerGroup) => {
    if (filtering ? !matchingGroupIds.has(group.id) : hasCollapsedAncestor(group)) return null;
    return (
      <LayerGroupHeader
        group={group}
        compactLayerList={compactLayerList}
        forceExpanded={filtering}
        depth={groupDepth(group)}
        selected={!selectedLayerId && selectedTreeNode === group.id}
        onSelect={() => selectTreeNode(group.id)}
        isDropTarget={!filtering && drag.dropTargetGroupId === group.id}
        moveability={groupMoveability.get(group.id)}
        sortability={groupSortability.get(group.id)}
        moveTargets={groupMoveTargets(group)}
        addDataGroupSources={addDataGroupSources}
        rename={rename}
      />
    );
  };

  // What every row's actions menu shares; the per-row flags are derived in the row.
  const menu: LayerActionsMenuShared = {
    mapControllerRef,
    collaboration,
    collaborationApi,
    layers,
    layerGroups,
    selectedLayerId,
    selectedFeatureCount,
    hasTwoSelectableLayers,
    copiedLayerStyle,
    canDrawOnMap: capabilities.onMapDrawing,
    selectContextLayer: selection.selectOnlyLayer,
    selectedMoveIds: (id) => selection.selectedMoveIds(id).filter(canEditLayer),
    actions,
    handleRefreshLayer: refresh.handleRefreshLayer,
    toggleWatchLayer: refresh.toggleWatchLayer,
    openBindTimeSliderDialog: binding.openBindTimeSliderDialog,
    beginRename: rename.beginRename,
    setRefreshSettingsLayerId: refreshSettings.setRefreshSettingsLayerId,
    setPasteStyleLayerId,
    onToggleGeometryEdit,
    onMaterializeDuckDBLayer,
    onOpenRasterStylePanel,
    onOpenStylePanel,
    onOpenRasterSubset,
  };

  if (isCollapsed) {
    // In the shared left-sidebar mode the host renders a single rail listing
    // Layers alongside the plugin panel, so the panel shows nothing of its own
    // when collapsed (avoids two adjacent rails).
    if (hideOwnRail) return null;
    return (
      <aside
        aria-label={t("layers.panelCollapsedLabel")}
        className="flex h-11 w-full shrink-0 items-center gap-2 border-b bg-card px-2 md:h-auto md:w-11 md:flex-col md:border-b-0 md:border-e md:py-2"
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          title={t("layers.expand")}
          aria-label={t("layers.expand")}
          onClick={() => setIsCollapsed(false)}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2 text-muted-foreground md:mt-3 md:flex-col">
          <Layers className="h-4 w-4" />
          <span className="text-[10px] font-semibold uppercase tracking-wide md:[writing-mode:vertical-rl] md:rotate-180">
            {t("sharedRail.layers")}
          </span>
        </div>
      </aside>
    );
  }

  return (
    // The two named rows do not have to match the child count: the header takes
    // the `auto` row, the layer list takes `minmax(0, 1fr)`, and the separator
    // and place search below it fall into implicit auto rows (the dialogs and
    // menus after them render through Radix portals, so they take no row at
    // all). Only the list sits in the flexible row, which is what makes it the
    // part that shrinks and scrolls once the panel reaches its max height — so
    // a new direct child added here must not displace the ScrollArea from the
    // second in-flow position.
    <aside
      aria-label={t("sharedRail.layers")}
      data-pro-contents-pane={touchUi ? "touch" : "desktop"}
      onKeyDown={handlePanelKeyDown}
      className="relative grid max-h-[min(24rem,42vh)] supports-[max-height:1dvh]:max-h-[min(24rem,42dvh)] w-full shrink-0 grid-rows-[auto_minmax(0,1fr)] border-b bg-card max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-30 max-md:shadow-xl md:max-h-none md:w-[var(--layer-panel-width)] md:border-b-0 md:border-e"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("layers.resizePanel")}
        className="absolute -end-1 top-0 z-20 hidden h-full w-2 cursor-col-resize touch-none select-none border-e border-transparent hover:border-primary md:block"
        onPointerDown={onResizeStart}
      />
      <div>
        <LayerPanelHeader
          mapControllerRef={mapControllerRef}
          selectedPlanet={selectedPlanet}
          togglePlanet={togglePlanet}
          isPluginActive={isPluginActive}
          togglePlugin={togglePlugin}
          onCreateGroup={createGroup}
          allLayersVisible={allLayersVisible}
          onToggleAllLayers={toggleAllLayers}
          geometryEditLayerId={geometryEditLayerId}
          identifyLayerId={identifyLayerId}
          compactLayerList={compactLayerList}
          onSetCompactLayerList={setCompactLayerList}
          onCollapse={() => setIsCollapsed(true)}
        />
        <div className="pro-contents-search flex items-center gap-1 px-2 py-1">
          <button type="button" className="flex h-6 w-6 shrink-0 items-center justify-center border border-transparent hover:bg-accent aria-pressed:bg-accent" aria-label={t("proContents.filter", { defaultValue: "Filter contents" })} aria-pressed={filterOpen || contentsMode !== "drawing"} onClick={() => setFilterOpen((value) => !value)}><Filter className="h-4 w-4" /></button>
          <div className="relative min-w-0 flex-1">
            <input type="search" value={layerSearch}
              onChange={(event) => setLayerSearch(event.target.value)}
              aria-label={t("proRibbon.searchLayers", { defaultValue: "Search layers" })}
              placeholder={t("proRibbon.searchLayers", { defaultValue: "Search layers" })}
              className="h-6 w-full rounded-none border bg-background ps-2 pe-6 text-xs focus-visible:outline focus-visible:outline-primary" />
            <Search className="pointer-events-none absolute end-1.5 top-1 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          {filtering && <span className="shrink-0 text-[10px] text-muted-foreground" role="status">{matchingLayerIds.size}/{layers.length}</span>}
        </div>
        {filterOpen && <div className="flex items-center gap-1 px-2 pb-1">
          <label htmlFor="contents-display-mode" className="text-xs">{t("proContents.filter", { defaultValue: "Filter contents" })}</label>
          <select id="contents-display-mode" value={contentsMode} onChange={(event) => setContentsMode(event.target.value as ContentsMode)} className="h-6 min-w-0 flex-1 border bg-background text-xs">
            <option value="drawing">{t("proContents.all", { defaultValue: "All layers" })}</option>
            <option value="visible">{t("proRibbon.visibleLayers", { defaultValue: "Visible Layers" })}</option>
            <option value="hidden">{t("proRibbon.hiddenLayers", { defaultValue: "Hidden Layers" })}</option>
            <option value="selectable">{t("proRibbon.selectableLayers", { defaultValue: "Selectable Layers" })}</option>
          </select>
        </div>}
        {contentsMode !== "drawing" && <div className="mx-2 mb-1 flex items-center gap-1 bg-accent px-2 py-0.5 text-xs"><span className="flex-1">{contentsMode === "visible" ? t("proRibbon.visibleLayers", { defaultValue: "Visible Layers" }) : contentsMode === "hidden" ? t("proRibbon.hiddenLayers", { defaultValue: "Hidden Layers" }) : t("proRibbon.selectableLayers", { defaultValue: "Selectable Layers" })}</span><button type="button" aria-label={t("proContents.clearFilter", { defaultValue: "Clear contents filter" })} onClick={() => setContentsMode("drawing")}><X className="h-3.5 w-3.5" /></button></div>}
        <div className="pro-contents-tabs flex items-stretch border-b px-2" role="group" aria-label={t("proContents.views", { defaultValue: "Contents views" })}>
          {([{id:"drawing", Icon:Layers, label:"Drawing Order"}, {id:"source", Icon:Database, label:"Data Source"}, {id:"selection", Icon:MousePointer2, label:"Selection"}, {id:"editing", Icon:Pencil, label:"Editing"}, {id:"snapping", Icon:Magnet, label:"Snapping"}, {id:"labeling", Icon:Tags, label:"Labeling"}] as const).map(({id,Icon,label}) => <button key={id} type="button" aria-label={t(`proContents.view.${id}`, { defaultValue: label })} title={t(`proContents.view.${id}`, { defaultValue: label })} aria-pressed={contentsView === id} onClick={() => setContentsView(id)} className="flex h-8 min-w-0 flex-1 items-center justify-center border-b-2 border-transparent hover:bg-accent aria-pressed:border-primary"><Icon className="h-5 w-5 text-primary" aria-hidden="true" /></button>)}
        </div>
        <div className="pro-contents-heading px-3 py-1.5 text-xs font-semibold">{t(`proContents.view.${contentsView}`, { defaultValue: {drawing:"Drawing Order",source:"Data Source",selection:"Selection",editing:"Editing",snapping:"Snapping",labeling:"Labeling"}[contentsView] })}</div>
        <LayerHoverControls className="pro-contents-hover-controls border-b px-3 py-1.5" />
      </div>
      <ScrollArea
        className="min-h-0 [&_[data-radix-scroll-area-viewport]]:touch-pan-y [&_[data-radix-scroll-area-viewport]]:overscroll-contain [&_[data-radix-scroll-area-viewport]>div]:block! [&_[data-radix-scroll-area-viewport]>div]:w-full! [&_[data-radix-scroll-area-viewport]>div]:min-w-0!"
        // Radix measures scroll content with an injected display:table
        // wrapper. Opt this viewport into block sizing so long layer names
        // cannot establish a wider min-content table. The panel's minmax(0, 1fr)
        // content row constrains overflowing cards without making short lists fill
        // the mobile panel's maximum height. `-webkit-overflow-scrolling` is not
        // set here: Radix already injects it for every viewport, and it is a
        // legacy iOS property that does nothing on the Android WebView this fix
        // targets.
      >
        {filtering && matchingLayerIds.size === 0 && matchingGroupIds.size === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">{t("proRibbon.noMatchingLayers", { defaultValue: "No matching layers" })}</p>}
        {layers.length === 0 && (
          <p className="px-4 pb-2 pt-6 text-xs text-muted-foreground">{t(emptyHintKey)}</p>
        )}
        {/* Rows, group headers and the Background card are listitems carrying
            their nesting depth as aria-level. */}
        {contentsView !== "drawing" ? <ContentsAlternateView view={contentsView} layers={selectionLayers} selectedLayerId={selectedLayerId} selectedFeatureCount={selectedFeatureCount} canEditLayer={canEditLayer}
          geometryEditLayerId={geometryEditLayerId} onToggleGeometryEdit={onToggleGeometryEdit} onCancelGeometryEdit={onCancelGeometryEdit} /> : <div
          data-layer-list=""
          role="list"
          aria-label={t("sharedRail.layers")}
          className={`w-full min-w-0 p-2 ${compactLayerList ? "space-y-0.5" : "space-y-1"}`}
        >
          <div data-contents-map-root="" data-pro-selected={!selectedLayerId && selectedTreeNode === "root" || undefined} data-pro-drop-target={drag.dropTargetRoot || undefined}
            className="pro-contents-map-root pro-contents-row flex items-center gap-1 px-1 text-xs"
            onContextMenu={(event) => { if (!touchUi) rootMenu.onContextMenu(event, event.currentTarget.querySelector("button")); }}>
            <MapIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            <button type="button" className="min-w-0 flex-1 truncate text-start font-semibold" onKeyDown={rootMenu.onKeyDown}
              aria-pressed={!selectedLayerId && selectedTreeNode === "root"} onClick={() => selectTreeNode("root")}>
              {activeMapName || primaryMapLabel || t("proMap.map", { defaultValue: "Map" })}
            </button>
            <ContentsContextMenu menu={rootMenu} label={t("proContents.mapActions", { defaultValue: "Map actions" })}>
              <DropdownMenuItem onSelect={() => { rootMenu.skipRestoreFocus(); createGroup(); }}>{t("proContents.newGroup", { defaultValue: "New Group Layer" })}</DropdownMenuItem>
              <DropdownMenuItem onSelect={toggleAllLayers}>{allLayersVisible ? t("layers.hideAllLayers") : t("layers.showAllLayers")}</DropdownMenuItem>
            </ContentsContextMenu>
          </div>
          {visibleLayers.map((layer) => {
            const group = layer.groupId ? groupById.get(layer.groupId) : undefined;
            const groupCollapsed = group?.collapsed ?? false;
            const groupAncestorCollapsed = group ? hasCollapsedAncestor(group) : false;
            return (
              <Fragment key={layer.id}>
                {groupHeaders.aboveLayer.get(layer.id)?.map((header) => (
                  <Fragment key={header.id}>{renderGroupHeader(header)}</Fragment>
                ))}
                {(filtering ? matchingLayerIds.has(layer.id) : !groupCollapsed && !groupAncestorCollapsed) && (
                  <LayerRow
                    layer={layer}
                    compactLayerList={compactLayerList}
                    group={group}
                    groupById={groupById}
                    groupDepth={groupDepth}
                    selected={selection.selectedLayerIds.has(layer.id)}
                    dragged={drag.draggedLayerId === layer.id}
                    dropTarget={drag.dropTargetLayerId === layer.id ? drag.dropTargetPosition : undefined}
                    onPointerDown={filtering ? () => {} : drag.handlePointerDown}
                    onPointerMove={drag.handlePointerMove}
                    onPointerUp={drag.handlePointerUp}
                    onPointerCancel={drag.resetDragState}
                    onSelect={selection.handleLayerSelection}
                    editing={rename.editingLayerId === layer.id}
                    editingName={rename.editingName}
                    setEditingName={rename.setEditingName}
                    commitRename={rename.commitRename}
                    cancelRename={rename.cancelRename}
                    transientRefreshStatus={refresh.refreshStatuses[layer.id]}
                    identifyLayerId={identifyLayerId}
                    geometryEditLayerId={geometryEditLayerId}
                    onToggleGeometryEdit={onToggleGeometryEdit}
                    onCancelGeometryEdit={onCancelGeometryEdit}
                    cesiumPrimary={cesiumPrimary}
                    mapboxPrimary={mapboxPrimary}
                    arcgisPrimary={arcgisPrimary}
                    arcgisScene={arcgisScene}
                    deckOverlay={capabilities.deckOverlay}
                    canEditLayer={canEditLayer}
                    onOpenMetadata={metadata.openMetadata}
                    onRequestRemove={setLayerPendingRemoval}
                    menu={menu}
                  />
                )}
              </Fragment>
            );
          })}
          {/* Headers placed below the last layer row: the panel has no layer
              left to anchor them above. */}
          {groupHeaders.bottom.map((group) => (
            <Fragment key={group.id}>{renderGroupHeader(group)}</Fragment>
          ))}
          {!filtering && <BackgroundLayerRow
            compactLayerList={compactLayerList}
            touchUi={touchUi}
            selected={backgroundSelected}
            basemapVisible={basemapVisible}
            blankBackgroundActive={blankBackgroundActive}
            onOpenBasemapPicker={() => setBasemapPickerOpen(true)}
            onOpenAppearance={() => setBackgroundAppearanceOpen(true)}
          />}
        </div>}
      </ScrollArea>
      <Separator />
      <LayerPanelPlaceSearch mapControllerRef={mapControllerRef} />
      <BasemapPickerDialog open={basemapPickerOpen} onOpenChange={setBasemapPickerOpen} />
      <BackgroundAppearanceDialog
        open={backgroundAppearanceOpen}
        onOpenChange={setBackgroundAppearanceOpen}
        themeMode={themeMode}
      />
      <BindTimeSliderDialog binding={binding} />
      <RefreshSettingsDialog
        settings={refreshSettings}
        setRefreshInterval={refresh.setRefreshInterval}
        setRefreshFailurePolicy={refresh.setRefreshFailurePolicy}
      />
      <LayerMetadataDialog
        metadata={metadata}
        getMap={() => mapControllerRef.current?.getMap() ?? undefined}
      />
      <RemoveLayerDialog layer={layerPendingRemoval} onClose={() => setLayerPendingRemoval(null)} />
      <PasteStyleDialog
        open={pasteStyleLayerId !== null}
        onOpenChange={(open) => {
          if (!open) setPasteStyleLayerId(null);
        }}
        onApply={(imported) => {
          if (!pasteStyleLayerId) return;
          const latest = useAppStore
            .getState()
            .layers.find((candidate) => candidate.id === pasteStyleLayerId);
          // Removed while the box was open — the dialog closes rather than styling a layer that is
          // no longer there.
          if (!latest) return;
          updateLayer(pasteStyleLayerId, { style: imported.apply(latest.style) });
          actions.noteImportedStyle(pasteStyleLayerId, imported.warnings);
        }}
      />
    </aside>
  );
}
