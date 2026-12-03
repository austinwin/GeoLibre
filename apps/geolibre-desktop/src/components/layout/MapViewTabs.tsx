import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Map, Plus, Pencil, X } from "lucide-react";
import { MAX_NAMED_MAP_VIEWS, canChangeNamedMaps, openNamedMapDocuments, readNamedMapViews, useAppStore } from "@geolibre/core";
import { getGeometryEditTargetLayerId, subscribeGeometryEdit } from "@geolibre/plugins/geo-editor-state";

/** Professional workspace tabs operate the primary map, so all existing
 * editing, table, and ribbon commands still address the visible workspace.
 */
export function MapViewTabs({ mapActive = true, workspaceBusy = false, onShowMap }: { mapActive?: boolean; workspaceBusy?: boolean; onShowMap?: () => void }) {
  const { t } = useTranslation();
  const metadata = useAppStore((s) => s.metadata);
  const primaryLabel = useAppStore((s) => s.primaryMapLabel);
  const canChangeMaps = useAppStore(canChangeNamedMaps);
  const geometryEditing = useSyncExternalStore(subscribeGeometryEdit, getGeometryEditTargetLayerId) !== null;
  const collection = useMemo(() => readNamedMapViews(metadata), [metadata]);
  const openMaps = useMemo(() => openNamedMapDocuments(collection), [collection]);
  const tabsRef = useRef<HTMLDivElement>(null);
  const create = useAppStore((s) => s.createNamedMapView);
  const activate = useAppStore((s) => s.activateNamedMapView);
  const rename = useAppStore((s) => s.renameNamedMapView);
  const close = useAppStore((s) => s.closeNamedMapView);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [copyLayers, setCopyLayers] = useState(false);
  const blocked = !canChangeMaps || geometryEditing || workspaceBusy;
  const commit = () => {
    if (!name.trim() || blocked) return;
    if (editing === "new") create(name, { copyLayers });
    else if (editing) rename(editing, name);
    setEditing(null);
  };
  return (
    <div ref={tabsRef} role="group" className="pro-document-tabs hidden h-8 shrink-0 items-stretch gap-0.5 overflow-x-auto border-b bg-muted/30 px-1 md:flex" aria-label={t("proMap.views", { defaultValue: "Map view tabs" })}>
      {collection.documents.length === 0 && (
        <button type="button" data-pro-document-tab="" data-active={mapActive} aria-pressed={mapActive} disabled={workspaceBusy} onClick={onShowMap}
          className={`flex shrink-0 items-center gap-1 border-x border-b-2 px-3 text-xs font-medium ${mapActive ? "border-primary bg-primary text-primary-foreground" : "border-transparent hover:bg-accent"}`}>
          <Map className="h-3.5 w-3.5" aria-hidden="true" />{primaryLabel || t("proMap.map", { defaultValue: "Map" })}
        </button>
      )}
      {openMaps.map((doc) => {
        const currentMap = doc.id === collection.activeId;
        const active = mapActive && currentMap;
        return <div key={doc.id} data-pro-document-tab="" data-active={active} className={`flex shrink-0 items-center gap-0.5 border-x border-b-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-transparent hover:bg-accent"}`}>
          <button type="button" aria-pressed={active} data-map-tab="" disabled={workspaceBusy || (blocked && !currentMap)} className="flex h-full max-w-44 items-center gap-1 px-2 text-xs" onClick={() => { onShowMap?.(); activate(doc.id); }}><Map className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{doc.name}</span></button>
          {active && !blocked && <button type="button" className="p-1 hover:bg-foreground/15" aria-label={t("proMap.rename", { defaultValue: "Rename map view" })} onClick={() => { setEditing(doc.id); setName(doc.name); }}><Pencil className="h-3 w-3" /></button>}
          {!blocked && openMaps.length > 1 && (
            <button
              type="button"
              className="p-1 hover:bg-foreground/15"
              aria-label={t("proMap.closeTab", { defaultValue: "Close {{name}} tab", name: doc.name })}
              onClick={() => {
                close(doc.id);
                if (!mapActive) return;
                requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLButtonElement>('[data-map-tab][aria-pressed="true"]')?.focus());
              }}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>;
      })}
      <button type="button" className="flex shrink-0 items-center px-2 hover:bg-accent disabled:opacity-40" disabled={blocked || collection.documents.length >= MAX_NAMED_MAP_VIEWS} aria-label={t("proMap.add", { defaultValue: "New map view" })} title={t("proMap.add", { defaultValue: "New map view" })} onClick={() => { onShowMap?.(); setEditing("new"); setCopyLayers(false); setName(`Map ${Math.max(2, collection.documents.length + 1)}`); }}><Plus className="h-4 w-4" /></button>
      {editing && <form className="flex shrink-0 items-center gap-1" onSubmit={(event) => { event.preventDefault(); commit(); }}><input autoFocus className="h-6 w-32 border bg-background px-1 text-xs" value={name} maxLength={128} aria-label={t("proMap.name", { defaultValue: "Map view name" })} onChange={(event) => setName(event.target.value)} />{editing === "new" && (
        <label className="flex items-center gap-1 whitespace-nowrap px-1 text-xs">
          <input type="checkbox" checked={copyLayers} onChange={(event) => setCopyLayers(event.currentTarget.checked)} />
          {t("proMap.copyLayers", { defaultValue: "Copy current layers" })}
        </label>
      )}<button type="submit" className="border px-1 text-xs" disabled={blocked || !name.trim()}>{t("common.save")}</button><button type="button" aria-label={t("common.cancel")} onClick={() => setEditing(null)}><X className="h-3.5 w-3.5" /></button></form>}
    </div>
  );
}
