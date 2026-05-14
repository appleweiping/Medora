import { z } from "zod";
import { SourceReferenceDraftSchema } from "./source-reference.js";

export const MockWorkflowInputSchema = z.object({
  patientId: z.string().min(1),
  outputType: SourceReferenceDraftSchema.shape.outputType,
  outputId: z.string().min(1),
  sourceType: SourceReferenceDraftSchema.shape.sourceType,
  sourceId: z.string().min(1),
});

export const MockWorkflowOutputSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  safetyNote: z.string().min(1),
  confidence: z.number().min(0).max(1),
});

export type MockWorkflowInput = z.infer<typeof MockWorkflowInputSchema>;
export type MockWorkflowOutput = z.infer<typeof MockWorkflowOutputSchema>;
