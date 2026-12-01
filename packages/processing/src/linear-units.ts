import type { AlgorithmParameter, ParameterOption } from "./types";

/** International feet and legacy US survey feet are deliberately distinct. */
export const LINEAR_UNIT_METERS = Object.freeze({
  kilometers: 1000,
  meters: 1,
  miles: 1609.344,
  feet: 0.3048,
  us_survey_feet: 1200 / 3937,
  yards: 0.9144,
  centimeters: 0.01,
  millimeters: 0.001,
  nautical_miles: 1852,
} as const);

export type DistanceUnit = keyof typeof LINEAR_UNIT_METERS;
export const DISTANCE_UNIT_OPTIONS: ParameterOption[] = [
  { value: "kilometers", label: "Kilometers" },
  { value: "meters", label: "Meters" },
  { value: "miles", label: "Miles" },
  { value: "feet", label: "Feet" },
  { value: "us_survey_feet", label: "US Survey Feet" },
  { value: "yards", label: "Yards" },
  { value: "centimeters", label: "Centimeters" },
  { value: "millimeters", label: "Millimeters" },
  { value: "nautical_miles", label: "Nautical Miles" },
];

export function isDistanceUnit(unit: unknown): unit is DistanceUnit {
  return typeof unit === "string" && Object.prototype.hasOwnProperty.call(LINEAR_UNIT_METERS, unit);
}

/** Invalid units yield NaN for the caller's validation path.
 * The fallback is used only when a legacy saved run omitted its unit.
 */
export function convertDistance(
  value: number, from: unknown, to: DistanceUnit, fallback: DistanceUnit = to,
): number {
  const unit = from ?? fallback;
  if (!isDistanceUnit(unit) || !Number.isFinite(value)) return NaN;
  return unit === to ? value : value * LINEAR_UNIT_METERS[unit] / LINEAR_UNIT_METERS[to];
}

export function distanceUnitParameter(
  id: string, label: string, defaultUnit: DistanceUnit,
  visibleWhen?: AlgorithmParameter["visibleWhen"],
): AlgorithmParameter {
  return { id, label, type: "select", default: defaultUnit, options: DISTANCE_UNIT_OPTIONS, visibleWhen };
}

/** Scale square units without treating area as a linear distance. */
export function convertArea(value: number, from: DistanceUnit, to: DistanceUnit): number {
  const ratio = convertDistance(1, from, to);
  return value * ratio * ratio;
}

/** Scale cubic units without treating volume as a linear distance. */
export function convertVolume(value: number, from: DistanceUnit, to: DistanceUnit): number {
  const ratio = convertDistance(1, from, to);
  return value * ratio * ratio * ratio;
}

/** Prefer project units for new forms only, without changing their original
 * physical default distance. Legacy history and model parameters are untouched.
 * Explicit pairs avoid treating time, angle, counts, or field costs as lengths. */
export function preferredDistanceDefaults(
  toolId: string,
  parameters: readonly AlgorithmParameter[],
  defaults: Record<string, unknown>,
  preferred: unknown,
): Record<string, unknown> {
  if (!isDistanceUnit(preferred)) return defaults;
  const result = { ...defaults };
  const pairs: Record<string, string> = {
    thresholdUnit: "threshold", bandwidthUnit: "bandwidth",
    cellSizeUnit: "cellSize", epsUnit: "eps", radiusUnit: "radius",
    maxLagUnit: "maxLag", distanceUnits: "maxDistance",
    contourUnit: "contours", snapToleranceUnit: "snapTolerance",
    maxCostUnit: "maxCost", breakUnit: "breaks", polygonWidthUnit: "polygonWidth",
  };
  for (const param of parameters) {
    if (!isDistanceUnit(param.default) || !param.options?.some(o => o.value === preferred)) continue;
    if (!param.options.every(o => isDistanceUnit(o.value))) continue;
    const valueId = param.id === "units"
      ? ({ buffer: "distance", "points-along-geometry": "interval", "cell-sectors": "radius" } as Record<string, string>)[toolId]
      : pairs[param.id];
    if (!valueId && !(toolId === "create-routes" && param.id === "unit")) continue;
    // Conditional distance units must not convert a value whose current default
    // mode is time, neighbor count, or a user-defined field cost.
    const condition = param.visibleWhen;
    const active = !condition || ("in" in condition
      ? condition.in.includes(String(defaults[condition.param]))
      : !condition.notIn.includes(String(defaults[condition.param])));
    if (!active) continue;
    if (valueId) {
      const value = defaults[valueId];
      if (typeof value === "number") {
        result[valueId] = convertDistance(value, param.default, preferred);
      } else if (typeof value === "string") {
        const values = value.split(",").map(v => Number(v.trim()));
        if (values.every(Number.isFinite)) {
          result[valueId] = values.map(v => Number(convertDistance(v, param.default, preferred).toPrecision(12))).join(",");
        }
      }
    }
    result[param.id] = preferred;
  }
  return result;
}
