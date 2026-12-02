import type { PrintLayoutConfig } from "@geolibre/core";

export type LayoutSection = "title" | "page" | "frame" | "elements" | "export";
export type LayoutVisibility = keyof Pick<PrintLayoutConfig,
  "showTitle" | "showLegend" | "showScaleBar" | "showNorthArrow" | "showFooter" | "showInset" | "showGrid"
>;

export type LayoutWorkspaceAction =
  | { type: "focus"; section: LayoutSection }
  | { type: "visibility"; key: LayoutVisibility }
  | { type: "arrange" }
  | { type: "refresh" };

export type LayoutWorkspaceActionHandler = (action: LayoutWorkspaceAction) => void;
