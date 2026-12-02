import { useMemo, type PointerEvent, type ReactNode } from "react";
import { ArrowLeftToLine, ArrowRightToLine, Box, FileText, Layers, Map as MapIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  applyGroupEffects,
  isProjectWideMapLayer,
  NAMED_MAP_VIEWS_KEY,
  readNamedMapViews,
  resolveNamedMapLayers,
  useAppStore,
} from "@geolibre/core";
import type { LayoutVisibility, LayoutWorkspaceActionHandler } from "./workspace-actions";

interface Props {
  name?: string;
  onAction: LayoutWorkspaceActionHandler;
  busy: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  hideOwnRail?: boolean;
  onResizeStart: (event: PointerEvent<HTMLDivElement>) => void;
}

/** The dock follows the active layout; the map's Contents remains mounted elsewhere. */
export function LayoutContentsPanel({ name, onAction, busy, collapsed, onCollapsedChange, hideOwnRail, onResizeStart }: Props) {
  const { t } = useTranslation();
  const layout = useAppStore((s) => s.printLayout);
  const canEdit = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const metadata = useAppStore((s) => s.metadata[NAMED_MAP_VIEWS_KEY]);
  const layers = useAppStore((s) => s.layers);
  const inactiveMapLayers = useAppStore((s) => s.inactiveMapLayers);
  const layerGroups = useAppStore((s) => s.layerGroups);
  const mapId = layout.linkedMapFrame?.mapId;
  const maps = useMemo(() => readNamedMapViews({ [NAMED_MAP_VIEWS_KEY]: metadata }), [metadata]);
  const doc = maps.documents.find((item) => item.id === mapId);
  const frameLayers = useMemo(() => {
    const source = mapId ? resolveNamedMapLayers({ layers, inactiveMapLayers, layerGroups }, maps, mapId) : { layers, layerGroups };
    if (!source) return [];
    const entries = mapId ? source.layers.filter((layer) => !isProjectWideMapLayer(layer)) : source.layers;
    return applyGroupEffects(entries, source.layerGroups).slice().reverse();
  }, [mapId, layers, inactiveMapLayers, layerGroups, maps]);

  const title = t("proLayout.contents", { defaultValue: "Layout Contents" });
  const elementEntries: Array<{ id: LayoutVisibility; label: string }> = [
    { id: "showTitle", label: t("proLayout.elementTitle", { defaultValue: "Title" }) },
    { id: "showLegend", label: t("proLayout.elementLegend", { defaultValue: "Legend" }) },
    { id: "showScaleBar", label: t("proLayout.elementScaleBar", { defaultValue: "Scale bar" }) },
    { id: "showNorthArrow", label: t("proLayout.elementNorthArrow", { defaultValue: "North arrow" }) },
    { id: "showFooter", label: t("proLayout.elementFooter", { defaultValue: "Footer" }) },
    { id: "showInset", label: t("proLayout.elementInset", { defaultValue: "Inset map" }) },
    { id: "showGrid", label: t("proLayout.elementGrid", { defaultValue: "Map grid" }) },
  ];

  const button = (label: string, icon: ReactNode, section: "page" | "frame" | "elements") => (
    <button type="button" className="flex w-full min-w-0 items-center gap-1.5 rounded px-1.5 py-1 text-start hover:bg-accent disabled:opacity-50"
      disabled={busy} onClick={() => onAction({ type: "focus", section })}>
      {icon}<span className="truncate">{label}</span>
    </button>
  );

  if (collapsed) {
    if (hideOwnRail) return null;
    return <button type="button" className="flex w-8 shrink-0 items-start justify-center border-e bg-card py-2"
      aria-label={t("proLayout.expandContents", { defaultValue: "Expand Layout Contents" })} onClick={() => onCollapsedChange(false)}>
      <ArrowRightToLine className="h-4 w-4" aria-hidden="true" />
    </button>;
  }
  return (
    <aside aria-label={title} className="relative flex h-full min-h-0 w-[var(--layer-panel-width,320px)] shrink-0 flex-col border-e bg-card text-xs">
      <header className="flex h-8 shrink-0 items-center justify-between border-b px-2 font-semibold">
        <span>{title}</span>
        <button type="button" className="rounded p-1 hover:bg-accent"
          aria-label={t("proLayout.collapseContents", { defaultValue: "Collapse Layout Contents" })} onClick={() => onCollapsedChange(true)}>
          <ArrowLeftToLine className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 overflow-auto p-2">
        <div className="mb-1 flex items-center gap-1.5 px-1.5 font-semibold">
          <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{name ?? t("proLayout.unnamed", { defaultValue: "Current layout" })}</span>
        </div>
        <ul aria-label={t("proLayout.pageElements", { defaultValue: "Layout elements" })} className="space-y-0.5 ps-2">
          <li>{button(t("proLayout.pageSetup", { defaultValue: "Page setup" }), <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />, "page")}</li>
          <li>
            {button(t("proLayout.primaryFrame", { defaultValue: "Map frame" }), <MapIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />, "frame")}
            <details className="ms-2 border-s ps-2">
              <summary className="cursor-pointer truncate py-1 text-muted-foreground">
                {doc?.name ?? (mapId ? t("proLayout.unavailableSource", { defaultValue: "Missing source map" }) : t("proLayout.activeMap", { defaultValue: "Follow active map" }))}
              </summary>
              <ul aria-label={t("proLayout.frameLayerList", { defaultValue: "Layers in map frame" })} className="space-y-1 pb-1 ps-3">
                {frameLayers.map((layer) => <li key={layer.id} className="flex min-w-0 items-center gap-1">
                  <Layers className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate" title={layer.name}>{layer.name}</span>
                  {!layer.visible && <span className="text-muted-foreground">{t("proLayout.hiddenLayer", { defaultValue: "(hidden)" })}</span>}
                </li>)}
              </ul>
            </details>
          </li>
          <li>
            {button(t("proLayout.pageFurnishings", { defaultValue: "Page elements" }), <Box className="h-3.5 w-3.5 text-primary" aria-hidden="true" />, "elements")}
            <ul className="space-y-0.5 border-s ps-2">
              {elementEntries.map(({ id, label }) => (
                <li key={id}>
                  <label className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-accent">
                    <input type="checkbox" checked={layout[id]} disabled={busy || !canEdit}
                      onChange={() => onAction({ type: "visibility", key: id })} />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </div>
      <div aria-hidden="true" className="absolute inset-y-0 end-0 w-1 cursor-col-resize hover:bg-primary/40" onPointerDown={onResizeStart} />
    </aside>
  );
}
