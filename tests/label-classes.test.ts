import assert from "node:assert/strict";
import { it } from "node:test";
import { DEFAULT_LAYER_STYLE, validateMapExpression } from "../packages/core/src/index";
import { activeLabelClasses, compileLabelClasses, normalizeLabelClasses, diagnoseLabelClasses } from "../packages/map/src/label-classes";
it("compiles first-match attribute label classes with a common collision priority", () => {
  const first = { id: "a", name: "Major", enabled: true, matchField: "type", matchValue: "main", labelField: "name", size: 18, color: "#112233", priority: 1 };
  const second = { ...first, id: "b", matchValue: "minor", priority: 10 };
  const labels = { ...DEFAULT_LAYER_STYLE.labels, classes: [first, second] };
  const compiled = compileLabelClasses(labels, { text: "", size: 12, color: "#000000", priority: null });
  assert.ok(compiled);
  assert.ok(validateMapExpression(JSON.stringify(compiled.text), { expectedType: "string" }).ok);
  assert.ok(validateMapExpression(JSON.stringify(compiled.size), { expectedType: "number" }).ok);
  assert.ok(validateMapExpression(JSON.stringify(compiled.color), { expectedType: "color" }).ok);
  assert.ok(validateMapExpression(JSON.stringify(compiled.priority), { expectedType: "number" }).ok);
  assert.deepEqual(compiled.priority, ["case", ["all", ["has", "type"], ["==", ["to-string", ["get", "type"]], "main"]], 1, ["all", ["has", "type"], ["==", ["to-string", ["get", "type"]], "minor"]], 10, 1000]);
  assert.equal(activeLabelClasses({ ...labels, classes: [{ ...first, enabled: false }] }).length, 0);
});
it("bounds untrusted class styles and drops duplicate ids", () => {
  const classes = normalizeLabelClasses([{ id: "a", size: Infinity, color: "invalid", priority: -3 }, { id: "a" }, null]);
  assert.equal(classes.length, 1);
  assert.equal(classes[0].size, 13);
  assert.equal(classes[0].priority, 0);
  assert.equal(classes[0].color, "#111827");
});

it("supports formatted classes and detects shadowed or missing predicates", () => {
  const a = { id:"a",name:"Main",enabled:true,matchField:"type",matchValue:"main",matchOperator:"contains" as const,labelField:"name",prefix:"WM ",suffix:" ft",maxWidth:8,size:12,color:"#123456",priority:2 };
  const b = {...a,id:"b"};
  const c = {...a,id:"c",matchField:"missing"};
  const labels = {...DEFAULT_LAYER_STYLE.labels, classes:[a,b,c]};
  const compiled = compileLabelClasses(labels,{text:"",size:12,color:"#000000",priority:100});
  assert.ok(compiled);
  assert.ok(validateMapExpression(JSON.stringify(compiled.text),{expectedType:"string"}).ok);
  assert.ok(validateMapExpression(JSON.stringify(compiled.maxWidth),{expectedType:"number"}).ok);
  assert.deepEqual(diagnoseLabelClasses([a,b,c],["name","type"]),[{id:"b",problem:"shadowed"},{id:"c",problem:"missing-field"}]);
});

it("compiles data-driven priority and fixed placement anchors",()=>{
 const c={id:"weighted",name:"Weighted",enabled:true,matchField:"type",matchValue:"main",labelField:"name",size:14,color:"#123456",priority:100,anchor:"left" as const,weightField:"diameter",weightMultiplier:2};
 const labels={...DEFAULT_LAYER_STYLE.labels,classes:[c]};
 const compiled=compileLabelClasses(labels,{text:"",size:12,color:"#000000",priority:1000});
 assert.ok(compiled);
 assert.ok(validateMapExpression(JSON.stringify(compiled.priority),{expectedType:"number"}).ok);
 assert.ok(validateMapExpression(JSON.stringify(compiled.anchor),{expectedType:"string"}).ok);
});

it("defaults an attribute weight factor to one and preserves explicit zero",()=>{
 const c={id:"weighted",name:"Weighted",enabled:true,matchField:"type",matchValue:"main",labelField:"name",size:14,color:"#123456",priority:100,weightField:"diameter"};
 const base={text:"",size:12,color:"#000000",priority:1000};
 const compile=(weightMultiplier?:number)=>compileLabelClasses({...DEFAULT_LAYER_STYLE.labels,classes:[{...c,weightMultiplier}]},base)!;
 assert.deepEqual(compile().priority,compile(1).priority);
 assert.deepEqual(compile(0).priority[2],100);
 assert.ok(validateMapExpression(JSON.stringify(compile().priority),{expectedType:"number"}).ok);
 assert.deepEqual(diagnoseLabelClasses([c],["type","name"]),[{id:"weighted",problem:"missing-field"}]);
});
