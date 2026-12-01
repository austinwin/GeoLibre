import { expect, test } from "./test";
import { readFileSync } from "node:fs";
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
  const timings:number[]=[];
  for(let i=0;i<10;i++){
    const target=tabs.getByRole("button",{name:i%2===0?"Valves":"Water mains",exact:true});
    const start=performance.now();
    await target.click();
    await expect(target).toHaveAttribute("aria-pressed","true");
    timings.push(performance.now()-start);
  }
  const sorted=[...timings].sort((a,b)=>a-b);
  const screenshot = await page.screenshot({animations:"disabled"});
  await testInfo.attach("professional-workspace-1920x1080",{body:screenshot,contentType:"image/png"});
  await testInfo.attach("shared-reference-dataset.geojson",{body:fixture,contentType:"application/geo+json"});
  const referencePath=process.env.ARCGIS_PRO_REFERENCE_PNG;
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
  }
  await testInfo.attach("workspace-performance.json",{body:JSON.stringify({metric:"table tab click to active state (ms)",samples:timings,medianMs:(sorted[4]+sorted[5])/2,p95Ms:sorted[9],referenceCompared:Boolean(referencePath),viewport:[1920,1080]},null,2),contentType:"application/json"});
});
