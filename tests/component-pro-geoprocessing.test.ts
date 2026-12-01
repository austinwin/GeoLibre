import { fireEvent, render, screen } from "./helpers/dom";
import assert from "node:assert/strict";
import { it } from "node:test";
import { createElement } from "react";
import type { Command } from "../apps/geolibre-desktop/src/lib/commands";
const { ProGeoprocessingPane } = await import("../apps/geolibre-desktop/src/components/layout/ProGeoprocessingPane");
it("reveals tools beyond the initial page and keeps recent launches", () => {
  let runs = 0;
  const commands: Command[] = Array.from({ length: 125 }, (_, index) => ({ id: `proc.test.${index}`, title: `Tool ${index}`, group: "Test", run: () => { runs++; } }));
  const view = render(createElement(ProGeoprocessingPane, { commands }));
  try {
    fireEvent.click(screen.getByRole("button", { name: "Toolboxes" }));
    assert.equal(screen.queryByRole("button", { name: /^Tool 124 Test$/ }), null);
    fireEvent.click(screen.getByRole("button", { name: "Show more tools" }));
    fireEvent.click(screen.getByRole("button", { name: /^Tool 124 Test$/ }));
    assert.equal(runs, 1);
    fireEvent.click(screen.getByRole("button", { name: "Add Tool 124 to favorites" }));
    fireEvent.click(screen.getByRole("button", { name: "Favorites" }));
    assert.ok(screen.getByRole("button", { name: /^Tool 124 Test$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Tool 124 from favorites" }));
    fireEvent.click(screen.getByRole("button", { name: "Recent" }));
    assert.ok(screen.getByRole("button", { name: /^Tool 124 Test$/ }));
  } finally { view.unmount(); }
});
