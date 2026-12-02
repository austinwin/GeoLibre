import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyGroupEffects,
  DEFAULT_BASEMAP,
  gateRegionalBasemap,
  isProjectWideMapLayer,
  NAMED_MAP_VIEWS_KEY,
  readNamedMapViews,
  resolveNamedMapLayers,
  useAppStore,
  type LinkedPrintMapFrame,
} from "@geolibre/core";
import {
  createMapController,
  DEFAULT_BUILT_IN_CONTROL_VISIBILITY,
  type BuiltInMapControl,
} from "@geolibre/map";

const FRAME_WIDTH = 840;
const FRAME_HEIGHT = 500;
const NO_CONTROLS = Object.fromEntries(
  Object.keys(DEFAULT_BUILT_IN_CONTROL_VISIBILITY).map((key) => [key, false]),
) as Record<BuiltInMapControl, boolean>;

/** A dedicated renderer keeps the live map tab, camera, layers and history untouched. */
export function useLinkedMapFrame(link: LinkedPrintMapFrame | undefined, open: boolean) {
  const mapsMetadata = useAppStore((s) => s.metadata[NAMED_MAP_VIEWS_KEY]);
  const maps = useMemo(() => readNamedMapViews({ [NAMED_MAP_VIEWS_KEY]: mapsMetadata }), [mapsMetadata]);
  const layers = useAppStore((s) => s.layers);
  const inactiveMapLayers = useAppStore((s) => s.inactiveMapLayers);
  const layerGroups = useAppStore((s) => s.layerGroups);
  const currentBasemap = useAppStore((s) => s.basemapStyleUrl);
  const currentVisible = useAppStore((s) => s.basemapVisible);
  const currentOpacity = useAppStore((s) => s.basemapOpacity);
  const currentBlank = useAppStore((s) => s.blankBackgroundColor);
  const preferences = useAppStore((s) => s.preferences.map);
  const regionalPolicy = useAppStore((s) => s.regionalBasemapPolicy);
  const regionalAnswers = useAppStore((s) => s.regionalBasemapAnswers);

  const mapId = link?.mapId;
  const source = useMemo(() => mapId ? resolveNamedMapLayers({ layers, inactiveMapLayers, layerGroups }, maps, mapId) : undefined,
    [layers, inactiveMapLayers, layerGroups, maps, mapId]);
  const sourceDoc = maps.documents.find((doc) => doc.id === mapId);
  const background = sourceDoc && mapId !== maps.activeId ? sourceDoc.background : undefined;
  const styleUrl = background
    ? gateRegionalBasemap(background.styleUrl, regionalPolicy, DEFAULT_BASEMAP, regionalAnswers[background.styleUrl] === true).styleUrl
    : currentBasemap;
  const visible = background?.visible ?? currentVisible;
  const opacity = background?.opacity ?? currentOpacity;
  const blank = background ? background.color : currentBlank;
  const mapCrs = background ? background.mapCrs : preferences.mapCrs;
  const sourceLayers = useMemo(() => source?.layers.filter((layer) => !isProjectWideMapLayer(layer)), [source]);
  const renderLayers = useMemo(() => sourceLayers && source ? applyGroupEffects(sourceLayers, source.layerGroups) : undefined, [source, sourceLayers]);

  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ReturnType<typeof createMapController> | null>(null);
  const [rendered, setRendered] = useState<{ key: string; engine: NonNullable<typeof engineRef.current> }>();
  const [failedKey, setFailedKey] = useState<string>();
  const view = link?.view;
  const key = open && sourceDoc && view ? JSON.stringify([mapId, view, styleUrl, mapCrs, visible, opacity, blank, preferences]) : undefined;

  useEffect(() => {
    if (!key || !view || !containerRef.current) return;
    const engine = createMapController();
    try {
      engine.init(containerRef.current, {
        styleUrl,
        mapView: view,
        mapPreferences: { ...preferences, projection: "mercator", mapCrs },
        controlVisibility: NO_CONTROLS,
      });
      engine.setBasemapVisible(visible);
      engine.setBasemapOpacity(opacity);
      engine.setBlankBackgroundColor(blank);
      engineRef.current = engine;
      setRendered({ key, engine });
    } catch {
      engine.destroy();
      setFailedKey(key);
    }
    return () => {
      if (engineRef.current === engine) engineRef.current = null;
      engine.destroy();
    };
  }, [key, view, styleUrl, preferences, mapCrs, visible, opacity, blank]);

  useEffect(() => {
    if (renderLayers) engineRef.current?.waitAndSyncLayers(renderLayers);
  }, [renderLayers, key]);

  return {
    maps,
    renderKey: key,
    sourceDoc,
    sourceLayers,
    containerRef,
    engineRef,
    ready: Boolean(key && rendered?.key === key && engineRef.current === rendered.engine),
    failed: Boolean(key && failedKey === key && rendered?.key !== key),
    size: { width: FRAME_WIDTH, height: FRAME_HEIGHT },
  };
}
