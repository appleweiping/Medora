/** mg/dL per mmol/L, the factor Dexcom and Abbott use for display. */
export const MGDL_PER_MMOL = 18.0;

export type Units = "mg/dL" | "mmol/L";

export type SourceFormat = "dexcom-clarity" | "libreview";

export interface Reading {
  /**
   * Wall-clock time of the reading as milliseconds, with the device's local
   * time stored in UTC fields. Exports carry no time zone, and a report about
   * "what happens at 3 am" wants local clock time anyway.
   */
  t: number;
  /** Always mg/dL internally; converted on import when the export is in mmol/L. */
  mgdl: number;
  /** The sensor reported a value outside its range ("Low"/"High", "LO"/"HI"). */
  clipped?: "low" | "high";
}

export interface ParsedExport {
  format: SourceFormat;
  /** Units used in the export file; the report is shown in the same units. */
  units: Units;
  device: string;
  readings: Reading[];
  warnings: string[];
}

export class ImportError extends Error {}

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
export const MINUTE = 60 * 1000;

export function minuteOfDay(t: number): number {
  const d = new Date(t);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function dayKey(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

export function formatGlucose(mgdl: number, units: Units, digits?: number): string {
  if (units === "mmol/L") return (mgdl / MGDL_PER_MMOL).toFixed(digits ?? 1);
  return mgdl.toFixed(digits ?? 0);
}
