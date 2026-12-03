import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { useAppStore } from "@geolibre/core";
import type { GeoLibreLayer } from "@geolibre/core";
import { evaluateLayerDragActivation, LAYER_TOUCH_DRAG_HOLD_MS } from "../../../lib/touch-menu-nav";

interface UseLayerDragAndDropOptions {
  /** The project's layers, in store order. */
  layers: GeoLibreLayer[];
  /** The layers in panel (top-to-bottom) order. */
  visibleLayers: GeoLibreLayer[];
  /** The ids of the selected rows, which move together when one is dragged. */
  selectedLayerIds: Set<string>;
  /** The ids a move of `layerId` carries: the selection, or just that layer. */
  selectedMoveIds: (layerId: string) => string[];
  selectOnlyLayer: (layerId: string) => void;
}

type DropTarget = { kind: "group" | "root"; id: string } | { kind: "layer"; id: string; position: "above" | "below" };

interface DragGesture {
  pointerId: number;
  pointerType: string;
  targetEl: HTMLElement;
  layerId: string;
  x: number;
  y: number;
  startTime: number;
  holdTimer: ReturnType<typeof setTimeout> | null;
  active: boolean;
}

/**
 * Pointer-captured layer dragging keeps reordering inside the webview. HTML
 * drag-and-drop starts a native drag on macOS, where Tauri's file-drop handler
 * intercepts it. Keep that handler enabled for actual files from Finder.
 */
export function useLayerDragAndDrop({
  visibleLayers,
  selectedLayerIds,
  selectedMoveIds,
  selectOnlyLayer,
}: UseLayerDragAndDropOptions) {
  const moveLayersRelative = useAppStore((s) => s.moveLayersRelative);
  const moveLayersToGroup = useAppStore((s) => s.moveLayersToGroup);
  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const gesture = useRef<DragGesture | null>(null);

  const draggedDisplayIndex = draggedLayerId
    ? visibleLayers.findIndex((layer) => layer.id === draggedLayerId)
    : -1;

  const clearHoldTimer = () => {
    if (gesture.current?.holdTimer) {
      clearTimeout(gesture.current.holdTimer);
      gesture.current.holdTimer = null;
    }
  };

  const resetDragState = () => {
    clearHoldTimer();
    gesture.current = null;
    setDraggedLayerId(null);
    setDropTarget(null);
  };

  useEffect(() => () => clearHoldTimer(), []);

  const targetAtPointer = (event: ReactPointerEvent<HTMLElement>): DropTarget | null => {
    const list = event.currentTarget.closest("[data-layer-list]");
    const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY);
    if (!hit || !list?.contains(hit)) return null;
    const row = hit.closest<HTMLElement>("[data-layer-id]");
    if (row?.dataset.layerId) {
      const rect = row.querySelector(".pro-layer-row-header")?.getBoundingClientRect() ?? row.getBoundingClientRect();
      return { kind: "layer", id: row.dataset.layerId, position: event.clientY < (rect.top + rect.bottom) / 2 ? "above" : "below" };
    }
    if (hit.closest("[data-contents-map-root]")) return { kind: "root", id: "" };
    const group = hit.closest<HTMLElement>("[data-group-id]");
    return group?.dataset.groupId ? { kind: "group", id: group.dataset.groupId } : null;
  };

  const activateGesture = (current: DragGesture) => {
    if (current.active) return;
    current.active = true;
    clearHoldTimer();
    if (!current.targetEl.hasPointerCapture(current.pointerId)) {
      try {
        current.targetEl.setPointerCapture(current.pointerId);
      } catch {
        // Pointer may have already ended before the hold timer fired.
      }
    }
    if (!selectedLayerIds.has(current.layerId)) selectOnlyLayer(current.layerId);
    setDraggedLayerId(current.layerId);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>, layerId: string) => {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    const isTouch = event.pointerType === "touch";
    if (!isTouch) event.currentTarget.setPointerCapture(event.pointerId);
    event.stopPropagation();
    const entry: DragGesture = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      targetEl: event.currentTarget,
      layerId,
      x: event.clientX,
      y: event.clientY,
      startTime: Date.now(),
      holdTimer: null,
      active: false,
    };
    if (isTouch) {
      entry.holdTimer = setTimeout(() => {
        if (gesture.current === entry) {
          activateGesture(entry);
        }
      }, LAYER_TOUCH_DRAG_HOLD_MS);
    }
    gesture.current = entry;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.active) {
      const distancePx = Math.hypot(event.clientX - current.x, event.clientY - current.y);
      const decision = evaluateLayerDragActivation({
        pointerType: current.pointerType,
        distancePx,
        elapsedMs: Date.now() - current.startTime,
      });
      if (decision === "cancel") {
        resetDragState();
        return;
      }
      if (decision === "pending") return;
      activateGesture(current);
    }
    event.preventDefault();
    const target = targetAtPointer(event);
    setDropTarget(target?.kind === "layer" && target.id === current.layerId ? null : target);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const target = current.active ? targetAtPointer(event) : null;
    if (current.active) {
      // A pointer-captured drag may dispatch a click back to its source.
      const suppressClick = (click: MouseEvent) => click.stopPropagation();
      current.targetEl.addEventListener("click", suppressClick, { once: true });
      setTimeout(() => current.targetEl.removeEventListener("click", suppressClick), 0);
      const moveIds = selectedMoveIds(current.layerId);
      if (target?.kind === "group" || target?.kind === "root") {
        moveLayersToGroup(moveIds, target.kind === "group" ? target.id : null);
      } else if (target?.kind === "layer" && !moveIds.includes(target.id)) {
        const destination = useAppStore.getState().layers.find((layer) => layer.id === target.id);
        if (destination) {
          const parent = destination.groupId ?? null;
          const movesAcrossGroups = useAppStore.getState().layers.some((layer) => moveIds.includes(layer.id) && (layer.groupId ?? null) !== parent);
          if (movesAcrossGroups) moveLayersToGroup(moveIds, parent, target.id, target.position);
          else moveLayersRelative(moveIds, target.id, target.position);
        }
      }
    }
    resetDragState();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return {
    draggedLayerId,
    draggedDisplayIndex,
    dropTargetLayerId: dropTarget?.kind === "layer" ? dropTarget.id : null,
    dropTargetGroupId: dropTarget?.kind === "group" ? dropTarget.id : null,
    dropTargetRoot: dropTarget?.kind === "root",
    dropTargetPosition: dropTarget?.kind === "layer" ? dropTarget.position : undefined,
    resetDragState,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
