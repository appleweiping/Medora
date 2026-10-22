import { DAY, MINUTE, dayKey, minuteOfDay, type Reading } from "./types";

/**
 * Glucose ranges from the International Consensus on Time in Range
 * (Battelino et al., Diabetes Care 2019;42:1593-1603), in mg/dL.
 */
export const RANGES = {
  veryLow: { label: "Very low", max: 54, text: "below 54" },
  low: { label: "Low", min: 54, max: 70, text: "54–69" },
  inRange: { label: "In range", min: 70, max: 180, text: "70–180" },
  high: { label: "High", min: 181, max: 250, text: "181–250" },
  veryHigh: { label: "Very high", min: 251, text: "above 250" },
} as const;

export type Band = keyof typeof RANGES;
export const BANDS: Band[] = ["veryHigh", "high", "inRange", "low", "veryLow"];

export function bandOf(mgdl: number): Band {
  if (mgdl < 54) return "veryLow";
  if (mgdl < 70) return "low";
  if (mgdl <= 180) return "inRange";
  if (mgdl <= 250) return "high";
  return "veryHigh";
}

/** Consensus targets for most adults with type 1 or type 2 diabetes. A clinician may set different ones. */
export const TARGETS = {
  inRange: { op: ">", value: 70 },
  belowRange: { op: "<", value: 4 },
  veryLow: { op: "<", value: 1 },
  aboveRange: { op: "<", value: 25 },
  veryHigh: { op: "<", value: 5 },
  cv: { op: "≤", value: 36 },
  active: { op: "≥", value: 70 },
} as const;

export interface Metrics {
  start: number;
  end: number;
  days: number;
  readings: number;
  /** Typical spacing between readings, in minutes (5 for Dexcom and Libre 3, 15 for Libre 1/2 historic data). */
  intervalMin: number;
  /** Share of the period with sensor data, in percent. */
  activePct: number;
  mean: number;
  sd: number;
  /** Coefficient of variation, percent. */
  cv: number;
  /** Glucose Management Indicator, percent: 3.31 + 0.02392 × mean glucose in mg/dL (Bergenstal et al. 2018). */
  gmi: number;
  /** Percent of readings in each range. */
  pct: Record<Band, number>;
  /** Episodes of at least 15 minutes below 70 and below 54 mg/dL. */
  episodes: { below70: number; below54: number };
}

/** Readings in the last `days` days of the export (the whole export when `days` is null). */
export function selectWindow(readings: Reading[], days: number | null): Reading[] {
  if (readings.length === 0 || days === null) return readings;
  const end = readings[readings.length - 1].t;
  const start = end - days * DAY;
  return readings.filter((r) => r.t > start);
}

export function typicalInterval(readings: Reading[]): number {
  const gaps: number[] = [];
  for (let i = 1; i < readings.length; i++) {
    const g = (readings[i].t - readings[i - 1].t) / MINUTE;
    if (g > 0 && g <= 30) gaps.push(g);
  }
  if (gaps.length === 0) return 5;
  return Math.max(1, Math.round(percentile(gaps.sort((a, b) => a - b), 50)));
}

export function computeMetrics(readings: Reading[]): Metrics {
  if (readings.length === 0) throw new Error("no readings");
  const n = readings.length;
  const intervalMin = typicalInterval(readings);
  const start = readings[0].t;
  const end = readings[n - 1].t;
  const spanMin = (end - start) / MINUTE + intervalMin;
  const activePct = Math.min(100, ((n * intervalMin) / spanMin) * 100);

  const values = readings.map((r) => r.mgdl);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);

  const counts: Record<Band, number> = { veryLow: 0, low: 0, inRange: 0, high: 0, veryHigh: 0 };
  for (const v of values) counts[bandOf(v)]++;
  const pct = Object.fromEntries(BANDS.map((b) => [b, (counts[b] / n) * 100])) as Record<Band, number>;

  return {
    start,
    end,
    days: spanMin / (24 * 60),
    readings: n,
    intervalMin,
    activePct,
    mean,
    sd,
    cv: mean > 0 ? (sd / mean) * 100 : 0,
    gmi: 3.31 + 0.02392 * mean,
    pct,
    episodes: {
      below70: countEpisodes(readings, 70, intervalMin),
      below54: countEpisodes(readings, 54, intervalMin),
    },
  };
}

/**
 * Count runs of readings below `threshold` lasting at least 15 minutes
 * (the consensus definition of a CGM hypoglycaemia event). A gap of more than
 * two reading intervals ends a run.
 */
export function countEpisodes(readings: Reading[], threshold: number, intervalMin: number): number {
  let count = 0;
  let runStart: number | null = null;
  let last = -Infinity;
  const close = () => {
    if (runStart !== null && (last - runStart) / MINUTE + intervalMin >= 15) count++;
    runStart = null;
  };
  for (const r of readings) {
    if (runStart !== null && r.t - last > 2 * intervalMin * MINUTE) close();
    if (r.mgdl < threshold) {
      if (runStart === null) runStart = r.t;
      last = r.t;
    } else {
      close();
    }
  }
  close();
  return count;
}

/** Linear-interpolated percentile (same as numpy's default) of an ascending array. */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const pos = ((sorted.length - 1) * p) / 100;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface ProfilePoint {
  minute: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  n: number;
}

/**
 * Daily glucose profile: all days overlaid on one 24-hour axis. For each
 * `stepMin` slot, percentiles are taken over readings within ±`halfWindowMin`
 * minutes of that time of day (wrapping around midnight), which smooths the
 * curves the way AGP-style reports do.
 */
export function dailyProfile(readings: Reading[], stepMin = 15, halfWindowMin = 30): ProfilePoint[] {
  const byMinute: number[][] = Array.from({ length: 1440 }, () => []);
  for (const r of readings) byMinute[minuteOfDay(r.t)].push(r.mgdl);
  const points: ProfilePoint[] = [];
  for (let m = 0; m < 1440; m += stepMin) {
    const pool: number[] = [];
    for (let k = -halfWindowMin; k < halfWindowMin; k++) pool.push(...byMinute[(m + k + 1440) % 1440]);
    pool.sort((a, b) => a - b);
    points.push({
      minute: m,
      p5: percentile(pool, 5),
      p25: percentile(pool, 25),
      p50: percentile(pool, 50),
      p75: percentile(pool, 75),
      p95: percentile(pool, 95),
      n: pool.length,
    });
  }
  return points;
}

export interface DaySummary {
  day: string;
  readings: Reading[];
  inRangePct: number;
  belowPct: number;
}

export function splitDays(readings: Reading[]): DaySummary[] {
  const groups = new Map<string, Reading[]>();
  for (const r of readings) {
    const k = dayKey(r.t);
    const g = groups.get(k);
    if (g) g.push(r);
    else groups.set(k, [r]);
  }
  return [...groups.entries()].map(([day, rs]) => ({
    day,
    readings: rs,
    inRangePct: (rs.filter((r) => r.mgdl >= 70 && r.mgdl <= 180).length / rs.length) * 100,
    belowPct: (rs.filter((r) => r.mgdl < 70).length / rs.length) * 100,
  }));
}

export function meetsTarget(value: number, target: { op: string; value: number }): boolean {
  switch (target.op) {
    case ">":
      return value > target.value;
    case "<":
      return value < target.value;
    case "≥":
      return value >= target.value;
    default:
      return value <= target.value;
  }
}
