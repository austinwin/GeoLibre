// Run from the repo root: node --import tsx scripts/benchmark-pro-contents.mjs
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { filterContents } from "../apps/geolibre-desktop/src/components/panels/layer-panel/contents-filter.ts";
for (const count of [1000, 10000, 50000]) {
  const groups = [{ id: "a", name: "Utilities", visible: true }, { id: "b", name: "Water", parentId: "a", visible: true }];
  const layers = Array.from({ length: count }, (_, index) => ({ id: String(index), name: `Layer ${index}`, visible: index % 2 === 0, groupId: "b", geojson: { features: [{}] } }));
  assert.equal(filterContents(layers, groups, "Utilities", "drawing").layerIds.size, count);
  assert.equal(filterContents(layers, groups, "", "visible").layerIds.size, count / 2);
  for (let i = 0; i < 5; i++) filterContents(layers, groups, "layer 9", "drawing");
  const timings = [];
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    filterContents(layers, groups, "layer 9", "drawing");
    timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  console.log(JSON.stringify({ layers: count, samples: timings.length, medianMs: timings[15], p95Ms: timings[28] }));
}
