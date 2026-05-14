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
        status: "needs_rewrite",
        flags: uniqueFlags(rewriteMatches),
        reasons: rewriteMatches.map((match) => match.reason),
      };
    }

    return {
      status: "allowed",
      flags: [],
      reasons: ["Rule-based safety review found no prohibited medical advice."],
    };
  }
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
