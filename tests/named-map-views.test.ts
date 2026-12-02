import assert from "node:assert/strict";
import { it } from "node:test";
import { createEmptyProject, parseProject, serializeProject, useAppStore } from "@geolibre/core";
import { geojsonLayer } from "./helpers/layer-fixtures";
import { applyNamedPresentation, applyNamedVisibility, captureNamedMapView, openNamedMapIds, readNamedMapViews, writeNamedMapViews } from "../packages/core/src/named-map-views";
it("saves named views independently while sharing source features", () => {
  const layer = { id: "roads", visible: true, geojson: { features: [{}] } };
  const a = captureNamedMapView("a", "Overview", { mapView: { center: [1, 2], zoom: 5, bearing: 0, pitch: 0 }, layers: [layer], layerGroups: [] });
  const b = captureNamedMapView("b", "Detail", { mapView: { center: [3, 4], zoom: 12, bearing: 0, pitch: 0 }, layers: [{ ...layer, visible: false }], layerGroups: [] });
  const restored = readNamedMapViews(JSON.parse(JSON.stringify(writeNamedMapViews({}, { activeId: "b", documents: [a, b] }))));
  assert.equal(restored.activeId, "b");
  assert.equal(restored.documents[0].view.zoom, 5);
  const newLayer = { id: "new", visible: true, geojson: { features: [] } };
  const next = applyNamedVisibility([layer, newLayer], restored.documents[1].layerVisibility);
  assert.equal(next[0].visible, false);
  assert.equal(next[0].geojson, layer.geojson);
  assert.equal(next[1], newLayer);
});

it("switches map tabs in the real project store and persists both views", () => {
  const state = useAppStore.getState();
  state.newProject({ name: "Map views", layers: [geojsonLayer({ id: "roads", visible: true })] });
  try {
    state.setMapView({ zoom: 5 }, true);
    state.createNamedMapView("Detail");
    const collection = readNamedMapViews(useAppStore.getState().metadata);
    assert.equal(collection.documents.length, 2);
    state.setMapView({ zoom: 12 }, true);
    state.setLayerVisibility("roads", false);
    state.activateNamedMapView(collection.documents[0].id);
    assert.equal(useAppStore.getState().mapView.zoom, 5);
    assert.equal(useAppStore.getState().layers[0].visible, true);
    const snapshot = parseProject(serializeProject({ ...createEmptyProject(), metadata: useAppStore.getState().metadata }));
    assert.equal(readNamedMapViews(snapshot.metadata).documents[1].view.zoom, 12);
    state.activateNamedMapView(collection.documents[1].id);
    assert.equal(useAppStore.getState().mapView.zoom, 12);
    assert.equal(useAppStore.getState().layers[0].visible, false);
  } finally { state.newProject(); }
});

it("restores per-map layer order and opacity without copying source data or resurrecting deleted layers", () => {
  const roads = { id:"roads", visible:true, opacity:0.4, geojson:{features:[{}]} };
  const valves = { id:"valves", visible:true, opacity:0.8, geojson:{features:[]} };
  const view = captureNamedMapView("a", "Map", {mapView:{center:[0,0],zoom:5,bearing:0,pitch:0},layers:[roads,valves],layerGroups:[]});
  const restored = readNamedMapViews(writeNamedMapViews({}, {activeId:"a",documents:[view]})).documents[0];
  const next = applyNamedPresentation([{...valves, opacity:0.1},{...roads, opacity:1},{id:"new",visible:true,opacity:1,geojson:{features:[]}}],restored);
  assert.deepEqual(next.map(l=>l.id),["roads","valves","new"]);
  assert.equal(next[0].opacity,0.4);
  assert.equal(next[0].geojson,roads.geojson);
  assert.equal(applyNamedPresentation([valves],restored).length,1);
});

it("captures independent background and CRS while sharing feature sources", () => {
  const state = useAppStore.getState();
  state.newProject({name:"Independent map settings"});
  try {
    const original = useAppStore.getState();
    state.setBasemapOpacity(0.3);
    state.setPreferences({...original.preferences,map:{...original.preferences.map,mapCrs:"EPSG:2278"}});
    state.createNamedMapView("Detail");
    const collection = readNamedMapViews(useAppStore.getState().metadata);
    state.setBasemapOpacity(0.9);
    state.setPreferences({...original.preferences,map:{...original.preferences.map,mapCrs:"EPSG:3857"}});
    state.activateNamedMapView(collection.documents[0].id);
    assert.equal(useAppStore.getState().basemapOpacity,0.3);
    assert.equal(useAppStore.getState().preferences.map.mapCrs,"EPSG:2278");
    state.activateNamedMapView(collection.documents[1].id);
    assert.equal(useAppStore.getState().basemapOpacity,0.9);
  } finally {state.newProject();}
});


it("closes and reopens maps without deleting them or losing the last active presentation", () => {
  const state = useAppStore.getState();
  state.newProject({ name: "Close and reopen", layers: [geojsonLayer({ id: "roads", visible: true })] });
  try {
    state.setMapView({ zoom: 5 }, true);
    state.createNamedMapView("Detail");
    const read = () => readNamedMapViews(useAppStore.getState().metadata);
    const [overview, detail] = read().documents;
    state.setMapView({ zoom: 12 }, true);
    state.setLayerVisibility("roads", false);
    state.closeNamedMapView(detail.id);
    assert.equal(read().activeId, overview.id);
    assert.equal(read().documents.length, 2);
    assert.deepEqual(openNamedMapIds(read()), [overview.id]);
    assert.equal(useAppStore.getState().mapView.zoom, 5);
    assert.equal(useAppStore.getState().layers[0].visible, true);
    state.closeNamedMapView(overview.id);
    assert.deepEqual(openNamedMapIds(read()), [overview.id]);

    const snapshot = parseProject(serializeProject({ ...createEmptyProject(), metadata: useAppStore.getState().metadata }));
    assert.deepEqual(openNamedMapIds(readNamedMapViews(snapshot.metadata)), [overview.id]);
    state.createNamedMapView("Third map");
    const third = read().documents[2];
    assert.deepEqual(openNamedMapIds(read()), [overview.id, third.id]);
    state.activateNamedMapView(detail.id);
    assert.deepEqual(openNamedMapIds(read()), [overview.id, third.id, detail.id]);
    assert.equal(useAppStore.getState().mapView.zoom, 12);
    assert.equal(useAppStore.getState().layers[0].visible, false);

    state.closeNamedMapView(overview.id);
    assert.equal(read().activeId, detail.id);
    assert.equal(useAppStore.getState().mapView.zoom, 12);
    state.deleteNamedMapView(third.id);
    assert.deepEqual(openNamedMapIds(read()), [detail.id]);
    assert.deepEqual(read().documents.map((doc) => doc.id), [overview.id, detail.id]);
  } finally { state.newProject(); }
});

it("repairs malformed open-tab lists and still opens all maps in older projects", () => {
  const state = { mapView: { center: [0, 0] as [number, number], zoom: 5, bearing: 0, pitch: 0 }, layers: [], layerGroups: [] };
  const a = captureNamedMapView("a", "A", state);
  const b = captureNamedMapView("b", "B", state);
  assert.deepEqual(openNamedMapIds(readNamedMapViews(writeNamedMapViews({}, { activeId: "b", documents: [a, b] }))), ["a", "b"]);
  const repaired = readNamedMapViews(writeNamedMapViews({}, { activeId: "b", documents: [a, b], openIds: ["a", "a", "missing"] }));
  assert.deepEqual(openNamedMapIds(repaired), ["a", "b"]);
  assert.equal(repaired.activeId, "b");
});
