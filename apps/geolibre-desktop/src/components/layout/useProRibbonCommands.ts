import {
  canRedoProjectRestore,
  canUndoProjectRestore,
  IDENTIFY_ALL_LAYERS_ID,
  redo,
  subscribeProjectRestoreHistory,
  undo,
  useAppStore,
} from "@geolibre/core";
import type { MapEngine } from "@geolibre/map";
import { getGeometryEditTargetLayerId, subscribeGeometryEdit } from "@geolibre/plugins/geo-editor-state";
import { openRightPanel } from "@geolibre/plugins/right-panel-registry";
import { FolderOpen, Locate, MousePointer, Redo2, SquareDashed, SquareFunction, Undo2, X } from "lucide-react";
import { useSyncExternalStore, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useDesktopSettingsStore } from "../../hooks/useDesktopSettings";
import { BROWSER_PANEL_ID } from "../../hooks/useRegisterBrowserPanel";
import type { Command } from "../../lib/commands";
import { editMenuItemCapability } from "../../lib/deployment-gates";
import { clearFeatureSelection, zoomToSelection } from "../../lib/selection-actions";
import { isMenuItemVisible, isMenuVisible } from "../../lib/ui-profile";

/** Ribbon-specific shortcuts use the same state and gates as EditMenu. */
export function useProRibbonCommands(mapControllerRef: RefObject<MapEngine | null>, enabled: boolean): Command[] {
  const { t } = useTranslation();
  const profile = useDesktopSettingsStore((s) => s.desktopSettings.uiProfile);
  const capabilities = useAppStore((s) => s.deploymentCapabilities);
  const selectable = useAppStore((s) => s.layers.some((layer) => (layer.geojson?.features?.length ?? 0) > 0));
  const twoSelectable = useAppStore((s) => s.layers.filter((layer) => (layer.geojson?.features?.length ?? 0) > 0).length >= 2);
  const selection = useAppStore((s) => s.selectedFeatureIds.length > 0 && s.layers.some((layer) => layer.id === s.selectedLayerId && (layer.geojson?.features?.length ?? 0) > 0));
  const geometryEditing = useSyncExternalStore(subscribeGeometryEdit, getGeometryEditTargetLayerId) !== null;
  const setSelectByExpressionOpen = useAppStore((s) => s.setSelectByExpressionOpen);
  const setSelectByLocationOpen = useAppStore((s) => s.setSelectByLocationOpen);
  const setIdentifyLayer = useAppStore((s) => s.setIdentifyLayer);
  const temporalUndo = useStore(useAppStore.temporal, (s) => s.pastStates.length > 0);
  const temporalRedo = useStore(useAppStore.temporal, (s) => s.futureStates.length > 0);
  const restoreUndo = useSyncExternalStore(subscribeProjectRestoreHistory, canUndoProjectRestore, canUndoProjectRestore);
  const restoreRedo = useSyncExternalStore(subscribeProjectRestoreHistory, canRedoProjectRestore, canRedoProjectRestore);
  const isEditVisible = (id: string) => {
    const required = editMenuItemCapability(id);
    return isMenuVisible(profile, "edit") && isMenuItemVisible(profile, id) && (!required || capabilities.has(required));
  };
  if (!enabled) return [];
  const result: Command[] = [
    { id: "pro.catalog", title: t("proRibbon.catalog", { defaultValue: "Catalog" }), group: "Windows", icon: FolderOpen, run: () => { openRightPanel(BROWSER_PANEL_ID); } },
    { id: "pro.explore", title: t("proRibbon.explore", { defaultValue: "Explore" }), group: "Navigate", icon: MousePointer, disabledReason: geometryEditing ? t("proRibbon.editing", { defaultValue: "Finish the current edit first" }) : undefined, run: () => setIdentifyLayer(IDENTIFY_ALL_LAYERS_ID) },
  ];
  const add = (menuId: string, command: Command, available: boolean) => {
    if (isEditVisible(menuId)) result.push({ ...command, disabledReason: available ? undefined : t("proRibbon.unavailable", { defaultValue: "Not available in the current context" }) });
  };
  add("edit.undo", { id: "pro.undo", title: t("toolbar.item.undo"), group: "Manage edits", icon: Undo2, run: undo }, temporalUndo || restoreUndo);
  add("edit.redo", { id: "pro.redo", title: t("toolbar.item.redo"), group: "Manage edits", icon: Redo2, run: redo }, temporalRedo || restoreRedo);
  add("edit.selectByExpression", { id: "pro.select-attributes", title: t("proRibbon.selectAttributes", { defaultValue: "Select By Attributes" }), group: "Selection", icon: SquareFunction, run: () => setSelectByExpressionOpen(true) }, selectable);
  add("edit.selectByLocation", { id: "pro.select-location", title: t("proRibbon.selectLocation", { defaultValue: "Select By Location" }), group: "Selection", icon: Locate, run: () => setSelectByLocationOpen(true) }, twoSelectable);
  add("edit.clearSelection", { id: "pro.clear-selection", title: t("proRibbon.clear", { defaultValue: "Clear" }), group: "Selection", icon: X, run: clearFeatureSelection }, selection);
  add("edit.zoomToSelection", { id: "pro.zoom-selection", title: t("toolbar.item.zoomToSelection"), group: "Selection", icon: SquareDashed, run: () => zoomToSelection(mapControllerRef.current) }, selection);
  return result;
}
