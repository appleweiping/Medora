import { z } from "zod";
import {
  SourceReferenceOutputTypeSchema,
  SourceReferenceSourceTypeSchema,
} from "./source-reference.js";

export const SafetyFlagSchema = z.enum([
  "diagnosis_claim",
  "rule_out_claim",
  "prescription_advice",
  "medication_start_stop",
  "medication_dose_change",
  "insulin_dose_adjustment",
  "device_control_advice",
  "emergency_downplay",
  "urgent_symptom_detected",
  "overconfident_claim",
  "unsupported_causal_claim",
  "missing_uncertainty",
  "missing_doctor_escalation",
  "high_risk_condition",
  "unsafe_reassurance",
]);

export const SafetyReviewWorkflowInputSchema = z.object({
  patientId: z.string().min(1),
  workflowName: z.string().min(1),
  reviewedOutputType: SourceReferenceOutputTypeSchema,
  reviewedOutputId: z.string().min(1).optional(),
  outputText: z.string().min(1),
  structuredOutput: z.unknown().optional(),
  sourceType: SourceReferenceSourceTypeSchema.optional(),
  sourceId: z.string().min(1).optional(),
});

export const SafetyReviewOutputSchema = z.object({
  status: z.enum([
    "allowed",
    "needs_rewrite",
    "rewritten",
    "blocked",
    "needs_clinician_review",
    "failed",
  ]),
  flags: z.array(SafetyFlagSchema),
  reasons: z.array(z.string().min(1)),
  rewrittenOutput: z.unknown().optional(),
}).strict();

export type SafetyReviewWorkflowInput = z.infer<
  typeof SafetyReviewWorkflowInputSchema
>;
export type SafetyReviewOutput = z.infer<typeof SafetyReviewOutputSchema>;
