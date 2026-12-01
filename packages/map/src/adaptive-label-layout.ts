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

/** Ranked candidate anchors passed to the renderer's live collision index.
 * Preserve interior polygon placement, explicit overlap and ordinary line
 * placement. Reset optional properties when switching modes on an existing layer.
 */
export function adaptiveLabelLayout(labels: LabelStyle, line: boolean, polygon: boolean) {
  const adaptive = labels.adaptivePlacement === true && !line && !polygon && !labels.allowOverlap;
  const anchors = preferredAnchors.includes(labels.anchor)
    ? [labels.anchor, ...preferredAnchors.filter((anchor) => anchor !== labels.anchor)]
    : preferredAnchors;
  return {
    "text-variable-anchor": (adaptive ? anchors : null) as unknown as PropertyValueSpecification<LabelAnchor[]>,
    "text-radial-offset": (adaptive ? bounded(labels.adaptiveOffset, 0.75, 10) : null) as unknown as number,
    "text-padding": bounded(labels.collisionPadding, 2, 32),
    "text-max-angle": bounded(labels.maxLineAngle, 45, 90),
    // Fixed x/y offsets do not combine with radial offsets. Reset them in
    // adaptive mode, and restore the authored offset when returning to fixed.
    "text-offset": (adaptive ? [0, 0] : [labels.offsetX, labels.offsetY]) as [number, number],
  };
}
