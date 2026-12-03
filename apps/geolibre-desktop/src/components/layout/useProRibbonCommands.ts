import { PRO_CREATE_PANEL, PRO_MODIFY_PANEL, PRO_ATTRIBUTES_PANEL } from "./pro-editing-panels";
import {
  attributeTableSelection,
  DEFAULT_LAYER_STYLE,
  pluginOwnsPaint,
  styleValue,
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
import { FolderOpen, Layers, Locate, MousePointer, Palette, Pencil, Plus, Redo2, SquareDashed, SquareFunction, TableProperties, Type, Undo2, X } from "lucide-react";
import { useSyncExternalStore, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useDesktopSettingsStore } from "../../hooks/useDesktopSettings";
import { BROWSER_PANEL_ID } from "../../hooks/useRegisterBrowserPanel";
import type { Command } from "../../lib/commands";
import { editMenuItemCapability } from "../../lib/deployment-gates";
import { clearFeatureSelection, openLayerAttributeTable, zoomToSelection, zoomToTableSelection } from "../../lib/selection-actions";
import { canOpenLayerAttributeTable } from "../../lib/attribute-table-source";
import { getAttributePropertyNames } from "../../lib/expression-inputs";
import { isMenuItemVisible, isMenuVisible } from "../../lib/ui-profile";

/** Ribbon-specific shortcuts use the same state and gates as EditMenu. */
export function useProRibbonCommands(mapControllerRef: RefObject<MapEngine | null>, enabled: boolean, onOpenStylePanel?: () => void, onOpenContents?: () => void): Command[] {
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
  const activeLayer = useAppStore((s) => s.layers.find((layer) => layer.id === s.selectedLayerId));
  const renderer = useAppStore((s) => s.primaryRenderer);
  const tableOpen = useAppStore((s) => s.ui.attributeTableOpen);
  const tableLayer = useAppStore((s) => s.layers.find((layer) => layer.id === (s.attributeTableLayerId ?? s.selectedLayerId)));
  const tableHasSelection = useAppStore((s) => attributeTableSelection(s, s.attributeTableLayerId ?? s.selectedLayerId).ids.length > 0);
  if (!enabled) return [];
  const result: Command[] = [
    { id: "pro.catalog", title: t("proRibbon.catalog", { defaultValue: "Catalog" }), group: "Windows", icon: FolderOpen, run: () => { openRightPanel(BROWSER_PANEL_ID); } },
    { id: "pro.explore", title: t("proRibbon.explore", { defaultValue: "Explore" }), group: "Navigate", icon: MousePointer, disabledReason: geometryEditing ? t("proRibbon.editing", { defaultValue: "Finish the current edit first" }) : undefined, run: () => setIdentifyLayer(IDENTIFY_ALL_LAYERS_ID) },
  ];
  if (onOpenContents) result.push({
    id: "pro.contents", title: t("proRibbon.contents", { defaultValue: "Contents" }),
    group: "Windows", icon: Layers, run: onOpenContents,
  });
  if (isMenuVisible(profile,"edit") && capabilities.has("project:edit")) {
    result.push({id:"pro.create-features",title:t("proEdit.create",{defaultValue:"Create Features"}),group:"Features",icon:Plus,run:()=>openRightPanel(PRO_CREATE_PANEL)});
    result.push({id:"pro.modify-features",title:t("proEdit.modify",{defaultValue:"Modify Features"}),group:"Features",icon:Pencil,run:()=>openRightPanel(PRO_MODIFY_PANEL)});
  }
  if (activeLayer && canOpenLayerAttributeTable(activeLayer)) result.push({id:"pro.attributes",title:t("proEdit.attributes",{defaultValue:"Attributes"}),group:"Features",icon:TableProperties,run:()=>openRightPanel(PRO_ATTRIBUTES_PANEL)});
  const add = (menuId: string, command: Command, available: boolean) => {
    if (isEditVisible(menuId)) result.push({ ...command, disabledReason: available ? undefined : t("proRibbon.unavailable", { defaultValue: "Not available in the current context" }) });
  };
  add("edit.undo", { id: "pro.undo", title: t("toolbar.item.undo"), group: "Manage edits", icon: Undo2, run: undo }, temporalUndo || restoreUndo);
  add("edit.redo", { id: "pro.redo", title: t("toolbar.item.redo"), group: "Manage edits", icon: Redo2, run: redo }, temporalRedo || restoreRedo);
  add("edit.selectByExpression", { id: "pro.select-attributes", title: t("proRibbon.selectAttributes", { defaultValue: "Select By Attributes" }), group: "Selection", icon: SquareFunction, run: () => setSelectByExpressionOpen(true) }, selectable);
  add("edit.selectByLocation", { id: "pro.select-location", title: t("proRibbon.selectLocation", { defaultValue: "Select By Location" }), group: "Selection", icon: Locate, run: () => setSelectByLocationOpen(true) }, twoSelectable);
  add("edit.clearSelection", { id: "pro.clear-selection", title: t("proRibbon.clear", { defaultValue: "Clear" }), group: "Selection", icon: X, run: clearFeatureSelection }, selection);
  add("edit.zoomToSelection", { id: "pro.zoom-selection", title: t("toolbar.item.zoomToSelection"), group: "Selection", icon: SquareDashed, run: () => zoomToSelection(mapControllerRef.current) }, selection);
  if (tableOpen && tableLayer && canOpenLayerAttributeTable(tableLayer)) {
    const id = tableLayer.id;
    const group = "Table";
    result.push({ id: "pro.close-table", title: t("attributeTable.close"), group, icon: X, run: () => useAppStore.getState().setAttributeTableOpen(false) });
    add("edit.selectByExpression", { id: "pro.table-select-attributes", title: t("proRibbon.selectAttributes", { defaultValue: "Select By Attributes" }), group, icon: SquareFunction, run: () => setSelectByExpressionOpen(true, id) }, Boolean(tableLayer.geojson?.features?.length));
    add("edit.clearSelection", { id: "pro.table-clear-selection", title: t("proTable.clearTableSelection", { defaultValue: "Clear Table Selection" }), group, icon: X, run: () => useAppStore.getState().selectAttributeTableFeatures(id, [], null) }, tableHasSelection);
    add("edit.zoomToSelection", { id: "pro.table-zoom-selection", title: t("toolbar.item.zoomToSelection"), group, icon: SquareDashed, run: () => zoomToTableSelection(mapControllerRef.current, id) }, tableHasSelection && Boolean(tableLayer.geojson));
  }
  if (activeLayer && canOpenLayerAttributeTable(activeLayer)) {
    result.push({ id: "pro.attribute-table", title: t("layers.openAttributeTable"), group: "Data", icon: TableProperties, run: () => openLayerAttributeTable(activeLayer.id) });
  }
  // Start with the GeoJSON renderer path whose label style is directly controlled
  // by the application. Other providers keep their existing style controls.
  if (activeLayer?.type === "geojson" && !pluginOwnsPaint(activeLayer)) {
    if (onOpenStylePanel) {
      result.push({ id: "pro.symbology", title: t("proRibbon.symbology", { defaultValue: "Symbology" }), group: "Drawing", icon: Palette, run: onOpenStylePanel });
    }
    // This command edits the native MapLibre symbol-layer label properties, not the other renderers’ label controls.
    // eslint-disable-next-line local/no-renderer-kind-checks
    if (renderer === "maplibre" && capabilities.has("project:edit")) {
      const labels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(activeLayer.style, "labels") };
      result.push({
        id: "pro.label-toggle",
        title: t("proRibbon.label", { defaultValue: "Label" }),
        group: "Layer",
        icon: Type,
        run: () => {
          const state = useAppStore.getState();
          const current = state.layers.find((layer) => layer.id === activeLayer.id);
          if (!current || state.selectedLayerId !== current.id || !state.deploymentCapabilities.has("project:edit")) return;
          const currentLabels = { ...DEFAULT_LAYER_STYLE.labels, ...styleValue(current.style, "labels") };
          const field = currentLabels.field || getAttributePropertyNames(current)[0] || "";
          if (!currentLabels.enabled && !field && !currentLabels.expression) return;
          state.setLayerStyle(current.id, { labels: { ...currentLabels, field, enabled: !currentLabels.enabled } });
        },
        detail: labels.enabled ? t("proRibbon.labelsOn", { defaultValue: "Labels on" }) : t("proRibbon.labelsOff", { defaultValue: "Labels off" }),
      });
    }
  }
  return result;
}
