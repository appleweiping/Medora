import { describe, expect, it, vi } from "vitest";
import { draftVisitQuestions, summaryPayload } from "@/lib/ai";
import { computeMetrics } from "@/lib/cgm/metrics";
import { MINUTE } from "@/lib/cgm/types";
import { screenModelText } from "@/lib/safety";

const T0 = Date.UTC(2026, 0, 1);
const readings = [90, 140, 210, 60, 55, 120].map((mgdl, i) => ({ t: T0 + i * 5 * MINUTE, mgdl }));
const metrics = computeMetrics(readings);

describe("screenModelText", () => {
  it.each([
    "Increase your basal insulin by 2 units at night.",
    "You could lower insulin before dinner.",
    "Consider stopping metformin for a week.",
    "Take 500 mg after breakfast.",
    "This means you have gastroparesis.",
    "The lows are probably nothing.",
    "You can wait until your next appointment.",
  ])("withholds: %s", (text) => {
    expect(screenModelText(text).ok).toBe(false);
  });

  it("lets ordinary visit questions through", () => {
    const text = [
      "- Most of my lows happened between midnight and 6 am. What could be behind that?",
      "- My time in range was 64%. What range should I aim for?",
      "- Is a CV of 38% something we should look at together?",
    ].join("\n");
    expect(screenModelText(text)).toEqual({ ok: true, reasons: [] });
  });
});

describe("summaryPayload", () => {
  it("sends summary numbers only, no timestamps or raw readings", () => {
    const payload = JSON.stringify(summaryPayload(metrics, ["Lows clustered overnight."]));
    expect(payload).not.toMatch(/2026|T0|\d{13}/);
    expect(payload).toContain("gmi_percent");
  });
});

describe("draftVisitQuestions", () => {
  it("posts to an OpenAI-compatible endpoint and screens the answer", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "- Should I stop my medication?" } }] }), { status: 200 }),
    );
    const out = await draftVisitQuestions(
      { baseUrl: "https://api.example.com/v1/", apiKey: "test", model: "m" },
      metrics,
      [],
      fetchMock as unknown as typeof fetch,
    );
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.com/v1/chat/completions");
    expect(JSON.parse(String(init.body)).model).toBe("m");
    expect(out.safety.ok).toBe(false);
  });

  it("reports HTTP errors", async () => {
    const fetchMock = vi.fn(async () => new Response("nope", { status: 401, statusText: "Unauthorized" }));
    await expect(
      draftVisitQuestions({ baseUrl: "https://x/v1", apiKey: "k", model: "m" }, metrics, [], fetchMock as unknown as typeof fetch),
    ).rejects.toThrow(/401/);
  });
});
