import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Database, Pencil, Lock, TableProperties, Type, X } from "lucide-react";
import { DEFAULT_LAYER_STYLE, pluginOwnsPaint, resolveLayerCapabilities, styleValue, useAppStore, type GeoLibreLayer } from "@geolibre/core";
import { activateLayerPreservingSelection, clearFeatureSelection, openLayerAttributeTable } from "../../../lib/selection-actions";
import { canOpenLayerAttributeTable } from "../../../lib/attribute-table-source";
import { getAttributePropertyNames } from "../../../lib/expression-inputs";

export type ContentsView = "drawing" | "source" | "selection" | "editing" | "labeling";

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
}
export function ContentsAlternateView({ view, layers, selectedLayerId, selectedFeatureCount, canEditLayer }: Props) {
  const { t } = useTranslation();
  const canEditProject = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const groups = useMemo(() => {
    if (view === "source") return groupContentsSources(layers);
    const result = new Map<string, GeoLibreLayer[]>();
    for (const layer of layers) {
      const caps = resolveLayerCapabilities(layer);
      const labelable = layer.type === "geojson" && !pluginOwnsPaint(layer);
      const label = view === "selection"
        ? caps.query && (layer.geojson?.features.length ?? 0) > 0 ? "Selectable features" : "Not selectable"
        : view === "editing"
          ? canEditProject && canEditLayer(layer.id) && caps.update ? "Editable" : "Read only"
          : labelable ? "Feature labels" : "Other layers";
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
    {groups.map(([name, items]) => <details key={name} open className="mb-1">
      <summary className="cursor-pointer py-1 font-medium">{t(`proContents.group.${name}`, { defaultValue: name })}</summary>
      {items.map((layer) => {
        const active = selectedLayerId === layer.id;
        const caps = resolveLayerCapabilities(layer);
        const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(layer.style, "labels") };
        const labelable = layer.type === "geojson" && !pluginOwnsPaint(layer);
        return <div key={layer.id} className={`ms-3 flex min-w-0 items-center gap-1 border border-transparent px-1 py-0.5 ${active ? "border-primary/50 bg-accent" : "hover:bg-muted/50"}`}>
          {view === "labeling" && labelable ? <input type="checkbox" aria-label={t("proContents.toggleLabels", { defaultValue: "Labels for {{name}}", name: layer.name })} checked={labels.enabled} disabled={!canEditProject || !canEditLayer(layer.id)} onChange={() => toggleLabel(layer)} /> : view === "editing" ? caps.update && canEditProject && canEditLayer(layer.id) ? <Pencil className="h-3.5 w-3.5 text-primary" /> : <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : view === "source" ? <Database className="h-3.5 w-3.5 text-primary" /> : <Type className="h-3.5 w-3.5 text-muted-foreground" />}
          <button type="button" className="min-w-0 flex-1 truncate text-start" title={layer.name} aria-pressed={active} onClick={() => activateLayerPreservingSelection(layer.id)}>{layer.name}</button>
          {view === "selection" && active && selectedFeatureCount > 0 && <><span>{selectedFeatureCount}</span><button type="button" aria-label={t("proRibbon.clear", { defaultValue: "Clear" })} title={t("proRibbon.clear", { defaultValue: "Clear" })} onClick={clearFeatureSelection}><X className="h-3.5 w-3.5" /></button></>}
          {(view === "source" || view === "editing" || view === "selection") && canOpenLayerAttributeTable(layer) && <button type="button" className="shrink-0 hover:bg-accent" title={t("layers.openAttributeTable")} aria-label={t("layers.openAttributeTable") + ": " + layer.name} onClick={() => openLayerAttributeTable(layer.id)}><TableProperties className="h-3.5 w-3.5" /></button>}
        </div>;
      })}
    </details>)}
  </div>;
}
