import { expect, test } from "./test";
import { dropGeoJson, layerRow, readFixture, waitForMap } from "./helpers";

const fixture = readFixture("smoke.geojson");

test("professional desktop workspace exposes ribbon, Contents modes and table tabs", async ({ page }, testInfo) => {
  await page.setViewportSize({width:1920,height:1080});
  await waitForMap(page, "/?theme=light");
  const ribbon = page.getByRole("region",{name:"Workspace ribbon"});
  await expect(ribbon).toBeVisible();
  await expect(ribbon.getByRole("button",{name:"Imagery",exact:true})).toBeVisible();
  await expect(ribbon.getByRole("button",{name:"Help",exact:true})).toBeVisible();
  await dropGeoJson(page,"Water mains",fixture);
  await expect(layerRow(page,"Water mains")).toBeVisible();
  await page.getByRole("button",{name:"Snapping",exact:true}).click();
  await expect(page.getByRole("spinbutton",{name:"Snapping tolerance (px)"})).toBeVisible();
  await page.getByRole("button",{name:"Drawing Order",exact:true}).click();
  await layerRow(page,"Water mains").locator('button[aria-label="Layer actions"]').click();
  await page.getByRole("menuitem",{name:"Open attribute table"}).click();
  await expect(page.getByTestId("attribute-table")).toBeVisible();
  await dropGeoJson(page,"Valves",fixture);
  await expect(layerRow(page,"Valves")).toBeVisible();
  await layerRow(page,"Valves").locator('button[aria-label="Layer actions"]').click();
  await page.getByRole("menuitem",{name:"Open attribute table"}).click();
  const tabs=page.getByRole("group",{name:"Open attribute tables"});
  await expect(tabs.getByRole("button",{name:"Water mains",exact:true})).toBeVisible();
  await expect(tabs.getByRole("button",{name:"Valves",exact:true})).toBeVisible();
  await tabs.getByRole("button",{name:"Water mains",exact:true}).click();
  await expect(tabs.getByRole("button",{name:"Water mains",exact:true})).toHaveAttribute("aria-pressed","true");
  const screenshot = await page.screenshot({animations:"disabled"});
  await testInfo.attach("professional-workspace-1920x1080",{body:screenshot,contentType:"image/png"});
});
