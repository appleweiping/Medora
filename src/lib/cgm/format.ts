import { RANGES, type Band } from "./metrics";
import { formatGlucose, type Units } from "./types";

export function pctLabel(x: number): string {
  if (x === 0) return "0%";
  if (x < 1) return `${x.toFixed(1)}%`;
  return `${Math.round(x)}%`;
}

/** "54–69", "< 54", "> 250" (or the mmol/L equivalents) for a glucose range. */
export function rangeText(b: Band, units: Units): string {
  const r = RANGES[b];
  if ("min" in r && "max" in r) {
    const hi = b === "low" ? r.max - 1 : r.max;
    return `${formatGlucose(r.min, units)}–${formatGlucose(hi, units)}`;
  }
  if ("max" in r) return `< ${formatGlucose(r.max, units)}`;
  return `> ${formatGlucose(r.min - 1, units)}`;
}
