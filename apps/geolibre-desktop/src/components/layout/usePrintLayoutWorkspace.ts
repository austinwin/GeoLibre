import { useCallback, useMemo, useRef, useState } from "react";
import { LayoutTemplate, Map } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Command } from "../../lib/commands";
import type { LayoutWorkspaceActionHandler } from "./print-layout/workspace-actions";
import { canChangeNamedMaps, NAMED_MAP_VIEWS_KEY, openNamedMapIds, projectMapLayers, readNamedMapViews, readNamedPrintLayouts, scrubPrintLayoutForLayers, useAppStore } from "@geolibre/core";

/** Session tabs are separate from the layouts saved with the project. */
export function usePrintLayoutWorkspace(generation: number, enabled: boolean) {
  const { t } = useTranslation();
  const metadata = useAppStore((state) => state.metadata);
  const collection = useMemo(() => readNamedPrintLayouts(metadata), [metadata]);
  const mapMetadata = metadata[NAMED_MAP_VIEWS_KEY];
  const maps = useMemo(() => readNamedMapViews({ [NAMED_MAP_VIEWS_KEY]: mapMetadata }), [mapMetadata]);
  const canChangeMaps = useAppStore(canChangeNamedMaps);
  const [session, setSession] = useState({ generation, ids: [] as string[], selected: null as string | null, revision: 0 });
  const [editorVisible, setEditorVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const handler = useRef<LayoutWorkspaceActionHandler | null>(null);
  const registerActions = useCallback((next: LayoutWorkspaceActionHandler) => {
    handler.current = next;
    return () => { if (handler.current === next) handler.current = null; };
  }, []);
  if (session.generation !== generation) {
    setSession({ generation, ids: [], selected: null, revision: 0 });
    setEditorVisible(true);
    setBusy(false);
  }
  const active = enabled && session.generation === generation && session.selected !== null;
  const visible = active && editorVisible;
  const tabs = session.ids.flatMap((id) => {
    const name = collection.documents.find((document) => document.id === id)?.name;
    return (id === "" && collection.documents.length === 0) || name ? [{ id, name }] : [];
  });

  const open = (requestedId?: string) => {
    if (!enabled || busy) return;
    const state = useAppStore.getState();
    const current = readNamedPrintLayouts(state.metadata);
    const id = requestedId ?? current.activeId ?? "";
    if (id && !current.documents.some((document) => document.id === id)) return;
    if (id && id !== current.activeId) {
      const target = current.documents.find((document) => document.id === id);
      if (!target) return;
      const layerIds = new Set(projectMapLayers(state).map((layer) => layer.id));
      // The root holds the freshest edits. Capture them before activating the
      // target; scrub references to layers that have since been deleted.
      const layout = scrubPrintLayoutForLayers(target.layout, layerIds);
      const documents = current.documents.map((document) => document.id === id
        ? { ...document, layout }
        : document.id === current.activeId
          ? { ...document, layout: state.printLayout }
          : document);
      state.setNamedPrintLayouts({ ...current, activeId: id, documents }, layout);
    }
    setEditorVisible(true);
    setSession((previous) => ({
      ...previous,
      ids: previous.ids.includes(id) ? previous.ids : [...previous.ids, id],
      selected: id,
      revision: previous.revision + 1,
    }));
  };
  const showMap = () => {
    if (!busy) setSession((previous) => ({ ...previous, selected: null }));
  };
  const close = (id: string) => {
    if (busy) return;
    setSession((previous) => ({
      ...previous,
      ids: previous.ids.filter((tab) => tab !== id),
      selected: previous.selected === id ? null : previous.selected,
    }));
  };
  const onEditorLayoutChanged = useCallback((id: string | null) => {
    const next = id ?? "";
    setSession((previous) => ({
      ...previous,
      ids: [...new Set([...previous.ids.filter((tab) => tab !== ""), next])],
      selected: next,
    }));
  }, []);

  const onAction: LayoutWorkspaceActionHandler = (action) => {
    if (visible && !busy) handler.current?.(action);
  };
  const documentCommands: Command[] = [];
  if (enabled) {
    const openMaps = new Set(openNamedMapIds(maps));
    const disabledReason = busy ? t("proLayout.workspaceBusy", { defaultValue: "Finish the current layout operation first." }) : undefined;
    for (const map of maps.documents) {
      documentCommands.push({
        id: `workspace.document.map.${map.id}`,
        title: t("proLayout.openMapDocument", { defaultValue: "Open map: {{name}}", name: map.name }),
        detail: openMaps.has(map.id) ? t("proLayout.documentOpen", { defaultValue: "Open" }) : t("proLayout.documentClosed", { defaultValue: "Closed" }),
        group: "Project maps", icon: Map, keywords: `${map.name} catalog map view`,
        disabledReason: disabledReason ?? (!canChangeMaps ? t("proLayout.finishMapEdits", { defaultValue: "Save or cancel your edits before switching maps." }) : undefined),
        run: () => {
          if (busy || !canChangeNamedMaps(useAppStore.getState())) return;
          showMap();
          useAppStore.getState().activateNamedMapView(map.id);
        },
      });
    }
    for (const document of collection.documents) {
      documentCommands.push({
        id: `workspace.document.layout.${document.id}`,
        title: t("proLayout.openLayoutDocument", { defaultValue: "Open layout: {{name}}", name: document.name }),
        detail: session.ids.includes(document.id) ? t("proLayout.documentOpen", { defaultValue: "Open" }) : t("proLayout.documentClosed", { defaultValue: "Closed" }),
        group: "Project layouts", icon: LayoutTemplate, keywords: `${document.name} catalog layout print`,
        disabledReason, run: () => open(document.id),
      });
    }
  }
  const name = tabs.find((tab) => tab.id === session.selected)?.name;
  return { active, visible, tabs, busy, name, documentCommands, registerActions, onAction, selected: session.selected, revision: session.revision, open, showMap, close, setEditorVisible, setBusy, onEditorLayoutChanged };
}
