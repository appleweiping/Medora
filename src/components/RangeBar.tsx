import { pctLabel, rangeText } from "@/lib/cgm/format";
import { BANDS, RANGES, type Band } from "@/lib/cgm/metrics";
import type { Units } from "@/lib/cgm/types";

/** Stacked bar of time in each glucose range, very high at the top as on AGP-style reports. */
export function RangeBar({ pct, units }: { pct: Record<Band, number>; units: Units }) {
  return (
    <div className="rangebar">
      <div className="rangebar-bar" aria-hidden>
        {BANDS.map((b) => (
          <div key={b} className={`seg seg-${b}`} style={{ flexGrow: pct[b], minHeight: pct[b] > 0 ? 3 : 0 }} />
        ))}
      </div>
      <table className="rangebar-table">
        <tbody>
          {BANDS.map((b) => (
            <tr key={b}>
              <td>
                <i className={`dot seg-${b}`} />
                {RANGES[b].label}
              </td>
              <td className="muted">
                {rangeText(b, units)} {units}
              </td>
              <td className="num">{pctLabel(pct[b])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
