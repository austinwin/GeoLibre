import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertDistance, convertArea, convertVolume, DISTANCE_UNIT_OPTIONS, isDistanceUnit } from "../packages/processing/src/linear-units";
import { bufferTool } from "../packages/processing/src/vector-tools-geoprocessing";
import { pointsAlongGeometryTool } from "../packages/processing/src/vector-tools-geometry";
import { DEFAULT_LAYER_STYLE, type GeoLibreLayer } from "@geolibre/core";
import type { FeatureCollection } from "geojson";

describe("processing distance units", () => {
  it("converts international and survey feet independently and preserves legacy defaults", () => {
    assert.equal(convertDistance(100, "feet", "meters"), 30.48);
    assert.ok(Math.abs(convertDistance(3937, "us_survey_feet", "meters") - 1200) < 1e-10);
    assert.equal(convertDistance(1, undefined, "kilometers"), 1);
    assert.ok(Number.isNaN(convertDistance(1, "constructor", "meters")));
    assert.ok(!isDistanceUnit("toString"));
    assert.ok(DISTANCE_UNIT_OPTIONS.every(({value}) => isDistanceUnit(value)));
  });
  it("uses squared and cubed conversion factors for engineering quantities", () => {
    assert.ok(Math.abs(convertArea(100, "feet", "meters") - 9.290304) < 1e-10);
    assert.ok(Math.abs(convertVolume(1, "yards", "meters") - 0.764554857984) < 1e-10);
    assert.ok(convertArea(1, "us_survey_feet", "meters") > convertArea(1, "feet", "meters"));
    assert.ok(convertVolume(1, "us_survey_feet", "meters") > convertVolume(1, "feet", "meters"));
  });
  const layer: GeoLibreLayer = {
    id: "line", name: "line", type: "geojson", source: {type: "geojson"},
    visible: true, opacity: 1, style: {...DEFAULT_LAYER_STYLE}, metadata: {},
    geojson: {type:"FeatureCollection", features:[{
      type:"Feature", properties:{}, geometry:{type:"LineString",coordinates:[[0,0],[0.001,0]]}
    }]},
  };
  async function run(tool: typeof bufferTool, parameters: Record<string, unknown>) {
    const results: FeatureCollection[] = [];
    await tool.run({layers:[layer], parameters:{layer:"line",...parameters}, log:()=>{},
      addResultLayer:(_name,fc)=>results.push(fc)});
    assert.equal(results.length,1);
    return results[0];
  }
  it("buffers the same geometry using equivalent feet and metres", async () => {
    const feet = await run(bufferTool,{distance:100,units:"feet"});
    const meters = await run(bufferTool,{distance:30.48,units:"meters"});
    assert.deepEqual(feet,meters);
  });
  it("generates equivalent point locations but retains requested distance units", async () => {
    const feet = await run(pointsAlongGeometryTool,{interval:100,units:"feet"});
    const meters = await run(pointsAlongGeometryTool,{interval:30.48,units:"meters"});
    assert.deepEqual(feet.features.map(f=>f.geometry),meters.features.map(f=>f.geometry));
    assert.equal(feet.features[1].properties?.distance,100);
    assert.equal(meters.features[1].properties?.distance,30.48);
  });
});
