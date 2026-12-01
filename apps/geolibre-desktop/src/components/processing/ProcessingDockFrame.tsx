import { DISTANCE_UNIT_OPTIONS, isDistanceUnit } from "@geolibre/processing";
import { ProcessingEnvironmentFields, type ProcessingEnvironmentBindings } from "./ProcessingEnvironmentFields";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@geolibre/core";

/** Shared desktop shell; environment controls bind to the same live parameter state as the runner. */
export function ProcessingDockFrame({ host, title, onBack, children, environments }: {
  host: HTMLDivElement; title: string; onBack: () => void; children: ReactNode;
  environments?: ProcessingEnvironmentBindings;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"parameters" | "environments">("parameters");
  const unit = useAppStore(s => s.preferences.map.processingDistanceUnit);
  const crs = useAppStore(s => s.preferences.map.mapCrs);
  const canEdit = useAppStore(s=>s.deploymentCapabilities.has("project:edit")&&!s.collaboration.isActive&&!s.collaboration.connecting);
  return createPortal(
    <section className="pro-gp-dock flex h-full min-h-0 flex-col bg-card" aria-label={title}>
      <header className="flex shrink-0 items-center gap-2 border-b px-2 py-1.5">
        <button type="button" className="flex h-7 w-7 items-center justify-center hover:bg-accent focus-visible:outline focus-visible:outline-primary" onClick={onBack} aria-label={t("proGP.back", { defaultValue: "Back to tools" })}><ArrowLeft className="h-4 w-4" /></button>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h3>
      </header>
      <div className="flex shrink-0 border-b" role="group" aria-label={t("proGP.toolTabs", { defaultValue: "Tool settings" })}>
        <button type="button" aria-pressed={tab === "parameters"} onClick={() => setTab("parameters")} className="border-b-2 border-transparent px-3 py-2 text-xs aria-pressed:border-primary aria-pressed:text-primary">{t("proGP.parameters", { defaultValue: "Parameters" })}</button>
        <button type="button" aria-pressed={tab === "environments"} onClick={() => setTab("environments")} className="flex items-center gap-1 border-b-2 border-transparent px-3 py-2 text-xs aria-pressed:border-primary aria-pressed:text-primary"><Settings2 className="h-3 w-3" />{t("proGP.environments", { defaultValue: "Environments" })}</button>
      </div>
      <div hidden={tab !== "parameters"} className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
      {tab === "environments" && <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        <p className="text-muted-foreground">{t("proGP.environmentHint", { defaultValue: "Set supported overrides below. Project distance preference applies to new tools. The map coordinate system does not automatically set the processing CRS." })}</p>
        <dl className="space-y-2"><div><dt className="font-medium">{t("proGP.distanceUnit", { defaultValue: "Preferred distance unit" })}</dt><dd><select aria-label={t("proGP.distanceUnit",{defaultValue:"Preferred distance unit"})} className="h-7 w-full border bg-background" disabled={!canEdit} value={unit??""} onChange={e=>{const state=useAppStore.getState();if(!state.deploymentCapabilities.has("project:edit")||state.collaboration.isActive||state.collaboration.connecting)return;state.setPreferences({...state.preferences,map:{...state.preferences.map,processingDistanceUnit:isDistanceUnit(e.target.value)?e.target.value:undefined}})}}><option value="">{t("proGP.toolDefault",{defaultValue:"Tool default"})}</option>{DISTANCE_UNIT_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></dd></div><div><dt className="font-medium">{t("proGP.mapCrs", { defaultValue: "Map coordinate system" })}</dt><dd className="break-all">{typeof crs === "string" ? crs : t("proGP.projectCrs", { defaultValue: "Project map settings" })}</dd></div></dl>
        {environments&&<ProcessingEnvironmentFields bindings={environments}/>}
      </div>}
    </section>, host
  );
}
