import { z } from "zod";

export const DocumentUnderstandingInputSchema = z.object({
  patientId: z.string().min(1),
  documentId: z.string().min(1),
  fileId: z.string().min(1).optional(),
  extractedText: z.string().optional(),
  imageUrls: z.array(z.string().min(1)).optional(),
  locale: z.enum(["en", "zh"]).optional(),
});

export const TimelineEventDraftSchema = z.object({
  eventType: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  occurredAt: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const ExtractedMetricSchema = z.object({
  metricType: z.string().min(1),
  value: z.number(),
  unit: z.string().min(1),
  measuredAt: z.string().optional(),
  confidence: z.number().min(0).max(1),
});

export const ExtractedMedicationSchema = z.object({
  name: z.string().min(1),
  dose: z.string().optional(),
  frequency: z.string().optional(),
  confidence: z.number().min(0).max(1),
  confirmationStatus: z.literal("ai_extracted"),
});

export const ExtractedSymptomSchema = z.object({
  name: z.string().min(1),
  severity: z.enum(["info", "low", "medium", "high"]).optional(),
  confidence: z.number().min(0).max(1),
  confirmationStatus: z.literal("ai_extracted"),
});

export const ExtractedConditionSchema = z.object({
  name: z.string().min(1),
  confidence: z.number().min(0).max(1),
  confirmationStatus: z.literal("ai_extracted"),
});

export const DocumentUnderstandingOutputSchema = z.object({
  documentType: z.enum([
    "cgm_report",
    "glucose_log",
    "lab_report",
    "prescription",
    "doctor_note",
    "medication_photo",
    "symptom_note",
    "unknown",
  ]),
  title: z.string().min(1),
  summary: z.string().min(1),
  detectedLanguage: z.string().min(1),
  dateRange: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
    })
    .optional(),
  extractedMetrics: z.array(ExtractedMetricSchema),
  extractedMedications: z.array(ExtractedMedicationSchema),
  extractedSymptoms: z.array(ExtractedSymptomSchema),
  extractedConditions: z.array(ExtractedConditionSchema),
  timelineEvents: z.array(TimelineEventDraftSchema),
  confidence: z.number().min(0).max(1),
});

export type DocumentUnderstandingInput = z.infer<
  typeof DocumentUnderstandingInputSchema
>;
export type DocumentUnderstandingOutput = z.infer<
  typeof DocumentUnderstandingOutputSchema
>;
