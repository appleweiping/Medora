import { z } from "zod";

export const DoctorSummaryInputSchema = z.object({
  patientId: z.string().min(1),
  dateRange: z.object({
    start: z.string().min(1),
    end: z.string().min(1),
  }),
  purpose: z.string().optional(),
  specialty: z
    .enum(["endocrinology", "cardiology", "primary_care", "general", "unknown"])
    .optional(),
});

export const DoctorSummaryOutputSchema = z.object({
  oneLineReasonForVisit: z.string().min(1),
  patientContext: z.string().min(1),
  recentChanges: z.array(z.string().min(1)),
  keyDataPoints: z.array(z.string().min(1)),
  currentMedications: z.array(z.string().min(1)),
  symptomsAndConcerns: z.array(z.string().min(1)),
  questionsForDoctor: z.array(z.string().min(1)),
  attachmentsToBring: z.array(z.string().min(1)),
  conciseSummaryForDoctor: z.string().min(1),
  safetyNote: z.string().min(1),
}).strict();

export type DoctorSummaryInput = z.infer<typeof DoctorSummaryInputSchema>;
export type DoctorSummaryOutput = z.infer<typeof DoctorSummaryOutputSchema>;
