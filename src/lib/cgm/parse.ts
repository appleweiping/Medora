import { parseCsv } from "../csv";
import { ImportError, MGDL_PER_MMOL, type ParsedExport, type Reading, type Units } from "./types";

/**
 * Read a CGM export and return glucose readings in mg/dL.
 *
 * Supported:
 * - Dexcom Clarity "Export" CSV (patient or clinic portal). One header row:
 *   Index, Timestamp (YYYY-MM-DDThh:mm:ss), Event Type, ..., Glucose Value (mg/dL), ...
 *   Glucose rows have Event Type "EGV"; values below/above the sensor range are "Low"/"High".
 * - LibreView glucose data CSV (FreeStyle Libre 1/2/3). A metadata line
 *   ("Glucose Data,Generated on,..." or "Patient report,...") followed by the header
 *   Device, Serial Number, Device Timestamp, Record Type, Historic Glucose mg/dL, Scan Glucose mg/dL, ...
 *   Record Type 0 is the automatic historic reading; 1 is a manual scan.
 *
 * Names, dates of birth and serial numbers in the file are never read into the result.
 */
export function parseExport(text: string): ParsedExport {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new ImportError("The file is empty.");

  const head = rows.slice(0, 6);
  const dexcomHeader = head.findIndex((r) => r.some((c) => c.trim() === "Event Type") && r.some((c) => c.trim().startsWith("Timestamp")));
  if (dexcomHeader >= 0) return parseDexcom(rows, dexcomHeader);

  const libreHeader = head.findIndex((r) => r.some((c) => c.trim() === "Device Timestamp") && r.some((c) => c.trim() === "Record Type"));
  if (libreHeader >= 0) return parseLibre(rows, libreHeader);

  throw new ImportError(
    "This does not look like a Dexcom Clarity or LibreView CSV export. " +
      "In Clarity use Export (top right); in LibreView use Download glucose data.",
  );
}

function unitsFromHeader(name: string): Units {
  return /mmol/i.test(name) ? "mmol/L" : "mg/dL";
}

function toMgdl(value: number, units: Units): number {
  return units === "mmol/L" ? Math.round(value * MGDL_PER_MMOL) : value;
}

function finish(readings: Reading[], warnings: string[]): Reading[] {
  readings.sort((a, b) => a.t - b.t);
  const out: Reading[] = [];
  let dupes = 0;
  for (const r of readings) {
    if (out.length > 0 && out[out.length - 1].t === r.t) {
      dupes++;
      continue;
    }
    out.push(r);
  }
  if (dupes > 0) warnings.push(`Skipped ${dupes} readings with a duplicate timestamp.`);
  if (out.length === 0) throw new ImportError("No glucose readings found in the file.");
  return out;
}

// ---------------------------------------------------------------- Dexcom

const DEXCOM_TS = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

function parseDexcom(rows: string[][], headerIndex: number): ParsedExport {
  const header = rows[headerIndex].map((c) => c.trim());
  const col = (pred: (name: string) => boolean) => header.findIndex(pred);
  const iTime = col((n) => n.startsWith("Timestamp"));
  const iType = col((n) => n === "Event Type");
  const iGlucose = col((n) => n.startsWith("Glucose Value"));
  const iDevice = col((n) => n === "Device Info");
  if (iGlucose < 0) throw new ImportError("Dexcom export without a Glucose Value column.");
  const units = unitsFromHeader(header[iGlucose]);

  const warnings: string[] = [];
  const readings: Reading[] = [];
  let device = "";
  let badTime = 0;

  for (const row of rows.slice(headerIndex + 1)) {
    const type = (row[iType] ?? "").trim();
    if (type === "Device" && !device && iDevice >= 0) device = (row[iDevice] ?? "").trim();
    if (type !== "EGV") continue;
    const m = DEXCOM_TS.exec((row[iTime] ?? "").trim());
    if (!m) {
      badTime++;
      continue;
    }
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
    const raw = (row[iGlucose] ?? "").trim();
    // Dexcom shows readings outside 40–400 mg/dL as "Low"/"High".
    if (/^low$/i.test(raw)) readings.push({ t, mgdl: 39, clipped: "low" });
    else if (/^high$/i.test(raw)) readings.push({ t, mgdl: 401, clipped: "high" });
    else if (raw !== "" && Number.isFinite(Number(raw))) readings.push({ t, mgdl: toMgdl(Number(raw), units) });
  }
  if (badTime > 0) warnings.push(`Skipped ${badTime} glucose rows with an unreadable timestamp.`);
  return { format: "dexcom-clarity", units, device: device || "Dexcom CGM", readings: finish(readings, warnings), warnings };
}

// ---------------------------------------------------------------- LibreView

const LIBRE_DMY = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?$/;
const LIBRE_YMD = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/;

type DateOrder = "month-first" | "day-first";

/**
 * LibreView writes Device Timestamp in the account's locale: 10-23-2026 07:45 PM
 * in the US, 23-10-2026 19:45 in most of Europe. Work out which from the data.
 */
export function detectDateOrder(stamps: string[]): { order: DateOrder; ambiguous: boolean } {
  let firstOver12 = false;
  let secondOver12 = false;
  let ampm = false;
  for (const s of stamps) {
    const m = LIBRE_DMY.exec(s.trim());
    if (!m) continue;
    if (+m[1] > 12) firstOver12 = true;
    if (+m[2] > 12) secondOver12 = true;
    if (m[7]) ampm = true;
  }
  if (firstOver12 && !secondOver12) return { order: "day-first", ambiguous: false };
  if (secondOver12 && !firstOver12) return { order: "month-first", ambiguous: false };
  return { order: ampm ? "month-first" : "day-first", ambiguous: true };
}

export function parseLibreTimestamp(s: string, order: DateOrder): number | null {
  const v = s.trim();
  let y: number, mo: number, d: number, h: number, mi: number, sec: number;
  const ymd = LIBRE_YMD.exec(v);
  if (ymd) {
    [y, mo, d, h, mi, sec] = [+ymd[1], +ymd[2], +ymd[3], +ymd[4], +ymd[5], +(ymd[6] ?? 0)];
  } else {
    const m = LIBRE_DMY.exec(v);
    if (!m) return null;
    const [a, b] = [+m[1], +m[2]];
    [mo, d] = order === "month-first" ? [a, b] : [b, a];
    [y, h, mi, sec] = [+m[3], +m[4], +m[5], +(m[6] ?? 0)];
    const ap = m[7]?.toUpperCase();
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  return Date.UTC(y, mo - 1, d, h, mi, sec);
}

function parseLibre(rows: string[][], headerIndex: number): ParsedExport {
  const header = rows[headerIndex].map((c) => c.trim());
  const iDevice = header.indexOf("Device");
  const iTime = header.indexOf("Device Timestamp");
  const iType = header.indexOf("Record Type");
  const iHistoric = header.findIndex((n) => n.startsWith("Historic Glucose"));
  if (iHistoric < 0) throw new ImportError("LibreView export without a Historic Glucose column.");
  const units = unitsFromHeader(header[iHistoric]);

  const body = rows.slice(headerIndex + 1);
  const historic = body.filter((r) => (r[iType] ?? "").trim() === "0");
  const scans = body.filter((r) => (r[iType] ?? "").trim() === "1").length;
  const { order, ambiguous } = detectDateOrder(historic.map((r) => r[iTime] ?? ""));

  const warnings: string[] = [];
  if (ambiguous) {
    warnings.push(
      `Every date in this file has a day of 12 or less, so day/month order is a guess (${order === "month-first" ? "MM-DD-YYYY" : "DD-MM-YYYY"}). Check the dates in the header.`,
    );
  }
  if (scans > 0) warnings.push(`Ignored ${scans} manual scans; the report uses the automatic readings only.`);

  const readings: Reading[] = [];
  const devices = new Map<string, number>();
  let badTime = 0;
  for (const row of historic) {
    const t = parseLibreTimestamp(row[iTime] ?? "", order);
    if (t === null) {
      badTime++;
      continue;
    }
    const raw = (row[iHistoric] ?? "").trim().replace(",", ".");
    // LibreView writes LO/HI outside the sensor's 40–500 mg/dL range.
    if (/^lo(w)?$/i.test(raw)) readings.push({ t, mgdl: 39, clipped: "low" });
    else if (/^hi(gh)?$/i.test(raw)) readings.push({ t, mgdl: 501, clipped: "high" });
    else if (raw !== "" && Number.isFinite(Number(raw))) readings.push({ t, mgdl: toMgdl(Number(raw), units) });
    const dev = (row[iDevice] ?? "").trim();
    if (dev) devices.set(dev, (devices.get(dev) ?? 0) + 1);
  }
  if (badTime > 0) warnings.push(`Skipped ${badTime} rows with an unreadable timestamp.`);
  const device = [...devices.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "FreeStyle Libre";
  return { format: "libreview", units, device, readings: finish(readings, warnings), warnings };
}
