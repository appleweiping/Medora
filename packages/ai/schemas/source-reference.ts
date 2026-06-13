import { z } from "zod";

export const SourceReferenceOutputTypeSchema = z.enum([
  "agent_run",
  "insight",
  "doctor_summary",
  "health_document_extraction",
  "health_metric",
  "timeline_event",
]);

export const SourceReferenceSourceTypeSchema = z.enum([
  "health_document",
  "health_metric",
  "glucose_reading",
  "medication",
  "symptom_entry",
  "timeline_event",
  "user_note",
]);

export const SourceReferenceDraftSchema = z.object({
  outputType: SourceReferenceOutputTypeSchema,
  outputId: z.string().min(1),
  sourceType: SourceReferenceSourceTypeSchema,
  sourceId: z.string().min(1),
  quote: z.string().optional(),
  metadataJson: z.record(z.unknown()).optional(),
}).strict();

export type SourceReferenceDraftInput = z.infer<typeof SourceReferenceDraftSchema>;
