import type { z } from "zod";
import { DocumentUnderstandingOutputSchema } from "./document-understanding.js";
import { DoctorSummaryOutputSchema } from "./doctor-summary.js";
import { GlucoseReviewOutputSchema } from "./glucose-review.js";
import { MockWorkflowOutputSchema } from "./mock-workflow.js";
import { SafetyReviewOutputSchema } from "./safety-review.js";

export const StructuredOutputSchemas = {
  DocumentUnderstandingOutput: DocumentUnderstandingOutputSchema,
  GlucoseReviewOutput: GlucoseReviewOutputSchema,
  DoctorSummaryOutput: DoctorSummaryOutputSchema,
  SafetyReviewOutput: SafetyReviewOutputSchema,
  MockWorkflowOutput: MockWorkflowOutputSchema,
} satisfies Record<string, z.ZodTypeAny>;

export type StructuredOutputSchemaName = keyof typeof StructuredOutputSchemas;

export function getStructuredOutputSchema(
  schemaName: string
): z.ZodTypeAny | undefined {
  return StructuredOutputSchemas[schemaName as StructuredOutputSchemaName];
}
