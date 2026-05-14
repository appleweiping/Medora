import type {
  SafetyFlag,
  SafetyReviewState,
  SourceReferenceOutputType,
} from "@medora/core";

export type SafetyReviewInput = {
  patientId: string;
  agentRunId: string;
  workflowName: string;
  reviewedOutputType: SourceReferenceOutputType;
  reviewedOutputId?: string;
  outputText: string;
  structuredOutput: unknown;
  patientContext?: Record<string, unknown>;
};

export type SafetyReviewResult = {
  status: Exclude<
    SafetyReviewState,
    "not_required" | "pending" | "running_rules" | "running_llm_review"
  >;
  flags: SafetyFlag[];
  reasons: string[];
  rewrittenOutput?: unknown;
};

export interface SafetyGuard {
  review(input: SafetyReviewInput): Promise<SafetyReviewResult>;
}
