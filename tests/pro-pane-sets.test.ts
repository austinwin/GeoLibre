import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import {
  __resetRightPanelRegistryForTests,
  getRightPanelSnapshot,
  openRightPanel,
  registerRightPanel,
  setActiveRightPanelDock,
} from "../packages/plugins/src/right-panel-registry";
import { activateProPaneSet } from "../apps/geolibre-desktop/src/components/layout/pro-pane-sets";

afterEach(__resetRightPanelRegistryForTests);

function register(id: string) {
  registerRightPanel({ id, title: id, dock: "replace-style", render: () => {} });
}

it("opens only the selected set and retains moved pane positions across sets", () => {
  register("catalog");
  register("geoprocessing");
  register("comments");
  openRightPanel("comments");
  openRightPanel("geoprocessing");
  setActiveRightPanelDock("right-of-style");
  let contentsOpens = 0;
  const openContents = () => { contentsOpens++; };
  activateProPaneSet(["catalog"], openContents);
  assert.deepEqual(getRightPanelSnapshot().visibleIds, ["catalog"]);
  assert.equal(getRightPanelSnapshot().activeId, "catalog");
  activateProPaneSet(["catalog", "geoprocessing"], openContents);
  assert.deepEqual(getRightPanelSnapshot().visibleIds, ["catalog", "geoprocessing"]);
  assert.equal(getRightPanelSnapshot().activeId, "geoprocessing");
  assert.equal(getRightPanelSnapshot().dock, "right-of-style");
  assert.equal(contentsOpens, 2);
});

it("leaves the workspace untouched when a pane set is unavailable", () => {
  register("catalog");
  openRightPanel("catalog");
  const workspace = getRightPanelSnapshot();
  activateProPaneSet(["catalog", "unavailable"], () => assert.fail("must not open Contents"));
  assert.equal(getRightPanelSnapshot(), workspace);
});
