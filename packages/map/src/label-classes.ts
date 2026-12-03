import type { LabelAnchor, LabelClass, LabelStyle } from "@geolibre/core";
import { adaptiveAnchorOffsets } from "./adaptive-label-layout";

export const MAX_LABEL_CLASSES = 32;
const anchors = new Set<LabelAnchor>(["center","left","right","top","bottom","top-left","top-right","bottom-left","bottom-right"]);

/** Reject malformed hand-edited project values before constructing expressions. */
export function normalizeLabelClasses(raw: unknown): LabelClass[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  const result: LabelClass[] = [];
  for (const value of raw.slice(0, MAX_LABEL_CLASSES)) {
    if (!value || typeof value !== "object") continue;
    const c = value as Partial<LabelClass>;
    if (typeof c.id !== "string" || !c.id || ids.has(c.id)) continue;
    ids.add(c.id);
    result.push({
      id: c.id,
      name: typeof c.name === "string" ? c.name.slice(0, 128) : "Class",
      enabled: c.enabled !== false,
      matchField: typeof c.matchField === "string" ? c.matchField : "",
      matchValue: typeof c.matchValue === "string" ? c.matchValue : "",
      ...(c.matchOperator === "not-equals" || c.matchOperator === "contains" ? { matchOperator: c.matchOperator } : {}),
      ...(typeof c.prefix === "string" ? {prefix: c.prefix.slice(0,128)} : {}),
      ...(typeof c.suffix === "string" ? {suffix: c.suffix.slice(0,128)} : {}),
      ...(typeof c.maxWidth === "number" && Number.isFinite(c.maxWidth) ? { maxWidth: Math.max(1, Math.min(1000, c.maxWidth)) } : {}),
      labelField: typeof c.labelField === "string" ? c.labelField : "",
      ...(c.anchor && anchors.has(c.anchor) ? {anchor:c.anchor} : {}),
      ...(typeof c.weightField === "string" ? {weightField:c.weightField.slice(0,256)} : {}),
      ...(typeof c.weightMultiplier === "number" && Number.isFinite(c.weightMultiplier) ? {weightMultiplier:Math.max(-1000,Math.min(1000,c.weightMultiplier))} : {}),
      size: typeof c.size === "number" && Number.isFinite(c.size) ? Math.max(1, Math.min(96, c.size)) : 13,
      color: typeof c.color === "string" && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#111827",
      priority: typeof c.priority === "number" && Number.isFinite(c.priority) ? Math.max(0, Math.min(1000, c.priority)) : 100,
    });
  }
  return result;
}

export function activeLabelClasses(labels: LabelStyle): LabelClass[] {
  return normalizeLabelClasses(labels.classes).filter((c) => c.enabled && c.matchField && c.labelField);
}

/** Compile classes into renderer-native data expressions, rather than scanning
 * or copying every feature in JavaScript. The single collision index places
 * all classes together and uses the class's priority for symbol ordering.
 */
export function compileLabelClasses(labels: LabelStyle, base: { text: unknown; size: unknown; color: unknown; priority: unknown }, adaptiveRadius?: number) {
  const classes = activeLabelClasses(labels);
  if (!classes.length) return null;
  const condition = (c: LabelClass) => {
    const value = ["to-string", ["get", c.matchField]];
    const test = c.matchOperator === "contains" ? ["in", c.matchValue, value]
      : [c.matchOperator === "not-equals" ? "!=" : "==", value, c.matchValue];
    return ["all", ["has", c.matchField], test];
  };
  const choose = (value: (c: LabelClass) => unknown, fallback: unknown): unknown[] =>
    ["case", ...classes.flatMap((c) => [condition(c), value(c)]), fallback];
  // The layer's legacy "center" value means default compass order in adaptive
  // mode. An explicit class center is a distinct request to try center first.
  const inheritedAnchor = labels.anchor === "center" ? "bottom-left" : labels.anchor;
  return {
    text: choose((c) => {
      const field = ["to-string", ["coalesce", ["get", c.labelField], ""]];
      return c.prefix || c.suffix ? ["case", ["==", field, ""], "", ["concat", c.prefix ?? "", field, c.suffix ?? ""]] : field;
    }, ["to-string", base.text]),
    maxWidth: choose(c => c.maxWidth ?? Math.max(1, labels.maxWidth), Math.max(1, labels.maxWidth)),
    size: choose((c) => c.size, base.size),
    color: choose((c) => c.color, base.color),
    anchor: classes.some(c=>c.anchor) ? choose(c=>c.anchor??labels.anchor,labels.anchor) : null,
    adaptiveAnchors: adaptiveRadius === undefined ? null : choose(
      c => ["literal", adaptiveAnchorOffsets(labels, c.anchor ?? inheritedAnchor, c.size, adaptiveRadius)],
      ["literal", adaptiveAnchorOffsets(labels, inheritedAnchor, labels.size, adaptiveRadius)],
    ),
    priority: choose(c => c.weightField && (c.weightMultiplier ?? 1) !== 0 ? ["-",c.priority,["*",c.weightMultiplier ?? 1,["max",-1000000,["min",1000000,["to-number",["get",c.weightField],0]]]]] : c.priority, base.priority ?? 1000),
  };
}

/** Identify unreachable identical predicates and fields missing from the layer
 * schema. This does not claim to measure on-screen collision counts. */
export function diagnoseLabelClasses(classes: readonly LabelClass[], fields: readonly string[]): { id: string; problem: "missing-field" | "shadowed" }[] {
  const seen = new Set<string>();
  const available = new Set(fields);
  const result: {id:string; problem:"missing-field"|"shadowed"}[] = [];
  for (const c of classes) {
    if (!c.enabled) continue;
    if (!available.has(c.matchField) || !available.has(c.labelField) || (Boolean(c.weightField) && !available.has(c.weightField!))) { result.push({id:c.id,problem:"missing-field"}); continue; }
    const key = JSON.stringify([c.matchField,c.matchOperator ?? "equals",c.matchValue]);
    if (seen.has(key)) result.push({id:c.id,problem:"shadowed"});
    seen.add(key);
  }
  return result;
}
