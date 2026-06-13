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

  const validDocumentOutput = buildDocumentUnderstandingOutput();
  assert(
    DocumentUnderstandingOutputSchema.safeParse(validDocumentOutput).success,
    "DocumentUnderstandingOutput should accept a valid lowercase glucose metric."
  );
  assert(
    !DocumentUnderstandingOutputSchema.safeParse(
      buildDocumentUnderstandingOutput({
        extractedMetrics: [
          {
            metricType: "glucose",
            value: Infinity,
            unit: "mg/dL",
            measuredAt: "2026-05-14T12:00:00.000Z",
            confidence: 0.9,
          },
        ],
      })
    ).success,
    "DocumentUnderstandingOutput should reject non-finite glucose values."
  );
  assert(
    !DocumentUnderstandingOutputSchema.safeParse(
      buildDocumentUnderstandingOutput({
        extractedMetrics: [
          {
            metricType: "glucose",
            value: 99999,
            unit: "mg/dL",
            measuredAt: "2026-05-14T12:00:00.000Z",
            confidence: 0.9,
          },
        ],
      })
    ).success,
    "DocumentUnderstandingOutput should reject out-of-range mg/dL glucose values."
  );
  assert(
    !DocumentUnderstandingOutputSchema.safeParse(
      buildDocumentUnderstandingOutput({
        extractedMetrics: [
          {
            metricType: "Glucose",
            value: 100,
            unit: "mg/dL",
            measuredAt: "2026-05-14T12:00:00.000Z",
            confidence: 0.9,
          },
        ],
      })
    ).success,
    "DocumentUnderstandingOutput should reject unknown or mis-cased metricType values."
  );
  assert(
    !DocumentUnderstandingOutputSchema.safeParse({
      ...validDocumentOutput,
      hallucinatedProviderKey: true,
    }).success,
    "DocumentUnderstandingOutput should reject unknown top-level output keys."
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
          "model-produced glucose values must be finite and plausibly bounded",
          "model-produced metric types are closed enums",
          "structured output schemas reject unknown keys",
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

function buildDocumentUnderstandingOutput(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    documentType: "glucose_log",
    title: "Manual glucose note",
    summary: "A point glucose reading was extracted for user review.",
    detectedLanguage: "en",
    extractedMetrics: [
      {
        metricType: "glucose",
        value: 104,
        unit: "mg/dL",
        measuredAt: "2026-05-14T12:00:00.000Z",
        confidence: 0.9,
      },
    ],
    extractedMedications: [],
    extractedSymptoms: [],
    extractedConditions: [],
    timelineEvents: [
      {
        eventType: "metric_recorded",
        title: "Glucose reading recorded",
        occurredAt: "2026-05-14T12:00:00.000Z",
        confidence: 0.9,
      },
    ],
    confidence: 0.9,
    ...overrides,
  };
}

main();
