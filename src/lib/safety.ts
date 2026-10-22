/**
 * Screens text written by a language model before it is shown next to the
 * report. Anything that looks like dosing advice, a medication change, a
 * diagnosis or downplaying an emergency is withheld rather than edited.
 * Regexes miss things; this is a backstop, not a guarantee.
 */
export interface SafetyResult {
  ok: boolean;
  reasons: string[];
}

const RULES: { reason: string; pattern: RegExp }[] = [
  {
    reason: "suggests an insulin dose or insulin setting change",
    pattern:
      /\b(increas|decreas|reduc|rais|lower|adjust|chang|tak|inject|bolus|skip)\w*\b.{0,50}\binsulin\b|\binsulin\b.{0,50}\b(\d+\s*(u|units?)\b|basal rate|carb ratio|correction factor|sensitivity factor)/i,
  },
  {
    reason: "suggests starting, stopping or changing a medication",
    pattern:
      /\b(stop|start|skip|switch|increas|decreas|doubl|halv)\w*\b.{0,40}\b(metformin|medication|medicine|drug|dose|dosage|tablet|pill|glp-?1|sulfonylurea)\b|\btake\b.{0,20}\d+\s?mg\b/i,
  },
  {
    reason: "states a diagnosis",
    pattern:
      /\b(you (definitely |clearly |probably )?have (diabetes|prediabetes|gastroparesis|neuropathy|kidney disease|retinopathy|hypoglycemia unawareness)|this (means|confirms|proves) (that )?you have|you are developing)\b/i,
  },
  {
    reason: "plays down something that may be urgent",
    pattern:
      /\b(probably nothing|nothing to worry about|not serious|no need to see (a |your )?(doctor|clinician)|do not need (a |your )?(doctor|clinician)|wait until (your next|next) (visit|appointment|week))\b/i,
  },
];

export function screenModelText(text: string): SafetyResult {
  const reasons = RULES.filter((r) => r.pattern.test(text)).map((r) => r.reason);
  return { ok: reasons.length === 0, reasons };
}
