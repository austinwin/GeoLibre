import { normalizeMapViewState } from "./project";
import type { MapViewState } from "./types";

/** Named camera/visibility workspaces share source layers and their data.
 * The root project fields remain authoritative for the active workspace.
 */
export const NAMED_MAP_VIEWS_KEY = "geolibre.mapViews";
export const MAX_NAMED_MAP_VIEWS = 32;
export interface NamedMapView {
  id: string;
  name: string;
  view: MapViewState;
  layerVisibility: Record<string, boolean>;
  groupVisibility: Record<string, boolean>;
}
export interface NamedMapViews {
  activeId: string | null;
  documents: NamedMapView[];
}
function visibilityMap(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([key, value]) => key.length <= 256 && typeof value === "boolean")) as Record<string, boolean>;
}
export function readNamedMapViews(metadata: Record<string, unknown>): NamedMapViews {
  const raw = metadata[NAMED_MAP_VIEWS_KEY];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { activeId: null, documents: [] };
  const data = raw as Record<string, unknown>;
  const documents: NamedMapView[] = [];
  const ids = new Set<string>();
  if (Array.isArray(data.documents)) {
    for (const item of data.documents.slice(0, MAX_NAMED_MAP_VIEWS)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      if (typeof row.id !== "string" || !row.id || row.id.length > 128 || ids.has(row.id) || typeof row.name !== "string" || !row.name.trim()) continue;
      ids.add(row.id);
      documents.push({ id: row.id, name: row.name.trim().slice(0, 128), view: normalizeMapViewState(row.view), layerVisibility: visibilityMap(row.layerVisibility), groupVisibility: visibilityMap(row.groupVisibility) });
    }
  }
  return { activeId: typeof data.activeId === "string" && ids.has(data.activeId) ? data.activeId : null, documents };
}
export function writeNamedMapViews(metadata: Record<string, unknown>, collection: NamedMapViews): Record<string, unknown> {
  return { ...metadata, [NAMED_MAP_VIEWS_KEY]: collection };
}
type VisibilityItem = { id: string; visible: boolean };
export function captureNamedMapView(id: string, name: string, state: { mapView: MapViewState; layers: readonly VisibilityItem[]; layerGroups: readonly VisibilityItem[] }): NamedMapView {
  return { id, name, view: { ...state.mapView, center: [...state.mapView.center] }, layerVisibility: Object.fromEntries(state.layers.map((l) => [l.id, l.visible])), groupVisibility: Object.fromEntries(state.layerGroups.map((g) => [g.id, g.visible])) };
}
/** Missing entries represent layers added after the workspace was saved.
 * Do not hide those new layers or resurrect removed layers.
 */
export function applyNamedVisibility<T extends VisibilityItem>(items: readonly T[], visibility: Record<string, boolean>): T[] {
  return items.map((item) => Object.prototype.hasOwnProperty.call(visibility, item.id) && item.visible !== visibility[item.id] ? { ...item, visible: visibility[item.id] } : item);
}
