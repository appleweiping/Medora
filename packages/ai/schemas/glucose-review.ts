import { z } from "zod";

const FiniteConfidenceSchema = z.number().finite().min(0).max(1);

export const GlucoseReviewInputSchema = z.object({
  patientId: z.string().min(1),
  dateRange: z.object({
    start: z.string().min(1),
    end: z.string().min(1),
  }),
  sourceDocumentIds: z.array(z.string().min(1)).min(1),
  glucoseReadings: z.array(z.record(z.unknown())).optional(),
  healthMetrics: z.array(z.record(z.unknown())).optional(),
  recentMeals: z.array(z.record(z.unknown())).optional(),
  recentExercise: z.array(z.record(z.unknown())).optional(),
  recentMedications: z.array(z.record(z.unknown())).optional(),
  recentSymptoms: z.array(z.record(z.unknown())).optional(),
});

export const GlucoseReviewOutputSchema = z.object({
  overview: z.string().min(1),
  keyPatterns: z.array(
    z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      evidence: z.array(z.string().min(1)),
      confidence: FiniteConfidenceSchema,
    }).strict()
  ),
  riskFlags: z.array(
    z.object({
      type: z.enum([
        "possible_hypoglycemia",
        "possible_hyperglycemia",
        "high_variability",
        "missing_context",
        "urgent_medical_attention",
      ]),
      severity: z.enum(["low", "medium", "high"]),
      description: z.string().min(1),
      evidence: z.array(z.string().min(1)),
    }).strict()
  ),
  possibleContributors: z.array(
    z.object({
      factor: z.string().min(1),
      explanation: z.string().min(1),
      confidence: FiniteConfidenceSchema,
      caveat: z.string().min(1),
    }).strict()
  ),
  missingContext: z.array(z.string().min(1)),
  questionsForDoctor: z.array(z.string().min(1)),
  suggestedObservations: z.array(z.string().min(1)),
  safetyNote: z.string().min(1),
}).strict();

export type GlucoseReviewInput = z.infer<typeof GlucoseReviewInputSchema>;
export type GlucoseReviewOutput = z.infer<typeof GlucoseReviewOutputSchema>;
