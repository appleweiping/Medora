import { prisma } from "../../../../packages/db/client/index";

const demoEmail = "demo.patient@medora.local";

export type JsonRecord = Record<string, unknown>;

export type SourceReferenceView = {
  id: string;
  sourceType: string;
  sourceId: string;
  sourceLabel: string;
  quote?: string | null;
};

export async function getCurrentPatient() {
  const seededPatient = await prisma.patientProfile.findFirst({
    where: {
      user: {
        email: demoEmail,
      },
    },
    include: {
      user: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  if (seededPatient) {
    return seededPatient;
  }

  return prisma.patientProfile.findFirst({
    include: {
      user: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getProfilePageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const reviewableStatuses = ["ai_extracted", "low_confidence", "needs_user_confirmation"];
  const reviewedStatuses = [
    "user_confirmed",
    "user_corrected",
    "user_rejected",
    "clinician_confirmed",
  ];
  const [conditions, medications, symptoms, extractedFacts, reviewedFacts, metrics] = await Promise.all([
    prisma.condition.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.medication.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.symptomEntry.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.extractedFact.findMany({
      where: {
        patientId: patient.id,
        confirmationStatus: {
          in: reviewableStatuses,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.extractedFact.findMany({
      where: {
        patientId: patient.id,
        confirmationStatus: {
          in: reviewedStatuses,
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
    prisma.healthMetric.findMany({
      where: { patientId: patient.id },
      orderBy: [{ dateRangeEnd: "desc" }, { createdAt: "desc" }],
      take: 8,
    }),
  ]);

  return {
    patient,
    conditions,
    medications,
    symptoms,
    extractedFacts,
    reviewedFacts,
    metrics,
  };
}

export async function getInboxPageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const documents = await prisma.healthDocument.findMany({
    where: { patientId: patient.id },
    include: {
      fileObject: true,
      parsingJobs: {
        orderBy: { createdAt: "desc" },
      },
      extractionJobs: {
        orderBy: { createdAt: "desc" },
      },
      extractions: {
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    patient,
    documents,
  };
}

export async function getTimelinePageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const [timelineEvents, metrics, insights, summaries] = await Promise.all([
    prisma.timelineEvent.findMany({
      where: { patientId: patient.id },
      orderBy: { occurredAt: "desc" },
    }),
    prisma.healthMetric.findMany({
      where: { patientId: patient.id },
      orderBy: [{ dateRangeEnd: "desc" }, { createdAt: "desc" }],
      take: 16,
    }),
    prisma.insight.findMany({
      where: {
        patientId: patient.id,
        safetyStatus: { in: ["allowed", "rewritten"] },
        state: { not: "blocked" },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.doctorSummary.findMany({
      where: {
        patientId: patient.id,
        safetyStatus: { in: ["allowed", "rewritten"] },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);

  return {
    patient,
    timelineEvents,
    metrics,
    insights,
    summaries,
  };
}

export async function getInsightsPageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const insights = await prisma.insight.findMany({
    where: {
      patientId: patient.id,
      safetyStatus: { in: ["allowed", "rewritten"] },
      state: { not: "blocked" },
    },
    orderBy: { createdAt: "desc" },
  });

  const insightIds = insights.map((insight) => insight.id);
  const [sourceReferences, safetyReviews] = await Promise.all([
    prisma.sourceReference.findMany({
      where: {
        patientId: patient.id,
        outputType: "insight",
        outputId: { in: insightIds },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.safetyReview.findMany({
      where: {
        patientId: patient.id,
        reviewedOutputType: "insight",
        reviewedOutputId: { in: insightIds },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const labels = await getSourceLabelMap(patient.id);

  return {
    patient,
    insights: insights.map((insight) => ({
      ...insight,
      details: parseJsonObject(insight.detailsJson),
      sourceReferences: withSourceLabels(
        sourceReferences.filter((reference) => reference.outputId === insight.id),
        labels
      ),
      safetyReview: safetyReviews.find(
        (review) => review.reviewedOutputId === insight.id
      ),
    })),
  };
}

export async function getDoctorSummaryPageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const summary = await prisma.doctorSummary.findFirst({
    where: {
      patientId: patient.id,
      safetyStatus: { in: ["allowed", "rewritten"] },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!summary) {
    return {
      patient,
      summary: null,
      sourceReferences: [],
      safetyReview: null,
    };
  }

  const [sourceReferences, safetyReview] = await Promise.all([
    prisma.sourceReference.findMany({
      where: {
        patientId: patient.id,
        outputType: "doctor_summary",
        outputId: summary.id,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.safetyReview.findFirst({
      where: {
        patientId: patient.id,
        reviewedOutputType: "doctor_summary",
        reviewedOutputId: summary.id,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const labels = await getSourceLabelMap(patient.id);

  return {
    patient,
    summary: {
      ...summary,
      summary: parseDoctorSummary(summary.summaryJson),
    },
    sourceReferences: withSourceLabels(sourceReferences, labels),
    safetyReview,
  };
}

export async function getMvpValidationData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const [documentCount, timelineCount, insightCount, doctorSummaryCount] =
    await Promise.all([
      prisma.healthDocument.count({ where: { patientId: patient.id } }),
      prisma.timelineEvent.count({ where: { patientId: patient.id } }),
      prisma.insight.count({
        where: {
          patientId: patient.id,
          safetyStatus: { in: ["allowed", "rewritten"] },
          state: { not: "blocked" },
        },
      }),
      prisma.doctorSummary.count({
        where: {
          patientId: patient.id,
          safetyStatus: { in: ["allowed", "rewritten"] },
        },
      }),
    ]);

  return {
    patientId: patient.id,
    documentCount,
    timelineCount,
    insightCount,
    doctorSummaryCount,
  };
}

export function parseJsonObject(value?: string | null): JsonRecord {
  if (!value) {
    return {};
  }

  try {
    const parsed = JSON.parse(value);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function parseJsonArray(value?: string | null): unknown[] {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export type DoctorSummaryJson = {
  oneLineReasonForVisit?: string;
  patientContext?: string;
  recentChanges: string[];
  keyDataPoints: string[];
  currentMedications: string[];
  symptomsAndConcerns: string[];
  questionsForDoctor: string[];
  attachmentsToBring: string[];
  conciseSummaryForDoctor?: string;
  safetyNote?: string;
};

export function parseDoctorSummary(value?: string | null): DoctorSummaryJson {
  const parsed = parseJsonObject(value);

  return {
    oneLineReasonForVisit: asString(parsed.oneLineReasonForVisit),
    patientContext: asString(parsed.patientContext),
    recentChanges: asStringArray(parsed.recentChanges),
    keyDataPoints: asStringArray(parsed.keyDataPoints),
    currentMedications: asStringArray(parsed.currentMedications),
    symptomsAndConcerns: asStringArray(parsed.symptomsAndConcerns),
    questionsForDoctor: asStringArray(parsed.questionsForDoctor),
    attachmentsToBring: asStringArray(parsed.attachmentsToBring),
    conciseSummaryForDoctor: asString(parsed.conciseSummaryForDoctor),
    safetyNote: asString(parsed.safetyNote),
  };
}

async function getSourceLabelMap(patientId: string): Promise<Map<string, string>> {
  const [documents, metrics, medications, symptoms, timelineEvents] = await Promise.all([
    prisma.healthDocument.findMany({ where: { patientId } }),
    prisma.healthMetric.findMany({ where: { patientId } }),
    prisma.medication.findMany({ where: { patientId } }),
    prisma.symptomEntry.findMany({ where: { patientId } }),
    prisma.timelineEvent.findMany({ where: { patientId } }),
  ]);

  const labels = new Map<string, string>();

  for (const document of documents) {
    labels.set(
      sourceKey("health_document", document.id),
      document.title ?? formatType(document.type)
    );
  }

  for (const metric of metrics) {
    labels.set(
      sourceKey("health_metric", metric.id),
      `${formatType(metric.metricType)}: ${formatNumber(metric.value)} ${metric.unit}`
    );
  }

  for (const medication of medications) {
    const dose = [medication.dose, medication.unit].filter(Boolean).join(" ");
    labels.set(
      sourceKey("medication", medication.id),
      [medication.name, dose, medication.frequency].filter(Boolean).join(", ")
    );
  }

  for (const symptom of symptoms) {
    labels.set(sourceKey("symptom_entry", symptom.id), symptom.name);
  }

  for (const event of timelineEvents) {
    labels.set(sourceKey("timeline_event", event.id), event.title);
  }

  return labels;
}

function withSourceLabels(
  references: Array<{
    id: string;
    sourceType: string;
    sourceId: string;
    quote?: string | null;
  }>,
  labels: Map<string, string>
): SourceReferenceView[] {
  return references.map((reference) => ({
    id: reference.id,
    sourceType: reference.sourceType,
    sourceId: reference.sourceId,
    sourceLabel:
      labels.get(sourceKey(reference.sourceType, reference.sourceId)) ??
      `${formatType(reference.sourceType)} ${reference.sourceId.slice(0, 8)}`,
    quote: reference.quote,
  }));
}

function sourceKey(sourceType: string, sourceId: string): string {
  return `${sourceType}:${sourceId}`;
}

export function formatType(value?: string | null): string {
  if (!value) {
    return "Unknown";
  }

  return value
    .split("_")
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
