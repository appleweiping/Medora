import { describe, expect, it } from "vitest";
import {
  bandOf,
  computeMetrics,
  countEpisodes,
  dailyProfile,
  percentile,
  selectWindow,
  splitDays,
} from "@/lib/cgm/metrics";
import { observations } from "@/lib/cgm/observations";
import { DAY, MINUTE, type Reading } from "@/lib/cgm/types";

const T0 = Date.UTC(2026, 0, 1);

/** Readings every `step` minutes starting at T0 + offsetMin. */
function series(values: number[], step = 5, offsetMin = 0): Reading[] {
  return values.map((mgdl, i) => ({ t: T0 + (offsetMin + i * step) * MINUTE, mgdl }));
}

describe("ranges", () => {
  it("uses the consensus cut-offs", () => {
    expect([53, 54, 69, 70, 180, 181, 250, 251].map(bandOf)).toEqual([
      "veryLow",
      "low",
      "low",
      "inRange",
      "inRange",
      "high",
      "high",
      "veryHigh",
    ]);
  });
});

describe("computeMetrics", () => {
  it("computes mean, sample SD, CV and GMI", () => {
    const m = computeMetrics(series([100, 150, 200, 166]));
    expect(m.mean).toBe(154);
    // sample SD of [100,150,200,166]
    expect(m.sd).toBeCloseTo(41.6013, 3);
    expect(m.cv).toBeCloseTo((41.6013 / 154) * 100, 2);
    // GMI (%) = 3.31 + 0.02392 × 154
    expect(m.gmi).toBeCloseTo(6.99368, 5);
  });

  it("reports the share of readings in each range", () => {
    const m = computeMetrics(series([50, 60, 100, 100, 100, 100, 100, 200, 300, 120]));
    expect(m.pct).toEqual({ veryLow: 10, low: 10, inRange: 60, high: 10, veryHigh: 10 });
  });

  it("measures CGM wear time from the reading interval", () => {
    const day = Array.from({ length: 288 }, () => 120);
    const withGap = series(day).filter((_, i) => i < 100 || i >= 124); // two hours missing
    const m = computeMetrics(withGap);
    expect(m.intervalMin).toBe(5);
    expect(m.activePct).toBeCloseTo((264 / 288) * 100, 5);
  });

  it("detects 15-minute spacing (Libre 1/2 historic data)", () => {
    expect(computeMetrics(series([100, 110, 120, 130], 15)).intervalMin).toBe(15);
  });
});

describe("countEpisodes", () => {
  it("counts runs of at least 15 minutes", () => {
    // 3 readings below 70 at 5-minute spacing = 15 minutes -> counts
    expect(countEpisodes(series([100, 65, 60, 62, 100]), 70, 5)).toBe(1);
    // 2 readings = 10 minutes -> does not count
    expect(countEpisodes(series([100, 65, 60, 100]), 70, 5)).toBe(0);
    // two separate runs
    expect(countEpisodes(series([60, 60, 60, 100, 50, 50, 50, 50]), 70, 5)).toBe(2);
  });

  it("splits a run at a data gap", () => {
    const rs = [...series([60, 60], 5), ...series([60, 60], 5, 120)];
    expect(countEpisodes(rs, 70, 5)).toBe(0);
  });
});

describe("percentile", () => {
  it("matches numpy's linear interpolation", () => {
    expect(percentile([1, 2, 3, 4], 25)).toBe(1.75);
    expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
    expect(percentile([7], 95)).toBe(7);
  });
});

describe("dailyProfile", () => {
  it("overlays days on a 24-hour axis and wraps around midnight", () => {
    const days = 3;
    const rs: Reading[] = [];
    for (let d = 0; d < days; d++) {
      for (let m = 0; m < 1440; m += 5) rs.push({ t: T0 + d * DAY + m * MINUTE, mgdl: m < 60 || m >= 1380 ? 200 : 100 });
    }
    const prof = dailyProfile(rs);
    expect(prof).toHaveLength(96);
    expect(prof[0].p50).toBe(200); // midnight: neighbours on both sides are 200
    expect(prof[48].p50).toBe(100); // noon
    expect(prof[48].n).toBe(12 * days);
  });
});

describe("windows and days", () => {
  it("keeps the most recent N days", () => {
    const rs = Array.from({ length: 30 }, (_, i) => ({ t: T0 + i * DAY, mgdl: 100 }));
    expect(selectWindow(rs, 14)).toHaveLength(14);
    expect(selectWindow(rs, null)).toHaveLength(30);
  });

  it("splits readings by calendar day", () => {
    const rs = [...series([100, 50]), { t: T0 + DAY, mgdl: 300 }];
    const days = splitDays(rs);
    expect(days.map((d) => d.day)).toEqual(["2026-01-01", "2026-01-02"]);
    expect(days[0].inRangePct).toBe(50);
    expect(days[0].belowPct).toBe(50);
  });
});

describe("observations", () => {
  it("says when lows cluster overnight and counts serious lows", () => {
    const rs: Reading[] = [];
    for (let d = 0; d < 7; d++) {
      for (let m = 0; m < 1440; m += 5) rs.push({ t: T0 + d * DAY + m * MINUTE, mgdl: m >= 120 && m < 180 ? 50 : 130 });
    }
    const m = computeMetrics(rs);
    const lines = observations(rs, m, "mg/dL");
    expect(lines).toContain("100% of readings below 70 mg/dL were overnight (00:00–06:00).");
    expect(lines).toContain("7 episodes below 54 mg/dL lasting 15 minutes or longer.");
  });

  it("uses mmol/L when the export did", () => {
    const rs = series(Array.from({ length: 50 }, (_, i) => (i < 10 ? 60 : 120)));
    const lines = observations(rs, computeMetrics(rs), "mmol/L");
    expect(lines.join(" ")).toContain("below 3.9 mmol/L");
  });
});
