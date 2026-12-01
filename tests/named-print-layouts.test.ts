import assert from "node:assert/strict";
import { it } from "node:test";
import { createEmptyProject, parseProject, serializeProject, useAppStore } from "@geolibre/core";
import { createDefaultPrintLayout, readNamedPrintLayouts, writeNamedPrintLayouts, NAMED_PRINT_LAYOUTS_KEY } from "../packages/core/src/print-layout-config";
it("round trips multiple named layouts and preserves unrelated metadata", () => {
  const layout = createDefaultPrintLayout();
  const docs = { activeId: "b", documents: [{ id: "a", name: "Overview", layout }, { id: "b", name: "Detail", layout: { ...layout, title: "Detail" } }] };
  const metadata = writeNamedPrintLayouts({ author: "GIS" }, docs);
  const restored = readNamedPrintLayouts(JSON.parse(JSON.stringify(metadata)));
  assert.equal(restored.activeId, "b");
  assert.equal(restored.documents[1].layout.title, "Detail");
  assert.equal(metadata.author, "GIS");
  assert.equal(writeNamedPrintLayouts(metadata, { activeId: null, documents: [] })[NAMED_PRINT_LAYOUTS_KEY], undefined);
});
it("ignores invalid and duplicate document ids and dangling active ids", () => {
  const restored = readNamedPrintLayouts({ [NAMED_PRINT_LAYOUTS_KEY]: { activeId: "missing", documents: [{ id: "x", name: "  Layout  ", layout: {} }, { id: "x", name: "Duplicate", layout: {} }, { id: "y", name: "", layout: {} }] } });
  assert.equal(restored.activeId, null);
  assert.equal(restored.documents.length, 1);
  assert.equal(restored.documents[0].name, "Layout");
});

it("updates only the active named layout and round-trips through the project file", () => {
  const state = useAppStore.getState();
  state.newProject();
  const layout = createDefaultPrintLayout();
  try {
    state.setNamedPrintLayouts({ activeId: "b", documents: [{ id: "a", name: "Overview", layout }, { id: "b", name: "Detail", layout }] }, layout);
    state.setPrintLayout({ ...layout, title: "Updated detail" });
    const live = useAppStore.getState();
    const saved = parseProject(serializeProject({ ...createEmptyProject(), printLayout: live.printLayout, metadata: live.metadata }));
    const restored = readNamedPrintLayouts(saved.metadata);
    assert.equal(restored.documents[0].layout.title, layout.title);
    assert.equal(restored.documents[1].layout.title, "Updated detail");
  } finally { state.newProject(); }
});
