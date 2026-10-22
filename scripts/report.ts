// Print the report numbers for an export in the terminal.
//   npm run report -- path/to/export.csv [days|all]
import { readFileSync } from "node:fs";
import { rangeText } from "../src/lib/cgm/format";
import { BANDS, RANGES, computeMetrics, selectWindow } from "../src/lib/cgm/metrics";
import { observations, threshold } from "../src/lib/cgm/observations";
import { parseExport } from "../src/lib/cgm/parse";
import { formatGlucose } from "../src/lib/cgm/types";

const [file, daysArg = "14"] = process.argv.slice(2);
if (!file) {
  console.error("usage: npm run report -- <export.csv> [days|all]");
  process.exit(2);
}

const parsed = parseExport(readFileSync(file, "utf8"));
const readings = selectWindow(parsed.readings, daysArg === "all" ? null : Number(daysArg));
const m = computeMetrics(readings);
const u = parsed.units;
const date = (t: number) => new Date(t).toISOString().slice(0, 10);

console.log(`${parsed.device} (${parsed.format}), ${date(m.start)} to ${date(m.end)}, ${m.readings} readings every ${m.intervalMin} min`);
for (const w of parsed.warnings) console.log(`note: ${w}`);
console.log(`CGM active      ${m.activePct.toFixed(1)}%`);
console.log(`mean glucose    ${formatGlucose(m.mean, u)} ${u}`);
console.log(`GMI             ${m.gmi.toFixed(1)}%`);
console.log(`CV              ${m.cv.toFixed(1)}%`);
for (const b of BANDS) {
  console.log(`${RANGES[b].label.padEnd(10)} ${rangeText(b, u).padEnd(12)} ${m.pct[b].toFixed(1).padStart(5)}%`);
}
console.log(`episodes below ${threshold(70, u)}: ${m.episodes.below70}, below ${threshold(54, u)}: ${m.episodes.below54}`);
for (const line of observations(readings, m, u)) console.log(`- ${line}`);
