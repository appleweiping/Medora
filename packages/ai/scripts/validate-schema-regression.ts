import {
  DoctorSummaryOutputSchema,
  DocumentUnderstandingOutputSchema,
  GlucoseReviewInputSchema,
  SafetyReviewWorkflowInputSchema,
} from "../index.js";

function main() {
  assert(
    !GlucoseReviewInputSchema.safeParse({
      patientId: "patient-1",
      dateRange: { start: "2026-05-01", end: "2026-05-14" },
      sourceDocumentIds: [],
    }).success,
    "GlucoseReviewInput should reject empty sourceDocumentIds."
  );

  assert(
    GlucoseReviewInputSchema.safeParse({
      patientId: "patient-1",
      dateRange: { start: "2026-05-01", end: "2026-05-14" },
      sourceDocumentIds: ["document-1"],
    }).success,
    "GlucoseReviewInput should accept at least one source document."
  );

  const documentOutput = {
    documentType: "prescription",
    title: "Medication label",
    summary: "Medication label text was extracted for user review.",
    detectedLanguage: "en",
    extractedMetrics: [],
    extractedMedications: [
      {
        name: "Metformin",
        dose: "500mg",
        frequency: "twice daily",
        confidence: 0.8,
        confirmationStatus: "user_confirmed",
      },
    ],
    extractedSymptoms: [],
    extractedConditions: [],
    timelineEvents: [],
    confidence: 0.8,
  };
  assert(
    !DocumentUnderstandingOutputSchema.safeParse(documentOutput).success,
    "DocumentUnderstandingOutput should reject pre-confirmed AI medication facts."
  );

  const doctorSummary = {
    oneLineReasonForVisit: "Review glucose records.",
    patientContext: "Adult patient preparing for a clinician visit.",
    recentChanges: [],
    keyDataPoints: ["Average glucose: 156 mg/dL."],
    currentMedications: [],
    symptomsAndConcerns: [],
    questionsForDoctor: ["What context should I track?"],
    attachmentsToBring: ["CGM report"],
    conciseSummaryForDoctor: "Patient is preparing a glucose-focused visit summary.",
  };
  assert(
    !DoctorSummaryOutputSchema.safeParse(doctorSummary).success,
    "DoctorSummaryOutput should require a safety note."
  );

  assert(
    !SafetyReviewWorkflowInputSchema.safeParse({
      patientId: "patient-1",
      workflowName: "SafetyReviewWorkflowValidation",
      reviewedOutputType: "insight",
      outputText: "",
    }).success,
    "SafetyReviewWorkflowInput should reject empty output text."
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        checked: [
          "glucose review requires source document provenance",
          "AI medication extraction cannot arrive pre-confirmed",
          "doctor summary requires safety note",
          "safety review requires non-empty output text",
        ],
      },
      null,
      2
    )
  );
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

main();
