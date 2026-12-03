import { expect, test } from "./test";
import { dropGeoJson, layerRow, readFixture, waitForMap } from "./helpers";

const FIXTURE_TEXT = readFixture("smoke.geojson");
const FIXTURE_FEATURE_COUNT = (JSON.parse(FIXTURE_TEXT) as { features: unknown[] }).features.length;

test.use({ serviceWorkers: "block" });

/** Desktop status shows selection against the layer total, plus any table filter. */
test("the attribute table status bar reports totals, filtering, and selection", async ({
  page,
}) => {
  await page.route("https://tiles.openfreemap.org/styles/liberty", route => route.fulfill({
    json: { version: 8, sources: {}, layers: [{ id: "background", type: "background" }] },
    headers: { "access-control-allow-origin": "*" },
  }));
  await waitForMap(page);
  await dropGeoJson(page, "smoke", FIXTURE_TEXT);

  const row = layerRow(page, "smoke");
  await expect(row).toBeVisible();
  await row.locator('button[aria-label="Layer actions"]').click();
  await page.getByRole("menuitem", { name: "Open attribute table" }).click();
  await expect(page.getByTestId("attribute-table")).toBeVisible();

  const status = page.getByTestId("attribute-table-status");
  await expect(status).toContainText(`0 of ${FIXTURE_FEATURE_COUNT} selected`);
  // Nothing is filtered, so the redundant "shown" count stays out of the way.
  await expect(status).not.toContainText("shown");

  // Selecting a row is reflected immediately.
  await page.getByTestId("attribute-table").getByRole("button", { name: "Record 1", exact: true }).click();
  await expect(status).toContainText(`1 of ${FIXTURE_FEATURE_COUNT} selected`);

  // A search that matches one feature adds the "shown" count; the total stays
  // the layer's, not the filtered set's.
  await page.getByPlaceholder("Search attributes…").fill("Alpha");
  await expect(status).toContainText("1 shown");
  await expect(status).toContainText(new RegExp(`of ${FIXTURE_FEATURE_COUNT} selected`));

  // Clearing the search puts it back to the unfiltered reading.
  await page.getByPlaceholder("Search attributes…").fill("");
  await expect(status).not.toContainText("shown");
});
