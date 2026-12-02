import {it} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_LAYER_STYLE} from "@geolibre/core";
import {geojsonLayer} from "./helpers/layer-fixtures";
import {labelPriorityOrder} from "../packages/map/src/label-priority";
it("orders high-priority labels last in the render stack and places obstacles ahead of labels",()=>{
 const a=geojsonLayer({id:"a",style:{...DEFAULT_LAYER_STYLE,labels:{...DEFAULT_LAYER_STYLE.labels,layerWeight:10}}});
 const b=geojsonLayer({id:"b",style:{...DEFAULT_LAYER_STYLE,labels:{...DEFAULT_LAYER_STYLE.labels,layerWeight:1}}});
 const ids=new Set(["layer-a-label","layer-b-label","layer-b-label-obstacle"]);
 assert.deepEqual(labelPriorityOrder([a,b],id=>ids.has(id)),["layer-b-label","layer-a-label","layer-b-label-obstacle"]);
});

it("keeps drawing order for ties and puts actual obstacles ahead of all labels",()=>{
 const a=geojsonLayer({id:"a",style:{...DEFAULT_LAYER_STYLE,labels:{...DEFAULT_LAYER_STYLE.labels,layerWeight:0}}});
 const b=geojsonLayer({id:"b",style:{...DEFAULT_LAYER_STYLE,labels:{...DEFAULT_LAYER_STYLE.labels,layerWeight:0}}});
 const ids=new Set(["layer-a-label","layer-b-label","layer-a-label-obstacle"]);
 assert.deepEqual(labelPriorityOrder([a,b],id=>ids.has(id)),["layer-a-label","layer-b-label","layer-a-label-obstacle"]);
 ids.delete("layer-b-label");
 assert.deepEqual(labelPriorityOrder([a,b],id=>ids.has(id)),["layer-a-label","layer-a-label-obstacle"]);
});
