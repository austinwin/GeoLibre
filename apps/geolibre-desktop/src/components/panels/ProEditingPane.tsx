import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore, resolveLayerCapabilities } from "@geolibre/core";
import { canEditLayerGeometry } from "@geolibre/plugins/geo-editor-state";
import { Pencil, Plus, Save, X, TableProperties, Search } from "lucide-react";
import { openLayerAttributeTable } from "../../lib/selection-actions";
import { PRO_CREATE_PANEL, PRO_ATTRIBUTES_PANEL } from "../layout/pro-editing-panels";

interface Props {
  id:string; editTarget:string|null;
  canEditLayer:(id:string)=>boolean;
  onToggle:(id:string, options?:{askForTemplate?:boolean})=>Promise<void>;
  onCancel:()=>void;
  onEditFeature:(id:string,featureId:string)=>Promise<void>;
}
/** Uses the existing editor session, ArcGIS feature templates and writeback
 * path. It never creates a second edit session or edits a source directly. */
export function ProEditingPane({id,editTarget,canEditLayer,onToggle,onCancel,onEditFeature}:Props) {
  const {t}=useTranslation();
  const [query,setQuery]=useState("");
  const [busy,setBusy]=useState(false);
  const layers=useAppStore(s=>s.layers);
  const selectedLayerId=useAppStore(s=>s.selectedLayerId);
  const selectedIds=useAppStore(s=>s.selectedFeatureIds);
  const selectedId=useAppStore(s=>s.selectedFeatureId);
  const allowed=useAppStore(s=>s.deploymentCapabilities.has("project:edit"));
  const selected=layers.find(l=>l.id===selectedLayerId);
  const create=id===PRO_CREATE_PANEL;
  const attributes=id===PRO_ATTRIBUTES_PANEL;
  const candidates=layers.filter(l=>allowed&&canEditLayer(l.id)&&(create?resolveLayerCapabilities(l).create:resolveLayerCapabilities(l).update)&&canEditLayerGeometry(l)&&l.name.toLowerCase().includes(query.toLowerCase()));
  const run=async(action:()=>Promise<void>)=>{if(busy)return;setBusy(true);try{await action()}finally{setBusy(false)}};
  if(attributes) {
    const feature=selected?.geojson?.features.find((f,index)=>String(f.id??index)===selectedId);
    return <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="font-medium">{selected?.name??t("proEdit.noLayer",{defaultValue:"Select a layer"})}</div>
      <div>{t("proEdit.selected",{defaultValue:"{{count}} selected",count:selectedIds.length})}</div>
      {feature ? <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] border">{Object.entries(feature.properties??{}).filter(([key])=>!key.startsWith("__")).map(([key,value])=><div key={key} className="contents"><dt className="break-all border-b bg-muted/40 p-1.5">{key}</dt><dd className="break-all border-b p-1.5">{value==null?"":typeof value==="object"?JSON.stringify(value):String(value)}</dd></div>)}</dl>:<p className="text-muted-foreground">{t("proEdit.selectFeature",{defaultValue:"Select a feature to inspect its attributes."})}</p>}
      <button type="button" disabled={!selected||!resolveLayerCapabilities(selected).query} className="flex items-center gap-2 border px-2 py-1.5 hover:bg-accent disabled:opacity-40" onClick={()=>selected&&openLayerAttributeTable(selected.id)}><TableProperties className="h-4 w-4"/>{t("proEdit.openTable",{defaultValue:"Open attribute table"})}</button>
      <button type="button" disabled={!selected||!allowed||!canEditLayer(selected.id)||!resolveLayerCapabilities(selected).update} className="flex items-center gap-2 border px-2 py-1.5 hover:bg-accent disabled:opacity-40" onClick={()=>{if(selected){openLayerAttributeTable(selected.id);useAppStore.getState().requestAttributeTableEdit(selected.id)}}}><Pencil className="h-4 w-4"/>{t("proEdit.editAttributes",{defaultValue:"Edit attributes in table"})}</button>
    </div>;
  }
  return <div className="flex min-h-0 flex-1 flex-col gap-2 p-3 text-xs">
    <div className="relative"><Search className="absolute start-2 top-2 h-3.5 w-3.5 text-muted-foreground"/><input className="h-7 w-full border bg-background ps-7" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("proEdit.searchLayers",{defaultValue:"Search editable layers"})} aria-label={t("proEdit.searchLayers",{defaultValue:"Search editable layers"})}/></div>
    <p className="text-muted-foreground">{create?t("proEdit.createHint",{defaultValue:"Choose a target layer to start a creation session. Use the editor's drawing tools on the map; feature templates are offered where available."}):t("proEdit.modifyHint",{defaultValue:"Choose a layer or selected feature, then use the editor's geometry tools. Save or cancel the session here."})}</p>
    {editTarget&&<div className="space-y-2 border bg-accent/30 p-2"><p className="font-medium">{t("proEdit.editing",{defaultValue:"Editing"})}: {layers.find(l=>l.id===editTarget)?.name??editTarget}</p><div className="flex gap-1"><button type="button" disabled={busy||!allowed||!canEditLayer(editTarget)} onClick={()=>void run(()=>onToggle(editTarget))} className="flex flex-1 items-center gap-1 border bg-background p-1.5 hover:bg-accent"><Save className="h-3.5 w-3.5"/>{t("common.save")}</button><button type="button" disabled={busy} onClick={onCancel} className="flex flex-1 items-center gap-1 border bg-background p-1.5 hover:bg-accent"><X className="h-3.5 w-3.5"/>{t("common.cancel")}</button></div></div>}
    {!create&&selected&&selectedId!==null&&candidates.some(l=>l.id===selected.id)&&<button type="button" disabled={busy||Boolean(editTarget&&editTarget!==selected.id)} className="flex items-center gap-2 border p-2 text-start hover:bg-accent disabled:opacity-40" onClick={()=>void run(()=>onEditFeature(selected.id,selectedId))}><Pencil className="h-4 w-4"/>{t("proEdit.modifySelected",{defaultValue:"Modify selected feature"})}</button>}
    <div className="min-h-0 flex-1 overflow-y-auto border">{candidates.map(layer=><button key={layer.id} type="button" disabled={busy||Boolean(editTarget)} onClick={()=>void run(()=>onToggle(layer.id,{askForTemplate:create}))} className="flex w-full items-center gap-2 border-b p-2 text-start hover:bg-accent disabled:opacity-40"><span className="flex h-8 w-8 shrink-0 items-center justify-center border bg-muted/30">{create?<Plus className="h-4 w-4 text-primary"/>:<Pencil className="h-4 w-4 text-primary"/>}</span><span className="min-w-0 flex-1 truncate">{layer.name}</span></button>)}{!candidates.length&&<p className="p-2 text-muted-foreground">{t("proEdit.empty",{defaultValue:"No editable geometry layers."})}</p>}</div>
  </div>;
}
