import { expect, test } from "./test";
import { dropGeoJson, layerRow, waitForMap } from "./helpers";

test.use({ serviceWorkers: "block" });

test("reviews selection independently and navigates virtual records with the desktop table", async ({ page, context }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("https://tiles.openfreemap.org/styles/liberty", route => route.fulfill({
    json: { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#eef1f4" } }] },
    headers: { "access-control-allow-origin": "*" },
  }));
  await waitForMap(page, "/?theme=light");
  const layerName = "Inspection records";
  await dropGeoJson(page, layerName, JSON.stringify({
    type: "FeatureCollection",
    features: Array.from({ length: 80 }, (_, i) => ({
      type: "Feature", id: String(400 + i),
      geometry: { type: "Point", coordinates: [-95.38 + i * 0.0002, 29.76] },
      properties: { name: `Valve ${String(i + 1).padStart(2, "0")}`, pressure: 75 + i },
    })),
  }));
  await layerRow(page, layerName).getByRole("button", { name: layerName, exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Open attribute table", exact: true }).click();
  const table = page.getByTestId("attribute-table");
  const status = page.getByTestId("attribute-table-status");
  const record = (number: number) => table.getByRole("button", { name: `Record ${number}`, exact: true });
  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  await expect(ribbon.getByRole("tab", { name: "Table", exact: true })).toBeVisible();
  await expect(status).toContainText("0 of 80 selected");
  await table.getByRole("cell", { name: "Valve 01", exact: true }).click();
  await expect(status).toContainText("0 of 80 selected");
  await record(1).click();
  await record(4).click({ modifiers: ["Shift"] });
  await expect(status).toContainText("4 of 80 selected");
  await record(3).click({ modifiers: ["Shift"] });
  await expect(status).toContainText("3 of 80 selected");
  await status.getByRole("button", { name: "Show Selected Records" }).click();
  await record(2).click();
  await expect(table.locator('tr[data-record-highlight="true"]')).toContainText("Valve 02");
  await expect(status).toContainText("3 of 80 selected");
  if (process.env.GEOLIBRE_TABLE_SCREENSHOT) {
    await ribbon.getByRole("tab", { name: "Table", exact: true }).click();
    await page.mouse.move(1200, 350);
    await page.getByRole("region", { name: "Attribute table", exact: true }).screenshot({ path: process.env.GEOLIBRE_TABLE_SCREENSHOT });
  }
  await page.getByRole("button", { name: "Keep Highlighted" }).click();
  await expect(status).toContainText("1 of 80 selected");
  await expect(table.getByRole("cell", { name: "Valve 02", exact: true })).toBeVisible();

  await record(1).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Copy Record" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Valve 02");
  await record(1).press("Shift+F10");
  await page.getByRole("menuitem", { name: "Unselect", exact: true }).click();
  await expect(status).toContainText("0 of 80 selected");
  await expect(status.getByRole("button", { name: "Show Selected Records" })).toHaveAttribute("aria-pressed", "true");
  await expect(record(1)).toHaveCount(0);

  await status.getByRole("button", { name: "Show All Records" }).click();
  await status.getByRole("button", { name: "Last record" }).click();
  await expect(status.getByLabel("Current record number")).toHaveText("80");
  await expect(record(80)).toBeInViewport();
  await expect(status).toContainText("0 of 80 selected");
  await table.getByRole("button", { name: "pressure", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Sort Descending" }).click();
  await expect(table.locator('tbody tr[data-index="0"]')).toContainText("Valve 80");
  await expect(status).toContainText("0 of 80 selected");
});

test("reviews field types, changes table visibility, and returns to the same records", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await waitForMap(page, "/?theme=light");
  await dropGeoJson(page, "Field inspections", JSON.stringify({
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Point", coordinates: [-95.39, 29.76] }, properties: { name: "Valve 01", pressure: 76 } },
      { type: "Feature", geometry: { type: "Point", coordinates: [-95.37, 29.75] }, properties: { name: "Valve 02", pressure: "unknown" } },
    ],
  }));
  await layerRow(page, "Field inspections").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Open attribute table", exact: true }).click();
  const panel = page.getByRole("region", { name: "Attribute table", exact: true });
  const resize = panel.getByRole("separator", { name: "Resize attribute table" });
  await expect(resize).toHaveAttribute("aria-orientation", "horizontal");
  const height = Number(await resize.getAttribute("aria-valuenow"));
  await resize.press("ArrowUp");
  await expect(resize).toHaveAttribute("aria-valuenow", String(height + 16));
  await resize.press("ArrowDown");
  await expect(resize).toHaveAttribute("aria-valuenow", String(height));

  const searchRecords = panel.getByRole("textbox", { name: "Search attributes", exact: true });
  await searchRecords.fill("Valve 01");
  const fieldsButton = panel.getByRole("button", { name: "Fields", exact: true });
  await fieldsButton.click();
  const back = panel.getByRole("button", { name: "Back to records", exact: true });
  await expect(back).toBeFocused();
  const fields = panel.getByRole("region", { name: "Layer fields", exact: true });
  const searchFields = fields.getByRole("textbox", { name: "Find a field" });
  await searchFields.fill("PRESS");
  await expect(fields.getByRole("cell", { name: "Mixed", exact: true })).toBeVisible();
  await expect(fields.getByRole("cell", { name: "name", exact: true })).toBeHidden();
  await fields.getByRole("checkbox", { name: "Show pressure in table" }).uncheck();
  if (process.env.GEOLIBRE_FIELDS_SCREENSHOT) {
    await expect(page.getByText(/^Added .+ to the Layers panel/)).toBeHidden();
    await searchFields.fill("");
    await panel.screenshot({ path: process.env.GEOLIBRE_FIELDS_SCREENSHOT, animations: "disabled" });
  }
  await back.click();
  await expect(fieldsButton).toBeFocused();
  await expect(searchRecords).toHaveValue("Valve 01");
  await expect(panel.getByRole("cell", { name: "Valve 01" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "pressure", exact: true })).toHaveCount(0);
  await fieldsButton.click();
  await fields.getByRole("checkbox", { name: "Show pressure in table" }).check();
  await back.click();
  await expect(panel.getByRole("button", { name: "pressure", exact: true })).toBeVisible();
});

test("keeps table documents independent from Contents and scopes selection tools to the open table", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await waitForMap(page, "/?theme=light");
  const upload = (layerName: string, names: string[], lat: number) => dropGeoJson(page, layerName, JSON.stringify({
    type: "FeatureCollection",
    features: names.map((name, index) => ({
      type: "Feature", id: String(index + 1),
      geometry: { type: "Point", coordinates: [-95.39 + index * 0.01, lat] },
      properties: { name },
    })),
  }));
  const open = async (name: string) => {
    await layerRow(page, name).getByRole("button", { name: "Layer actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Open attribute table", exact: true }).click();
  };
  const layerButton = (name: string) => layerRow(page, name).getByRole("button", { name, exact: true });
  const panel = page.getByRole("region", { name: "Attribute table", exact: true });
  const search = panel.getByRole("textbox", { name: "Search attributes", exact: true });
  const statuses = panel.getByTestId("attribute-table-status");
  await upload("Water mains", ["M-101", "M-102"], 29.76);
  await open("Water mains");
  await search.fill("M-101");
  await upload("Valves", ["V-201", "V-202"], 29.77);
  await layerButton("Valves").click();
  await expect(layerButton("Valves")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("cell", { name: "M-101", exact: true })).toBeVisible();
  const openTabs = panel.getByRole("group", { name: "Open attribute tables" });
  await expect(openTabs.getByRole("button", { name: "Valves", exact: true })).toHaveCount(0);
  await open("Valves");
  await search.fill("V-201");
  const valveTab = openTabs.getByRole("button", { name: "Valves", exact: true });
  const mainsTab = openTabs.getByRole("button", { name: "Water mains", exact: true });
  await valveTab.press("Home");
  await expect(mainsTab).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(search).toHaveValue("M-101");
  await expect(openTabs.getByText("Independent view", { exact: true })).toBeVisible();
  await expect(layerButton("Valves")).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Record 1", exact: true }).click();
  await expect(statuses).toContainText("1 of 2 selected");
  await expect(layerButton("Valves")).toHaveAttribute("aria-pressed", "true");

  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  await ribbon.getByRole("tab", { name: "Table", exact: true }).click();
  const clear = ribbon.getByRole("button", { name: "Clear Table Selection", exact: true });
  await clear.click();
  await expect(statuses).toContainText("0 of 2 selected");
  await panel.getByRole("button", { name: "Record 1", exact: true }).click();
  const screenshotPath = process.env.GEOLIBRE_INDEPENDENT_TABLES_SCREENSHOT;
  if (screenshotPath) {
    await expect(page.getByText(/^Added .+ to the Layers panel/)).toBeHidden();
    const screenshot = await page.screenshot({ path: screenshotPath, animations: "disabled" });
    await testInfo.attach("independent-table-workspace", { body: screenshot, contentType: "image/png" });
  }
  await panel.getByRole("button", { name: "Show table selection on map", exact: true }).click();
  await expect(layerButton("Water mains")).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Close Water mains table", exact: true }).click();
  await expect(valveTab).toHaveAttribute("aria-pressed", "true");
  await expect(search).toHaveValue("V-201");
  await expect(layerButton("Water mains")).toHaveAttribute("aria-pressed", "true");
});
