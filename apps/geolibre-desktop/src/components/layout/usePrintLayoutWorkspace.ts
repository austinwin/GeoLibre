import { useCallback, useMemo, useState } from "react";
import { projectMapLayers, readNamedPrintLayouts, scrubPrintLayoutForLayers, useAppStore } from "@geolibre/core";

/** Session tabs are separate from the layouts saved with the project. */
export function usePrintLayoutWorkspace(generation: number, enabled: boolean) {
  const metadata = useAppStore((state) => state.metadata);
  const collection = useMemo(() => readNamedPrintLayouts(metadata), [metadata]);
  const [session, setSession] = useState({ generation, ids: [] as string[], selected: null as string | null, revision: 0 });
  const [editorVisible, setEditorVisible] = useState(true);
  const [busy, setBusy] = useState(false);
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

  return { active, visible, tabs, busy, selected: session.selected, revision: session.revision, open, showMap, close, setEditorVisible, setBusy, onEditorLayoutChanged };
}
