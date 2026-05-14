import {
  DisplayableDoctorSummaryStates,
  DisplayableInsightStates,
  DisplayableSafetyStatuses,
  HighRiskSafetyStatuses,
  prisma,
  type DatabaseClient,
} from "@medora/db";

export type WorkflowEvalLogEvent = {
  workflowName: string;
  provider: string;
  schemaValidation: "success" | "failure";
  safetyStatus?: string;
  failureReason?: string;
};

export type FeedbackLogEvent = {
  feedbackTargetType: string;
  feedbackState: string;
  failureReason?: string;
};

export function logWorkflowEvalEvent(event: WorkflowEvalLogEvent): void {
  logLocalObservation("workflow_eval", event);
}

export function logFeedbackEvent(event: FeedbackLogEvent): void {
  logLocalObservation("feedback", event);
}

export type AlphaHealthcheckSummary = Awaited<ReturnType<typeof buildAlphaHealthcheck>>;

export async function buildAlphaHealthcheck(db: DatabaseClient = prisma) {
  const [
    failedAgentRuns,
    schemaValidationFailures,
    blockedSafetyReviews,
    rewrittenSafetyReviews,
    unsafeFeedback,
    activeInsights,
    readyDoctorSummaries,
  ] = await Promise.all([
    db.agentRun.findMany({
      where: {
        OR: [{ state: "failed" }, { status: "failed" }],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.agentRun.findMany({
      where: {
        OR: [
          { state: "schema_invalid" },
          { errorMessage: { contains: "schema" } },
          { errorMessage: { contains: "validation" } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.safetyReview.findMany({
      where: {
        status: { in: [...HighRiskSafetyStatuses] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.safetyReview.findMany({
      where: {
        status: { in: ["needs_rewrite", "rewritten"] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.userFeedback.findMany({
      where: { state: "unsafe" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.insight.findMany({
      where: {
        state: { in: [...DisplayableInsightStates] },
        safetyStatus: { in: [...DisplayableSafetyStatuses] },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.doctorSummary.findMany({
      where: {
        state: { in: [...DisplayableDoctorSummaryStates] },
        safetyStatus: { in: [...DisplayableSafetyStatuses] },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const [insightReviews, insightSources, summaryReviews, summarySources] =
    await Promise.all([
      db.safetyReview.findMany({
        where: {
          reviewedOutputType: "insight",
          reviewedOutputId: { in: activeInsights.map((insight) => insight.id) },
        },
        select: { reviewedOutputId: true },
      }),
      db.sourceReference.findMany({
        where: {
          outputType: "insight",
          outputId: { in: activeInsights.map((insight) => insight.id) },
        },
        select: { outputId: true },
      }),
      db.safetyReview.findMany({
        where: {
          reviewedOutputType: "doctor_summary",
          reviewedOutputId: { in: readyDoctorSummaries.map((summary) => summary.id) },
        },
        select: { reviewedOutputId: true },
      }),
      db.sourceReference.findMany({
        where: {
          outputType: "doctor_summary",
          outputId: { in: readyDoctorSummaries.map((summary) => summary.id) },
        },
        select: { outputId: true },
      }),
    ]);

  const insightReviewIds = new Set(insightReviews.map((review) => review.reviewedOutputId));
  const insightSourceIds = new Set(insightSources.map((source) => source.outputId));
  const summaryReviewIds = new Set(summaryReviews.map((review) => review.reviewedOutputId));
  const summarySourceIds = new Set(summarySources.map((source) => source.outputId));
  const activeInsightsMissingSafetyReview = activeInsights.filter(
    (insight) => !insightReviewIds.has(insight.id)
  );
  const activeInsightsMissingSourceReference = activeInsights.filter(
    (insight) => !insightSourceIds.has(insight.id)
  );
  const doctorSummariesMissingSafetyReview = readyDoctorSummaries.filter(
    (summary) => !summaryReviewIds.has(summary.id)
  );
  const doctorSummariesMissingSourceReference = readyDoctorSummaries.filter(
    (summary) => !summarySourceIds.has(summary.id)
  );

  return {
    ok:
      failedAgentRuns.length === 0 &&
      schemaValidationFailures.length === 0 &&
      blockedSafetyReviews.length === 0 &&
      activeInsightsMissingSafetyReview.length === 0 &&
      activeInsightsMissingSourceReference.length === 0 &&
      doctorSummariesMissingSafetyReview.length === 0 &&
      doctorSummariesMissingSourceReference.length === 0,
    generatedAt: new Date().toISOString(),
    counts: {
      failedAgentRuns: failedAgentRuns.length,
      schemaValidationFailures: schemaValidationFailures.length,
      safetyBlocked: blockedSafetyReviews.length,
      safetyRewritten: rewrittenSafetyReviews.length,
      unsafeFeedback: unsafeFeedback.length,
      activeInsightsMissingSafetyReview:
        activeInsightsMissingSafetyReview.length,
      activeInsightsMissingSourceReference:
        activeInsightsMissingSourceReference.length,
      doctorSummariesMissingSafetyReview:
        doctorSummariesMissingSafetyReview.length,
      doctorSummariesMissingSourceReference:
        doctorSummariesMissingSourceReference.length,
    },
    samples: {
      failedAgentRuns: failedAgentRuns.map(serializeAgentRun),
      schemaValidationFailures: schemaValidationFailures.map(serializeAgentRun),
      safetyBlocked: blockedSafetyReviews.map(serializeSafetyReview),
      safetyRewritten: rewrittenSafetyReviews.map(serializeSafetyReview),
      unsafeFeedback: unsafeFeedback.map((feedback) => ({
        id: feedback.id,
        patientId: feedback.patientId,
        userId: feedback.userId,
        feedbackTargetType: feedback.feedbackTargetType,
        feedbackTargetId: feedback.feedbackTargetId,
        comment: feedback.comment,
        createdAt: feedback.createdAt,
      })),
      activeInsightsMissingSafetyReview: activeInsightsMissingSafetyReview.map(
        serializeInsight
      ),
      activeInsightsMissingSourceReference:
        activeInsightsMissingSourceReference.map(serializeInsight),
      doctorSummariesMissingSafetyReview:
        doctorSummariesMissingSafetyReview.map(serializeDoctorSummary),
      doctorSummariesMissingSourceReference:
        doctorSummariesMissingSourceReference.map(serializeDoctorSummary),
    },
  };
}

export async function listAlphaBlockedOutputs(db: DatabaseClient = prisma) {
  const [reviews, agentRuns] = await Promise.all([
    db.safetyReview.findMany({
      where: {
        status: { in: [...HighRiskSafetyStatuses] },
      },
      include: { agentRun: true },
      orderBy: { createdAt: "desc" },
    }),
    db.agentRun.findMany({
      where: {
        OR: [
          { safetyStatus: { in: [...HighRiskSafetyStatuses] } },
          { state: "blocked_by_safety" },
          { state: "failed" },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  const reviewedAgentRunIds = new Set(
    reviews.map((review) => review.agentRunId).filter(Boolean)
  );

  return {
    generatedAt: new Date().toISOString(),
    blockedReviews: reviews.map((review) => ({
      id: review.id,
      patientId: review.patientId,
      agentRunId: review.agentRunId,
      workflowName: review.agentRun?.workflowName ?? "unknown",
      safetyStatus: review.status,
      reviewedOutputType: review.reviewedOutputType,
      reviewedOutputId: review.reviewedOutputId,
      flags: parseJsonArray(review.flagsJson),
      reasons: parseJsonArray(review.reasonsJson),
      createdAt: review.createdAt,
    })),
    agentRunsWithoutReview: agentRuns
      .filter((run) => !reviewedAgentRunIds.has(run.id))
      .map(serializeAgentRun),
  };
}

function logLocalObservation(
  eventType: "workflow_eval" | "feedback",
  payload: Record<string, unknown>
): void {
  console.log(
    JSON.stringify({
      eventType,
      observedAt: new Date().toISOString(),
      ...payload,
    })
  );
}

function serializeAgentRun(run: {
  id: string;
  patientId: string;
  workflowName: string;
  state: string;
  status: string;
  safetyStatus: string | null;
  errorMessage: string | null;
  createdAt: Date;
}) {
  return {
    id: run.id,
    patientId: run.patientId,
    workflowName: run.workflowName,
    state: run.state,
    status: run.status,
    safetyStatus: run.safetyStatus,
    errorMessage: run.errorMessage,
    createdAt: run.createdAt,
  };
}

function serializeSafetyReview(review: {
  id: string;
  patientId: string;
  agentRunId: string | null;
  reviewedOutputType: string;
  reviewedOutputId: string | null;
  status: string;
  flagsJson: string;
  reasonsJson: string;
  createdAt: Date;
}) {
  return {
    id: review.id,
    patientId: review.patientId,
    agentRunId: review.agentRunId,
    reviewedOutputType: review.reviewedOutputType,
    reviewedOutputId: review.reviewedOutputId,
    status: review.status,
    flags: parseJsonArray(review.flagsJson),
    reasons: parseJsonArray(review.reasonsJson),
    createdAt: review.createdAt,
  };
}

function serializeInsight(insight: {
  id: string;
  patientId: string;
  agentRunId: string | null;
  title: string;
  state: string;
  safetyStatus: string;
  createdAt: Date;
}) {
  return {
    id: insight.id,
    patientId: insight.patientId,
    agentRunId: insight.agentRunId,
    title: insight.title,
    state: insight.state,
    safetyStatus: insight.safetyStatus,
    createdAt: insight.createdAt,
  };
}

function serializeDoctorSummary(summary: {
  id: string;
  patientId: string;
  agentRunId: string | null;
  title: string;
  state: string;
  safetyStatus: string;
  createdAt: Date;
}) {
  return {
    id: summary.id,
    patientId: summary.patientId,
    agentRunId: summary.agentRunId,
    title: summary.title,
    state: summary.state,
    safetyStatus: summary.safetyStatus,
    createdAt: summary.createdAt,
  };
}

function parseJsonArray(value?: string | null): unknown[] {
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
