import { expect, test, type Page } from "./test";
import { dropGeoJson, layerRow, readFixture, waitForMap } from "./helpers";

test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/liberty", route => route.fulfill({
    json: { version: 8, layers: [{ id: "background", type: "background" }], sources: {} },
    headers: { "access-control-allow-origin": "*" },
  }));
});

const FIXTURE_TEXT = readFixture("smoke.geojson");

/** Ordered `data-layer-name` values of the layer rows currently in the panel. */
async function layerOrder(page: Page): Promise<string[]> {
  return page
    .locator('[data-testid="layer-row"]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-layer-name") ?? ""));
}

/**
 * The layer panel is one of the highest-churn surfaces yet only its visibility
 * toggle and attribute-table entry were covered (smoke.spec). This exercises the
 * two remaining destructive/reordering interactions — Move up reordering and the
 * confirm-gated Remove — against two real layers, so a regression in reorder
 * math or in the removal confirm flow is caught.
 */
test("reorders layers and removes one through the confirm dialog", async ({ page }) => {
  await waitForMap(page);

  // Two layers so reorder has something to swap.
  await dropGeoJson(page, "aaa", FIXTURE_TEXT);
  await expect(layerRow(page, "aaa")).toBeVisible();
  await dropGeoJson(page, "bbb", FIXTURE_TEXT);
  await expect(layerRow(page, "bbb")).toBeVisible();

  // Reorder: moving the lower of the two up must flip their relative order.
  // Asserting the swap (rather than a fixed direction) is agnostic to whether
  // the panel lists top-of-stack first or last.
  const initial = (await layerOrder(page)).filter((n) => ["aaa", "bbb"].includes(n));
  expect(initial).toHaveLength(2);
  const [top, bottom] = initial;

  await layerRow(page, bottom).getByRole("button", { name: bottom, exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Organize" }).hover();
  await page.getByRole("menuitem", {name: "Move up", exact: true}).click();

  await expect
    .poll(async () => (await layerOrder(page)).filter((n) => ["aaa", "bbb"].includes(n)))
    .toEqual([bottom, top]);

  // Remove one layer through the confirm dialog; the other must survive.
  await layerRow(page, "aaa").getByRole("button", { name: "aaa", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Remove layer", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Remove layer?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();

  await expect(layerRow(page, "aaa")).toHaveCount(0);
  await expect(layerRow(page, "bbb")).toBeVisible();
});

test("long layer names truncate without widening the layer panel", async ({ page }) => {
  await waitForMap(page);
  await dropGeoJson(page, "short-name", FIXTURE_TEXT);

  const row = layerRow(page, "short-name");
  const panel = page.getByRole("complementary", { name: "Layers" });
  const panelBoxBefore = await panel.boundingBox();
  expect(panelBoxBefore).not.toBeNull();
  await row.getByTitle("Double-click to rename").dblclick();
  const renameInput = page.getByRole("textbox", { name: "Rename short-name" });
  await renameInput.fill(
    "This is an exceptionally long vector layer name that should truncate cleanly",
  );
  await renameInput.press("Enter");

  const renamedRow = layerRow(
    page,
    "This is an exceptionally long vector layer name that should truncate cleanly",
  );
  const name = renamedRow.getByTitle("Double-click to rename");
  const opacitySlider = renamedRow.getByRole("slider");

  await expect(renamedRow).toBeVisible();
  await expect(name).toHaveCSS("text-overflow", "ellipsis");
  // The truncated name stays readable in full from the tooltip.
  await expect(name).toHaveAttribute(
    "title",
    /^This is an exceptionally long vector layer name that should truncate cleanly\n/,
  );
  await expect(opacitySlider).toHaveCount(0);
  await expect
    .poll(async () => {
      const [rowBox, panelBox, viewportWidth] = await Promise.all([
        renamedRow.boundingBox(),
        panel.boundingBox(),
        page.evaluate(() => window.innerWidth),
      ]);
      return Boolean(
        rowBox &&
        panelBox &&
        panelBoxBefore &&
        panelBox.x === panelBoxBefore.x &&
        panelBox.width === panelBoxBefore.width &&
        panelBox.x >= 0 &&
        panelBox.x + panelBox.width <= viewportWidth &&
        rowBox.x >= panelBox.x &&
        rowBox.x + rowBox.width <= panelBox.x + panelBox.width + 1,
      );
    })
    .toBe(true);
  await expect
    .poll(() => name.evaluate((element) => element.scrollWidth > element.clientWidth))
    .toBe(true);
});

test("a long field name keeps the Quick filters controls inside the Style panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await waitForMap(page);
  // Real county exports carry field names this long; one used to size the
  // whole Style panel content to its width.
  const field = "land_use_category_description_from_county_assessor_2025";
  const value = "Agricultural / Open Space / Conservation Easement (Act 319 Clean & Green)";
  const point = (category: string, lon: number) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, 41.41] },
    properties: { [field]: category },
  });
  await dropGeoJson(
    page,
    "parcels",
    JSON.stringify({
      type: "FeatureCollection",
      features: [point(value, -75.66), point("Residential", -75.65)],
    }),
  );
  await layerRow(page, "parcels").getByRole("button", { name: "parcels", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Symbology", exact: true }).click();

  const stylePanel = page.getByRole("complementary", { name: "Layer style", exact: true });
  await stylePanel.getByRole("button", { name: "Add a filter…" }).click();
  await page.getByRole("menuitem", { name: field, exact: true }).click();

  const remove = stylePanel.getByRole("button", { name: `Remove the filter on ${field}` });
  await expect(remove).toBeVisible();
  await expect
    .poll(async () => {
      const [panelBox, removeBox] = await Promise.all([
        stylePanel.boundingBox(),
        remove.boundingBox(),
      ]);
      return Boolean(
        panelBox &&
        removeBox &&
        removeBox.x >= panelBox.x &&
        removeBox.x + removeBox.width <= panelBox.x + panelBox.width,
      );
    })
    .toBe(true);
  // A value that truncates stays readable in full from its tooltip.
  await expect(stylePanel.getByTitle(value, { exact: true })).toBeVisible();
});

test("opens the selected layer in the Style panel from its card", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 720 });
  await waitForMap(page);
  // These shortcut tests exercise the opt-in full-card view.
  await page.getByRole("button", { name: "Contents options", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Compact view", exact: true }).click();
  await dropGeoJson(page, "first", FIXTURE_TEXT);
  await expect(layerRow(page, "first")).toBeVisible();
  await dropGeoJson(page, "second", FIXTURE_TEXT);
  await expect(layerRow(page, "second")).toBeVisible();

  // Exact, so the collapsed rail ("Layer style (collapsed)") cannot satisfy the
  // default substring match.
  const stylePanel = page.getByRole("complementary", { name: "Layer style", exact: true });
  await expect(stylePanel).toHaveCount(0);

  await layerRow(page, "first").getByRole("button", { name: "Open Style panel" }).click();

  await expect(stylePanel).toBeVisible();
  await expect(stylePanel.getByText("Style - first", { exact: true })).toBeVisible();
});

test("opens the Style panel from the layer card by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 720 });
  await waitForMap(page);
  // These shortcut tests exercise the opt-in full-card view.
  await page.getByRole("button", { name: "Contents options", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Compact view", exact: true }).click();
  await dropGeoJson(page, "first", FIXTURE_TEXT);
  await expect(layerRow(page, "first")).toBeVisible();
  await dropGeoJson(page, "second", FIXTURE_TEXT);
  await expect(layerRow(page, "second")).toBeVisible();

  const stylePanel = page.getByRole("complementary", { name: "Layer style", exact: true });
  const styleButton = (name: string) =>
    layerRow(page, name).getByRole("button", { name: "Open Style panel" });

  // Each action button on the card must activate from the keyboard on its own
  // (the card used to be a role="button" wrapper whose key handler could
  // swallow it; it is a plain listitem now).
  await styleButton("first").focus();
  await page.keyboard.press("Enter");
  await expect(stylePanel).toBeVisible();
  await expect(stylePanel.getByText("Style - first", { exact: true })).toBeVisible();

  await styleButton("second").focus();
  await page.keyboard.press("Space");
  await expect(stylePanel.getByText("Style - second", { exact: true })).toBeVisible();
});


test("compact Contents keeps actions on unselected layers and supports a full-card override", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForMap(page);
  const options = page.getByRole("button", { name: "Contents options", exact: true });
  const compact = page.getByRole("menuitemcheckbox", { name: "Compact view", exact: true });
  await options.click();
  await expect(compact).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await dropGeoJson(page, "Mains", FIXTURE_TEXT);
  await dropGeoJson(page, "Valves", FIXTURE_TEXT);
  const row = layerRow(page, "Mains");
  const name = row.getByRole("button", { name: "Mains", exact: true });
  await layerRow(page, "Valves").getByRole("button", { name: "Valves", exact: true }).click();
  await expect(name).toHaveAttribute("aria-pressed", "false");
  await expect(row.getByRole("slider")).toHaveCount(0);

  const menu = page.getByRole("menu", { name: "Layer actions" });
  await row.getByRole("button", { name: "Layer actions" }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await name.click({ button: "right" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(name).toBeFocused();

  await name.press("Shift+F10");
  await expect(menu.getByRole("menuitem", { name: "Open attribute table" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(name).toHaveAttribute("aria-pressed", "true");
  await expect(name).toBeFocused();

  await options.click();
  await compact.click();
  await expect(row.getByRole("slider")).toBeVisible();
  await waitForMap(page);
  await options.click();
  await expect(compact).toHaveAttribute("aria-checked", "false");
});

test("nests groups, drags layers from their names, and ungroups back to the parent", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForMap(page, "/?theme=light");
  await dropGeoJson(page, "Water mains", FIXTURE_TEXT);
  await dropGeoJson(page, "Isolation valves", FIXTURE_TEXT);
  const list = page.locator("[data-layer-list]");
  const root = list.locator("[data-contents-map-root]");
  const groupName = (name: string) => list.getByRole("button", { name, exact: true });
  const rootName = root.locator("button").first();
  await rootName.click({ button: "right" });
  await page.getByRole("menuitem", { name: "New Group Layer", exact: true }).click();
  const rename = list.getByRole("textbox", { name: /Rename Group/ });
  await rename.fill("Water distribution");
  await rename.press("Enter");
  await groupName("Water distribution").press("Shift+F10");
  await page.getByRole("menuitem", { name: "New Group Layer", exact: true }).click();
  await rename.fill("Field assets");
  await rename.press("Enter");
  const group = page.locator('[data-group-name="Field assets"]');
  await expect(group).toHaveAttribute("aria-level", "2");

  const valve = layerRow(page, "Isolation valves");
  const name = valve.getByRole("button", { name: "Isolation valves", exact: true });
  const start = (await name.boundingBox())!;
  const destination = (await group.boundingBox())!;
  await page.mouse.move(start.x + 20, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(destination.x + 30, destination.y + destination.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(valve).toHaveAttribute("aria-level", "3");
  await expect(valve.getByRole("slider")).toHaveCount(0);
  await group.getByRole("button", { name: "Collapse group" }).click();
  await expect(valve).toHaveCount(0);
  await group.getByRole("button", { name: "Expand group" }).click();
  await expect(valve).toBeVisible();
  await groupName("Field assets").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Ungroup (keep layers)", exact: true }).click();
  await expect(group).toHaveCount(0);
  await expect(valve).toHaveAttribute("aria-level", "2");
  await expect(layerRow(page, "Water mains")).toHaveAttribute("aria-level", "1");
});
