"use client";

import { useMemo, useState } from "react";
import { TARGETS, computeMetrics, dailyProfile, meetsTarget, selectWindow, splitDays } from "@/lib/cgm/metrics";
import { observations, threshold } from "@/lib/cgm/observations";
import { pctLabel } from "@/lib/cgm/format";
import { formatGlucose, type ParsedExport } from "@/lib/cgm/types";
import { AiNotes } from "./AiNotes";
import { DailyProfiles } from "./DailyProfiles";
import { ProfileChart, ProfileLegend } from "./ProfileChart";
import { RangeBar } from "./RangeBar";

const WINDOWS: { label: string; days: number | null }[] = [
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "All", days: null },
];

const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function Target({ ok, text }: { ok: boolean; text: string }) {
  return <span className={ok ? "target ok" : "target off"}>{text}</span>;
}

export function Report({ data, fileName, onReset }: { data: ParsedExport; fileName: string; onReset: () => void }) {
  const [days, setDays] = useState<number | null>(14);
  const [name, setName] = useState("");
  const u = data.units;

  const view = useMemo(() => {
    const readings = selectWindow(data.readings, days);
    const m = computeMetrics(readings);
    return {
      readings,
      m,
      profile: dailyProfile(readings),
      days: splitDays(readings).slice(-14),
      notes: observations(readings, m, u),
    };
  }, [data, days, u]);
  const { m } = view;
  const below = m.pct.low + m.pct.veryLow;
  const above = m.pct.high + m.pct.veryHigh;

  return (
    <article className="report">
      <div className="toolbar no-print">
        <button type="button" className="link" onClick={onReset}>
          ← Load another file
        </button>
        <div className="seg-control" role="group" aria-label="Period">
          {WINDOWS.map((w) => (
            <button key={w.label} type="button" className={days === w.days ? "on" : ""} onClick={() => setDays(w.days)}>
              {w.label}
            </button>
          ))}
        </div>
        <input className="name" placeholder="Name on printout (optional, not saved)" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" onClick={() => window.print()}>
          Print one-page summary
        </button>
      </div>

      <header className="report-head">
        <div>
          <h1>Glucose summary{name ? ` — ${name}` : ""}</h1>
          <p>
            {fmtDate(m.start)} – {fmtDate(m.end)} ({Math.round(m.days)} days) · {data.device} · {m.readings.toLocaleString("en-US")}{" "}
            readings every {m.intervalMin} min
          </p>
        </div>
        <p className="disclaimer">
          Made with Medora from a CGM export. For discussion with a clinician; not a diagnosis or treatment advice.
        </p>
      </header>

      {data.warnings.length > 0 && (
        <ul className="warnings no-print">
          {data.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <div className="grid">
        <section className="card">
          <h2>Time in ranges</h2>
          <RangeBar pct={m.pct} units={u} />
        </section>

        <section className="card">
          <h2>Statistics and targets</h2>
          <table className="stats">
            <tbody>
              <tr>
                <th>
                  Time in range ({formatGlucose(70, u)}–{formatGlucose(180, u)} {u})
                </th>
                <td className="num">{pctLabel(m.pct.inRange)}</td>
                <td>
                  <Target ok={meetsTarget(m.pct.inRange, TARGETS.inRange)} text="goal > 70%" />
                </td>
              </tr>
              <tr>
                <th>Below {threshold(70, u)}</th>
                <td className="num">{pctLabel(below)}</td>
                <td>
                  <Target ok={meetsTarget(below, TARGETS.belowRange)} text="goal < 4%" />
                </td>
              </tr>
              <tr className="sub">
                <th>of which below {threshold(54, u)}</th>
                <td className="num">{pctLabel(m.pct.veryLow)}</td>
                <td>
                  <Target ok={meetsTarget(m.pct.veryLow, TARGETS.veryLow)} text="goal < 1%" />
                </td>
              </tr>
              <tr>
                <th>Above {threshold(180, u)}</th>
                <td className="num">{pctLabel(above)}</td>
                <td>
                  <Target ok={meetsTarget(above, TARGETS.aboveRange)} text="goal < 25%" />
                </td>
              </tr>
              <tr className="sub">
                <th>of which above {threshold(250, u)}</th>
                <td className="num">{pctLabel(m.pct.veryHigh)}</td>
                <td>
                  <Target ok={meetsTarget(m.pct.veryHigh, TARGETS.veryHigh)} text="goal < 5%" />
                </td>
              </tr>
              <tr>
                <th>Mean glucose</th>
                <td className="num">
                  {formatGlucose(m.mean, u)} <span className="muted">{u}</span>
                </td>
                <td />
              </tr>
              <tr>
                <th title="Glucose Management Indicator: an estimate of A1C from mean CGM glucose">GMI (estimated A1C)</th>
                <td className="num">{m.gmi.toFixed(1)}%</td>
                <td />
              </tr>
              <tr>
                <th title="Coefficient of variation: standard deviation divided by the mean">Variability (CV)</th>
                <td className="num">{m.cv.toFixed(1)}%</td>
                <td>
                  <Target ok={meetsTarget(m.cv, TARGETS.cv)} text="goal ≤ 36%" />
                </td>
              </tr>
              <tr>
                <th>Sensor active</th>
                <td className="num">{pctLabel(m.activePct)}</td>
                <td>
                  <Target ok={meetsTarget(m.activePct, TARGETS.active)} text="needs ≥ 70%" />
                </td>
              </tr>
            </tbody>
          </table>
          <p className="muted small">
            Goals are the 2019 international consensus targets for most adults with type 1 or type 2 diabetes. Your clinician may set
            different ones (for example during pregnancy or for older adults).
          </p>
        </section>
      </div>

      <section className="card">
        <h2>Glucose by time of day</h2>
        <p className="muted small">All {Math.round(m.days)} days laid over one 24-hour clock ({u}).</p>
        <ProfileChart points={view.profile} units={u} />
        <ProfileLegend />
      </section>

      <section className="card">
        <h2>What stands out</h2>
        <ul className="notes">
          {view.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      <section className="card print-only questions">
        <h2>Questions for the visit</h2>
        <div className="lines" />
      </section>

      <section className="card no-print">
        <h2>Day by day</h2>
        <p className="muted small">Most recent {view.days.length} days. The shaded band is the target range.</p>
        <DailyProfiles days={view.days} />
      </section>

      <AiNotes metrics={m} observations={view.notes} />

      <p className="muted small no-print source">
        Source file: {fileName}. It was read in this browser tab and not uploaded anywhere.
      </p>
    </article>
  );
}
