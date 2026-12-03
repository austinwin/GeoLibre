import { DEFAULT_LAYER_STYLE, pluginOwnsPaint, styleValue, useAppStore, type LabelClass, type LabelStyle } from "@geolibre/core";
import { useState } from "react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getAttributePropertyNames } from "../../lib/expression-inputs";
import { getGeometryFlags } from "../panels/style-panel/layer-capabilities";

export function ProLabelingControls() {
  const { t } = useTranslation();
  const [showClasses, setShowClasses] = useState(false);
  const layer = useAppStore((s) => s.layers.find((item) => item.id === s.selectedLayerId));
  const renderer = useAppStore((s) => s.primaryRenderer);
  const canEdit = useAppStore((s) => s.deploymentCapabilities.has("project:edit"));
  const geojson = layer?.geojson;
  const metadata = layer?.metadata;
  const fields = useMemo(() => metadata ? getAttributePropertyNames({ geojson, metadata }) : [], [geojson, metadata]);
  const geometry = useMemo(() => getGeometryFlags({ geojson }), [geojson]);
  if (!layer || layer.type !== "geojson" || pluginOwnsPaint(layer) || renderer !== "maplibre" || !canEdit) return null;
  const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(layer.style, "labels") };
  const adaptive = labels.adaptivePlacement === true && labels.placement === "point" &&
    !labels.allowOverlap && !geometry.hasPolygon && !geometry.hasLine;
  const write = (patch: Partial<LabelStyle>) => {
    const state = useAppStore.getState();
    const current = state.layers.find((item) => item.id === layer.id);
    if (!current || state.selectedLayerId !== current.id || !state.deploymentCapabilities.has("project:edit")) return;
    state.setLayerStyle(current.id, { labels: { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(current.style, "labels"), ...patch } });
  };
  const classes = Array.isArray(labels.classes) ? labels.classes.filter((c) => c && typeof c.id === "string").slice(0, 32) : [];
  const duplicateClass = (c: LabelClass, index: number) => c.enabled && classes.slice(0,index).some(other => other.enabled && other.matchField === c.matchField && (other.matchOperator ?? "equals") === (c.matchOperator ?? "equals") && other.matchValue === c.matchValue);
  const updateClass = (id: string, patch: Partial<LabelClass>) => write({ classes: classes.map((c) => c.id === id ? { ...c, ...patch } : c) });
  const moveClass = (id: string, direction: number) => {
    const index = classes.findIndex((c) => c.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= classes.length) return;
    const next = [...classes]; [next[index], next[target]] = [next[target], next[index]];
    write({ classes: next });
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
        <button type="button" aria-expanded={showClasses} className="rounded-sm border px-1 text-primary hover:bg-accent" onClick={() => setShowClasses((value) => !value)}>{t("proLabel.classes", { defaultValue: "Classes" })} ({classes.length})</button>
        <div className="pro-labeling-caption">{t("proLabel.class", { defaultValue: "Label Class" })}</div>
      </div>
      {showClasses && <div className="w-[320px] shrink-0 space-y-1 overflow-y-auto border-e px-2" style={{ maxHeight: 160 }}>
        <p className="text-muted-foreground">{t("proLabel.classHint", { defaultValue: "First matching class wins. Lower priority places first. Unmatched features use the base label." })}</p>
        <button type="button" disabled={classes.length >= 32 || !fields.length} className="border px-2 py-0.5 text-primary disabled:opacity-40" onClick={() => write({ classes: [...classes, { id: crypto.randomUUID(), name: `Class ${classes.length + 1}`, enabled: true, matchField: fields[0] ?? "", matchValue: "", labelField: labels.field || fields[0] || "", size: labels.size, color: labels.color, priority: classes.length * 10 }] })}>{t("proLabel.addClass", { defaultValue: "Add class" })}</button>
        {classes.map((c, index) => <fieldset key={c.id} className="space-y-1 border p-1">
          <div className="flex items-center gap-1">
            <input type="checkbox" checked={c.enabled} aria-label={t("proLabel.classEnabled", { defaultValue: "Enable class" })} onChange={(event) => updateClass(c.id, { enabled: event.target.checked })} />
            <input className="min-w-0 flex-1 border bg-background px-1" aria-label={t("proLabel.className", { defaultValue: "Class name" })} value={c.name} onChange={(event) => updateClass(c.id, { name: event.target.value })} />
            <button type="button" aria-label="Move class up" disabled={index === 0} onClick={() => moveClass(c.id, -1)}>↑</button>
            <button type="button" aria-label="Move class down" disabled={index === classes.length - 1} onClick={() => moveClass(c.id, 1)}>↓</button>
            <button type="button" aria-label="Remove class" onClick={() => write({ classes: classes.filter((item) => item.id !== c.id) })}>×</button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <label>{t("proLabel.matchField", { defaultValue: "Match field" })}<select className="w-full border bg-background" value={c.matchField} onChange={(event) => updateClass(c.id, { matchField: event.target.value })}><option value="">—</option>{fields.map((field) => <option key={field}>{field}</option>)}</select></label>
            <label>{t("proLabel.matchOperator", {defaultValue:"Match operator"})}<select className="w-full border bg-background" value={c.matchOperator ?? "equals"} onChange={event => updateClass(c.id,{matchOperator:event.target.value as LabelClass["matchOperator"]})}><option value="equals">Equals</option><option value="not-equals">Not equal</option><option value="contains">Contains</option></select></label>
            <label>{t("proLabel.matchValue", { defaultValue: "Match value" })}<input className="w-full border bg-background" value={c.matchValue} onChange={(event) => updateClass(c.id, { matchValue: event.target.value })} /></label>
            <label>{t("proLabel.field", { defaultValue: "Field" })}<select className="w-full border bg-background" value={c.labelField} onChange={(event) => updateClass(c.id, { labelField: event.target.value })}><option value="">—</option>{fields.map((field) => <option key={field}>{field}</option>)}</select></label>
            <label>{t("proLabel.prefix",{defaultValue:"Prefix"})}<input className="w-full border bg-background" maxLength={128} value={c.prefix ?? ""} onChange={event => updateClass(c.id,{prefix:event.target.value})}/></label>
            <label>{t("proLabel.suffix",{defaultValue:"Suffix"})}<input className="w-full border bg-background" maxLength={128} value={c.suffix ?? ""} onChange={event => updateClass(c.id,{suffix:event.target.value})}/></label>
            <label>{t("proLabel.wrap",{defaultValue:"Wrap width (em)"})}<input className="w-full border bg-background" type="number" min={1} max={1000} value={c.maxWidth ?? labels.maxWidth} onChange={event => {if(Number.isFinite(event.target.valueAsNumber)) updateClass(c.id,{maxWidth:Math.max(1,Math.min(1000,event.target.valueAsNumber))});}}/></label>
            <label>{adaptive ? t("proLabel.classPreferredAnchor",{defaultValue:"Preferred anchor"}) : t("proLabel.classAnchor",{defaultValue:"Fixed anchor"})}<select className="w-full border bg-background" value={c.anchor??""} disabled={labels.placement!=="point"} onChange={event=>updateClass(c.id,{anchor:(event.target.value||undefined) as LabelClass["anchor"]})}><option value="">Inherit</option>{["center","left","right","top","bottom","top-left","top-right","bottom-left","bottom-right"].map(anchor=><option key={anchor}>{anchor}</option>)}</select></label>
            <label>{t("proLabel.weightField",{defaultValue:"Weight field"})}<select className="w-full border bg-background" value={c.weightField??""} onChange={event=>updateClass(c.id,{weightField:event.target.value,weightMultiplier:c.weightMultiplier??1})}><option value="">None</option>{fields.map(field=><option key={field}>{field}</option>)}</select></label>
            <label>{t("proLabel.weightMultiplier",{defaultValue:"Weight factor"})}<input type="number" min={-1000} max={1000} value={c.weightMultiplier??1} disabled={!c.weightField} className="w-full border bg-background" onChange={event=>{if(Number.isFinite(event.target.valueAsNumber))updateClass(c.id,{weightMultiplier:Math.max(-1000,Math.min(1000,event.target.valueAsNumber))})}}/></label>
            <label>{t("proLabel.priority", { defaultValue: "Priority" })}<input className="w-full border bg-background" type="number" min={0} max={1000} value={c.priority} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) updateClass(c.id, { priority: Math.max(0, Math.min(1000, event.target.valueAsNumber)) }); }} /></label>
            <label>{t("proLabel.size", { defaultValue: "Size (px)" })}<input className="w-full border bg-background" type="number" min={1} max={96} value={c.size} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) updateClass(c.id, { size: Math.max(1, Math.min(96, event.target.valueAsNumber)) }); }} /></label>
            <label>{t("proLabel.color", { defaultValue: "Color" })}<input type="color" value={/^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#111827"} onChange={(event) => updateClass(c.id, { color: event.target.value })} /></label>
          </div>
          {c.enabled && c.weightField && !fields.includes(c.weightField) && <p role="status" className="text-amber-700">{t("proLabel.missingWeightField",{defaultValue:"Weight field is missing; choose an existing attribute."})}</p>}
          {duplicateClass(c,index) && <p role="status" className="text-amber-700">{t("proLabel.shadowed",{defaultValue:"An earlier class has the same predicate; this class cannot win."})}</p>}
          {c.enabled && (!fields.includes(c.matchField) || !fields.includes(c.labelField)) && <p role="status" className="text-amber-700">{t("proLabel.missingField",{defaultValue:"Choose existing match and label fields."})}</p>}
        </fieldset>)}
      </div>}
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
        <label>{t("proLabel.layerWeight",{defaultValue:"Layer priority"})}<input type="number" min={-1000} max={1000} value={labels.layerWeight??""} placeholder="Auto" onChange={event=>{if(event.target.value==="")write({layerWeight:undefined});else if(Number.isFinite(event.target.valueAsNumber))write({layerWeight:Math.max(-1000,Math.min(1000,event.target.valueAsNumber))});}}/></label>
        <label>{t("proLabel.obstacle",{defaultValue:"Point obstacle radius (px)"})}<input type="number" min={0} max={128} value={labels.obstacleRadiusPx??0} disabled={!geometry.hasPoint||geometry.hasLine||geometry.hasPolygon} onChange={event=>{if(Number.isFinite(event.target.valueAsNumber))write({obstacleRadiusPx:Math.max(0,Math.min(128,event.target.valueAsNumber))})}}/></label>
        <div className="pro-labeling-caption">{t("proLabel.weights",{defaultValue:"Placement Weights"})}</div>
      </div>
      <div className="pro-labeling-group">
        <label>{t("proLabel.offset", { defaultValue: "Preferred offset (em)" })}<input type="number" min={0} max={10} step={0.25} value={labels.adaptiveOffset ?? 0.75} disabled={!labels.adaptivePlacement || labels.allowOverlap || labels.placement !== "point" || geometry.hasPolygon || geometry.hasLine} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ adaptiveOffset: Math.max(0, Math.min(10, event.target.valueAsNumber)) }); }} /></label>
        <label>{t("proLabel.curve", { defaultValue: "Maximum glyph angle" })}<input type="number" min={0} max={90} step={5} value={labels.maxLineAngle ?? 45} disabled={labels.placement !== "line"} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) write({ maxLineAngle: Math.max(0, Math.min(90, event.target.valueAsNumber)) }); }} /></label>
        <div className="pro-labeling-caption">{t("proLabel.fitting", { defaultValue: "Fitting Strategy" })}</div>
      </div>
    </div>
  );
}
