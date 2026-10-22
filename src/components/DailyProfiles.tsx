import type { DaySummary } from "@/lib/cgm/metrics";
import { minuteOfDay } from "@/lib/cgm/types";

const W = 168;
const H = 64;
const Y_MAX = 350;

function DayChart({ day }: { day: DaySummary }) {
  const x = (t: number) => (minuteOfDay(t) / 1440) * W;
  const y = (v: number) => (1 - Math.min(v, Y_MAX) / Y_MAX) * H;
  // Break the line where readings are more than 30 minutes apart.
  let d = "";
  day.readings.forEach((r, i) => {
    const gap = i > 0 && r.t - day.readings[i - 1].t > 30 * 60 * 1000;
    d += `${i === 0 || gap ? "M" : "L"}${x(r.t).toFixed(1)},${y(r.mgdl).toFixed(1)}`;
  });
  const weekday = new Date(`${day.day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  return (
    <figure className="day">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Glucose on ${day.day}`}>
        <rect x={0} y={y(180)} width={W} height={y(70) - y(180)} className="chart-target" />
        <path d={d} className="day-line" />
      </svg>
      <figcaption>
        <span>
          {weekday} {day.day.slice(5)}
        </span>
        <span className="muted">{Math.round(day.inRangePct)}% in range</span>
      </figcaption>
    </figure>
  );
}

export function DailyProfiles({ days }: { days: DaySummary[] }) {
  return (
    <div className="days">
      {days.map((d) => (
        <DayChart key={d.day} day={d} />
      ))}
    </div>
  );
}
