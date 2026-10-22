import type { ProfilePoint } from "@/lib/cgm/metrics";
import { formatGlucose, type Units } from "@/lib/cgm/types";

const W = 720;
const H = 270;
const PAD = { left: 44, right: 24, top: 12, bottom: 26 };

/** Percentile bands of the daily profile: 5–95% light, 25–75% dark, median line. */
export function ProfileChart({ points, units }: { points: ProfilePoint[]; units: Units }) {
  const yMax = Math.min(400, Math.max(300, Math.ceil(Math.max(...points.map((p) => p.p95)) / 50) * 50));
  const x = (minute: number) => PAD.left + (minute / 1440) * (W - PAD.left - PAD.right);
  const y = (mgdl: number) => PAD.top + (1 - Math.min(mgdl, yMax) / yMax) * (H - PAD.top - PAD.bottom);

  // Repeat midnight at 24:00 so the curves span the full day.
  const pts = points.filter((p) => p.n > 0);
  const closed = pts.length > 0 && pts[0].minute === 0 ? [...pts, { ...pts[0], minute: 1440 }] : pts;
  const line = (key: keyof ProfilePoint) => closed.map((p, i) => `${i ? "L" : "M"}${x(p.minute).toFixed(1)},${y(p[key]).toFixed(1)}`).join("");
  const band = (lo: keyof ProfilePoint, hi: keyof ProfilePoint) =>
    line(hi) +
    [...closed]
      .reverse()
      .map((p) => `L${x(p.minute).toFixed(1)},${y(p[lo]).toFixed(1)}`)
      .join("") +
    "Z";

  const ticks = [54, 70, 180, 250, ...(yMax >= 350 ? [350] : [])];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Glucose by time of day, all days overlaid">
      <rect x={x(0)} y={y(180)} width={x(1440) - x(0)} height={y(70) - y(180)} className="chart-target" />
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x(0)} x2={x(1440)} y1={y(v)} y2={y(v)} className={v === 70 || v === 180 ? "chart-rule strong" : "chart-rule"} />
          {/* 54 sits too close to 70 for a label on the axis; put it inside the plot. */}
          <text
            x={v === 54 ? x(1440) - 4 : PAD.left - 6}
            y={v === 54 ? y(v) + 12 : y(v) + 4}
            textAnchor="end"
            className="chart-label"
          >
            {formatGlucose(v, units)}
          </text>
        </g>
      ))}
      {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
        <text key={h} x={x(h * 60)} y={H - 8} textAnchor="middle" className="chart-label">
          {h === 24 ? "24:00" : `${String(h).padStart(2, "0")}:00`}
        </text>
      ))}
      {closed.length > 1 && (
        <>
          <path d={band("p5", "p95")} className="chart-outer" />
          <path d={band("p25", "p75")} className="chart-inner" />
          <path d={line("p50")} className="chart-median" />
          <path d={line("p5")} className="chart-edge" />
          <path d={line("p95")} className="chart-edge" />
        </>
      )}
      <line x1={x(0)} x2={x(0)} y1={PAD.top} y2={H - PAD.bottom} className="chart-axis" />
      <line x1={x(0)} x2={x(1440)} y1={H - PAD.bottom} y2={H - PAD.bottom} className="chart-axis" />
    </svg>
  );
}

export function ProfileLegend() {
  return (
    <div className="legend">
      <span>
        <i className="sw sw-median" /> median
      </span>
      <span>
        <i className="sw sw-inner" /> middle 50% of readings
      </span>
      <span>
        <i className="sw sw-outer" /> 90% of readings (5th–95th percentile)
      </span>
      <span>
        <i className="sw sw-target" /> target range
      </span>
    </div>
  );
}
