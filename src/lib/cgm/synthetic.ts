import { toCsv } from "../csv";
import { DAY, MGDL_PER_MMOL, MINUTE, type Reading } from "./types";

/**
 * Made-up CGM data for the demo and the sample files. Not from any person.
 *
 * The shape is a rough sketch of a day with type 1 diabetes: a dawn rise,
 * three meal peaks of varying size (dinner tends to run high), a few
 * overnight dips and one sensor change with a warm-up gap.
 */
export interface SyntheticOptions {
  seed: number;
  days: number;
  intervalMin: number;
  /** First day, as a UTC date (the value is used as local wall-clock time). */
  firstDay: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Meal response: rises for about an hour, then decays over two to three. */
function mealCurve(minutesSince: number, peak: number, tau = 55): number {
  if (minutesSince < 0) return 0;
  const x = minutesSince / tau;
  return peak * x * Math.exp(1 - x);
}

export function syntheticReadings(opts: SyntheticOptions): Reading[] {
  const rand = mulberry32(opts.seed);
  const readings: Reading[] = [];
  const nightDips = new Set<number>();
  while (nightDips.size < Math.max(1, Math.round(opts.days / 4))) nightDips.add(Math.floor(rand() * opts.days));
  const sensorChangeDay = Math.min(opts.days - 2, 9);

  let drift = 0;
  for (let d = 0; d < opts.days; d++) {
    const meals = [
      { at: 7.5 * 60 + gaussian(rand) * 20, peak: 60 + rand() * 60 },
      { at: 12.5 * 60 + gaussian(rand) * 30, peak: 40 + rand() * 60 },
      { at: 19 * 60 + gaussian(rand) * 30, peak: 90 + rand() * 90 },
    ];
    if (rand() < 0.4) meals.push({ at: 15.5 * 60 + gaussian(rand) * 40, peak: 25 + rand() * 40 });
    const dipAt = 2.5 * 60 + gaussian(rand) * 45;
    const dipDepth = 75 + rand() * 25;
    const base = 122 + gaussian(rand) * 12;

    for (let minute = 0; minute < 1440; minute += opts.intervalMin) {
      const jitter = Math.floor(rand() * 60) * 1000;
      const t = opts.firstDay + d * DAY + minute * MINUTE + jitter;
      if (d === sensorChangeDay && minute >= 14 * 60 && minute < 16 * 60 + 5) continue;

      drift = 0.92 * drift + gaussian(rand) * 5;
      let g = base + drift;
      g += 22 * Math.exp(-(((minute - 6.5 * 60) / 70) ** 2));
      // Meals late in the previous evening still affect the early hours.
      for (const meal of meals) g += mealCurve(minute - meal.at, meal.peak) + mealCurve(minute + 1440 - meal.at, meal.peak);
      if (nightDips.has(d)) g -= dipDepth * Math.exp(-(((minute - dipAt) / 50) ** 2));
      g += gaussian(rand) * 3;

      const mgdl = Math.round(g);
      if (mgdl < 40) readings.push({ t, mgdl: 39, clipped: "low" });
      else if (mgdl > 400) readings.push({ t, mgdl: 401, clipped: "high" });
      else readings.push({ t, mgdl });
    }
  }
  return readings;
}

const pad = (n: number) => String(n).padStart(2, "0");

function isoLocal(t: number): string {
  return new Date(t).toISOString().slice(0, 19);
}

/** A file laid out like a Dexcom Clarity CSV export. */
export function toDexcomClarityCsv(readings: Reading[]): string {
  const header = [
    "Index",
    "Timestamp (YYYY-MM-DDThh:mm:ss)",
    "Event Type",
    "Event Subtype",
    "Patient Info",
    "Device Info",
    "Source Device ID",
    "Glucose Value (mg/dL)",
    "Insulin Value (u)",
    "Carb Value (grams)",
    "Duration (hh:mm:ss)",
    "Glucose Rate of Change (mg/dL/min)",
    "Transmitter Time (Long Integer)",
    "Transmitter ID",
  ];
  const blank = (n: number) => Array<string>(n).fill("");
  const rows: (string | number)[][] = [
    header,
    [1, "", "FirstName", "", "Sample", ...blank(9)],
    [2, "", "LastName", "", "Patient", ...blank(9)],
    [3, "", "DateOfBirth", "", "", ...blank(9)],
    [4, "", "Device", "", "", "Dexcom G7 Mobile App", "Android G7", ...blank(7)],
  ];
  let prev: Reading | null = null;
  readings.forEach((r, i) => {
    const value = r.clipped === "low" ? "Low" : r.clipped === "high" ? "High" : r.mgdl;
    const rate = prev && !r.clipped && !prev.clipped ? ((r.mgdl - prev.mgdl) / ((r.t - prev.t) / MINUTE)).toFixed(1) : "";
    rows.push([i + 5, isoLocal(r.t), "EGV", "", "", "", "Android G7", value, "", "", "", rate, 9000000 + i * 300, "SAMPLE"]);
    prev = r;
  });
  return toCsv(rows);
}

/** A file laid out like a LibreView "Download glucose data" CSV, European locale (DD-MM-YYYY, mmol/L). */
export function toLibreViewCsv(readings: Reading[], rand = mulberry32(7)): string {
  const header = [
    "Device",
    "Serial Number",
    "Device Timestamp",
    "Record Type",
    "Historic Glucose mmol/L",
    "Scan Glucose mmol/L",
    "Non-numeric Rapid-Acting Insulin",
    "Rapid-Acting Insulin (units)",
    "Non-numeric Food",
    "Carbohydrates (grams)",
    "Carbohydrates (servings)",
    "Non-numeric Long-Acting Insulin",
    "Long-Acting Insulin (units)",
    "Notes",
    "Strip Glucose mmol/L",
    "Ketone mmol/L",
    "Meal Insulin (units)",
    "Correction Insulin (units)",
    "User Change Insulin (units)",
  ];
  const stamp = (t: number) => {
    const d = new Date(t);
    return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  };
  const mmol = (r: Reading) => (r.clipped === "low" ? "LO" : r.clipped === "high" ? "HI" : (r.mgdl / MGDL_PER_MMOL).toFixed(1));
  const device = "FreeStyle LibreLink";
  const serial = "00000000-0000-0000-0000-000000000000";
  const last = readings[readings.length - 1]?.t ?? 0;
  const rows: (string | number)[][] = [
    ["Glucose Data", "Generated on", stamp(last + DAY) + " UTC", "Generated by", "Sample Patient"],
    header,
  ];
  for (const r of readings) {
    rows.push([device, serial, stamp(r.t), 0, mmol(r), ...Array<string>(14).fill("")]);
    // A manual scan now and then, as people do after meals.
    if (rand() < 0.08) rows.push([device, serial, stamp(r.t + 3 * MINUTE), 1, "", mmol(r), ...Array<string>(13).fill("")]);
  }
  return toCsv(rows);
}

export const SAMPLE_FIRST_DAY = Date.UTC(2026, 9, 8);
