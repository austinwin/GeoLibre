import assert from "node:assert/strict";
import { it } from "node:test";
import { DEFAULT_LAYER_STYLE, validateMapExpression } from "../packages/core/src/index";
import { activeLabelClasses, compileLabelClasses, normalizeLabelClasses } from "../packages/map/src/label-classes";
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
