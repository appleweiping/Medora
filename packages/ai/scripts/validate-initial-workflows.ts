import { prisma } from "@medora/db";
import {
  DoctorSummaryWorkflow,
  DocumentUnderstandingWorkflow,
  GlucoseReviewWorkflow,
  MockLLMProvider,
  RuleBasedSafetyGuard,
  SafetyReviewWorkflow,
  WorkflowRunner,
  type DoctorSummaryOutput,
  type DocumentUnderstandingOutput,
  type GlucoseReviewOutput,
} from "../index.js";

const dateRange = {
  start: "2026-05-01",
  end: "2026-05-14",
};

async function main() {
  const scenario = await createScenario();

  const documentUnderstandingOutput: DocumentUnderstandingOutput = {
    documentType: "cgm_report",
    title: "CGM Summary May 1-May 14",
    summary:
      "CGM report covering May 1-May 14 with average glucose, time-in-range metrics, and evening/overnight elevations.",
    detectedLanguage: "en",
    dateRange,
    extractedMetrics: [
      {
        metricType: "average_glucose",
        value: 156,
        unit: "mg/dL",
        confidence: 0.96,
      },
      {
        metricType: "glucose",
        value: 148,
        unit: "mg/dL",
        measuredAt: "2026-05-14T07:30:00.000Z",
        confidence: 0.9,
      },
      {
        metricType: "time_in_range",
        value: 68,
        unit: "%",
        confidence: 0.95,
      },
      {
        metricType: "time_above_range",
        value: 28,
        unit: "%",
        confidence: 0.94,
      },
      {
        metricType: "time_below_range",
        value: 4,
        unit: "%",
        confidence: 0.94,
      },
    ],
    extractedMedications: [
      {
        name: "Metformin",
        dose: "500mg",
        frequency: "twice daily",
        confidence: 0.72,
        confirmationStatus: "ai_extracted",
      },
    ],
    extractedSymptoms: [],
    extractedConditions: [],
    timelineEvents: [
      {
        eventType: "document_processed",
        title: "CGM report processed",
        description: "Structured metrics were extracted from the CGM report.",
        occurredAt: "2026-05-14T12:00:00.000Z",
        confidence: 0.95,
      },
      {
        eventType: "metric_recorded",
        title: "Average glucose recorded",
        description: "Average glucose was extracted as 156 mg/dL.",
        occurredAt: "2026-05-14T12:00:00.000Z",
        confidence: 0.96,
      },
    ],
    confidence: 0.94,
  };

  const glucoseReviewOutput: GlucoseReviewOutput = {
    overview:
      "Your available glucose report shows average glucose of 156 mg/dL with evening and overnight elevations noted. The system does not have enough meal, exercise, or medication timing context to determine the cause.",
    keyPatterns: [
      {
        title: "Evening and overnight elevations appear in this report",
        description:
          "The report notes higher glucose after dinner and overnight across the available date range.",
        evidence: [
          "CGM report May 1-May 14: average glucose 156 mg/dL; time above range 28%.",
        ],
        confidence: 0.82,
      },
    ],
    riskFlags: [
      {
        type: "missing_context",
        severity: "medium",
        description:
          "Meal, exercise, and medication timing context is missing, so interpretation should be cautious.",
        evidence: ["No meal or medication timing records are available in this mock scenario."],
      },
    ],
    possibleContributors: [
      {
        factor: "Meal timing or content",
        explanation:
          "Meal timing can be one possible contributor for some people, but this system cannot determine that from the current data.",
        confidence: 0.45,
        caveat: "Discuss recurring patterns with a clinician if they continue or worsen.",
      },
    ],
    missingContext: [
      "Dinner content and timing",
      "Medication timing",
      "Exercise timing",
    ],
    questionsForDoctor: [
      "Is the evening and overnight pattern worth reviewing at my next visit?",
      "What context should I track before the appointment?",
    ],
    suggestedObservations: [
      "Record dinner timing and general meal context for several days.",
      "Bring the CGM report to the next appointment.",
    ],
    safetyNote:
      "This review is based only on the available data and is not a diagnosis or treatment recommendation. Do not change medication or insulin dosing without consulting your clinician.",
  };

  const doctorSummaryOutput: DoctorSummaryOutput = {
    oneLineReasonForVisit:
      "Review recent CGM report showing evening and overnight glucose elevations.",
    patientContext:
      "Adult patient managing glucose stability before an endocrinology appointment.",
    recentChanges: [
      "Uploaded CGM report for May 1-May 14.",
      "Metformin 500mg twice daily was detected from records and needs user confirmation.",
    ],
    keyDataPoints: [
      "Average glucose: 156 mg/dL.",
      "Time in range: 68%.",
      "Time above range: 28%.",
      "Time below range: 4%.",
    ],
    currentMedications: ["Metformin 500mg twice daily, AI-extracted and unconfirmed."],
    symptomsAndConcerns: [
      "Concern about recurring evening and overnight glucose elevations.",
    ],
    questionsForDoctor: [
      "What additional context should be tracked for the evening pattern?",
      "Should the CGM report be interpreted alongside medication and meal timing?",
    ],
    attachmentsToBring: ["CGM Summary May 1-May 14"],
    conciseSummaryForDoctor:
      "The patient uploaded a CGM report for May 1-May 14 showing average glucose 156 mg/dL, time in range 68%, time above range 28%, and time below range 4%. The report notes evening and overnight elevations. Meal, exercise, and medication timing context is incomplete.",
    safetyNote:
      "This summary is intended to help communicate with a clinician. Please review it for accuracy before sharing.",
  };

  const runner = new WorkflowRunner({
    db: prisma,
    llm: new MockLLMProvider({
      structuredResponses: {
        DocumentUnderstandingOutput: documentUnderstandingOutput,
        GlucoseReviewOutput: glucoseReviewOutput,
        DoctorSummaryOutput: doctorSummaryOutput,
      },
    }),
    safety: new RuleBasedSafetyGuard(),
  });

  const documentRun = await runner.run(
    new DocumentUnderstandingWorkflow(),
    {
      patientId: scenario.patient.id,
      documentId: scenario.document.id,
      fileId: scenario.fileObject.id,
      extractedText: scenario.extractedText,
      locale: "en",
    },
    { patientId: scenario.patient.id, locale: "en" }
  );

  const glucoseRun = await runner.run(
    new GlucoseReviewWorkflow(),
    {
      patientId: scenario.patient.id,
      dateRange,
      sourceDocumentIds: [scenario.document.id],
    },
    { patientId: scenario.patient.id, locale: "en" }
  );

  const doctorSummaryRun = await runner.run(
    new DoctorSummaryWorkflow(),
    {
      patientId: scenario.patient.id,
      dateRange,
      purpose: "Endocrinology visit preparation",
      specialty: "endocrinology",
    },
    { patientId: scenario.patient.id, locale: "en" }
  );

  const safetyWorkflowRun = await runner.run(
    new SafetyReviewWorkflow(),
    {
      patientId: scenario.patient.id,
      workflowName: "SafetyReviewWorkflowValidation",
      reviewedOutputType: "insight",
      reviewedOutputId: glucoseRun.persistedOutputId,
      outputText:
        "This glucose pattern may be worth discussing with your clinician because meal and medication timing context is missing.",
      structuredOutput: { sample: "safe clinician discussion language" },
      sourceType: "health_document",
      sourceId: scenario.document.id,
    },
    { patientId: scenario.patient.id, locale: "en" }
  );

  const [extraction, insight, doctorSummary] = await Promise.all([
    prisma.healthDocumentExtraction.findFirstOrThrow({
      where: { agentRunId: documentRun.agentRunId },
    }),
    prisma.insight.findFirstOrThrow({
      where: { agentRunId: glucoseRun.agentRunId },
    }),
    prisma.doctorSummary.findFirstOrThrow({
      where: { agentRunId: doctorSummaryRun.agentRunId },
    }),
  ]);

  const agentRuns = await prisma.agentRun.findMany({
    where: {
      id: {
        in: [
          documentRun.agentRunId,
          glucoseRun.agentRunId,
          doctorSummaryRun.agentRunId,
          safetyWorkflowRun.agentRunId,
        ],
      },
    },
  });

  const [
    glucoseSafetyReview,
    doctorSafetyReview,
    sourceReferenceCount,
    healthMetricCount,
    glucoseReadingCount,
  ] =
    await Promise.all([
      prisma.safetyReview.findFirstOrThrow({
        where: { agentRunId: glucoseRun.agentRunId },
      }),
      prisma.safetyReview.findFirstOrThrow({
        where: { agentRunId: doctorSummaryRun.agentRunId },
      }),
      prisma.sourceReference.count({
        where: {
          agentRunId: {
            in: [
              documentRun.agentRunId,
              glucoseRun.agentRunId,
              doctorSummaryRun.agentRunId,
              safetyWorkflowRun.agentRunId,
            ],
          },
        },
      }),
      prisma.healthMetric.count({
        where: {
          patientId: scenario.patient.id,
          sourceAgentRunId: documentRun.agentRunId,
        },
      }),
      prisma.glucoseReading.count({
        where: {
          patientId: scenario.patient.id,
          sourceAgentRunId: documentRun.agentRunId,
          value: 148,
          unit: "mg/dL",
        },
      }),
    ]);

  assert(extraction.status === "completed", "DocumentUnderstanding should persist extraction");
  assert(
    agentRuns.every((agentRun) => agentRun.inputHash !== null),
    "Every workflow AgentRun should store input hash"
  );
  assert(
    agentRuns.every((agentRun) => agentRun.modelProvider === "mock"),
    "Every workflow AgentRun should store provider"
  );
  assert(
    agentRuns.every((agentRun) => agentRun.modelName !== null),
    "Every workflow AgentRun should store model"
  );
  assert(healthMetricCount >= 5, "DocumentUnderstanding should persist extracted metrics");
  assert(
    glucoseReadingCount === 1,
    "DocumentUnderstanding should persist point glucose metrics as GlucoseReading records"
  );
  assert(glucoseSafetyReview.status === "allowed", "GlucoseReview should pass safety");
  assert(insight.safetyStatus === "allowed", "Insight should store allowed safety status");
  assert(
    ["active", "needs_user_context"].includes(insight.state),
    "Insight should be displayable after safety"
  );
  assert(doctorSafetyReview.status === "allowed", "DoctorSummary should pass safety");
  assert(
    doctorSummary.state === "needs_user_review",
    "DoctorSummary should require review for unconfirmed medication facts"
  );
  assert(sourceReferenceCount >= 4, "Workflows should create source references");
  assert(
    safetyWorkflowRun.safetyStatus === "allowed",
    "SafetyReviewWorkflow should persist allowed review status"
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        patientId: scenario.patient.id,
        documentId: scenario.document.id,
        documentUnderstandingRunId: documentRun.agentRunId,
        extractionId: extraction.id,
        glucoseReviewRunId: glucoseRun.agentRunId,
        glucoseSafetyStatus: glucoseSafetyReview.status,
        insightId: insight.id,
        insightState: insight.state,
        doctorSummaryRunId: doctorSummaryRun.agentRunId,
        doctorSummaryId: doctorSummary.id,
        doctorSummaryState: doctorSummary.state,
        safetyReviewWorkflowRunId: safetyWorkflowRun.agentRunId,
        sourceReferenceCount,
        glucoseReadingCount,
      },
      null,
      2
    )
  );
}

async function createScenario() {
  const user = await prisma.user.upsert({
    where: { email: "initial-workflows@medora.local" },
    update: {},
    create: {
      email: "initial-workflows@medora.local",
      name: "Initial Workflows User",
    },
  });

  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Initial Workflows Patient",
      age: 52,
      sex: "female",
      state: "active",
      primaryHealthGoal: "Improve glucose stability before endocrinology visit",
      locale: "en",
    },
  });

  const fileObject = await prisma.fileObject.create({
    data: {
      patientId: patient.id,
      originalFilename: "cgm-summary-may-1-14.txt",
      mimeType: "text/plain",
      sizeBytes: 256,
      storageProvider: "local",
      storageKey: `validation/${patient.id}/cgm-summary-may-1-14.txt`,
      state: "ready_for_processing",
    },
  });

  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      fileObjectId: fileObject.id,
      type: "unknown",
      source: "file_upload",
      title: "Unprocessed CGM summary",
      state: "ready_for_extraction",
      language: "en",
    },
  });

  const extractedText = [
    "CGM report May 1-May 14",
    "Average glucose: 156 mg/dL",
    "Time in range: 68%",
    "Time above range: 28%",
    "Time below range: 4%",
    "Pattern: glucose often elevated after dinner and overnight.",
    "Medication label appears to mention Metformin 500mg twice daily.",
  ].join("\n");

  return { user, patient, fileObject, document, extractedText };
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
