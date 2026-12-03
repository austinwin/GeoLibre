import { expect, test } from "./test";
import { readFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";
import { createHash } from "node:crypto";
import { bindMapLibreMap, dropGeoJson, layerRow, readFixture, waitForMap } from "./helpers";

const fixture = readFixture("smoke.geojson");

test("professional desktop workspace exposes ribbon, Contents modes and table tabs", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.setViewportSize({width:1920,height:1080});
  await waitForMap(page, "/?theme=light");
  const ribbon = page.getByRole("region",{name:"Workspace ribbon"});
  await expect(ribbon).toBeVisible();
  await expect(ribbon.getByRole("tab",{name:"Imagery",exact:true})).toBeVisible();
  await expect(ribbon.getByRole("tab",{name:"Help",exact:true})).toBeVisible();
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
  const search=page.getByPlaceholder("Search attributes…");
  const rows=page.getByTestId("attribute-table").locator("tbody tr");
  const mains=tabs.getByRole("button",{name:"Water mains",exact:true});
  const valves=tabs.getByRole("button",{name:"Valves",exact:true});
  await search.fill("Alpha");
  await expect(rows.first()).toContainText("Alpha");
  await valves.click();
  await search.fill("Bravo");
  await expect(rows.first()).toContainText("Bravo");
  const timings:number[]=[];
  const activeTimings:number[]=[];
  // Two warm-up switches followed by 20 measured switches. The second
  // timestamp includes restored table state, not just active tab styling.
  for(let i=0;i<22;i++){
    const isMains=i%2===0;
    const target=isMains?mains:valves;
    const value=isMains?"Alpha":"Bravo";
    const start=performance.now();
    await target.click();
    await expect(target).toHaveAttribute("aria-pressed","true");
    const active=performance.now()-start;
    await expect(search).toHaveValue(value);
    await expect(rows.first()).toContainText(value);
    if(i>=2){activeTimings.push(active);timings.push(performance.now()-start);}
  }
  const stats=(samples:number[])=>{
    const sorted=[...samples].sort((a,b)=>a-b);
    const middle=Math.floor(sorted.length/2);
    return {samples,medianMs:sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2,p95Ms:sorted[Math.ceil(sorted.length*.95)-1]};
  };
  // Restore an unfiltered table for the reference screenshot.
  await search.fill("");
  await mains.click();
  await search.fill("");
  await expect(rows.first()).toContainText("Alpha");
  const screenshot = await page.screenshot({animations:"disabled",scale:"css"});
  expect([screenshot.readUInt32BE(16),screenshot.readUInt32BE(20)]).toEqual([1920,1080]);
  await testInfo.attach("professional-workspace-1920x1080",{body:screenshot,contentType:"image/png"});
  await testInfo.attach("shared-reference-dataset.geojson",{body:fixture,contentType:"application/geo+json"});
  const referencePath=process.env.ARCGIS_PRO_REFERENCE_PNG;
  let referenceCompared=false;
  if(referencePath){
    const reference=readFileSync(referencePath);
    const compare=await page.evaluate(async({left,right})=>{
      const decode=async(data:string)=>{const img=new Image();img.src="data:image/png;base64,"+data;await img.decode();return img};
      const [a,b]=await Promise.all([decode(left),decode(right)]);
      if(a.width!==b.width||a.height!==b.height)throw new Error("Reference screenshot dimensions must match the captured GeoLibre viewport.");
      const canvas=document.createElement("canvas");canvas.width=a.width*2;canvas.height=a.height+32;
      const ctx=canvas.getContext("2d")!;
      ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,32);ctx.fillStyle="#222222";ctx.font="16px sans-serif";ctx.fillText("ArcGIS Pro reference",12,22);ctx.fillText("GeoLibre",a.width+12,22);
      ctx.drawImage(a,0,32);ctx.drawImage(b,a.width,32);
      return canvas.toDataURL("image/png").split(",")[1];
    },{left:reference.toString("base64"),right:screenshot.toString("base64")});
    await testInfo.attach("arcgis-pro-vs-geolibre",{body:Buffer.from(compare,"base64"),contentType:"image/png"});
    referenceCompared=true;
  }
  await testInfo.attach("workspace-performance.json",{body:JSON.stringify({metric:"table tab click to restored filter and visible row (ms)",...stats(timings),activeState:stats(activeTimings),warmupSwitches:2,referenceCompared,viewport:[1920,1080],fixtureSha256:createHash("sha256").update(fixture).digest("hex"),environment:{platform:platform(),release:release(),arch:arch(),logicalCpus:cpus().length,browser:page.context().browser()?.version(),ci:Boolean(process.env.CI)}},null,2),contentType:"application/json"});
});


test("reopens Contents from View or Command Search and keeps the legacy toolbar accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForMap(page);
  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  const contentsViews = page.getByRole("group", { name: "Contents views" });
  await contentsViews.getByRole("button", { name: "Snapping", exact: true }).click();
  await page.getByRole("button", { name: "Collapse Layers", exact: true }).click();
  await expect(contentsViews).toBeHidden();

  const view = ribbon.getByRole("tab", { name: "View", exact: true });
  await view.click();
  await expect(view).toHaveAttribute("aria-selected", "true");
  const windows = ribbon.getByRole("group", { name: "Windows", exact: true });
  await windows.getByRole("button", { name: "Contents", exact: true }).click();
  await expect(contentsViews).toBeVisible();
  await expect(contentsViews.getByRole("button", { name: "Snapping" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Collapse Layers", exact: true }).click();
  await ribbon.getByRole("button", { name: "Find tools" }).click();
  const palette = page.getByRole("dialog");
  await palette.getByRole("combobox").fill("contents");
  await palette.getByRole("option", { name: "Contents", exact: true }).click();
  await expect(contentsViews).toBeVisible();

  await page.setViewportSize({ width: 700, height: 760 });
  await expect(ribbon).toBeHidden();
  await expect(page.locator("header").first().getByRole("button", { name: "View", exact: true })).toBeVisible();
});


test("closes an active map tab and reopens the saved map from Catalog", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForMap(page, "/?theme=light");
  await dropGeoJson(page, "Water mains", fixture);
  const layer = layerRow(page, "Water mains");
  await expect(layer.getByRole("button", { name: "Hide layer", exact: true })).toBeVisible();
  const tabs = page.getByRole("group", { name: "Map view tabs" });
  await tabs.getByRole("button", { name: "New map view" }).click();
  await tabs.getByRole("checkbox", { name: "Copy current layers" }).check();
  const name = tabs.getByRole("textbox", { name: "Map view name" });
  await name.fill("Inspection detail");
  await name.press("Enter");
  const detail = tabs.getByRole("button", { name: "Inspection detail", exact: true });
  await expect(detail).toHaveAttribute("aria-pressed", "true");
  await layer.getByRole("button", { name: "Hide layer", exact: true }).click();

  await tabs.getByRole("button", { name: "Close Inspection detail tab" }).click();
  await expect(detail).toHaveCount(0);
  await expect(tabs.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(layer.getByRole("button", { name: "Hide layer", exact: true })).toBeVisible();
  await expect(tabs.getByRole("button", { name: "Close Map tab", exact: true })).toHaveCount(0);

  const search = page.getByPlaceholder("Search data sources");
  await search.fill("inspection");
  const maps = page.getByRole("group", { name: "Project maps" });
  await expect(maps.getByRole("button", { name: "Inspection detail", exact: true })).toContainText("Closed");
  await maps.getByRole("button", { name: "Inspection detail", exact: true }).click();
  await expect(detail).toHaveAttribute("aria-pressed", "true");
  await expect(layer.getByRole("button", { name: "Show layer", exact: true })).toBeVisible();
  await expect(page.locator(".pro-contents-map-root")).toHaveText("Inspection detail");

  await tabs.getByRole("button", { name: "Close Inspection detail tab" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await maps.getByRole("button", { name: "Delete Inspection detail from project" }).click();
  await expect(maps.getByRole("button", { name: "Inspection detail", exact: true })).toHaveCount(0);
});


test("opens, switches and closes saved layout tabs without affecting the map or deleting layouts", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await waitForMap(page, "/?theme=light");
  const layoutTabs = page.getByRole("group", { name: "Open layout tabs" });
  const editor = page.getByRole("region", { name: "Layout workspace" });
  await layoutTabs.getByRole("button", { name: "Open print layout workspace" }).click();
  await expect(editor).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Print Layout" })).toHaveCount(0);
  const documents = editor.getByRole("region", { name: "Layout documents" });
  const title = editor.locator("#layout-title");

  await documents.getByRole("textbox", { name: "Layout name" }).fill("Inspection plan");
  await documents.getByRole("button", { name: "New", exact: true }).click();
  await expect(layoutTabs.getByRole("button", { name: "Inspection plan", exact: true })).toHaveAttribute("aria-pressed", "true");
  await title.fill("Inspection title");

  await documents.getByRole("textbox", { name: "Layout name" }).fill("Overview sheet");
  await documents.getByRole("button", { name: "New", exact: true }).click();
  await title.fill("Overview title");
  await layoutTabs.getByRole("button", { name: "Inspection plan", exact: true }).click();
  await expect(title).toHaveValue("Inspection title");
  await layoutTabs.getByRole("button", { name: "Overview sheet", exact: true }).click();
  await expect(title).toHaveValue("Overview title");

  const mapTabs = page.getByRole("group", { name: "Map view tabs" });
  await mapTabs.getByRole("button", { name: "Map", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByTestId("map-canvas")).toBeVisible();
  await layoutTabs.getByRole("button", { name: "Close Inspection plan layout tab" }).click();
  await expect(layoutTabs.getByRole("button", { name: "Inspection plan", exact: true })).toHaveCount(0);

  await page.getByPlaceholder("Search data sources").fill("inspection");
  const catalog = page.getByRole("group", { name: "Project layouts" });
  await catalog.getByRole("button", { name: "Inspection plan", exact: true }).click();
  await expect(editor.getByRole("heading", { name: "Inspection plan" })).toBeVisible();
  await expect(title).toHaveValue("Inspection title");
});

test("keeps layer membership independent through import, Catalog reuse, and project reopen", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(window, "showOpenFilePicker");
  });
  await page.route("https://tiles.openfreemap.org/styles/liberty", (route) =>
    route.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e8edf2" } }] },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await waitForMap(page);
  await bindMapLibreMap(page);
  await dropGeoJson(page, "Overview mains", fixture);
  await expect(layerRow(page, "Overview mains")).toBeVisible();
  const tabs = page.getByRole("group", { name: "Map view tabs" });
  const overview = tabs.getByRole("button", { name: "Map", exact: true });
  const inspection = tabs.getByRole("button", { name: "Field inspection", exact: true });
  await tabs.getByRole("button", { name: "New map view" }).click();
  await expect(tabs.getByRole("checkbox", { name: "Copy current layers" })).not.toBeChecked();
  const name = tabs.getByRole("textbox", { name: "Map view name" });
  await name.fill("Field inspection");
  await name.press("Enter");
  await expect(layerRow(page, "Overview mains")).toHaveCount(0);

  await dropGeoJson(page, "Inspection valves", fixture.replace("Alpha", "Field-only valve"));
  await expect(layerRow(page, "Inspection valves")).toBeVisible();
  const valveDrawn = () => page.evaluate(() => {
    const map = window.__geolibreTestMap!;
    const { x, y } = map.project([-122.42, 37.77]);
    return map.queryRenderedFeatures([x, y]).some((entry) => entry.properties?.name === "Field-only valve");
  });
  await expect.poll(valveDrawn).toBe(true);
  await overview.click();
  await expect(layerRow(page, "Inspection valves")).toHaveCount(0);
  await expect(layerRow(page, "Overview mains")).toBeVisible();
  await expect.poll(valveDrawn).toBe(false);

  const search = page.getByPlaceholder("Search data sources");
  await search.fill("inspection");
  await page.getByRole("button", { name: "Add Inspection valves to active map" }).click();
  await expect(layerRow(page, "Inspection valves")).toBeVisible();
  await layerRow(page, "Inspection valves").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Remove layer", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove layer?" }).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(layerRow(page, "Inspection valves")).toHaveCount(0);
  await inspection.click();
  await expect(layerRow(page, "Inspection valves")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page.getByRole("menuitem", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  const download = await downloadPromise;
  const buffer = readFileSync((await download.path())!);
  const saved = JSON.parse(buffer.toString()) as { layers: { name: string }[] };
  expect(saved.layers.map((layer) => layer.name).sort()).toEqual(["Inspection valves", "Overview mains"]);

  await waitForMap(page);
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page.getByRole("menuitem", { name: "Open from" }).click();
  await page.getByRole("menuitem", { name: "File…" }).click();
  await (await chooserPromise).setFiles({ name: "separate-maps.geolibre.json", mimeType: "application/json", buffer });
  await expect(inspection).toHaveAttribute("aria-pressed", "true");
  await expect(layerRow(page, "Inspection valves")).toBeVisible();
  await expect(layerRow(page, "Overview mains")).toHaveCount(0);
  await overview.click();
  await expect(layerRow(page, "Overview mains")).toBeVisible();
  await expect(layerRow(page, "Inspection valves")).toHaveCount(0);
});

test.describe("independent layout frames", () => {
  // Keep the fixture basemap route in charge after reload, not the installed PWA's cache.
  test.use({ serviceWorkers: "block" });
  test("links a layout frame to a closed map and saves its own extent", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, "showSaveFilePicker");
      Reflect.deleteProperty(window, "showOpenFilePicker");
    });
    await page.route("https://tiles.openfreemap.org/styles/liberty", (route) =>
      route.fulfill({
        json: { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e8edf2" } }] },
        headers: { "access-control-allow-origin": "*" },
      }),
    );
    await waitForMap(page);
    await bindMapLibreMap(page);
    await dropGeoJson(page, "Overview streets", fixture);
    await expect(layerRow(page, "Overview streets")).toBeVisible();
    const mapTabs = page.getByRole("group", { name: "Map view tabs" });
    await mapTabs.getByRole("button", { name: "New map view" }).click();
    {
      const name = mapTabs.getByRole("textbox", { name: "Map view name" });
      await name.fill("Valve inspection");
      await name.press("Enter");
    }
    await dropGeoJson(page, "Inspection valves", fixture);
    await expect(layerRow(page, "Inspection valves")).toBeVisible();
    await mapTabs.getByRole("button", { name: "Close Valve inspection tab" }).click();
    await expect(layerRow(page, "Overview streets")).toBeVisible();
    const readPrimary = () => page.evaluate(() => {
      const map = window.__geolibreTestMap!;
      return { center: [map.getCenter().lng, map.getCenter().lat], zoom: map.getZoom() };
    });
    const primaryView = await readPrimary();
    const layoutTabs = page.getByRole("group", { name: "Open layout tabs" });
    await layoutTabs.getByRole("button", { name: "Open print layout workspace" }).click();
    const editor = page.getByRole("region", { name: "Layout workspace" });
    const docs = editor.getByRole("region", { name: "Layout documents" });
    await docs.getByRole("textbox", { name: "Layout name" }).fill("Valve sheet");
    await docs.getByRole("button", { name: "New", exact: true }).click();
    await editor.getByRole("combobox", { name: "Source map" }).selectOption({ label: "Valve inspection" });
    await editor.getByText("Frame layers", { exact: true }).click();
    await expect(editor.getByRole("listitem").filter({ hasText: "Inspection valves" })).toBeVisible();
    await expect(editor.getByRole("listitem").filter({ hasText: "Overview streets" })).toHaveCount(0);
    await expect(editor.getByRole("button", { name: "Export SVG", exact: true })).toBeEnabled({ timeout: 20_000 });

    await editor.getByRole("button", { name: "Edit frame extent" }).click();
    const canvas = editor.getByTestId("layout-linked-map").locator(".maplibregl-canvas");
    await expect(canvas).toBeVisible();
    const bounds = await canvas.boundingBox();
    expect(bounds).not.toBeNull();
    const x = bounds!.x + 180, y = bounds!.y + 150;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y + 50, { steps: 8 });
    await page.mouse.up();
    await editor.getByRole("button", { name: "Save frame extent" }).click();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Project", exact: true }).click();
    await page.getByRole("menuitem", { name: "Save", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    const download = await downloadPromise;
    const buffer = readFileSync((await download.path())!);
    const project = JSON.parse(buffer.toString());
    const record = project.metadata["geolibre.mapViews"].documents.find((doc: { name: string }) => doc.name === "Valve inspection");
    expect(project.printLayout.linkedMapFrame.mapId).toBe(record.id);
    const linkedCenter = project.printLayout.linkedMapFrame.view.center as [number, number];
    expect(Math.hypot(linkedCenter[0] - record.view.center[0], linkedCenter[1] - record.view.center[1])).toBeGreaterThan(0.001);
    const currentView = await readPrimary();
    expect(currentView.center[0]).toBeCloseTo(primaryView.center[0], 7);
    expect(currentView.center[1]).toBeCloseTo(primaryView.center[1], 7);
    expect(currentView.zoom).toBeCloseTo(primaryView.zoom, 7);
    expect(project.metadata["geolibre.mapViews"].openIds).not.toContain(record.id);

    await waitForMap(page);
    const chooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Project", exact: true }).click();
    await page.getByRole("menuitem", { name: "Open from" }).click();
    await page.getByRole("menuitem", { name: "File…" }).click();
    await (await chooserPromise).setFiles({ name: "linked-layout.geolibre.json", mimeType: "application/json", buffer });
    await expect(mapTabs.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");
    await layoutTabs.getByRole("button", { name: "Open print layout workspace" }).click();
    await expect(editor.getByRole("combobox", { name: "Source map" })).toHaveValue(record.id);
    const exportSvg = editor.getByRole("button", { name: "Export SVG", exact: true });
    await expect(exportSvg).toBeEnabled({ timeout: 20_000 });
    const svgPromise = page.waitForEvent("download");
    await exportSvg.click();
    const svg = await svgPromise;
    expect(readFileSync((await svg.path())!, "utf8")).toContain("data:image/png;base64,");
  });
});

test("uses a layout-specific Contents and ribbon and finds closed documents from Command Search", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route("https://tiles.openfreemap.org/styles/liberty", (route) =>
    route.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e8edf2" } }] },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await waitForMap(page);
  await dropGeoJson(page, "Permit features", fixture);
  await expect(layerRow(page, "Permit features")).toBeVisible();
  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  const mapTabs = page.getByRole("group", { name: "Map view tabs" });
  await mapTabs.getByRole("button", { name: "New map view" }).click();
  const mapName = mapTabs.getByRole("textbox", { name: "Map view name" });
  await mapName.fill("Parcel review");
  await mapName.press("Enter");
  await mapTabs.getByRole("button", { name: "Close Parcel review tab" }).click();
  await expect(layerRow(page, "Permit features")).toBeVisible();

  const search = async (query: string, command: string) => {
    await ribbon.getByRole("button", { name: "Find tools" }).click();
    const palette = page.getByRole("dialog");
    await palette.getByRole("combobox").fill(query);
    await palette.getByRole("option", { name: new RegExp(`^${command}`) }).click();
  };

  await ribbon.getByRole("tab", { name: "View", exact: true }).click();
  await search("open layout workspace", "Open layout workspace");
  await expect(ribbon.getByRole("tab", { name: "Layout", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(ribbon.getByRole("tab", { name: "Feature Layer", exact: true })).toHaveCount(0);
  const contents = page.getByRole("complementary", { name: "Layout Contents", exact: true });
  await expect(contents).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Layers", exact: true })).toHaveCount(0);
  await contents.getByText("Follow active map", { exact: true }).click();
  await expect(contents.getByRole("list", { name: "Layers in map frame" }).getByText("Permit features")).toBeVisible();

  const editor = page.getByRole("region", { name: "Layout workspace" });
  await ribbon.getByRole("button", { name: "Page setup", exact: true }).click();
  await expect(editor.locator('[data-layout-section="page"]')).toBeFocused();
  await contents.getByRole("button", { name: "Map frame", exact: true }).click();
  await expect(editor.locator('[data-layout-section="frame"]')).toBeFocused();

  const documents = editor.getByRole("region", { name: "Layout documents" });
  await documents.getByRole("textbox", { name: "Layout name" }).fill("Permit sheet");
  await documents.getByRole("button", { name: "New", exact: true }).click();
  const legend = contents.getByRole("checkbox", { name: "Legend", exact: true });
  await expect(legend).toBeChecked();
  await legend.uncheck();
  await expect(editor.locator("#el-legend")).not.toBeChecked();
  await contents.getByRole("button", { name: "Collapse Layout Contents" }).click();
  await expect(contents).toHaveCount(0);
  await ribbon.getByRole("tab", { name: "View", exact: true }).click();
  await ribbon.getByRole("button", { name: "Contents", exact: true }).click();
  await expect(contents).toBeVisible();
  await expect(legend).not.toBeChecked();

  const layoutTabs = page.getByRole("group", { name: "Open layout tabs" });
  await layoutTabs.getByRole("button", { name: "Close Permit sheet layout tab" }).click();
  await expect(ribbon.getByRole("tab", { name: "View", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(layerRow(page, "Permit features")).toBeVisible();
  await search("permit sheet", "Open layout: Permit sheet");
  await expect(editor.getByRole("heading", { name: "Permit sheet" })).toBeVisible();
  await expect(legend).not.toBeChecked();
  await search("parcel review", "Open map: Parcel review");
  await expect(editor).toHaveCount(0);
  await expect(mapTabs.getByRole("button", { name: "Parcel review", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("sets primary symbology and switches between classes and histogram without losing edits", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route("https://tiles.openfreemap.org/styles/liberty", (route) =>
    route.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e8edf2" } }] },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await waitForMap(page);
  await dropGeoJson(page, "Water network", fixture);
  const row = layerRow(page, "Water network");
  await expect(row).toBeVisible();
  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  await ribbon.getByRole("tab", { name: "Feature Layer", exact: true }).click();
  await ribbon.getByRole("button", { name: "Symbology", exact: true }).click();
  const panel = page.getByRole("region", { name: "Primary symbology" });
  const method = panel.getByRole("combobox", { name: "Primary symbology" });
  await method.selectOption({ label: "Unique Values" });
  await panel.getByRole("combobox", { name: "Field 1", exact: true }).selectOption("category");
  await panel.getByRole("button", { name: "Add all values", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Remove class", exact: true })).toHaveCount(2);
  await panel.getByRole("button", { name: "Apply style type" }).click();
  await expect(panel.getByRole("button", { name: "Apply style type" })).toBeDisabled();
  await expect(row).toBeVisible();

  await method.selectOption({ label: "Graduated Colors" });
  await panel.getByRole("combobox", { name: "Field", exact: true }).selectOption("value");
  const count = await panel.getByRole("button", { name: "Remove class", exact: true }).count();
  expect(count).toBeGreaterThanOrEqual(2);
  await panel.getByRole("button", { name: "Histogram", exact: true }).click();
  await expect(panel.getByTestId("graduated-histogram")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Remove class", exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Classes", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Remove class", exact: true })).toHaveCount(count);
  await expect(panel.getByRole("combobox", { name: "Field", exact: true })).toHaveValue("value");
  await panel.getByRole("button", { name: "Apply style type" }).click();
  await expect(panel.getByRole("button", { name: "Apply style type" })).toBeDisabled();
});


test("switches pane sets without losing the map, open table, or Catalog state", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await waitForMap(page, "/?theme=light");
  await dropGeoJson(page, "Water mains", fixture);
  const row = layerRow(page, "Water mains");
  await row.locator('button[aria-label="Layer actions"]').click();
  await page.getByRole("menuitem", { name: "Open attribute table" }).click();
  const table = page.getByTestId("attribute-table");
  await expect(table).toBeVisible();
  const recordSearch = page.getByRole("textbox", { name: "Search attributes", exact: true });
  await recordSearch.fill("Alpha");
  const mapTabs = page.getByRole("group", { name: "Map view tabs" });
  await expect(mapTabs.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");

  const ribbon = page.getByRole("region", { name: "Workspace ribbon" });
  await ribbon.getByRole("tab", { name: "View", exact: true }).click();
  const paneSets = ribbon.getByRole("button", { name: "Pane Sets", exact: true });
  const openSet = async (name: string) => {
    await paneSets.click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  await openSet("Mapping");
  const catalog = page.getByRole("complementary", { name: "Catalog", exact: true });
  await expect(catalog).toBeVisible();
  const dockTabs = page.getByRole("complementary", { name: "Docked panes", exact: true });
  const catalogTab = dockTabs.getByRole("button", { name: "Catalog", exact: true });
  await expect(catalogTab).toHaveAttribute("aria-pressed", "true");
  const panePosition = (await catalog.boundingBox())!;
  const tabsPosition = (await dockTabs.boundingBox())!;
  expect(tabsPosition.y).toBeGreaterThanOrEqual(panePosition.y + panePosition.height - 1);
  await catalogTab.press("End");
  await expect(dockTabs.getByRole("button", { name: "Expand Style", exact: true })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(catalogTab).toBeFocused();
  await expect(catalog.getByRole("group", { name: "Project maps" }).getByRole("button", { name: "Map", exact: true })).toBeVisible();
  const catalogSearch = catalog.getByRole("textbox", { name: "Search data sources", exact: true });
  await catalogSearch.fill("Map");
  await catalog.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(catalogSearch).toHaveValue("");
  await catalog.getByRole("button", { name: "Catalog Project", exact: true }).click();
  await expect(catalogSearch).toHaveValue("Map");
  const resize = catalog.getByRole("separator");
  await resize.focus();
  await resize.press("ArrowLeft");
  const savedWidth = await resize.getAttribute("aria-valuenow");
  expect(Number(savedWidth)).toBeGreaterThan(320);

  await openSet("Editing");
  const create = page.getByRole("complementary", { name: "Create Features", exact: true });
  await expect(create.getByRole("button", { name: "Water mains", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Expand Modify Features", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Expand Attributes", exact: true })).toBeVisible();
  await expect(catalog).toBeHidden();

  await openSet("Geoprocessing");
  const processing = page.getByRole("complementary", { name: "Geoprocessing", exact: true });
  await expect(processing.getByRole("textbox", { name: "Search geoprocessing tools" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Expand Modify Features", exact: true })).toBeHidden();
  await expect(table).toBeVisible();
  await expect(recordSearch).toHaveValue("Alpha");

  await openSet("Mapping");
  await expect(processing).toBeHidden();
  await expect(catalogSearch).toHaveValue("Map");
  await expect(resize).toHaveAttribute("aria-valuenow", savedWidth!);
  await expect(mapTabs.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true");
  await catalog.getByRole("button", { name: "Clear Catalog search" }).click();
  await expect(catalogSearch).toBeFocused();
  await expect(catalogSearch).toHaveValue("");
  const path = process.env.GEOLIBRE_PANE_SET_SCREENSHOT;
  if (path) await expect(page.getByText(/^Added .+ to the Layers panel/)).toBeHidden();
  await paneSets.click();
  const screenshot = await page.screenshot({ path, animations: "disabled", scale: "css" });
  await testInfo.attach("geoLibre-pane-sets", { body: screenshot, contentType: "image/png" });
});
