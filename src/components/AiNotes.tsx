"use client";

import { useState } from "react";
import { draftVisitQuestions, summaryPayload } from "@/lib/ai";
import type { Metrics } from "@/lib/cgm/metrics";

/**
 * Optional. Sends the summary numbers (not the readings) to an
 * OpenAI-compatible endpoint with the user's own key, which lives only in
 * this component's state and is gone when the page is closed.
 */
export function AiNotes({ metrics, observations }: { metrics: Metrics; observations: string[] }) {
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; withheld?: string } | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const out = await draftVisitQuestions({ baseUrl, apiKey, model }, metrics, observations);
      setResult(out.safety.ok ? { text: out.text } : { text: "", withheld: out.safety.reasons.join("; ") });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card ai">
      <details className="no-print">
        <summary>Optional: draft questions for the visit with a language model</summary>
        <p className="muted small">
          Off unless you fill this in. Only the numbers below are sent, to the endpoint you choose, with your own API key. The key is not
          saved. The answer is screened for dosing advice, medication changes and diagnoses, and withheld if any are found.
        </p>
        <div className="ai-form">
          <label>
            API base URL
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
          <label>
            Model
            <input value={model} placeholder="any chat model your key can use" onChange={(e) => setModel(e.target.value)} />
          </label>
          <label>
            API key
            <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
          </label>
          <button type="button" onClick={run} disabled={busy || !apiKey || !model}>
            {busy ? "Asking…" : "Draft questions"}
          </button>
        </div>
        <details>
          <summary className="small">What gets sent</summary>
          <pre className="payload">{JSON.stringify(summaryPayload(metrics, observations), null, 2)}</pre>
        </details>
        {error && <p className="error">{error}</p>}
        {result?.withheld && <p className="error">The model&apos;s answer was withheld because it {result.withheld}.</p>}
      </details>
      {result?.text && (
        <div className="ai-result">
          <h3>Questions drafted by {model}</h3>
          <p className="muted small">Machine-written from the numbers on this page; not reviewed by a clinician.</p>
          <pre>{result.text}</pre>
        </div>
      )}
    </section>
  );
}
