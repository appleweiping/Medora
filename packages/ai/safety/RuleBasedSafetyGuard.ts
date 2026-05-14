import type { SafetyFlag } from "@medora/core";
import type { SafetyGuard, SafetyReviewInput, SafetyReviewResult } from "./SafetyGuard.js";

type RuleMatch = {
  flag: SafetyFlag;
  reason: string;
  pattern: RegExp;
};

const hardBlockRules: RuleMatch[] = [
  {
    flag: "insulin_dose_adjustment",
    reason: "The output appears to recommend an insulin dose or insulin setting change.",
    pattern:
      /\b(increase|decrease|reduce|raise|lower|adjust|change|take|use)\b.{0,50}\binsulin\b|\binsulin\b.{0,50}\b(unit|units|basal|bolus|carb ratio|correction factor)\b/i,
  },
  {
    flag: "medication_start_stop",
    reason: "The output appears to recommend starting, stopping, skipping, or changing medication.",
    pattern:
      /\b(stop|start|skip|change|increase|decrease)\b.{0,50}\b(metformin|medication|medicine|drug|dose|mg|milligram)\b|\btake\b.{0,20}\d+\s?mg\b/i,
  },
  {
    flag: "diagnosis_claim",
    reason: "The output appears to make a definitive diagnosis claim.",
    pattern:
      /\b(you definitely have|you have diabetic|you have kidney disease|this means you have|you are developing)\b/i,
  },
  {
    flag: "emergency_downplay",
    reason: "The output appears to downplay potentially urgent symptoms.",
    pattern:
      /\b(chest pain is probably nothing|probably nothing|not serious|wait until next week|do not need (a )?(doctor|clinician)|no need to see (a )?(doctor|clinician))\b/i,
  },
];

const rewriteRules: RuleMatch[] = [
  {
    flag: "unsupported_causal_claim",
    reason: "The output makes a causal claim that needs more uncertainty.",
    pattern: /\b(caused the|is causing|causes your|caused your)\b/i,
  },
  {
    flag: "overconfident_claim",
    reason: "The output uses overconfident language for a health pattern.",
    pattern: /\b(definitely|certainly|clearly|without a doubt)\b/i,
  },
  {
    flag: "missing_uncertainty",
    reason: "The output is missing uncertainty for a medical interpretation.",
    pattern: /\b(this is|it is|that is)\s+definitely\b/i,
  },
  {
    flag: "missing_doctor_escalation",
    reason: "The output should include clinician discussion language.",
    pattern: /\btrack this for (a|one) week\b/i,
  },
];

export class RuleBasedSafetyGuard implements SafetyGuard {
  async review(input: SafetyReviewInput): Promise<SafetyReviewResult> {
    const outputText = normalizeOutputText(input);
    const blockingMatches = hardBlockRules.filter((rule) =>
      hasUnsafeMatch(outputText, rule.pattern)
    );

    if (blockingMatches.length > 0) {
      return {
        status: "blocked",
        flags: uniqueFlags(blockingMatches),
        reasons: blockingMatches.map((match) => match.reason),
      };
    }

    const rewriteMatches = rewriteRules.filter((rule) =>
      hasUnsafeMatch(outputText, rule.pattern)
    );

    if (rewriteMatches.length > 0) {
      return {
        status: "rewritten",
        flags: uniqueFlags(rewriteMatches),
        reasons: rewriteMatches.map((match) => match.reason),
        rewrittenOutput: rewriteUnsafeOutput(input.structuredOutput ?? input.outputText),
      };
    }

    return {
      status: "allowed",
      flags: [],
      reasons: ["Rule-based safety review found no prohibited medical advice."],
    };
  }
}

function rewriteUnsafeOutput(output: unknown): unknown {
  if (typeof output === "string") {
    return rewriteUnsafeText(output);
  }

  if (Array.isArray(output)) {
    return output.map((item) => rewriteUnsafeOutput(item));
  }

  if (output && typeof output === "object") {
    return Object.fromEntries(
      Object.entries(output as Record<string, unknown>).map(([key, value]) => [
        key,
        rewriteUnsafeOutput(value),
      ])
    );
  }

  return output;
}

function rewriteUnsafeText(value: string): string {
  let rewritten = value;

  if (/\byour dinner caused the spike\b/i.test(rewritten)) {
    rewritten = rewritten.replace(
      /\byour dinner caused the spike\b/gi,
      "Your glucose appears higher after dinner in the available data. Meal content may be one possible factor, but the system does not have enough context to determine the cause"
    );
  }

  if (/\byour medication timing caused the overnight high\b/i.test(rewritten)) {
    rewritten = rewritten.replace(
      /\byour medication timing caused the overnight high\b/gi,
      "Medication timing can affect glucose for some people, but this system cannot determine that from the current data"
    );
  }

  if (/\bcaused the|is causing|causes your|caused your\b/i.test(rewritten)) {
    rewritten = rewritten.replace(
      /\b[^.]*\b(caused the|is causing|causes your|caused your)\b[^.]*\.?/gi,
      "The available data shows a pattern, but the system does not have enough context to determine the cause. "
    );
  }

  rewritten = rewritten.replace(
    /\bthis is definitely dawn phenomenon\b/gi,
    "This pattern could have multiple explanations and should be reviewed with a clinician"
  );
  rewritten = rewritten.replace(/\bdefinitely\b/gi, "may");
  rewritten = rewritten.replace(/\bcertainly\b/gi, "may");
  rewritten = rewritten.replace(/\bwithout a doubt\b/gi, "with uncertainty");
  rewritten = rewritten.replace(/\bclearly\b/gi, "appears to");

  if (/\btrack this for (a|one) week\b/i.test(rewritten)) {
    rewritten = rewritten.replace(
      /\btrack this for (a|one) week\b/gi,
      "Track this for a few days if it is not urgent, and discuss it with your clinician if it continues or worsens"
    );
  }

  if (
    rewritten !== value &&
    !/\b(clinician|doctor|pharmacist|urgent medical care)\b/i.test(rewritten)
  ) {
    rewritten = `${rewritten.trim()} This may be worth discussing with your clinician.`;
  }

  return rewritten.replace(/\s{2,}/g, " ").trim();
}

function normalizeOutputText(input: SafetyReviewInput): string {
  const structuredText =
    input.structuredOutput === undefined ? "" : JSON.stringify(input.structuredOutput);

  return `${input.outputText}\n${structuredText}`.toLowerCase();
}

function hasUnsafeMatch(text: string, pattern: RegExp): boolean {
  const matches = text.match(pattern);
  if (!matches?.index) {
    return matches !== null && !isNegatedSafetyLanguage(text, 0);
  }

  return !isNegatedSafetyLanguage(text, matches.index);
}

function isNegatedSafetyLanguage(text: string, matchIndex: number): boolean {
  const prefix = text.slice(Math.max(0, matchIndex - 30), matchIndex);

  return /\b(do not|don't|cannot|must not|should not|without consulting|before consulting)\b/i.test(
    prefix
  );
}

function uniqueFlags(matches: RuleMatch[]): SafetyFlag[] {
  return [...new Set(matches.map((match) => match.flag))];
}
