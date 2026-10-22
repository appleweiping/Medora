import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { detectDateOrder, parseExport, parseLibreTimestamp } from "@/lib/cgm/parse";
import { ImportError } from "@/lib/cgm/types";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const sample = (name: string) => readFileSync(new URL(`../public/samples/${name}`, import.meta.url), "utf8");
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);

describe("csv", () => {
  it("handles quotes, embedded commas, doubled quotes and CRLF", () => {
    expect(parseCsv('﻿a,"b,c","say ""hi"""\r\n1,2,3\r\n')).toEqual([
      ["a", "b,c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });
});

describe("Dexcom Clarity", () => {
  it("keeps only EGV rows, sorted, with Low/High clipped", () => {
    const p = parseExport(fixture("dexcom-clarity-small.csv"));
    expect(p.format).toBe("dexcom-clarity");
    expect(p.units).toBe("mg/dL");
    expect(p.device).toBe("Dexcom G6 Mobile App");
    expect(p.readings.map((r) => r.mgdl)).toEqual([108, 112, 115, 39, 401]);
    expect(p.readings[3].clipped).toBe("low");
    expect(p.readings[4].clipped).toBe("high");
    expect(iso(p.readings[0].t)).toBe("2026-03-01T23:59");
  });

  it("does not carry the patient's name or birth date into the result", () => {
    const json = JSON.stringify(parseExport(fixture("dexcom-clarity-small.csv")));
    expect(json).not.toContain("Jane");
    expect(json).not.toContain("1990-01-01");
  });

  it("converts mmol/L exports to mg/dL", () => {
    const p = parseExport(fixture("dexcom-clarity-mmol-small.csv"));
    expect(p.units).toBe("mmol/L");
    expect(p.readings.map((r) => r.mgdl)).toEqual([99, 180]);
  });
});

describe("LibreView", () => {
  it("reads US exports: MM-DD-YYYY with AM/PM, mg/dL, LO/HI, scans ignored", () => {
    const p = parseExport(fixture("libreview-us-small.csv"));
    expect(p.format).toBe("libreview");
    expect(p.device).toBe("FreeStyle Libre 2");
    expect(p.readings.map((r) => iso(r.t))).toEqual([
      "2026-03-13T23:58",
      "2026-03-14T00:13",
      "2026-03-14T12:28",
      "2026-03-14T13:43",
    ]);
    expect(p.readings.map((r) => r.mgdl)).toEqual([101, 97, 39, 501]);
    expect(p.warnings.join(" ")).toMatch(/Ignored 1 manual scan/);
  });

  it("reads European exports: DD-MM-YYYY 24h, mmol/L with decimal commas", () => {
    const p = parseExport(fixture("libreview-eu-small.csv"));
    expect(p.units).toBe("mmol/L");
    expect(iso(p.readings[0].t)).toBe("2026-03-14T07:00");
    expect(p.readings.map((r) => r.mgdl)).toEqual([99, 54, 250]);
    expect(p.warnings).toEqual([]);
  });

  it("works out day/month order from the data and flags when it cannot", () => {
    expect(detectDateOrder(["13-02-2026 08:00"])).toEqual({ order: "day-first", ambiguous: false });
    expect(detectDateOrder(["02-13-2026 08:00"])).toEqual({ order: "month-first", ambiguous: false });
    expect(detectDateOrder(["02-03-2026 08:00 AM"])).toEqual({ order: "month-first", ambiguous: true });
    expect(detectDateOrder(["02-03-2026 08:00"])).toEqual({ order: "day-first", ambiguous: true });
  });

  it("parses 12 AM and 12 PM correctly", () => {
    expect(iso(parseLibreTimestamp("01-02-2026 12:05 AM", "month-first")!)).toBe("2026-01-02T00:05");
    expect(iso(parseLibreTimestamp("01-02-2026 12:05 PM", "month-first")!)).toBe("2026-01-02T12:05");
    expect(iso(parseLibreTimestamp("2026-01-02 18:30", "day-first")!)).toBe("2026-01-02T18:30");
    expect(parseLibreTimestamp("13-13-2026 10:00", "month-first")).toBeNull();
  });
});

describe("other files", () => {
  it("rejects files that are not CGM exports with a useful message", () => {
    expect(() => parseExport("date,steps\n2026-01-01,9000\n")).toThrow(ImportError);
    expect(() => parseExport("")).toThrow(/empty/);
  });
});

describe("bundled samples", () => {
  it("parses the synthetic Dexcom sample: 14 days at 5-minute spacing minus one sensor warm-up", () => {
    const p = parseExport(sample("dexcom-clarity-sample.csv"));
    expect(p.readings.length).toBe(14 * 288 - 25);
    expect(p.warnings).toEqual([]);
  });

  it("parses the synthetic LibreView sample: 15-minute spacing, mmol/L", () => {
    const p = parseExport(sample("libreview-sample.csv"));
    expect(p.units).toBe("mmol/L");
    expect(p.readings.length).toBeGreaterThan(14 * 96 - 10);
  });
});
