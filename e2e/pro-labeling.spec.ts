import { expect, test } from "./test";
import { bindMapLibreMap, dropGeoJson, layerRow, waitForMap } from "./helpers";

test.use({ serviceWorkers: "block" });

test("point label classes send preferred and fallback positions to the live map", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route("https://tiles.openfreemap.org/styles/liberty", route => route.fulfill({
    json: { version: 8, layers: [{ id: "background", type: "background" }], sources: {} },
    headers: { "access-control-allow-origin": "*" },
  }));
  await waitForMap(page);
  await dropGeoJson(page, "Inspection valves", JSON.stringify({
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Point", coordinates: [-95.37, 29.76] }, properties: { name: "Valve 1", kind: "main" } },
      { type: "Feature", geometry: { type: "Point", coordinates: [-95.3702, 29.7601] }, properties: { name: "Valve 2", kind: "branch" } },
    ],
  }));
  await layerRow(page, "Inspection valves").click();
  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  await ribbon.getByRole("tab", { name: "Labeling", exact: true }).click();
  await ribbon.getByLabel("Field", { exact: true }).selectOption("name");
  await ribbon.getByRole("checkbox", { name: "Label features", exact: true }).check();
  const adaptive = ribbon.getByRole("checkbox", { name: "Try alternate positions" });
  await adaptive.check();
  await ribbon.getByRole("button", { name: "Classes (0)" }).click();
  await ribbon.getByRole("button", { name: "Add class" }).click();
  const labelClass = ribbon.locator("fieldset");
  await labelClass.getByRole("combobox", { name: "Match field", exact: true }).selectOption("kind");
  await labelClass.getByLabel("Match value", { exact: true }).fill("main");
  await labelClass.getByRole("combobox", { name: "Preferred anchor", exact: true }).selectOption("right");
  await bindMapLibreMap(page);
  const readLayout = (property: string) => page.evaluate((key) => {
    const map = window.__geolibreTestMap as unknown as {
      getStyle(): { layers: { id: string; layout?: Record<string, unknown> }[] };
    };
    return map.getStyle().layers.find(layer => layer.id.endsWith("-label"))?.layout?.[key] ?? null;
  }, property);
  await expect.poll(async () => {
    const expression = await readLayout("text-variable-anchor-offset") as [string, unknown, ["literal", unknown[]]] | null;
    return expression?.[2]?.[1]?.filter(value => typeof value === "string");
  }).toEqual(["right", "bottom-left", "top-left", "bottom-right", "top-right", "left", "bottom", "top"]);
  await adaptive.uncheck();
  await expect(labelClass.getByRole("combobox", { name: "Fixed anchor", exact: true })).toHaveValue("right");
  await expect.poll(() => readLayout("text-variable-anchor-offset")).toBeNull();
});
