import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { createDefaultPrintLayout, MAX_NAMED_PRINT_LAYOUTS, projectMapLayers, readNamedPrintLayouts, scrubPrintLayoutForLayers, useAppStore, useLayersWhen, type NamedPrintLayouts, type PrintLayoutConfig } from "@geolibre/core";
import { rendererCapabilities, type MapEngine } from "@geolibre/map";
import type { LayoutWorkspaceActionHandler } from "./print-layout/workspace-actions";
import { useLinkedMapFrame } from "./print-layout/useLinkedMapFrame";
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Separator,
} from "@geolibre/ui";
import type { LayoutOptions } from "../../lib/print-layout";
import { canGeoreferencePrint } from "../../lib/print-layout-export";
import { substituteAtlasTokens } from "../../lib/print-atlas";
import { useMapCapabilities } from "../../hooks/useMapCapabilities";
import {
  CONTROLS_MAX_WIDTH,
  CONTROLS_MIN_WIDTH,
  createPrintLayoutState,
  printLayoutReducer,
} from "./print-layout/state";
import { useDialogResize } from "./print-layout/useDialogResize";
import { useLegendModel } from "./print-layout/useLegendModel";
import { useMapCapture } from "./print-layout/useMapCapture";
import { useLayoutOptions } from "./print-layout/useLayoutOptions";
import { useAtlasSeries } from "./print-layout/useAtlasSeries";
import { useDataBlocks } from "./print-layout/useDataBlocks";
import {
  useAtlasAutoDrive,
  useAtlasCapture,
  useLayerSelectionDefaults,
} from "./print-layout/useAtlasDrive";
import { useScaleControl } from "./print-layout/useScaleControl";
import { useExtentDrawing } from "./print-layout/useExtentDrawing";
import { usePreviewCanvas } from "./print-layout/usePreviewCanvas";
import { useInsetMap } from "./print-layout/useInsetMap";
import { useExportActions } from "./print-layout/useExportActions";
import { TitleEditor } from "./print-layout/TitleEditor";
import { PageEditor } from "./print-layout/PageEditor";
import { MapFrameEditor } from "./print-layout/MapFrameEditor";
import { MapScaleEditor } from "./print-layout/MapScaleEditor";
import { PrintExtentEditor } from "./print-layout/PrintExtentEditor";
import { AtlasEditor } from "./print-layout/AtlasEditor";
import { ElementToggles } from "./print-layout/ElementToggles";
import { CustomLegendEditor } from "./print-layout/CustomLegendEditor";
import { ColorbarEditor } from "./print-layout/ColorbarEditor";
import { DataTableEditor } from "./print-layout/DataTableEditor";
import { DataChartEditor } from "./print-layout/DataChartEditor";
import { FooterEditor } from "./print-layout/FooterEditor";
import { PageBorderEditor } from "./print-layout/PageBorderEditor";
import { InfoBlockEditor } from "./print-layout/InfoBlockEditor";
import { LegendEditor } from "./print-layout/LegendEditor";
import { InsetMapEditor } from "./print-layout/InsetMapEditor";
import { MapGridEditor } from "./print-layout/MapGridEditor";
import { PreviewPane } from "./print-layout/PreviewPane";
import { ExportActions } from "./print-layout/ExportActions";

interface PrintLayoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mapControllerRef: React.RefObject<MapEngine | null>;
  workspace?: boolean;
  onWorkspaceBusyChange?: (busy: boolean) => void;
  onWorkspaceLayoutChanged?: (id: string | null) => void;
  registerWorkspaceActions?: (handler: LayoutWorkspaceActionHandler) => () => void;
}

/**
 * Print Layout composer dialog: captures the current map view and composes it
 * with a title, legend, scale bar, north arrow, and footer onto a chosen paper
 * or screen size, then exports the result to PNG, PDF, or SVG.
 *
 * The composer's state lives in one reducer (`print-layout/state.ts`); each
 * page element has its own editor under `print-layout/`, and the map-side
 * work (capture, atlas drive, scale, extent drawing, export) lives in hooks
 * there too. This component wires them together.
 */
export function PrintLayoutDialog({
  open,
  onOpenChange,
  mapControllerRef: liveMapControllerRef,
  workspace = false,
  onWorkspaceBusyChange,
  onWorkspaceLayoutChanged,
  registerWorkspaceActions,
}: PrintLayoutDialogProps) {
  const { t } = useTranslation();
  const workspaceRef = useRef<HTMLElement>(null);
  // Layers are only read while the dialog is open; it stays mounted closed (to
  // keep the layout being composed) without re-rendering on layer edits.
  const liveLayers = useLayersWhen(open);
  const projectName = useAppStore((s) => s.projectName);
  const legendConfig = useAppStore((s) => s.legend);
  const setLegendConfig = useAppStore((s) => s.setLegend);
  // Follow the map's scale-bar unit preference so the printed bar matches the
  // on-screen one (metric / imperial / nautical).
  const scaleUnit = useAppStore((s) => s.preferences.map.scaleUnit);
  // The project's zoom limits. An engine without a MapLibre map exposes none of
  // its own, but `applyMapPreferences` feeds it these (clamped to [0, 24], the
  // range every engine accepts), so they are what its camera can reach.
  const prefMinZoom = useAppStore((s) => s.preferences.map.minZoom);
  const prefMaxZoom = useAppStore((s) => s.preferences.map.maxZoom);
  const setPrintLayout = useAppStore((s) => s.setPrintLayout);
  const metadata = useAppStore((s) => s.metadata);
  const setNamedPrintLayouts = useAppStore((s) => s.setNamedPrintLayouts);
  const canEditLayouts = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const namedLayouts = useMemo(() => readNamedPrintLayouts(metadata), [metadata]);
  const [layoutName, setLayoutName] = useState("");
  const activeLayout = namedLayouts.documents.find((doc) => doc.id === namedLayouts.activeId);
  // The composer's settings belong to the project, so the controls start from
  // what it was saved with. Read once per mount: the dialog is remounted on
  // every project load (see the `key` at its render site), which is what makes
  // an opened project's layout reach these controls instead of the previous
  // project's (GeoLibre discussion #1992).
  const [state, dispatch] = useReducer(printLayoutReducer, undefined, () =>
    createPrintLayoutState(useAppStore.getState().printLayout),
  );
  const { layout, captured, mapFit, atlasBusy, exporting } = state;
  const [editingFrame, setEditingFrame] = useState(false);
  const linked = layout.linkedMapFrame;
  const frame = useLinkedMapFrame(linked, open);
  const mapControllerRef = linked ? frame.engineRef : liveMapControllerRef;
  const layers = linked ? frame.sourceLayers ?? [] : liveLayers;
  const captureMode = linked ? "viewport" : layout.captureMode;
  const extentBbox = linked ? null : layout.extentBbox;
  const canCapture = open && !editingFrame && (!linked || frame.ready);

  // Atlas / map series: one page per coverage-layer feature (GH #1291).
  const renderer = useAppStore((s) => s.primaryRenderer);
  // Atlas drives the live camera of a flat map (print-atlas-camera): a Style
  // Spec map's own (a MapLibre or Mapbox globe included), or the engine's on
  // a flat ArcGIS view; the ArcGIS SceneView and the Cesium globe have none.
  const liveCapabilities = useMapCapabilities(liveMapControllerRef);
  const mapCapabilities = linked ? rendererCapabilities("maplibre", "mercator") : liveCapabilities;
  const projection = useAppStore((s) => s.preferences.map.projection);
  const atlasRendererSupported =
    mapCapabilities.flatProjection && (mapCapabilities.styleSpec || projection !== "globe");
  const atlasEnabled = layout.atlasEnabled && atlasRendererSupported;
  // Mirror of atlasActive (derived further down) for the dialog-open effect,
  // which is declared before those derivations exist.
  const atlasActiveRef = useRef(false);

  const { dialogRef, resizeCleanupRef, startDialogResize, startSplitterResize } = useDialogResize(
    dispatch,
    state.controlsWidth,
  );
  const { legend, editorRows, markerIcons, entryIdsInOrder, moveEntry } = useLegendModel(
    layers,
    legendConfig,
    setLegendConfig,
    t,
  );
  const capture = useMapCapture({
    open: canCapture,
    captureKey: linked ? `${namedLayouts.activeId ?? ""}:${frame.renderKey ?? ""}` : "live",
    mapControllerRef,
    captureMode,
    extentBbox,
    dispatch,
    atlasActiveRef,
    resizeCleanupRef,
    t,
  });
  const { recapture, showEnginePreview } = capture;

  // Push composer edits into the project so Save writes them and reopening the
  // project restores them. `layout` is the project's `PrintLayoutConfig` as-is,
  // and `setPrintLayout` ignores a config equal to the one already stored, so
  // this effect's first run (which replays exactly what the controls were
  // seeded with) does not mark the project dirty.
  useEffect(() => {
    setPrintLayout(layout);
  }, [layout, setPrintLayout]);

  const {
    options: baseOptions,
    isMmPage,
    currentRatio,
  } = useLayoutOptions({
    layout,
    projectName,
    scaleUnit,
    legend,
    legendConfig,
    markerIcons,
    captured,
    mapFit,
    t,
  });

  // ---- Atlas (map series) derivations (GH #1291) ----
  const atlas = useAtlasSeries({
    open,
    layers,
    layout,
    atlasEnabled,
    atlasIndex: state.atlasIndex,
    mapControllerRef,
  });
  const { atlasActive, atlasTokenCtx, clampedAtlasIndex } = atlas;
  atlasActiveRef.current = atlasActive;

  // ---- Data blocks: attribute table + chart on the page (GH #1324) ----
  const blocks = useDataBlocks({
    layout,
    atlas,
    atlasEnabled,
    atlasViewBounds: state.atlasViewBounds,
    t,
  });
  const { displayDataBlocks } = blocks;

  // Options with this page's atlas tokens resolved, fed to the preview, the
  // clipboard copy, and the single-page exports; the inputs keep the raw
  // template so the tokens stay editable.
  const resolvedOptions = useMemo<LayoutOptions>(() => {
    const withBlocks = { ...baseOptions, ...displayDataBlocks };
    return atlasTokenCtx
      ? {
          ...withBlocks,
          title: substituteAtlasTokens(baseOptions.title, atlasTokenCtx),
          subtitle: substituteAtlasTokens(baseOptions.subtitle, atlasTokenCtx),
          footerText: substituteAtlasTokens(baseOptions.footerText, atlasTokenCtx),
        }
      : withBlocks;
  }, [baseOptions, displayDataBlocks, atlasTokenCtx]);
  const insetState = useInsetMap(open, layout, resolvedOptions, captured);
  const { inset } = insetState;
  const displayOptions = useMemo<LayoutOptions>(
    () => (inset ? { ...resolvedOptions, inset } : resolvedOptions),
    [resolvedOptions, inset],
  );
  const options = useMemo<LayoutOptions>(
    () => (inset ? { ...baseOptions, inset } : baseOptions),
    [baseOptions, inset],
  );

  const canGeoPdf = useMemo(() => canGeoreferencePrint(options), [options]);
  const { captureAtlasPage, goToAtlasPage, goToAtlasPageRef } = useAtlasCapture({
    mapControllerRef,
    layout,
    atlas,
    atlasBusy,
    options,
    showEnginePreview,
    wasOpenRef: capture.wasOpenRef,
    dispatch,
    t,
  });
  useLayerSelectionDefaults({
    open,
    layout,
    atlasEnabled,
    atlasLayers: atlas.atlasLayers,
    dispatch,
  });
  useAtlasAutoDrive({
    open: canCapture,
    layout,
    atlasEnabled,
    atlas,
    atlasIndex: state.atlasIndex,
    isMmPage,
    goToAtlasPageRef,
    dispatch,
  });

  // A drawn extent fixes the ground area, so zooming would not reach the
  // requested denominator (it changes the crop size inversely); only allow
  // manual scale entry in viewport mode.
  const scaleEditable = Boolean(captured) && captureMode !== "extent" && !linked;
  const { applyScale, scaleFocusedRef } = useScaleControl({
    mapControllerRef,
    captureMode,
    currentRatio,
    prefMinZoom,
    prefMaxZoom,
    recapture,
    idleRecaptureRef: capture.idleRecaptureRef,
    idleFallbackRef: capture.idleFallbackRef,
    dispatch,
    t,
  });
  const { handleDrawExtent, handleClearExtent, setMode } = useExtentDrawing({
    mapControllerRef,
    options,
    onOpenChange,
    recapture,
    captureMode,
    extentBbox,
    showEnginePreview,
    enginePreviewRef: capture.enginePreviewRef,
    drawingRef: capture.drawingRef,
    drawAbortRef: capture.drawAbortRef,
    dispatch,
  });
  const { previewRef, previewBoxRef, arrangeFrame } = usePreviewCanvas(open, displayOptions);
  const actions = useExportActions({
    insetReady: insetState.ready,
    layout,
    projectName,
    captured,
    exporting,
    atlasBusy,
    options,
    displayOptions,
    atlas,
    blocks,
    captureAtlasPage,
    copiedTimeoutRef: capture.copiedTimeoutRef,
    onOpenChange,
    dispatch,
    t,
  });

  const { dialogSize, controlsWidth } = state;
  const layoutLocked = atlasBusy || exporting || state.drawingExtent || editingFrame;
  useEffect(() => {
    onWorkspaceBusyChange?.(layoutLocked);
    return () => onWorkspaceBusyChange?.(false);
  }, [layoutLocked, onWorkspaceBusyChange]);
  useEffect(() => {
    if (!open || !registerWorkspaceActions) return;
    return registerWorkspaceActions((action) => {
      if (layoutLocked) return;
      switch (action.type) {
        case "focus": {
          requestAnimationFrame(() => {
            const section = workspaceRef.current?.querySelector<HTMLElement>(`[data-layout-section="${action.section}"]`);
            section?.scrollIntoView({ block: "nearest", inline: "nearest" });
            section?.focus({ preventScroll: true });
          });
          break;
        }
        case "visibility":
          if (canEditLayouts) dispatch({ type: "setLayout", patch: { [action.key]: !layout[action.key] } });
          break;
        case "arrange":
          if (canEditLayouts) dispatch({ type: "setUi", patch: { arranging: !state.arranging } });
          break;
        case "refresh":
          if (!canCapture) break;
          if (atlasActive) void goToAtlasPage(clampedAtlasIndex);
          else void recapture();
          break;
      }
    });
  }, [atlasActive, canCapture, canEditLayouts, clampedAtlasIndex, goToAtlasPage, layout, layoutLocked, open, recapture, registerWorkspaceActions, state.arranging]);
  const saveCurrent = (): NamedPrintLayouts => ({
    ...namedLayouts,
    documents: namedLayouts.documents.map((doc) => doc.id === namedLayouts.activeId ? { ...doc, layout } : doc),
  });
  const switchLayout = (collection: NamedPrintLayouts, next: PrintLayoutConfig) => {
    const cleaned = scrubPrintLayoutForLayers(next, new Set(projectMapLayers(useAppStore.getState()).map((layer) => layer.id)));
    const documents = collection.documents.map((doc) => doc.id === collection.activeId ? { ...doc, layout: cleaned } : doc);
    setNamedPrintLayouts({ ...collection, documents }, cleaned);
    onWorkspaceLayoutChanged?.(collection.activeId);
    dispatch({ type: "replaceLayout", layout: cleaned });
    setLayoutName("");
    if (!linked && !cleaned.linkedMapFrame) void recapture(cleaned.captureMode === "extent" ? cleaned.extentBbox : null);
  };
  const createLayout = (duplicate: boolean) => {
    const collection = saveCurrent();
    if (collection.documents.length >= MAX_NAMED_PRINT_LAYOUTS || !layoutName.trim()) return;
    // Preserve an unnamed legacy layout before creating the first new document.
    if (!collection.activeId && collection.documents.length === 0 && !duplicate) {
      collection.documents.push({ id: crypto.randomUUID(), name: t("proLayout.original", { defaultValue: "Original layout" }), layout });
    }
    const id = crypto.randomUUID();
    const next = duplicate ? layout : createDefaultPrintLayout();
    collection.documents.push({ id, name: layoutName.trim().slice(0, 128), layout: next });
    switchLayout({ ...collection, activeId: id }, next);
  };
  const chooseLayout = (id: string) => {
    const collection = saveCurrent();
    const target = collection.documents.find((doc) => doc.id === id);
    if (target) switchLayout({ ...collection, activeId: target.id }, target.layout);
  };
  const deleteLayout = () => {
    if (!activeLayout || !window.confirm(t("proLayout.confirmDelete", { defaultValue: "Delete this layout?" }))) return;
    const documents = namedLayouts.documents.filter((doc) => doc.id !== activeLayout.id);
    const next = documents[0];
    switchLayout({ documents, activeId: next?.id ?? null }, next?.layout ?? createDefaultPrintLayout());
  };
  const bindSource = (id: string) => {
    const source = frame.maps.documents.find((doc) => doc.id === id);
    const view = source && (source.id === frame.maps.activeId
      ? liveMapControllerRef.current?.readView() ?? useAppStore.getState().mapView : source.view);
    const next = source && view ? { mapId: source.id, view } : undefined;
    if (JSON.stringify(linked) === JSON.stringify(next)) {
      if (canCapture) void recapture();
      return;
    }
    dispatch({ type: "replaceLayout", layout: { ...layout, linkedMapFrame: next } });
  };
  const finishFrameEdit = (save: boolean) => {
    const engine = frame.engineRef.current;
    setEditingFrame(false);
    if (!engine || !linked) return;
    if (save) {
      dispatch({ type: "replaceLayout", layout: { ...layout, linkedMapFrame: { ...linked, view: engine.readView() } } });
    } else engine.applyView(linked.view);
  };
  const editorProps = { layout, dispatch };
  const editors = (
    <>
        {!workspace && namedLayouts.documents.length > 0 && <div className="flex shrink-0 items-stretch gap-0.5 overflow-x-auto border-b bg-muted/30" role="group" aria-label={t("proLayout.tabs",{defaultValue:"Layout tabs"})}>{namedLayouts.documents.map(doc=><button key={doc.id} type="button" disabled={layoutLocked||!canEditLayouts} aria-pressed={doc.id===namedLayouts.activeId} className="h-8 shrink-0 border-b-2 border-transparent px-3 text-xs hover:bg-accent aria-pressed:border-primary aria-pressed:bg-card" onClick={()=>chooseLayout(doc.id)}>{doc.name}</button>)}</div>}

        <div
          className={`grid min-h-0 grid-cols-1 gap-6 md:gap-2 md:[grid-template-columns:var(--pl-cols)] ${
            workspace || dialogSize ? "flex-1" : ""
          }`}
          style={
            {
              "--pl-cols": `${controlsWidth}px 10px minmax(0,1fr)`,
            } as React.CSSProperties
          }
        >
          {/* Controls */}
          <div
            className={`min-w-0 space-y-4 overflow-y-auto pe-1 ${
              workspace || dialogSize ? "h-full" : "max-h-[60vh]"
            }`}
          >
            {canEditLayouts && <section className="space-y-2 rounded-sm border p-2 text-xs" aria-label={t("proLayout.documents", { defaultValue: "Layout documents" })}>
              <label className="flex flex-col gap-1 font-medium">{t("proLayout.documents", { defaultValue: "Layout documents" })}
                <select className="h-7 min-w-0 border bg-background px-1 font-normal" value={namedLayouts.activeId ?? ""} disabled={layoutLocked} onChange={(event) => chooseLayout(event.target.value)}>
                  {!namedLayouts.activeId && <option value="">{t("proLayout.unnamed", { defaultValue: "Current layout" })}</option>}
                  {namedLayouts.documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
                </select>
              </label>
              <Input className="h-7 text-xs" maxLength={128} value={layoutName} onChange={(event) => setLayoutName(event.target.value)} placeholder={t("proLayout.name", { defaultValue: "Layout name" })} aria-label={t("proLayout.name", { defaultValue: "Layout name" })} />
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="outline" className="h-7" disabled={layoutLocked || !layoutName.trim() || namedLayouts.documents.length >= MAX_NAMED_PRINT_LAYOUTS} onClick={() => createLayout(false)}>{t("proLayout.new", { defaultValue: "New" })}</Button>
                <Button size="sm" variant="outline" className="h-7" disabled={layoutLocked || !layoutName.trim() || namedLayouts.documents.length >= MAX_NAMED_PRINT_LAYOUTS} onClick={() => createLayout(true)}>{t("proLayout.duplicate", { defaultValue: "Duplicate" })}</Button>
                <Button size="sm" variant="outline" className="h-7" disabled={layoutLocked || !activeLayout || !layoutName.trim()} onClick={() => {
                  const collection = saveCurrent();
                  setNamedPrintLayouts({ ...collection, documents: collection.documents.map((doc) => doc.id === collection.activeId ? { ...doc, name: layoutName.trim().slice(0, 128) } : doc) }, layout);
                  setLayoutName("");
                }}>{t("proLayout.rename", { defaultValue: "Rename" })}</Button>
                <Button size="sm" variant="outline" className="h-7" disabled={layoutLocked || !activeLayout} onClick={deleteLayout}>{t("proLayout.delete", { defaultValue: "Delete" })}</Button>
              </div>
            </section>}
            <div tabIndex={-1} data-layout-section="title" className="rounded-sm focus:outline focus:outline-primary">
              <TitleEditor {...editorProps} projectName={projectName} />
            </div>

            <Separator />

            <div tabIndex={-1} data-layout-section="page" className="rounded-sm focus:outline focus:outline-primary">
              <PageEditor {...editorProps} pageBackgroundDraft={state.pageBackgroundDraft} />
            </div>
            <div tabIndex={-1} data-layout-section="frame" className="space-y-2 rounded-sm focus:outline focus:outline-primary">
            {(canEditLayouts || linked) && (frame.maps.documents.length > 0 || linked) && (
              <section className="space-y-2 rounded-sm border p-2 text-xs" aria-label={t("proLayout.frameSource", { defaultValue: "Map frame source" })}>
                <label className="flex flex-col gap-1 font-medium">{t("proLayout.sourceMap", { defaultValue: "Source map" })}
                  <select className="h-7 w-full border bg-background px-1 font-normal" disabled={layoutLocked || !canEditLayouts}
                    value={linked?.mapId ?? ""} onChange={(event) => bindSource(event.currentTarget.value)}>
                    <option value="">{t("proLayout.activeMap", { defaultValue: "Follow active map" })}</option>
                    {linked && !frame.sourceDoc && <option value={linked.mapId}>{t("proLayout.unavailableSource", { defaultValue: "Missing source map" })}</option>}
                    {frame.maps.documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
                  </select>
                </label>
                {linked && frame.sourceDoc && <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" className="h-7" disabled={!canEditLayouts || layoutLocked || atlasActive || !frame.ready}
                    onClick={() => setEditingFrame(true)}>{t("proLayout.editFrame", { defaultValue: "Edit frame extent" })}</Button>
                  <Button size="sm" variant="outline" className="h-7" disabled={!canEditLayouts || layoutLocked || atlasActive}
                    onClick={() => bindSource(linked.mapId)}>{t("proLayout.resetFrame", { defaultValue: "Use source map view" })}</Button>
                </div>}
                {linked && (!frame.sourceDoc || frame.failed)
                  ? <p role="alert" className="text-destructive">{t("proLayout.frameUnavailable", { defaultValue: "This frame cannot be rendered. Choose another source map." })}</p>
                  : linked && <p className="text-muted-foreground">{t("proLayout.frameHint", { defaultValue: "The frame keeps its own extent. Plugin-owned overlays aren’t included." })}</p>}
                {linked && frame.sourceDoc && (
                  <details className="border-t pt-1">
                    <summary className="cursor-pointer">{t("proLayout.frameContents", { defaultValue: "Frame layers" })}</summary>
                    <ul className="space-y-0.5 ps-3">{frame.sourceLayers?.slice().reverse().map((layer) =>
                      <li key={layer.id} className={layer.visible ? undefined : "text-muted-foreground"}>{layer.name}</li>,
                    )}</ul>
                  </details>
                )}
              </section>
            )}
            <MapFrameEditor {...editorProps} mapBackgroundDraft={state.mapBackgroundDraft} />
            {isMmPage && (
              <MapScaleEditor
                dispatch={dispatch}
                scaleDraft={state.scaleDraft}
                scaleNotice={state.scaleNotice}
                scaleEditable={scaleEditable}
                currentRatio={currentRatio}
                scaleFocusedRef={scaleFocusedRef}
                applyScale={applyScale}
              />
            )}
            {!linked && <PrintExtentEditor
              captureMode={captureMode}
              extentBbox={extentBbox}
              drawingExtent={state.drawingExtent}
              renderer={renderer}
              onDrawExtent={handleDrawExtent}
              onClearExtent={handleClearExtent}
              onSetMode={setMode}
            />}
            </div>

            <Separator />

            <AtlasEditor
              {...editorProps}
              atlas={atlas}
              atlasEnabled={atlasEnabled}
              atlasRendererSupported={atlasRendererSupported}
              atlasBusy={atlasBusy}
              atlasScaleNotice={state.atlasScaleNotice}
              isMmPage={isMmPage}
            />

            <Separator />

            <div tabIndex={-1} data-layout-section="elements" className="rounded-sm focus:outline focus:outline-primary">
              <ElementToggles {...editorProps} />
            </div>
            {layout.showCustomLegend && (
              <CustomLegendEditor
                {...editorProps}
                legendDict={state.legendDict}
                legendDictError={state.legendDictError}
              />
            )}
            {layout.showColorbar && <ColorbarEditor {...editorProps} />}
            {layout.showDataTable && (
              <DataTableEditor
                {...editorProps}
                atlasLayers={atlas.atlasLayers}
                blocks={blocks}
                atlasEnabled={atlasEnabled}
              />
            )}
            {layout.showDataChart && (
              <DataChartEditor {...editorProps} atlasLayers={atlas.atlasLayers} blocks={blocks} />
            )}
            {layout.showInset && (
              <InsetMapEditor
                {...editorProps}
                hasLocation={Boolean(captured?.georef || captured?.lngLatGrid)}
                status={insetState}
              />
            )}
            {layout.showGrid && <MapGridEditor {...editorProps} options={baseOptions} />}
            {layout.showFooter && <FooterEditor {...editorProps} />}
            {layout.showPageBorder && <PageBorderEditor {...editorProps} />}
            {layout.showInfoBlock && <InfoBlockEditor {...editorProps} />}
            {layout.showLegend && (
              <LegendEditor
                legendConfig={legendConfig}
                setLegendConfig={setLegendConfig}
                editorRows={editorRows}
                entryIdsInOrder={entryIdsInOrder}
                markerIcons={markerIcons}
                moveEntry={moveEntry}
              />
            )}
          </div>

          {/* Splitter between the controls and the preview */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("printLayout.resizeControls")}
            aria-valuenow={Math.round(controlsWidth)}
            aria-valuemin={CONTROLS_MIN_WIDTH}
            aria-valuemax={CONTROLS_MAX_WIDTH}
            tabIndex={0}
            className="group relative hidden cursor-col-resize touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
            onPointerDown={startSplitterResize}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 32 : 8;
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                dispatch({ type: "nudgeControlsWidth", delta: -step });
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                dispatch({ type: "nudgeControlsWidth", delta: step });
              }
            }}
          >
            <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:bg-primary" />
          </div>

          <div className="relative min-h-0 min-w-0">
            <div className="h-full min-h-0" inert={editingFrame || undefined}>
          <PreviewPane
            atlas={atlas}
            atlasBusy={atlasBusy}
            sized={workspace || dialogSize !== null}
            error={state.error}
            previewRef={previewRef}
            previewBoxRef={previewBoxRef}
            onRecapture={() => {
              if (atlasActive) void goToAtlasPage(clampedAtlasIndex);
              else if (canCapture) recapture();
            }}
            onGoToAtlasPage={goToAtlasPage}
            arranging={state.arranging}
            arrangeFrame={arrangeFrame}
            layout={layout}
            dispatch={dispatch}
          />
            </div>
            {linked && frame.sourceDoc && (
              <div className={editingFrame ? "absolute inset-0 z-10 flex flex-col overflow-hidden border bg-background" : "pointer-events-none absolute inset-0 overflow-hidden opacity-0"}
                aria-hidden={!editingFrame || undefined} inert={!editingFrame || undefined}>
                {editingFrame && <div className="flex flex-wrap items-center gap-2 border-b p-2 text-xs">
                  <span className="flex-1 font-medium">{t("proLayout.adjustFrame", { defaultValue: "Pan or zoom to set the frame extent" })}</span>
                  <Button size="sm" onClick={() => finishFrameEdit(true)}>{t("proLayout.saveFrame", { defaultValue: "Save frame extent" })}</Button>
                  <Button size="sm" variant="outline" onClick={() => finishFrameEdit(false)}>{t("common.cancel")}</Button>
                </div>}
                <div className="min-h-0 overflow-auto">
                  <div ref={frame.containerRef} style={frame.size} data-testid="layout-linked-map" />
                </div>
              </div>
            )}
          </div>
        </div>

        <div tabIndex={-1} data-layout-section="export" className="shrink-0 rounded-sm focus:outline focus:outline-primary">
        <ExportActions
          insetReady={insetState.ready}
          insetNeedsLocation={insetState.unavailable}
          ui={state}
          hasCapture={Boolean(captured) && canCapture}
          georeferenced={canGeoPdf}
          atlasEnabled={atlasEnabled}
          atlas={atlas}
          actions={actions}
        />
        </div>
    </>
  );
  if (workspace) {
    return open ? (
      <section ref={workspaceRef} className="absolute inset-0 z-[11000] flex min-h-0 flex-col gap-3 overflow-hidden bg-background p-3"
        aria-label={t("proLayout.workspace", { defaultValue: "Layout workspace" })}>
        <h2 className="shrink-0 text-sm font-semibold">{activeLayout?.name ?? t("printLayout.title")}</h2>
        {editors}
      </section>
    ) : null;
  }
  return (
    <Dialog open={open} onOpenChange={actions.handleDialogOpenChange}>
      <DialogContent
        ref={dialogRef}
        className="max-w-5xl"
        style={
          dialogSize
            ? {
                width: dialogSize.width,
                height: dialogSize.height,
                maxWidth: "none",
              }
            : undefined
        }
        bodyClassName={
          dialogSize ? "flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4 sm:p-6" : undefined
        }
        resizeHandle={
          <div
            role="separator"
            aria-label={t("printLayout.resizeDialog")}
            onPointerDown={startDialogResize}
            // eslint-disable-next-line local/no-physical-tailwind -- the resize grip's drag math and cursor are physical (bottom-right).
            className="absolute bottom-0 right-0 z-10 hidden h-5 w-5 cursor-nwse-resize touch-none select-none text-muted-foreground hover:text-foreground md:block"
            title={t("printLayout.resizeDialog")}
          >
            <svg viewBox="0 0 16 16" className="h-full w-full" aria-hidden="true">
              <path
                d="M11 15L15 11M6 15L15 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        }
      >
        <DialogHeader>
          <DialogTitle>{t("printLayout.title")}</DialogTitle>
          <DialogDescription>{t("printLayout.description")}</DialogDescription>
        </DialogHeader>
        {editors}
      </DialogContent>
    </Dialog>
  );
}
