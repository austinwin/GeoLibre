import { styleValue, type GeoLibreLayer } from "@geolibre/core";
import type { Map } from "maplibre-gl";
import { labelLayerId, labelObstacleLayerId } from "./style-layer-ids";

/** Bottom-to-top order. MapLibre places symbol layers top-to-bottom, so
 * higher weights go later. Stable ties preserve the drawing order. */
export function labelPriorityOrder(layers:readonly GeoLibreLayer[], present:(id:string)=>boolean):string[] {
  const rows=layers.map((layer,index)=>({id:labelLayerId(layer.id),obstacle:labelObstacleLayerId(layer.id),labels:styleValue(layer.style,"labels"),index})).filter(row=>present(row.id)||present(row.obstacle));
  const enabled=rows.some(row=>(typeof row.labels.layerWeight==="number"&&Number.isFinite(row.labels.layerWeight))||present(row.obstacle));
  if(!enabled)return [];
  const weight=(n:number|undefined)=>typeof n==="number"&&Number.isFinite(n)?Math.max(-1000,Math.min(1000,n)):0;
  return [...rows.filter(r=>present(r.id)).sort((a,b)=>weight(a.labels.layerWeight)-weight(b.labels.layerWeight)||a.index-b.index).map(r=>r.id),...rows.filter(r=>present(r.obstacle)).map(r=>r.obstacle)];
}
/** Reorder only managed symbol layers, preserving unrelated overlays' relative
 * order. Opt-in weights use the renderer's live cross-source collision index. */
export function applyLabelPriorityOrder(map:Map,layers:readonly GeoLibreLayer[]):void {
  if (!layers.some(layer=>{const labels=styleValue(layer.style,"labels");return typeof labels.layerWeight==="number"||Number(labels.obstacleRadiusPx)>0;})) return;
  const desired=labelPriorityOrder(layers,id=>Boolean(map.getLayer(id)));
  if(desired.length<2)return;
  const ids=new Set(desired);
  const current=map.getLayersOrder();
  let last=-1;
  for(let i=0;i<current.length;i++)if(ids.has(current[i]))last=i;
  if(last<0)return;
  const before=current[last+1];
  const first=last-desired.length+1;
  if(first>=0&&desired.every((id,i)=>current[first+i]===id))return;
  for(const id of desired)map.moveLayer(id,before);
}
