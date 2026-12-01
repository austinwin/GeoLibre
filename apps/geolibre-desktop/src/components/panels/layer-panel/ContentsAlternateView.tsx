import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Database, Magnet, Pencil, Lock, TableProperties, Type, X, SquareCheck, Shuffle, Save } from "lucide-react";
import { canEditLayerGeometry } from "@geolibre/plugins/geo-editor-state";
import { DEFAULT_LAYER_STYLE, DEFAULT_GEO_EDITOR_SETTINGS, geoEditorSnapTolerancePx, featureSelectionId, pluginOwnsPaint, resolveLayerCapabilities, styleValue, useAppStore, type GeoLibreLayer } from "@geolibre/core";
import { activateLayerPreservingSelection, applyMatchedSelection, clearFeatureSelection, invertLayerSelection, openLayerAttributeTable } from "../../../lib/selection-actions";
import { canOpenLayerAttributeTable } from "../../../lib/attribute-table-source";
import { getAttributePropertyNames } from "../../../lib/expression-inputs";

export type ContentsView = "drawing" | "source" | "selection" | "editing" | "snapping" | "labeling";

export function groupContentsSources(layers: readonly GeoLibreLayer[]) {
  const grouped = new Map<string, GeoLibreLayer[]>();
  for (const layer of layers) {
    // Never expose arbitrary connection strings or URL credentials in a pane.
    const key = layer.connection ? "Connected data" : layer.sourcePath ? "Local files" : typeof layer.source.url === "string" ? "Remote services" : "Project data";
    const items = grouped.get(key) ?? [];
    items.push(layer);
    grouped.set(key, items);
  }
  return [...grouped];
}

interface Props {
  view: Exclude<ContentsView, "drawing">;
  layers: GeoLibreLayer[];
  selectedLayerId: string | null;
  selectedFeatureCount: number;
  canEditLayer: (id: string) => boolean;
  geometryEditLayerId?: string | null;
  onToggleGeometryEdit?: (id: string) => void;
  onCancelGeometryEdit?: () => void;
}
export function ContentsAlternateView({
  view, layers, selectedLayerId, selectedFeatureCount, canEditLayer,
  geometryEditLayerId, onToggleGeometryEdit, onCancelGeometryEdit,
}: Props) {
  const { t } = useTranslation();
  const canEditProject = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const geoEditor = useAppStore(s => s.preferences.map.geoEditor);
  const setSnapTolerance = (value: number) => {
    if (!Number.isFinite(value)) return;
    const state = useAppStore.getState();
    if (!state.deploymentCapabilities.has("project:edit")) return;
    state.setPreferences({ ...state.preferences, map: { ...state.preferences.map, geoEditor: {
      ...(state.preferences.map.geoEditor ?? DEFAULT_GEO_EDITOR_SETTINGS),
      snapTolerancePx: geoEditorSnapTolerancePx({snapTolerancePx:value}),
    } } });
  };
  const groups = useMemo(() => {
    if (view === "source") return groupContentsSources(layers);
    const result = new Map<string, GeoLibreLayer[]>();
    for (const layer of layers) {
      const caps = resolveLayerCapabilities(layer);
      const labelable = layer.type === "geojson" && !pluginOwnsPaint(layer);
      const label = view === "selection"
        ? caps.query && (layer.geojson?.features.length ?? 0) > 0 ? "Selectable features" : "Not selectable"
        : view === "editing"
          ? canEditProject && canEditLayer(layer.id) && caps.update && canEditLayerGeometry(layer) ? "Editable" : "Read only"
          : view === "snapping" ? canEditLayerGeometry(layer) ? "Geometry layers" : "Other layers" : labelable ? "Feature labels" : "Other layers";
      const group = result.get(label) ?? [];
      group.push(layer);
      result.set(label, group);
    }
    return [...result];
  }, [layers, view, canEditProject, canEditLayer]);
  const toggleLabel = (layer: GeoLibreLayer) => {
    const state = useAppStore.getState();
    const current = state.layers.find((item) => item.id === layer.id);
    if (!current || !canEditLayer(current.id) || !state.deploymentCapabilities.has("project:edit") || pluginOwnsPaint(current)) return;
    const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(current.style, "labels") };
    const field = labels.field || getAttributePropertyNames(current)[0] || "";
    if (!labels.enabled && !field && !labels.expression && !labels.classes?.length) return;
    state.setLayerStyle(current.id, { labels: { ...labels, field, enabled: !labels.enabled } });
  };
  return <div className="px-2 pb-2 text-xs" aria-label={t("proContents.viewItems", { defaultValue: "Contents items" })}>
    {view === "snapping" && <div className="mb-2 space-y-2 border-b py-2"><label className="flex items-center justify-between gap-2">{t("proContents.snapTolerance", {defaultValue:"Snapping tolerance (px)"})}<input type="number" min={1} max={100} value={geoEditorSnapTolerancePx(geoEditor)} disabled={!canEditProject} onChange={event => setSnapTolerance(event.target.valueAsNumber)} className="w-16 border bg-background px-1" /></label><p className="text-muted-foreground">{t("proContents.snapScope", {defaultValue:"Project-wide editor tolerance. Per-layer snapping switches are not yet supported."})}</p></div>}
    {groups.map(([name, items]) => <details key={name} open className="mb-1">
      <summary className="cursor-pointer py-1 font-medium">{t(`proContents.group.${name}`, { defaultValue: name })}</summary>
      {items.map((layer) => {
        const active = selectedLayerId === layer.id;
        const caps = resolveLayerCapabilities(layer);
        const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(layer.style, "labels") };
        const labelable = layer.type === "geojson" && !pluginOwnsPaint(layer);
        const selectable = caps.query && (layer.geojson?.features.length ?? 0) > 0;
        const editing = geometryEditLayerId === layer.id;
        const otherEditing = Boolean(geometryEditLayerId && !editing);
        const editable = canEditProject && canEditLayer(layer.id) && caps.update && canEditLayerGeometry(layer);
        const selectAll = () => {
          const current = useAppStore.getState().layers.find((item) => item.id === layer.id);
          if (!current?.geojson || !resolveLayerCapabilities(current).query) return;
          applyMatchedSelection(current.id, current.geojson.features.map(featureSelectionId), "new");
        };
        return <div key={layer.id} className={`ms-3 flex min-w-0 items-center gap-1 border border-transparent px-1 py-0.5 ${active ? "border-primary/50 bg-accent" : "hover:bg-muted/50"}`}>
          {view === "labeling" && labelable ? <input type="checkbox" aria-label={t("proContents.toggleLabels", { defaultValue: "Labels for {{name}}", name: layer.name })} checked={labels.enabled} disabled={!canEditProject || !canEditLayer(layer.id)} onChange={() => toggleLabel(layer)} /> : view === "editing" ? editable ? <Pencil className="h-3.5 w-3.5 text-primary" /> : <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : view === "snapping" ? <Magnet className="h-3.5 w-3.5 text-primary" /> : view === "source" ? <Database className="h-3.5 w-3.5 text-primary" /> : <Type className="h-3.5 w-3.5 text-muted-foreground" />}
          <button type="button" className="min-w-0 flex-1 truncate text-start" title={layer.name} aria-pressed={active} onClick={() => activateLayerPreservingSelection(layer.id)}>{layer.name}</button>
          {view === "selection" && selectable && <>
            {active && <span className="tabular-nums" aria-label={t("proContents.selectedCount", { defaultValue: "Selected features: {{count}}", count: selectedFeatureCount })}>{selectedFeatureCount}</span>}
            <button type="button" className="shrink-0 rounded-sm p-0.5 hover:bg-accent disabled:opacity-40" disabled={otherEditing}
              title={t("proContents.selectAll", { defaultValue: "Select all features in {{name}}", name: layer.name })}
              aria-label={t("proContents.selectAll", { defaultValue: "Select all features in {{name}}", name: layer.name })} onClick={selectAll}><SquareCheck className="h-3.5 w-3.5" /></button>
            <button type="button" className="shrink-0 rounded-sm p-0.5 hover:bg-accent disabled:opacity-40" disabled={!active || otherEditing}
              title={t("proContents.invert", { defaultValue: "Invert selection in {{name}}", name: layer.name })}
              aria-label={t("proContents.invert", { defaultValue: "Invert selection in {{name}}", name: layer.name })} onClick={invertLayerSelection}><Shuffle className="h-3.5 w-3.5" /></button>
            {active && selectedFeatureCount > 0 && <button type="button" aria-label={t("proRibbon.clear", { defaultValue: "Clear" })} title={t("proRibbon.clear", { defaultValue: "Clear" })} onClick={clearFeatureSelection}><X className="h-3.5 w-3.5" /></button>}
          </>}
          {view === "editing" && onToggleGeometryEdit && (editable || editing) && <>
            <button type="button" className="shrink-0 rounded-sm p-0.5 hover:bg-accent disabled:opacity-40"
              disabled={!editable || otherEditing}
              title={editing ? t("layers.saveGeometryEdits") : t("layers.editGeometry")}
              aria-label={editing ? t("layers.saveGeometryEdits") : t("layers.editGeometry")}
              onClick={() => {
                if (!editable || otherEditing) return;
                activateLayerPreservingSelection(layer.id);
                if (useAppStore.getState().identifyLayerId) useAppStore.getState().setIdentifyLayer(null);
                onToggleGeometryEdit(layer.id);
              }}>{editing ? <Save className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}</button>
            {editing && onCancelGeometryEdit && <button type="button" className="shrink-0 rounded-sm p-0.5 hover:bg-accent"
              title={t("layers.discardGeometryEdits")} aria-label={t("layers.discardGeometryEdits")}
              onClick={onCancelGeometryEdit}><X className="h-3.5 w-3.5" /></button>}
          </>}
          {(view === "source" || view === "editing" || view === "selection") && canOpenLayerAttributeTable(layer) && <button type="button" className="shrink-0 hover:bg-accent" title={t("layers.openAttributeTable")} aria-label={t("layers.openAttributeTable") + ": " + layer.name} onClick={() => openLayerAttributeTable(layer.id)}><TableProperties className="h-3.5 w-3.5" /></button>}
        </div>;
      })}
    </details>)}
  </div>;
}
