import type { LabelAnchor, LabelStyle } from "@geolibre/core";
import type { PropertyValueSpecification } from "maplibre-gl";

// MapLibre anchor names describe the edge of the text facing the feature,
// not the compass location of the text. Bottom-left therefore puts text NE.
const preferredAnchors: LabelAnchor[] = [
  "bottom-left", "top-left", "bottom-right", "top-right",
  "left", "right", "bottom", "top",
];

function bounded(value: number | undefined, fallback: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(max, value)) : fallback;
}

/** Generate renderer-native candidates. Use the class font size so an
 * inherited pixel symbol clearance means the same thing for each class. */
export function adaptiveAnchorOffsets(labels: LabelStyle, anchor: LabelAnchor, size: number, radiusPx: number) {
  const offset = bounded(labels.adaptiveOffset, 0.75, 10);
  const radius = bounded(radiusPx, 0, 256);
  const clearance = labels.adaptiveSymbolClearance
    ? Math.min(10, offset + radius / Math.max(1, bounded(size, 13, 256)))
    : offset;
  const anchors = [anchor, ...preferredAnchors.filter(other => other !== anchor)];
  return anchors.flatMap<string | [number, number]>(position => {
    const x = position.includes("left") ? 1 : position.includes("right") ? -1 : 0;
    const y = position.includes("top") ? 1 : position.includes("bottom") ? -1 : 0;
    const delta = x && y ? clearance / Math.SQRT2 : clearance;
    return [position, [x ? x * delta : 0, y ? y * delta : 0]];
  });
}

/** Ranked candidate anchors passed to the renderer's live collision index.
 * Preserve interior polygon placement, explicit overlap and ordinary line
 * placement. Reset optional properties when switching modes on an existing layer.
 */
export function adaptiveLabelLayout(labels: LabelStyle, line: boolean, polygon: boolean, symbolRadiusPx = 0) {
  const adaptive = labels.adaptivePlacement === true && !line && !polygon && !labels.allowOverlap;
  const anchors = preferredAnchors.includes(labels.anchor)
    ? [labels.anchor, ...preferredAnchors.filter((anchor) => anchor !== labels.anchor)]
    : preferredAnchors;
  // Add symbol clearance in ems, retaining the user offset as the minimum.
  // Limit it to the style spec range and use nominal size for expression-sized labels.
  const offset = bounded(labels.adaptiveOffset, 0.75, 10);
  const size = Math.max(1, bounded(labels.size, 13, 256));
  const radius = bounded(symbolRadiusPx, 0, 256);
  const clearance = labels.adaptiveSymbolClearance ? Math.min(10, offset + radius / size) : offset;
  return {
    "text-variable-anchor": (adaptive ? anchors : null) as unknown as PropertyValueSpecification<LabelAnchor[]>,
    "text-radial-offset": (adaptive ? clearance : null) as unknown as number,
    // Multi-line text aligns to its chosen anchor, rather than extending
    // toward the symbol with centered justification. Restore default alignment
    // when fixed placement is selected.
    "text-justify": (adaptive ? "auto" : "center") as "auto" | "center",
    "text-padding": bounded(labels.collisionPadding, 2, 32),
    "text-max-angle": bounded(labels.maxLineAngle, 45, 90),
    // Fixed x/y offsets do not combine with radial offsets. Reset them in
    // adaptive mode, and restore the authored offset when returning to fixed.
    "text-offset": (adaptive ? [0, 0] : [labels.offsetX, labels.offsetY]) as [number, number],
  };
}
