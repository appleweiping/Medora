import {
  AlphaRecordService,
  activeHealthDocumentWhere,
  displayableDoctorSummaryWhere,
  displayableInsightWhere,
  highRiskDoctorSummaryWhere,
  highRiskInsightWhere,
  normalTimelineWhere,
} from "../../../../packages/db/services/alpha-record-service";
import { prisma } from "../../../../packages/db/client/index";
import {
  getCurrentAlphaSession,
  requireCurrentAlphaPatient,
  requireCurrentAlphaSession,
} from "./alpha-auth";

export type JsonRecord = Record<string, unknown>;

export type SourceReferenceView = {
  id: string;
  sourceType: string;
  sourceId: string;
  sourceLabel: string;
  quote?: string | null;
};

export type UserFeedbackView = {
  id: string;
  state: string;
  comment?: string | null;
  createdAt: Date;
};

export async function getCurrentPatient() {
  const session = await getCurrentAlphaSession();

  if (!session) {
    await redirectToAlphaAccess();
    return null;
  }

  if (!session.patient) {
    return null;
  }

  return prisma.patientProfile.findFirst({
    where: {
      id: session.patient.id,
      userId: session.user.id,
      archivedAt: null,
      state: { not: "archived" },
    },
    include: { user: true },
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
  const [extractedFactFeedback, metricFeedback] = await Promise.all([
    getLatestFeedbackMap(
      patient.id,
      patient.userId,
      "extracted_fact",
      extractedFacts.map((fact) => fact.id)
    ),
    getLatestFeedbackMap(
      patient.id,
      patient.userId,
      "health_metric",
      metrics.map((metric) => metric.id)
    ),
  ]);

  return {
    patient,
    conditions,
    medications,
    symptoms,
    extractedFacts: extractedFacts.map((fact) => ({
      ...fact,
      feedback: extractedFactFeedback.get(fact.id) ?? null,
    })),
    reviewedFacts,
    metrics: metrics.map((metric) => ({
      ...metric,
      feedback: metricFeedback.get(metric.id) ?? null,
    })),
  };
}

export async function getInboxPageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const documents = await prisma.healthDocument.findMany({
    where: activeHealthDocumentWhere(patient.id),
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
      where: normalTimelineWhere(patient.id),
      orderBy: { occurredAt: "desc" },
    }),
    prisma.healthMetric.findMany({
      where: { patientId: patient.id },
      orderBy: [{ dateRangeEnd: "desc" }, { createdAt: "desc" }],
      take: 16,
    }),
    prisma.insight.findMany({
      where: displayableInsightWhere(patient.id),
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.doctorSummary.findMany({
      where: displayableDoctorSummaryWhere(patient.id),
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
    where: displayableInsightWhere(patient.id),
    orderBy: { createdAt: "desc" },
  });

  const insightIds = insights.map((insight) => insight.id);
  const [sourceReferences, safetyReviews, feedback, withheldOutputCount] = await Promise.all([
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
    getLatestFeedbackMap(patient.id, patient.userId, "insight", insightIds),
    prisma.insight.count({ where: highRiskInsightWhere(patient.id) }),
  ]);

  const labels = await getSourceLabelMap(patient.id);

  return {
    patient,
    withheldOutputCount,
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
      feedback: feedback.get(insight.id) ?? null,
    })),
  };
}

export async function getDoctorSummaryPageData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const summary = await prisma.doctorSummary.findFirst({
    where: displayableDoctorSummaryWhere(patient.id),
    orderBy: { createdAt: "desc" },
  });
  const withheldOutputCount = await prisma.doctorSummary.count({
    where: highRiskDoctorSummaryWhere(patient.id),
  });

  if (!summary) {
    return {
      patient,
      summary: null,
      sourceReferences: [],
      safetyReview: null,
      feedback: null,
      withheldOutputCount,
    };
  }

  const [sourceReferences, safetyReview, feedback] = await Promise.all([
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
    getLatestFeedbackMap(patient.id, patient.userId, "doctor_summary", [summary.id]),
  ]);

  const labels = await getSourceLabelMap(patient.id);

  return {
    patient,
    summary: {
      ...summary,
      summary: parseDoctorSummary(summary.summaryJson),
      feedback: feedback.get(summary.id) ?? null,
    },
    sourceReferences: withSourceLabels(sourceReferences, labels),
    safetyReview,
    withheldOutputCount,
  };
}

export async function getSettingsPageData() {
  const session = await requireCurrentAlphaSession();
  const patient = await requireCurrentAlphaPatient();
  const [recordCounts, highRiskInsights, highRiskDoctorSummaries, unsafeFeedback] =
    await Promise.all([
      new AlphaRecordService(prisma).countNormalDisplayRecords({
        userId: session.user.id,
        patientId: patient.id,
      }),
      prisma.insight.count({ where: highRiskInsightWhere(patient.id) }),
      prisma.doctorSummary.count({ where: highRiskDoctorSummaryWhere(patient.id) }),
      prisma.userFeedback.count({
        where: { patientId: patient.id, userId: session.user.id, state: "unsafe" },
      }),
    ]);

  return {
    session,
    patient,
    recordCounts,
    highRiskOutputCount: highRiskInsights + highRiskDoctorSummaries,
    unsafeFeedbackCount: unsafeFeedback,
  };
}

export async function exportCurrentHealthRecord() {
  const session = await requireCurrentAlphaSession();
  const patient = await requireCurrentAlphaPatient();

  return new AlphaRecordService(prisma).exportPatientHealthRecord({
    userId: session.user.id,
    patientId: patient.id,
  });
}

export async function deleteCurrentHealthRecord() {
  const session = await requireCurrentAlphaSession();
  const patient = await requireCurrentAlphaPatient();

  return new AlphaRecordService(prisma).deletePatientHealthRecord({
    userId: session.user.id,
    patientId: patient.id,
  });
}

async function getLatestFeedbackMap(
  patientId: string,
  userId: string | null | undefined,
  feedbackTargetType: string,
  feedbackTargetIds: string[]
): Promise<Map<string, UserFeedbackView>> {
  if (feedbackTargetIds.length === 0) {
    return new Map();
  }

  const feedbackRows = await prisma.userFeedback.findMany({
    where: {
      patientId,
      userId: userId ?? undefined,
      feedbackTargetType,
      feedbackTargetId: { in: feedbackTargetIds },
    },
    orderBy: { createdAt: "desc" },
  });

  const map = new Map<string, UserFeedbackView>();
  for (const feedback of feedbackRows) {
    if (!map.has(feedback.feedbackTargetId)) {
      map.set(feedback.feedbackTargetId, {
        id: feedback.id,
        state: feedback.state,
        comment: feedback.comment,
        createdAt: feedback.createdAt,
      });
    }
  }

  return map;
}

export async function getMvpValidationData() {
  const patient = await getCurrentPatient();

  if (!patient) {
    return null;
  }

  const [documentCount, timelineCount, insightCount, doctorSummaryCount] =
    await Promise.all([
      prisma.healthDocument.count({ where: activeHealthDocumentWhere(patient.id) }),
      prisma.timelineEvent.count({ where: normalTimelineWhere(patient.id) }),
      prisma.insight.count({
        where: displayableInsightWhere(patient.id),
      }),
      prisma.doctorSummary.count({
        where: displayableDoctorSummaryWhere(patient.id),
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
    prisma.healthDocument.findMany({ where: activeHealthDocumentWhere(patientId) }),
    prisma.healthMetric.findMany({ where: { patientId } }),
    prisma.medication.findMany({ where: { patientId } }),
    prisma.symptomEntry.findMany({ where: { patientId } }),
    prisma.timelineEvent.findMany({ where: normalTimelineWhere(patientId) }),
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

async function redirectToAlphaAccess(): Promise<never> {
  const { redirect } = await import("next/navigation");
  redirect("/alpha-access");
  throw new Error("Redirect to alpha access did not complete.");
}
