import type { AlgorithmParameter } from "@geolibre/processing";
import { useTranslation } from "react-i18next";
import { validateParameterValue } from "./processing-validation";

export interface ProcessingEnvironmentBindings {
  parameters:readonly AlgorithmParameter[];
  values:Record<string,unknown>;
  onChange:(id:string,value:unknown)=>void;
  isVisible:(p:AlgorithmParameter)=>boolean;
  viewport?:()=>[number,number,number,number]|null;
  output?:{label:string;value:string;onChange:(value:string)=>void};
  disabled?:boolean;
}
/** Only present environment controls that actually write the current tool's
 * declared parameters. Map CRS is not silently substituted for source CRS. */
export function ProcessingEnvironmentFields({bindings:b}:{bindings:ProcessingEnvironmentBindings}) {
  const {t}=useTranslation();
  const crs=b.parameters.filter(p=>["dst_crs","target_crs","source_crs","input_crs","crs"].includes(p.id)&&b.isVisible(p));
  const extent=["west","south","east","north"].map(id=>b.parameters.find(p=>p.id===id));
  const hasExtent=extent.every(Boolean);
  const source=b.parameters.find(p=>p.id==="source"&&p.options?.some(o=>o.value==="bbox"));
  const boundsVisible=hasExtent&&extent.every(p=>p&&b.isVisible(p));
  const field=(p:AlgorithmParameter)=>{const error=validateParameterValue(p,b.values[p.id]);return <label key={p.id} className="flex flex-col gap-1"><span>{p.label}</span><input type={p.type==="number"?"number":"text"} disabled={b.disabled} min={p.min} max={p.max} step={p.step??"any"} value={String(b.values[p.id]??"")} aria-invalid={Boolean(error)} onChange={e=>b.onChange(p.id,p.type==="number"?(e.target.value===""?undefined:e.target.valueAsNumber):e.target.value)} className="h-7 w-full border bg-background px-2"/>{error&&<span className="text-destructive">{error}</span>}</label>};
  return <div className="space-y-3">
    {b.output&&<label className="flex flex-col gap-1"><span>{b.output.label}</span><input className="h-7 border bg-background px-2" disabled={b.disabled} value={b.output.value} onChange={e=>b.output!.onChange(e.target.value)}/></label>}
    {crs.length>0&&<fieldset className="space-y-2 border p-2"><legend className="font-medium">{t("proGP.crsSettings",{defaultValue:"Coordinate systems"})}</legend>{crs.map(field)}</fieldset>}
    {hasExtent&&<fieldset className="space-y-2 border p-2"><legend className="font-medium">{t("proGP.extent",{defaultValue:"Processing extent"})}</legend>
      {source&&<label className="flex flex-col gap-1">{source.label}<select className="h-7 border bg-background" value={String(b.values.source??source.default??"")} disabled={b.disabled} onChange={e=>b.onChange(source.id,e.target.value)}>{source.options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
      {b.viewport&&<button type="button" disabled={b.disabled} className="w-full border p-1.5 hover:bg-accent" onClick={()=>{const box=b.viewport?.();if(!box||!box.every(Number.isFinite))return;if(source)b.onChange(source.id,"bbox");["west","south","east","north"].forEach((id,i)=>b.onChange(id,Number(box[i].toFixed(6))));}}>{t("proGP.useViewport",{defaultValue:"Use current map extent"})}</button>}
      {boundsVisible&&<div className="grid grid-cols-2 gap-2">{extent.flatMap(p=>p?[field(p)]:[])}</div>}
    </fieldset>}
    {!b.output&&!crs.length&&!hasExtent&&<p className="text-muted-foreground">{t("proGP.noOverrides",{defaultValue:"This tool does not declare additional environment overrides."})}</p>}
  </div>;
}
