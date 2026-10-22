import { BANDS, type Metrics } from "./cgm/metrics";
import { screenModelText, type SafetyResult } from "./safety";

export interface AiSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Only these summary numbers and the observation sentences leave the browser.
 * No timestamps, readings, names or file contents are sent.
 */
export function summaryPayload(m: Metrics, observations: string[]) {
  const round = (x: number) => Math.round(x * 10) / 10;
  return {
    period_days: Math.round(m.days),
    cgm_active_percent: round(m.activePct),
    mean_glucose_mg_dl: Math.round(m.mean),
    gmi_percent: round(m.gmi),
    cv_percent: round(m.cv),
    time_in_ranges_percent: Object.fromEntries(BANDS.map((b) => [b, round(m.pct[b])])),
    episodes_below_70_mg_dl: m.episodes.below70,
    episodes_below_54_mg_dl: m.episodes.below54,
    observations,
  };
}

export const SYSTEM_PROMPT = [
  "You help a person who uses a continuous glucose monitor prepare for a visit with their diabetes clinician.",
  "You receive summary statistics for one period. Write 3 to 5 short questions the person could bring to the visit, in plain language, each on its own line starting with '- '.",
  "Refer to the numbers you were given. Do not diagnose, do not suggest insulin doses or settings, do not suggest starting, stopping or changing any medication, and do not say anything is or is not urgent.",
  "Decisions belong to the clinician.",
].join(" ");

export async function draftVisitQuestions(
  settings: AiSettings,
  m: Metrics,
  observations: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ text: string; safety: SafetyResult }> {
  const url = settings.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(summaryPayload(m, observations)) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`The API answered ${res.status} ${res.statusText}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error("The API returned an empty answer.");
  return { text, safety: screenModelText(text) };
}
