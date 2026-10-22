import { TARGETS, type Metrics } from "./metrics";
import { MINUTE, formatGlucose, minuteOfDay, type Reading, type Units } from "./types";

const BLOCKS = [
  { name: "overnight", from: 0, to: 6 },
  { name: "in the morning", from: 6, to: 12 },
  { name: "in the afternoon", from: 12, to: 18 },
  { name: "in the evening", from: 18, to: 24 },
];

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const pctText = (x: number) => `${Math.round(x)}%`;

export function threshold(mgdl: number, units: Units): string {
  return `${formatGlucose(mgdl, units)} ${units}`;
}

function blockOf(r: Reading) {
  const h = Math.floor(minuteOfDay(r.t) / 60);
  return BLOCKS.find((b) => h >= b.from && h < b.to)!;
}

/**
 * Plain descriptions of where in the day lows and highs cluster, and whether
 * the data is complete enough to rely on. They describe the data only; they
 * never suggest a cause or a treatment change.
 */
export function observations(readings: Reading[], m: Metrics, units: Units): string[] {
  const out: string[] = [];

  if (m.activePct < TARGETS.active.value) {
    out.push(
      `The sensor recorded data ${pctText(m.activePct)} of the time. The consensus asks for at least 70% before these numbers are taken as representative.`,
    );
  }

  const lows = readings.filter((r) => r.mgdl < 70);
  if (lows.length >= 3) {
    const share = BLOCKS.map((b) => ({ b, n: lows.filter((r) => blockOf(r) === b).length }));
    const top = share.sort((a, b) => b.n - a.n)[0];
    const frac = (top.n / lows.length) * 100;
    if (frac >= 40) {
      out.push(
        `${pctText(frac)} of readings below ${threshold(70, units)} were ${top.b.name} (${hh(top.b.from)}–${hh(top.b.to)}).`,
      );
    }
  }
  if (m.episodes.below54 > 0) {
    out.push(
      `${m.episodes.below54} episode${m.episodes.below54 === 1 ? "" : "s"} below ${threshold(54, units)} lasting 15 minutes or longer.`,
    );
  }

  const aboveOverall = m.pct.high + m.pct.veryHigh;
  if (aboveOverall >= 10) {
    const byBlock = BLOCKS.map((b) => {
      const inBlock = readings.filter((r) => blockOf(r) === b);
      const above = inBlock.filter((r) => r.mgdl > 180).length;
      return { b, pct: inBlock.length ? (above / inBlock.length) * 100 : 0 };
    }).sort((a, b) => b.pct - a.pct);
    const top = byBlock[0];
    if (top.pct >= aboveOverall + 10) {
      out.push(
        `Readings were above ${threshold(180, units)} ${pctText(top.pct)} of the time ${top.b.name} (${hh(top.b.from)}–${hh(top.b.to)}), compared with ${pctText(aboveOverall)} over the whole day.`,
      );
    }
  }

  if (m.cv > TARGETS.cv.value) {
    out.push(`Glucose variability (CV ${m.cv.toFixed(0)}%) is above the 36% level the consensus uses to flag unstable glucose.`);
  }

  let gapStart = 0;
  let gapLen = 0;
  for (let i = 1; i < readings.length; i++) {
    const g = readings[i].t - readings[i - 1].t;
    if (g > gapLen) {
      gapLen = g;
      gapStart = readings[i - 1].t;
    }
  }
  if (gapLen >= 2 * 60 * MINUTE) {
    const h = Math.floor(gapLen / (60 * MINUTE));
    const min = Math.round((gapLen % (60 * MINUTE)) / MINUTE);
    const when = new Date(gapStart).toISOString().slice(0, 16).replace("T", " ");
    out.push(`Longest stretch without readings: ${h} h ${min} min, starting ${when}.`);
  }

  if (out.length === 0) out.push("Nothing stood out in this period beyond the numbers above.");
  return out;
}
