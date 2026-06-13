import {
  DoctorSummaryWorkflow,
  DocumentUnderstandingWorkflow,
  GlucoseReviewWorkflow,
  MockLLMProvider,
  RuleBasedSafetyGuard,
  WorkflowRunner,
  createLLMProviderFromEnv,
  type DoctorSummaryOutput,
  type DocumentUnderstandingOutput,
  type GlucoseReviewOutput,
  type LLMProvider,
} from "@medora/ai";
import {
  ConfirmationTransitions,
  ExtractionJobTransitions,
  assertTransition,
  type ConfirmationState,
  type ExtractionJobState,
} from "@medora/core";
import { PrismaIngestionService, prisma } from "@medora/db";
import { getCurrentPatient, parseJsonObject } from "./health-record";

export const sampleGlucoseTextNote = [
  "Date range: May 1-May 14",
  "Average glucose: 156 mg/dL",
  "Time in range: 68%",
  "Time above range: 28%",
  "Time below range: 4%",
  "Pattern: glucose often elevated after dinner and overnight.",
  "Medication label appears to mention Metformin 500mg twice daily.",
  "User reports feeling tired after dinner on several days.",
].join("\n");

export type ProcessInboxTextNoteInput = {
  patientId?: string;
  title?: string;
  text: string;
  locale?: "en" | "zh";
};

export type SingleUserMvpFlowResult = {
  patientId: string;
  fileObjectId: string;
  healthDocumentId: string;
  parsingJobId: string;
  extractionJobId: string;
  documentUploadedTimelineEventId: string;
  documentUnderstandingRunId: string;
  glucoseReviewRunId?: string;
  insightId?: string;
  doctorSummaryRunId: string;
  doctorSummaryId?: string;
};

export async function processInboxTextNote(
  input: ProcessInboxTextNoteInput
): Promise<SingleUserMvpFlowResult> {
  const patient = await resolveAuthorizedPatient(input.patientId);
  const text = input.text.trim();

  if (text.length < 10) {
    throw new Error("Text note is too short to process.");
  }

  const title = input.title?.trim() || "Glucose text note";
  const ingestion = new PrismaIngestionService({ db: prisma });
  const ingestionResult = await ingestion.createTextNote({
    patientId: patient.id,
    title,
    text,
  });

  const parsingJob = await prisma.parsingJob.findUniqueOrThrow({
    where: { id: ingestionResult.parsingJobId },
  });

  const llm = await createWorkflowProvider({
    patientId: patient.id,
    patientName: patient.displayName,
    text,
  });
  const runner = createWorkflowRunner(llm);
  const locale = normalizeLocale(input.locale ?? patient.locale);

  const documentRun = await runner.run(
    new DocumentUnderstandingWorkflow(),
    {
      patientId: patient.id,
      documentId: ingestionResult.healthDocumentId,
      fileId: ingestionResult.fileObjectId,
      extractedText: parsingJob.extractedText ?? text,
      locale,
    },
    { patientId: patient.id, locale }
  );

  await completeExtractionJobFromDocumentUnderstanding({
    extractionJobId: ingestionResult.extractionJobId,
    agentRunId: documentRun.agentRunId,
    output: documentRun.output,
  });

  let glucoseRunId: string | undefined;
  let insightId: string | undefined;

  if (isGlucoseRelated(documentRun.output)) {
    const glucoseRun = await runner.run(
      new GlucoseReviewWorkflow(),
      {
        patientId: patient.id,
        dateRange: resolveDateRange(documentRun.output.dateRange),
        sourceDocumentIds: [ingestionResult.healthDocumentId],
      },
      { patientId: patient.id, locale }
    );

    glucoseRunId = glucoseRun.agentRunId;
    insightId = glucoseRun.persistedOutputId;
  }

  const doctorSummaryRun = await runDoctorSummaryWorkflow({
    patientId: patient.id,
    runner,
    dateRange: resolveDateRange(documentRun.output.dateRange),
    locale,
  });

  return {
    patientId: patient.id,
    fileObjectId: ingestionResult.fileObjectId,
    healthDocumentId: ingestionResult.healthDocumentId,
    parsingJobId: ingestionResult.parsingJobId,
    extractionJobId: ingestionResult.extractionJobId,
    documentUploadedTimelineEventId: ingestionResult.timelineEventId,
    documentUnderstandingRunId: documentRun.agentRunId,
    glucoseReviewRunId: glucoseRunId,
    insightId,
    doctorSummaryRunId: doctorSummaryRun.agentRunId,
    doctorSummaryId: doctorSummaryRun.persistedOutputId,
  };
}

export async function generateOrRefreshDoctorSummary(input?: {
  patientId?: string;
  locale?: "en" | "zh";
}) {
  const patient = await resolveAuthorizedPatient(input?.patientId);
  const llm = await createWorkflowProvider({
    patientId: patient.id,
    patientName: patient.displayName,
    text: "",
  });
  const runner = createWorkflowRunner(llm);

  return runDoctorSummaryWorkflow({
    patientId: patient.id,
    runner,
    dateRange: await resolveStoredRecordDateRange(patient.id),
    locale: normalizeLocale(input?.locale ?? patient.locale),
  });
}

export async function confirmExtractedFact(factId: string) {
  return reviewExtractedFact({
    factId,
    nextStatus: "user_confirmed",
    actionLabel: "confirmed",
  });
}

export async function rejectExtractedFact(factId: string) {
  return reviewExtractedFact({
    factId,
    nextStatus: "user_rejected",
    actionLabel: "rejected",
  });
}

export async function correctExtractedFact(input: {
  factId: string;
  correctedText: string;
}) {
  const correctedText = input.correctedText.trim();

  if (!correctedText) {
    throw new Error("Correction text is required.");
  }

  return reviewExtractedFact({
    factId: input.factId,
    nextStatus: "user_corrected",
    actionLabel: "corrected",
    correctedText,
  });
}

async function reviewExtractedFact(input: {
  factId: string;
  nextStatus: "user_confirmed" | "user_corrected" | "user_rejected";
  actionLabel: "confirmed" | "corrected" | "rejected";
  correctedText?: string;
}) {
  const currentPatient = await getCurrentPatientOrThrow();
  const fact = await prisma.extractedFact.findFirst({
    where: {
      id: input.factId,
      patientId: currentPatient.id,
    },
    include: { patient: true },
  });

  if (!fact || fact.patient.userId !== currentPatient.userId) {
    throw new Error("Extracted fact was not found for the current alpha user.");
  }
  const reviewedAt = new Date();
  const normalizedValue = input.correctedText
    ? JSON.stringify({
        correctedText: input.correctedText,
        original: parseJsonObject(fact.normalizedValueJson),
      })
    : fact.normalizedValueJson;

  assertConfirmationPath(
    fact.confirmationStatus as ConfirmationState,
    input.nextStatus
  );

  const updatedFact = await prisma.extractedFact.update({
    where: { id: fact.id },
    data: {
      rawText: input.correctedText ?? fact.rawText,
      normalizedValueJson: normalizedValue,
      confirmationStatus: input.nextStatus,
      reviewedAt,
      reviewedByUserId: currentPatient.userId,
    },
  });

  await updateSourceRecordConfirmation({
    factType: fact.factType,
    patientId: fact.patientId,
    documentId: fact.documentId,
    agentRunId: fact.agentRunId,
    originalValue: parseJsonObject(fact.normalizedValueJson),
    correctedText: input.correctedText,
    confirmationStatus: input.nextStatus,
  });

  await prisma.timelineEvent.create({
    data: {
      patientId: fact.patientId,
      eventType: confirmationEventType(fact.factType, input.actionLabel),
      title: `${humanizeFactType(fact.factType)} ${input.actionLabel}`,
      description:
        input.correctedText ??
        fact.rawText ??
        `Extracted ${fact.factType} was ${input.actionLabel}.`,
      occurredAt: reviewedAt,
      state: "confirmed",
      sourceType: fact.documentId ? "health_document" : "timeline_event",
      sourceId: fact.documentId ?? fact.id,
      metadataJson: JSON.stringify({
        extractedFactId: fact.id,
        action: input.actionLabel,
        confirmationStatus: input.nextStatus,
      }),
    },
  });

  return updatedFact;
}

function createWorkflowRunner(llm: LLMProvider): WorkflowRunner {
  return new WorkflowRunner({
    db: prisma,
    llm,
    safety: new RuleBasedSafetyGuard(),
  });
}

async function createWorkflowProvider(input: {
  patientId: string;
  patientName: string;
  text: string;
}): Promise<LLMProvider> {
  const providerName = (
    process.env.MEDORA_LLM_PROVIDER ??
    process.env.LLM_PROVIDER ??
    "mock"
  ).toLowerCase();

  if (providerName !== "mock") {
    return createLLMProviderFromEnv();
  }

  const documentOutput = buildDocumentUnderstandingOutput(input.text);

  return createLLMProviderFromEnv({
    mock: {
      structuredResponses: {
        DocumentUnderstandingOutput: documentOutput,
        GlucoseReviewOutput: () =>
          buildGlucoseReviewOutput({
            patientId: input.patientId,
            documentOutput,
          }),
        DoctorSummaryOutput: () =>
          buildDoctorSummaryOutput({
            patientId: input.patientId,
            patientName: input.patientName,
            documentOutput,
          }),
      },
    },
  });
}

function buildDocumentUnderstandingOutput(text: string): DocumentUnderstandingOutput {
  const dateRange = extractDateRange(text);
  const averageGlucose = extractNumber(text, /average glucose:\s*(\d+(?:\.\d+)?)/i);
  const timeInRange = extractNumber(text, /time in range:\s*(\d+(?:\.\d+)?)/i);
  const timeAboveRange = extractNumber(text, /time above range:\s*(\d+(?:\.\d+)?)/i);
  const timeBelowRange = extractNumber(text, /time below range:\s*(\d+(?:\.\d+)?)/i);
  const hasMetformin = /metformin/i.test(text);
  const hasTiredSymptom = /tired|fatigue/i.test(text);
  const metrics: DocumentUnderstandingOutput["extractedMetrics"] = [
    averageGlucose
      ? {
          metricType: "average_glucose",
          value: averageGlucose,
          unit: "mg/dL",
          confidence: 0.96,
        }
      : undefined,
    timeInRange
      ? {
          metricType: "time_in_range",
          value: timeInRange,
          unit: "%",
          confidence: 0.95,
        }
      : undefined,
    timeAboveRange
      ? {
          metricType: "time_above_range",
          value: timeAboveRange,
          unit: "%",
          confidence: 0.94,
        }
      : undefined,
    timeBelowRange
      ? {
          metricType: "time_below_range",
          value: timeBelowRange,
          unit: "%",
          confidence: 0.94,
        }
      : undefined,
  ].filter(
    (metric): metric is DocumentUnderstandingOutput["extractedMetrics"][number] =>
      metric !== undefined
  );

  const timelineEvents: DocumentUnderstandingOutput["timelineEvents"] = [
    {
      eventType: "document_processed",
      title: "Glucose text note processed",
      description: "Structured glucose-related facts were extracted from the text note.",
      occurredAt: dateRange.end,
      confidence: 0.94,
    },
    ...metrics.map(
      (metric): DocumentUnderstandingOutput["timelineEvents"][number] => ({
        eventType: "metric_recorded",
        title: `${humanizeFactType(metric.metricType)} recorded`,
        description: `${humanizeFactType(metric.metricType)} was extracted as ${metric.value} ${metric.unit}.`,
        occurredAt: dateRange.end,
        confidence: metric.confidence,
      })
    ),
  ];

  if (hasMetformin) {
    timelineEvents.push({
      eventType: "medication_detected",
      title: "Medication detected",
      description: "Metformin was detected from the text note and needs confirmation.",
      occurredAt: dateRange.end,
      confidence: 0.78,
    });
  }

  if (hasTiredSymptom) {
    timelineEvents.push({
      eventType: "symptom_logged",
      title: "Tiredness after dinner noted",
      description: "The text note mentioned tiredness after dinner on several days.",
      occurredAt: dateRange.end,
      confidence: 0.72,
    });
  }

  return {
    documentType: metrics.length > 0 ? "cgm_report" : "symptom_note",
    title: `Glucose text note ${formatRangeLabel(dateRange)}`,
    summary:
      "Text note with glucose metrics, evening/overnight pattern context, and reviewable medication or symptom facts.",
    detectedLanguage: "en",
    dateRange,
    extractedMetrics: metrics,
    extractedMedications: hasMetformin
      ? [
          {
            name: "Metformin",
            dose: "500mg",
            frequency: "twice daily",
            confidence: 0.78,
            confirmationStatus: "ai_extracted",
          },
        ]
      : [],
    extractedSymptoms: hasTiredSymptom
      ? [
          {
            name: "Tired after dinner",
            severity: "low",
            confidence: 0.72,
            confirmationStatus: "ai_extracted",
          },
        ]
      : [],
    extractedConditions: [],
    timelineEvents,
    confidence: metrics.length > 0 ? 0.94 : 0.72,
  };
}

async function buildGlucoseReviewOutput(input: {
  patientId: string;
  documentOutput: DocumentUnderstandingOutput;
}): Promise<GlucoseReviewOutput> {
  const metrics = await prisma.healthMetric.findMany({
    where: { patientId: input.patientId },
    orderBy: { createdAt: "desc" },
    take: 12,
  });
  const averageGlucose =
    metrics.find((metric) => metric.metricType === "average_glucose")?.value ??
    input.documentOutput.extractedMetrics.find(
      (metric) => metric.metricType === "average_glucose"
    )?.value;
  const timeAbove =
    metrics.find((metric) => metric.metricType === "time_above_range")?.value ??
    input.documentOutput.extractedMetrics.find(
      (metric) => metric.metricType === "time_above_range"
    )?.value;

  return {
    overview: `The submitted glucose note shows average glucose${averageGlucose ? ` of ${averageGlucose} mg/dL` : ""}${timeAbove ? ` and time above range of ${timeAbove}%` : ""}. Evening and overnight elevations appear in the available text, but meal, exercise, and medication timing context is incomplete.`,
    keyPatterns: [
      {
        title: "Evening and overnight elevations appear in this note",
        description:
          "The text note reports glucose often elevated after dinner and overnight during the available date range.",
        evidence: [
          `Source note ${formatRangeLabel(resolveDateRange(input.documentOutput.dateRange))}: ${input.documentOutput.summary}`,
        ],
        confidence: 0.82,
      },
    ],
    riskFlags: [
      {
        type: "missing_context",
        severity: "medium",
        description:
          "Meal, exercise, and medication timing context is missing, so interpretation should stay cautious.",
        evidence: ["The note does not include meal timing, exercise timing, or medication timing records."],
      },
    ],
    possibleContributors: [
      {
        factor: "Meal timing or content",
        explanation:
          "Meal timing or content can be one possible factor for some people, but this system cannot determine the cause from the current note.",
        confidence: 0.42,
        caveat: "Discuss recurring patterns with a clinician if they continue or worsen.",
      },
    ],
    missingContext: [
      "Dinner timing and general meal context",
      "Medication timing",
      "Exercise timing",
    ],
    questionsForDoctor: [
      "Is the evening and overnight pattern worth reviewing at my next visit?",
      "What context would be most useful to track before the appointment?",
    ],
    suggestedObservations: [
      "Record dinner timing and general meal context for several days.",
      "Bring the glucose note or report to the next appointment.",
    ],
    safetyNote:
      "This review is based only on the available data and is not a diagnosis or treatment recommendation. Do not change medication or insulin dosing without consulting your clinician.",
  };
}

async function buildDoctorSummaryOutput(input: {
  patientId: string;
  patientName: string;
  documentOutput?: DocumentUnderstandingOutput;
}): Promise<DoctorSummaryOutput> {
  const [documents, metrics, medications, symptoms, insights] = await Promise.all([
    prisma.healthDocument.findMany({
      where: { patientId: input.patientId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.healthMetric.findMany({
      where: { patientId: input.patientId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.medication.findMany({
      where: { patientId: input.patientId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.symptomEntry.findMany({
      where: { patientId: input.patientId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.insight.findMany({
      where: { patientId: input.patientId, safetyStatus: { in: ["allowed", "rewritten"] } },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);
  const keyDataPoints = metrics.map(
    (metric) => `${humanizeFactType(metric.metricType)}: ${formatNumber(metric.value)} ${metric.unit}`
  );
  const currentMedications = medications.map((medication) =>
    [
      medication.name,
      medication.dose,
      medication.frequency,
      medication.confirmationStatus === "ai_extracted" ? "AI-extracted, unconfirmed" : undefined,
    ]
      .filter(Boolean)
      .join(", ")
  );
  const symptomsAndConcerns = symptoms.map((symptom) =>
    [symptom.name, symptom.confirmationStatus === "ai_extracted" ? "AI-extracted" : undefined]
      .filter(Boolean)
      .join(", ")
  );

  return {
    oneLineReasonForVisit:
      "Review recent glucose note showing evening and overnight glucose elevations.",
    patientContext: `${input.patientName} is maintaining a personal health record focused on glucose stability and visit preparation.`,
    recentChanges: [
      documents[0]?.title
        ? `Uploaded or processed ${documents[0].title}.`
        : "Uploaded or processed a glucose-related text note.",
      insights[0]?.title
        ? `Generated safety-reviewed insight: ${insights[0].title}.`
        : "Generated a cautious glucose review from available records.",
    ],
    keyDataPoints,
    currentMedications,
    symptomsAndConcerns,
    questionsForDoctor: [
      "What context should be tracked for the evening and overnight glucose pattern?",
      "Should the uploaded glucose note be reviewed alongside medication and meal timing?",
    ],
    attachmentsToBring: documents.map((document) => document.title ?? "Health document"),
    conciseSummaryForDoctor:
      "The patient submitted a glucose-related note with average glucose, time-in-range metrics, and a reported evening/overnight elevation pattern. Meal, exercise, and medication timing context is incomplete, and AI-extracted medication or symptom facts should be reviewed for accuracy.",
    safetyNote:
      "This summary is intended to help communicate with a clinician. Please review it for accuracy before sharing.",
  };
}

async function runDoctorSummaryWorkflow(input: {
  patientId: string;
  runner: WorkflowRunner;
  dateRange: { start: string; end: string };
  locale: "en" | "zh";
}) {
  return input.runner.run(
    new DoctorSummaryWorkflow(),
    {
      patientId: input.patientId,
      dateRange: input.dateRange,
      purpose: "Single-user MVP glucose note review",
      specialty: "endocrinology",
    },
    { patientId: input.patientId, locale: input.locale }
  );
}

async function completeExtractionJobFromDocumentUnderstanding(input: {
  extractionJobId: string;
  agentRunId: string;
  output: DocumentUnderstandingOutput;
}) {
  const needsUserConfirmation =
    input.output.extractedMedications.length > 0 ||
    input.output.extractedConditions.length > 0 ||
    input.output.extractedSymptoms.length > 0;
  const finalState: ExtractionJobState = needsUserConfirmation
    ? "needs_user_confirmation"
    : "completed";
  const path: ExtractionJobState[] = [
    "classifying",
    "classified",
    "extracting_entities",
    "normalizing",
    "deduplicating",
    "validating",
    ...(needsUserConfirmation
      ? (["completed_with_warnings", "needs_user_confirmation"] as const)
      : (["completed"] as const)),
  ];
  const job = await prisma.extractionJob.findUniqueOrThrow({
    where: { id: input.extractionJobId },
  });
  let current = job.state as ExtractionJobState;

  for (const next of path) {
    assertTransition(ExtractionJobTransitions, current, next);
    current = next;
  }

  await prisma.extractionJob.update({
    where: { id: input.extractionJobId },
    data: {
      state: finalState,
      documentType: input.output.documentType,
      metadataJson: JSON.stringify({
        agentRunId: input.agentRunId,
        extractedMetricCount: input.output.extractedMetrics.length,
        extractedMedicationCount: input.output.extractedMedications.length,
        extractedSymptomCount: input.output.extractedSymptoms.length,
        extractedConditionCount: input.output.extractedConditions.length,
      }),
      warningsJson: needsUserConfirmation
        ? JSON.stringify(["Some extracted health facts need user confirmation."])
        : undefined,
      startedAt: job.createdAt,
      completedAt: new Date(),
    },
  });
}

async function updateSourceRecordConfirmation(input: {
  factType: string;
  patientId: string;
  documentId: string | null;
  agentRunId: string | null;
  originalValue: Record<string, unknown>;
  correctedText?: string;
  confirmationStatus: ConfirmationState;
}) {
  const sourceFilter = {
    patientId: input.patientId,
    sourceDocumentId: input.documentId ?? undefined,
    sourceAgentRunId: input.agentRunId ?? undefined,
  };

  if (input.factType === "medication") {
    await prisma.medication.updateMany({
      where: {
        ...sourceFilter,
        name: typeof input.originalValue.name === "string" ? input.originalValue.name : undefined,
      },
      data: {
        name: input.correctedText ?? undefined,
        normalizedName: input.correctedText?.toLowerCase(),
        confirmationStatus: input.confirmationStatus,
      },
    });
  }

  if (input.factType === "condition") {
    await prisma.condition.updateMany({
      where: {
        ...sourceFilter,
        name: typeof input.originalValue.name === "string" ? input.originalValue.name : undefined,
      },
      data: {
        name: input.correctedText ?? undefined,
        normalizedName: input.correctedText?.toLowerCase(),
        confirmationStatus: input.confirmationStatus,
      },
    });
  }

  if (input.factType === "symptom") {
    await prisma.symptomEntry.updateMany({
      where: {
        ...sourceFilter,
        name: typeof input.originalValue.name === "string" ? input.originalValue.name : undefined,
      },
      data: {
        name: input.correctedText ?? undefined,
        confirmationStatus: input.confirmationStatus,
      },
    });
  }

  if (input.factType === "metric") {
    await prisma.healthMetric.updateMany({
      where: {
        ...sourceFilter,
        metricType:
          typeof input.originalValue.metricType === "string"
            ? input.originalValue.metricType
            : undefined,
      },
      data: {
        value: parseFirstNumber(input.correctedText),
        confirmationStatus: input.confirmationStatus,
      },
    });
  }
}

function assertConfirmationPath(from: ConfirmationState, to: ConfirmationState): void {
  if (from === to) {
    return;
  }

  if (from === "ai_extracted" && to.startsWith("user_")) {
    assertTransition(ConfirmationTransitions, from, "needs_user_confirmation");
    assertTransition(ConfirmationTransitions, "needs_user_confirmation", to);
    return;
  }

  assertTransition(ConfirmationTransitions, from, to);
}

function isGlucoseRelated(output: DocumentUnderstandingOutput): boolean {
  return (
    ["cgm_report", "glucose_log", "lab_report"].includes(output.documentType) ||
    output.extractedMetrics.some((metric) =>
      ["glucose", "average_glucose", "time_in_range", "time_above_range", "time_below_range"].includes(
        metric.metricType
      )
    )
  );
}

function resolveDateRange(dateRange?: { start?: string; end?: string }): {
  start: string;
  end: string;
} {
  const end = dateRange?.end ?? new Date().toISOString().slice(0, 10);
  const start =
    dateRange?.start ??
    new Date(Date.parse(end) - 13 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

  return { start, end };
}

async function resolveStoredRecordDateRange(patientId: string): Promise<{
  start: string;
  end: string;
}> {
  const document = await prisma.healthDocument.findFirst({
    where: { patientId },
    orderBy: { createdAt: "desc" },
  });

  return resolveDateRange({
    start: document?.dateRangeStart?.toISOString().slice(0, 10),
    end: document?.dateRangeEnd?.toISOString().slice(0, 10),
  });
}

async function getCurrentPatientOrThrow() {
  const patient = await getCurrentPatient();

  if (!patient) {
    throw new Error("No patient profile is available for the single-user MVP flow.");
  }

  return patient;
}

async function resolveAuthorizedPatient(patientId?: string) {
  const currentPatient = await getCurrentPatientOrThrow();

  if (!patientId || patientId === currentPatient.id) {
    return currentPatient;
  }

  const patient = await prisma.patientProfile.findFirst({
    where: {
      id: patientId,
      userId: currentPatient.userId,
      archivedAt: null,
      state: { not: "archived" },
    },
  });

  if (!patient) {
    throw new Error("Patient profile was not found for the current alpha user.");
  }

  return patient;
}

function extractDateRange(text: string): { start: string; end: string } {
  const year = new Date().getFullYear();
  const match = text.match(/date range:\s*([a-z]+)\s+(\d{1,2})\s*[-–]\s*(?:[a-z]+\s+)?(\d{1,2})/i);

  if (!match) {
    return resolveDateRange();
  }

  const month = monthIndex(match[1]);
  const startDay = Number(match[2]);
  const endDay = Number(match[3]);

  if (month === undefined || Number.isNaN(startDay) || Number.isNaN(endDay)) {
    return resolveDateRange();
  }

  return {
    start: toIsoDate(year, month, startDay),
    end: toIsoDate(year, month, endDay),
  };
}

function monthIndex(month: string): number | undefined {
  const normalized = month.toLowerCase().slice(0, 3);
  const months = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ];
  const index = months.indexOf(normalized);

  return index >= 0 ? index : undefined;
}

function toIsoDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

function extractNumber(text: string, pattern: RegExp): number | undefined {
  const match = text.match(pattern);

  return match ? Number(match[1]) : undefined;
}

function parseFirstNumber(value?: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const match = value.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : undefined;
}

function formatRangeLabel(dateRange: { start?: string; end?: string }): string {
  return [dateRange.start, dateRange.end].filter(Boolean).join(" to ");
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function humanizeFactType(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

function confirmationEventType(factType: string, action: string): string {
  if (action !== "confirmed") {
    return "user_correction";
  }

  if (factType === "medication") {
    return "medication_confirmed";
  }

  if (factType === "condition") {
    return "condition_confirmed";
  }

  return "user_correction";
}

function normalizeLocale(value?: string | null): "en" | "zh" {
  return value === "zh" ? "zh" : "en";
}
