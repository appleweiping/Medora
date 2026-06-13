import { z } from "zod";
import type { HealthMetricType, TimelineEventType } from "@medora/core";

const FiniteConfidenceSchema = z.number().finite().min(0).max(1);

export const HealthMetricTypeValues = [
  "glucose",
  "average_glucose",
  "time_in_range",
  "time_above_range",
  "time_below_range",
  "gmi",
  "hba1c",
  "weight",
  "blood_pressure_systolic",
  "blood_pressure_diastolic",
  "heart_rate",
  "ldl",
  "hdl",
  "triglycerides",
  "creatinine",
  "egfr",
  "alt",
  "ast",
  "unknown",
] as const satisfies readonly HealthMetricType[];

export const TimelineEventTypeValues = [
  "profile_created",
  "document_uploaded",
  "document_processed",
  "metric_recorded",
  "medication_detected",
  "medication_confirmed",
  "condition_detected",
  "condition_confirmed",
  "symptom_logged",
  "insight_generated",
  "doctor_summary_generated",
  "doctor_visit",
  "task_created",
  "task_completed",
  "user_correction",
] as const satisfies readonly TimelineEventType[];

export const MetricUnitValues = [
  "mg/dL",
  "mmol/L",
  "%",
  "mmol/mol",
  "kg",
  "lb",
  "mmHg",
  "bpm",
  "mg/L",
  "mg/g",
  "mL/min/1.73m^2",
  "U/L",
  "unknown",
] as const;

export const GlucoseMetricBounds = {
  "mg/dL": { min: 20, max: 600 },
  "mmol/L": { min: 1.1, max: 33.3 },
} as const;

export const HealthMetricTypeSchema = z.enum(HealthMetricTypeValues);
export const TimelineEventTypeSchema = z.enum(TimelineEventTypeValues);
export const MetricUnitSchema = z.enum(MetricUnitValues);

export const DocumentUnderstandingInputSchema = z.object({
  patientId: z.string().min(1),
  documentId: z.string().min(1),
  fileId: z.string().min(1).optional(),
  extractedText: z.string().optional(),
  imageUrls: z.array(z.string().min(1)).optional(),
  locale: z.enum(["en", "zh"]).optional(),
});

export const TimelineEventDraftSchema = z.object({
  eventType: TimelineEventTypeSchema,
  title: z.string().min(1),
  description: z.string().optional(),
  occurredAt: z.string().optional(),
  confidence: FiniteConfidenceSchema.optional(),
}).strict();

export const ExtractedMetricSchema = z
  .object({
    metricType: HealthMetricTypeSchema,
    value: z.number().finite(),
    unit: MetricUnitSchema,
    measuredAt: z.string().optional(),
    confidence: FiniteConfidenceSchema,
  })
  .strict()
  .superRefine((metric, context) => {
    if (metric.metricType !== "glucose") {
      return;
    }

    const bounds =
      GlucoseMetricBounds[metric.unit as keyof typeof GlucoseMetricBounds];

    if (!bounds) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unit"],
        message: "Point glucose metrics must use mg/dL or mmol/L.",
      });
      return;
    }

    if (metric.value < bounds.min || metric.value > bounds.max) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: `Point glucose ${metric.unit} values must be between ${bounds.min} and ${bounds.max}.`,
      });
    }
  });

export const ExtractedMedicationSchema = z.object({
  name: z.string().min(1),
  dose: z.string().optional(),
  frequency: z.string().optional(),
  confidence: FiniteConfidenceSchema,
  confirmationStatus: z.literal("ai_extracted"),
}).strict();

export const ExtractedSymptomSchema = z.object({
  name: z.string().min(1),
  severity: z.enum(["info", "low", "medium", "high"]).optional(),
  confidence: FiniteConfidenceSchema,
  confirmationStatus: z.literal("ai_extracted"),
}).strict();

export const ExtractedConditionSchema = z.object({
  name: z.string().min(1),
  confidence: FiniteConfidenceSchema,
  confirmationStatus: z.literal("ai_extracted"),
}).strict();

const DateRangeSchema = z
  .object({
    start: z.string().optional(),
    end: z.string().optional(),
  })
  .strict();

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
  dateRange: DateRangeSchema.optional(),
  extractedMetrics: z.array(ExtractedMetricSchema),
  extractedMedications: z.array(ExtractedMedicationSchema),
  extractedSymptoms: z.array(ExtractedSymptomSchema),
  extractedConditions: z.array(ExtractedConditionSchema),
  timelineEvents: z.array(TimelineEventDraftSchema),
  confidence: FiniteConfidenceSchema,
}).strict();

export type DocumentUnderstandingInput = z.infer<
  typeof DocumentUnderstandingInputSchema
>;
export type DocumentUnderstandingOutput = z.infer<
  typeof DocumentUnderstandingOutputSchema
>;
