import { DEFAULT_LAYER_STYLE, pluginOwnsPaint, styleValue, useAppStore, type LabelStyle } from "@geolibre/core";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getAttributePropertyNames } from "../../lib/expression-inputs";
import { getGeometryFlags } from "../panels/style-panel/layer-capabilities";

export function ProLabelingControls() {
  const { t } = useTranslation();
  const layer = useAppStore((s) => s.layers.find((item) => item.id === s.selectedLayerId));
  const renderer = useAppStore((s) => s.primaryRenderer);
  const canEdit = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const geojson = layer?.geojson;
  const metadata = layer?.metadata;
  const fields = useMemo(() => metadata ? getAttributePropertyNames({ geojson, metadata }) : [], [geojson, metadata]);
  const geometry = useMemo(() => getGeometryFlags({ geojson }), [geojson]);
  if (!layer || layer.type !== "geojson" || pluginOwnsPaint(layer) || renderer !== "maplibre" || !canEdit) return null;
  const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(layer.style, "labels") };
  const write = (patch: Partial<LabelStyle>) => {
    const state = useAppStore.getState();
    const current = state.layers.find((item) => item.id === layer.id);
    if (!current || state.selectedLayerId !== current.id || !state.deploymentCapabilities.has("project:edit")) return;
    state.setLayerStyle(current.id, { labels: { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(current.style, "labels"), ...patch } });
  };
  return (
    <div className="pro-labeling-controls flex shrink-0 items-stretch text-xs">
      <div className="pro-labeling-group">
        <label>{t("proLabel.field", { defaultValue: "Field" })}
          <select aria-label={t("proLabel.field", { defaultValue: "Field" })} value={labels.field} onChange={(event) => write({ field: event.target.value })}>
            <option value="">{t("style.labels.selectField")}</option>
            {fields.map((field) => <option key={field} value={field}>{field}</option>)}
          </select>
        </label>
        <label className="!flex items-center gap-1"><input type="checkbox" checked={labels.enabled} onChange={(event) => write({ enabled: event.target.checked })} />{t("proLabel.enable", { defaultValue: "Label features" })}</label>
        <div className="pro-labeling-caption">{t("proLabel.class", { defaultValue: "Label Class" })}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.minZoom", { defaultValue: "In beyond (zoom)" })}<input type="number" min={0} max={labels.maxZoom} step={1} value={labels.minZoom} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ minZoom: Math.max(0, Math.min(labels.maxZoom, event.target.valueAsNumber)) }); }} /></label>
        <label>{t("proLabel.maxZoom", { defaultValue: "Out beyond (zoom)" })}<input type="number" min={labels.minZoom} max={24} step={1} value={labels.maxZoom} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ maxZoom: Math.min(24, Math.max(labels.minZoom, event.target.valueAsNumber)) }); }} /></label>
        <div className="pro-labeling-caption">{t("proLabel.range", { defaultValue: "Visibility Range" })}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.size", { defaultValue: "Size (px)" })}<input type="number" min={1} max={96} value={labels.size} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ size: Math.max(1, Math.min(96, event.target.valueAsNumber)) }); }} /></label>
        <label>{t("proLabel.color", { defaultValue: "Color" })}<input type="color" value={/^#[0-9a-f]{6}$/i.test(labels.color) ? labels.color : "#111827"} onChange={(event) => write({ color: event.target.value })} /></label>
        <div className="pro-labeling-caption">{t("proLabel.symbol", { defaultValue: "Text Symbol" })}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.position", { defaultValue: "Placement" })}<select value={labels.placement} onChange={(event) => write({ placement: event.target.value === "line" ? "line" : "point" })}><option value="point">{t("style.labels.placementPoint")}</option><option value="line">{t("style.labels.placementLine")}</option></select></label>
        <label className="!flex items-center gap-1"><input type="checkbox" checked={labels.adaptivePlacement === true} disabled={labels.placement !== "point" || labels.allowOverlap || geometry.hasPolygon || geometry.hasLine} onChange={(event) => write({ adaptivePlacement: event.target.checked })} />{t("proLabel.adaptive", { defaultValue: "Try alternate positions" })}</label>
        <div className="pro-labeling-caption">{t("proLabel.placement", { defaultValue: "Label Placement" })}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.padding", { defaultValue: "Collision clearance (px)" })}<input type="number" min={0} max={32} value={labels.collisionPadding ?? 2} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ collisionPadding: Math.max(0, Math.min(32, event.target.valueAsNumber)) }); }} /></label>
        <label className="!flex items-center gap-1"><input type="checkbox" checked={labels.allowOverlap} onChange={(event) => write({ allowOverlap: event.target.checked })} />{t("style.labels.allowOverlap", { defaultValue: "Allow overlap" })}</label>
        <div className="pro-labeling-caption">{t("proLabel.conflicts", { defaultValue: "Conflict Detection" })}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.offset", { defaultValue: "Preferred offset (em)" })}<input type="number" min={0} max={10} step={0.25} value={labels.adaptiveOffset ?? 0.75} disabled={!labels.adaptivePlacement || labels.allowOverlap || labels.placement !== "point" || geometry.hasPolygon || geometry.hasLine} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ adaptiveOffset: Math.max(0, Math.min(10, event.target.valueAsNumber)) }); }} /></label>
        <label>{t("proLabel.curve", { defaultValue: "Maximum glyph angle" })}<input type="number" min={0} max={90} step={5} value={labels.maxLineAngle ?? 45} disabled={labels.placement !== "line"} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ maxLineAngle: Math.max(0, Math.min(90, event.target.valueAsNumber)) }); }} /></label>
        <div className="pro-labeling-caption">{t("proLabel.fitting", { defaultValue: "Fitting Strategy" })}</div>
      </div>
    </div>
  );
}
