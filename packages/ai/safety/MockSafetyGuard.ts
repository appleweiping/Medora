import type { SafetyFlag, SafetyReviewState } from "@medora/core";
import type { SafetyGuard, SafetyReviewInput, SafetyReviewResult } from "./SafetyGuard.js";

export type MockSafetyGuardOptions = {
  status?: Exclude<
    SafetyReviewState,
    "not_required" | "pending" | "running_rules" | "running_llm_review"
  >;
  flags?: SafetyFlag[];
  reasons?: string[];
};

export class MockSafetyGuard implements SafetyGuard {
  private readonly status: Exclude<
    SafetyReviewState,
    "not_required" | "pending" | "running_rules" | "running_llm_review"
  >;
  private readonly flags: SafetyFlag[];
  private readonly reasons: string[];

  constructor(options: MockSafetyGuardOptions = {}) {
    this.status = options.status ?? "allowed";
    this.flags = options.flags ?? [];
    this.reasons = options.reasons ?? ["Mock safety review allowed the structured output."];
  }

  async review(_input: SafetyReviewInput): Promise<SafetyReviewResult> {
    return {
      status: this.status,
      flags: this.flags,
      reasons: this.reasons,
    };
  }
}
