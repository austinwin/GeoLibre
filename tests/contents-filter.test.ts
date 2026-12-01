import assert from "node:assert/strict";
import { it } from "node:test";
import { filterContents } from "../apps/geolibre-desktop/src/components/panels/layer-panel/contents-filter";

const groups = [
  { id: "a", name: "Utilities", visible: false },
  { id: "b", name: "Water", parentId: "a", visible: true },
  { id: "c", name: "Empty", visible: true },
];
const layers = [
  { id: "1", name: "Mains", groupId: "b", visible: true, geojson: { features: [{}] } },
  { id: "2", name: "Roads", visible: true },
];
it("reveals matching ancestors, descendants and empty folders", () => {
  const result = filterContents(layers, groups, " mains ", "drawing");
  assert.deepEqual([...result.layerIds], ["1"]);
  assert.deepEqual([...result.groupIds], ["b", "a"]);
  assert.deepEqual([...filterContents(layers, groups, "UTILITIES", "drawing").layerIds], ["1"]);
  assert.deepEqual([...filterContents(layers, groups, "empty", "drawing").groupIds], ["c"]);
});
it("accounts for ancestor visibility and preserves drawing order", () => {
  assert.deepEqual([...filterContents(layers, groups, "", "hidden").layerIds], ["1"]);
  assert.deepEqual([...filterContents(layers, groups, "", "visible").layerIds], ["2"]);
  assert.deepEqual([...filterContents(layers, groups, "", "selectable").layerIds], ["1"]);
  assert.deepEqual([...filterContents(layers, groups, "", "drawing").layerIds], ["1", "2"]);
});
it("terminates with cyclic group relationships", () => {
  const cyclic = [{ id: "a", name: "A", parentId: "b", visible: true }, { id: "b", name: "B", parentId: "a", visible: true }];
  assert.deepEqual([...filterContents(layers, cyclic, "a", "drawing").groupIds], ["b", "a"]);
});
