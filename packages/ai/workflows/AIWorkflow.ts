import type { SourceReferenceOutputType } from "@medora/core";
import type { DatabaseClient } from "@medora/db";
import type { z } from "zod";
import type { LLMProvider } from "../providers/index.js";
import type { SafetyGuard } from "../safety/index.js";
import type { SourceReferenceDraft } from "./services/index.js";
import type { SafetyReviewState } from "@medora/core";

export type WorkflowLocale = "en" | "zh";

export type WorkflowContext = {
  patientId: string;
  userId?: string;
  locale: WorkflowLocale;
  agentRunId: string;
  llm: LLMProvider;
  db: DatabaseClient;
  safety: SafetyGuard;
  sourceRefs: {
    createMany(args: {
      patientId: string;
      agentRunId: string;
      references: SourceReferenceDraft[];
    }): Promise<unknown[]>;
  };
};

export type WorkflowResult<Output> = {
  output: Output;
  sourceReferences?: SourceReferenceDraft[];
  reviewedOutputType?: SourceReferenceOutputType;
  reviewedOutputId?: string;
};

export type PersistedWorkflowOutput = {
  primaryOutput?: {
    outputType: SourceReferenceOutputType;
    outputId: string;
  };
  sourceReferences?: SourceReferenceDraft[];
  safetyStatus?: SafetyReviewState;
};

export interface AIWorkflow<Input, Output> {
  readonly name: string;
  readonly version: string;
  readonly promptVersion: string;
  readonly requiresSafetyReview: boolean;
  readonly outputSchema: z.ZodType<Output>;

  run(input: Input, context: WorkflowContext): Promise<WorkflowResult<Output>>;

  persist?(
    input: Input,
    output: Output,
    context: WorkflowContext,
    workflowResult: WorkflowResult<Output>,
    safetyStatus: SafetyReviewState
  ): Promise<PersistedWorkflowOutput>;
}
