import assert from "node:assert/strict";
import { it } from "node:test";
import { createEmptyProject, parseProject, serializeProject, useAppStore } from "@geolibre/core";
import { geojsonLayer } from "./helpers/layer-fixtures";
import { applyNamedVisibility, captureNamedMapView, readNamedMapViews, writeNamedMapViews } from "../packages/core/src/named-map-views";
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
