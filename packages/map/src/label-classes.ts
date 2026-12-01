import type { LabelClass, LabelStyle } from "@geolibre/core";

export const MAX_LABEL_CLASSES = 32;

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
      labelField: typeof c.labelField === "string" ? c.labelField : "",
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
export function compileLabelClasses(labels: LabelStyle, base: { text: unknown; size: unknown; color: unknown; priority: unknown }) {
  const classes = activeLabelClasses(labels);
  if (!classes.length) return null;
  const condition = (c: LabelClass) => ["all", ["has", c.matchField], ["==", ["to-string", ["get", c.matchField]], c.matchValue]];
  const choose = (value: (c: LabelClass) => unknown, fallback: unknown): unknown[] =>
    ["case", ...classes.flatMap((c) => [condition(c), value(c)]), fallback];
  return {
    text: choose((c) => ["to-string", ["coalesce", ["get", c.labelField], ""]], ["to-string", base.text]),
    size: choose((c) => c.size, base.size),
    color: choose((c) => c.color, base.color),
    priority: choose((c) => c.priority, base.priority ?? 1000),
  };
}
