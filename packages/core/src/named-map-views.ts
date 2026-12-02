import { normalizeBlankBackgroundColor, normalizeMapViewState } from "./project";
import { normalizeMapCrs } from "./map-crs";
import { DEFAULT_LAYER_STYLE, type GeoLibreLayer, type LayerGroup, type LayerStyle, type MapViewState } from "./types";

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
  /** Explicit membership. Older documents without this field share the legacy stack. */
  layerIds?: string[];
  layerOrder?: string[];
  layerOpacity?: Record<string, number>;
  layerStyles?: Record<string, LayerStyle>;
  background?: { styleUrl: string; visible: boolean; opacity: number; color: string | null; mapCrs?: string };
}
export interface NamedMapViews {
  activeId: string | null;
  documents: NamedMapView[];
  /** Ordered open tabs. Older projects omit this and open every saved map. */
  openIds?: string[];
}
function visibilityMap(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([key, value]) => key.length <= 256 && typeof value === "boolean")) as Record<string, boolean>;
}
function opacityMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([id,v]) => id.length <= 256 && typeof v === "number" && Number.isFinite(v)).map(([id,v]) => [id, Math.max(0, Math.min(1, v as number))]));
}
function styleMap(raw: unknown): Record<string, LayerStyle> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([id,v]) => id.length <= 256 && v && typeof v === "object" && !Array.isArray(v)).map(([id,v]) => {
    const style = v as Partial<LayerStyle>;
    return [id, { ...DEFAULT_LAYER_STYLE, ...style, labels: { ...DEFAULT_LAYER_STYLE.labels, ...(style.labels && typeof style.labels === "object" && !Array.isArray(style.labels) ? style.labels : {}) } }];
  }));
}
function layerOrder(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter((id): id is string => typeof id === "string" && id.length <= 256))] : [];
}
function readBackground(raw: unknown): NamedMapView["background"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const b = raw as Record<string, unknown>;
  if (typeof b.styleUrl !== "string" || !b.styleUrl || b.styleUrl.length > 8192) return undefined;
  return { styleUrl: b.styleUrl, visible: b.visible !== false, opacity: typeof b.opacity === "number" && Number.isFinite(b.opacity) ? Math.max(0, Math.min(1,b.opacity)) : 1, color: normalizeBlankBackgroundColor(b.color), mapCrs: normalizeMapCrs(b.mapCrs) };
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
      documents.push({ id: row.id, name: row.name.trim().slice(0, 128), view: normalizeMapViewState(row.view), layerVisibility: visibilityMap(row.layerVisibility), groupVisibility: visibilityMap(row.groupVisibility), layerIds: Array.isArray(row.layerIds) ? layerOrder(row.layerIds) : undefined, layerOrder: layerOrder(row.layerOrder), layerOpacity: opacityMap(row.layerOpacity), layerStyles: styleMap(row.layerStyles), background: readBackground(row.background) });
    }
  }
  const activeId = typeof data.activeId === "string" && ids.has(data.activeId)
    ? data.activeId
    : documents[0]?.id ?? null;
  if (!Array.isArray(data.openIds)) return { activeId, documents };
  const openIds = [...new Set(data.openIds.slice(0, MAX_NAMED_MAP_VIEWS).filter((id): id is string => typeof id === "string" && ids.has(id)))];
  if (activeId && !openIds.includes(activeId)) openIds.push(activeId);
  return { activeId, documents, openIds };
}
export function openNamedMapIds(collection: NamedMapViews): string[] {
  return collection.openIds ?? collection.documents.map((doc) => doc.id);
}
export function openNamedMapDocuments(collection: NamedMapViews): NamedMapView[] {
  const byId = new Map(collection.documents.map((doc) => [doc.id, doc]));
  return openNamedMapIds(collection).flatMap((id) => {
    const map = byId.get(id);
    return map ? [map] : [];
  });
}
export function writeNamedMapViews(metadata: Record<string, unknown>, collection: NamedMapViews): Record<string, unknown> {
  return { ...metadata, [NAMED_MAP_VIEWS_KEY]: collection };
}
type VisibilityItem = { id: string; visible: boolean; opacity?: number; style?: LayerStyle };
export function captureNamedMapView(id: string, name: string, state: { mapView: MapViewState; layers: readonly VisibilityItem[]; layerGroups: readonly VisibilityItem[]; basemapStyleUrl?: string; basemapVisible?: boolean; basemapOpacity?: number; blankBackgroundColor?: string | null; preferences?: {map:{mapCrs?:string}} }): NamedMapView {
  return { id, name, view: { ...state.mapView, center: [...state.mapView.center] }, layerVisibility: Object.fromEntries(state.layers.map((l) => [l.id, l.visible])), groupVisibility: Object.fromEntries(state.layerGroups.map((g) => [g.id, g.visible])), layerOrder: state.layers.map(l => l.id), layerOpacity: Object.fromEntries(state.layers.flatMap(l => typeof l.opacity === "number" ? [[l.id,l.opacity]] : [])), layerStyles: Object.fromEntries(state.layers.flatMap(l => l.style ? [[l.id,l.style]] : [])), ...(state.basemapStyleUrl ? {background: {styleUrl:state.basemapStyleUrl,visible:state.basemapVisible !== false,opacity:state.basemapOpacity ?? 1,color:state.blankBackgroundColor ?? null,mapCrs:state.preferences?.map.mapCrs}} : {}) };
}
/** Missing entries represent layers added after the workspace was saved.
 * Do not hide those new layers or resurrect removed layers.
 */
export function applyNamedVisibility<T extends VisibilityItem>(items: readonly T[], visibility: Record<string, boolean>): T[] {
  return items.map((item) => Object.prototype.hasOwnProperty.call(visibility, item.id) && item.visible !== visibility[item.id] ? { ...item, visible: visibility[item.id] } : item);
}

/** Restore presentation only: source features, connections, edits and schemas
 * remain shared. Missing/new sources stay available; removed sources never revive. */
export function applyNamedPresentation<T extends VisibilityItem>(items: readonly T[], view: NamedMapView): T[] {
  const visible = applyNamedVisibility(items, view.layerVisibility);
  const byId = new Map(visible.map(item => [item.id, item]));
  const order = [...new Set([...(view.layerOrder ?? []), ...visible.map(item => item.id)])];
  return order.flatMap(id => {
    const item = byId.get(id);
    if (!item) return [];
    const opacity = view.layerOpacity && Object.hasOwn(view.layerOpacity, id) ? view.layerOpacity[id] : item.opacity;
    const style = view.layerStyles && Object.hasOwn(view.layerStyles, id) ? view.layerStyles[id] : item.style;
    return [opacity === item.opacity && style === item.style ? item : { ...item, opacity, style }];
  });
}

/** The active workbench has a single layer stack. Other maps keep their sources
 * here by ID, without copying features or registering duplicate data sources.
 */
export function projectMapLayers<T extends { id: string }>(state: {
  layers: T[];
  inactiveMapLayers?: T[];
}): T[] {
  if (!state.inactiveMapLayers?.length) return state.layers;
  const active = new Set(state.layers.map((layer) => layer.id));
  return [...state.layers, ...state.inactiveMapLayers.filter((layer) => !active.has(layer.id))];
}

export function isProjectWideMapLayer(layer: GeoLibreLayer): boolean {
  // Some extenders own a live renderer overlay rather than a mountable
  // layer record. Keep them project-wide until their controls can suspend
  // and restore separately for each map. Session-only mirrors are the same.
  return layer.metadata.sessionOnly === true || layer.metadata.externalNativeLayer === true;
}

export function partitionMapLayers(layers: GeoLibreLayer[], ids: string[] | undefined) {
  if (ids === undefined) return { layers, inactiveMapLayers: [] };
  const membership = new Set(ids);
  const active: GeoLibreLayer[] = [];
  const inactive: GeoLibreLayer[] = [];
  for (const layer of layers) {
    (membership.has(layer.id) || isProjectWideMapLayer(layer) ? active : inactive).push(layer);
  }
  return { layers: active, inactiveMapLayers: inactive };
}

/** Freeze legacy map membership on upgrade so no previously visible layer is
 * discarded and newly imported layers no longer leak across maps. */
export function explicitNamedMapMembership(collection: NamedMapViews, layers: GeoLibreLayer[]): NamedMapViews {
  if (collection.documents.every((doc) => doc.layerIds !== undefined)) return collection;
  const ids = layers.filter((layer) => !isProjectWideMapLayer(layer)).map((layer) => layer.id);
  return { ...collection, documents: collection.documents.map((doc) => doc.layerIds === undefined ? { ...doc, layerIds: ids } : doc) };
}

export function captureMapDocument(id: string, name: string, state: Omit<Parameters<typeof captureNamedMapView>[2], "layers"> & { layers: GeoLibreLayer[] }): NamedMapView {
  const layers = state.layers.filter((layer) => !isProjectWideMapLayer(layer));
  return { ...captureNamedMapView(id, name, { ...state, layers }), layerIds: layers.map((layer) => layer.id) };
}

/** Removing a layer from one map must not destroy the source in another map. */
export function keepLayersUsedByOtherMaps(state: {
  metadata: Record<string, unknown>;
  layers: GeoLibreLayer[];
  inactiveMapLayers: GeoLibreLayer[];
}, removedIds: ReadonlySet<string>) {
  const collection = readNamedMapViews(state.metadata);
  if (collection.documents.length < 2) return state.inactiveMapLayers;
  const referenced = new Set(collection.documents
    .filter((doc) => doc.id !== collection.activeId)
    .flatMap((doc) => doc.layerIds ?? []));
  const retained = state.layers.filter((layer) => removedIds.has(layer.id) && referenced.has(layer.id));
  return retained.length ? projectMapLayers({ layers: retained, inactiveMapLayers: state.inactiveMapLayers }) : state.inactiveMapLayers;
}

/** Resolve a saved map for a read-only consumer without activating its tab,
 * changing selection, touching undo history, or copying source features. */
export function resolveNamedMapLayers(
  state: { layers: GeoLibreLayer[]; inactiveMapLayers?: GeoLibreLayer[]; layerGroups: LayerGroup[] },
  collection: NamedMapViews,
  id: string,
): { layers: GeoLibreLayer[]; layerGroups: LayerGroup[] } | undefined {
  const document = collection.documents.find((doc) => doc.id === id);
  if (!document) return undefined;
  if (id === collection.activeId) return { layers: state.layers, layerGroups: state.layerGroups };
  return {
    layers: applyNamedPresentation(partitionMapLayers(projectMapLayers(state), document.layerIds).layers, document),
    layerGroups: applyNamedVisibility(state.layerGroups, document.groupVisibility),
  };
}
