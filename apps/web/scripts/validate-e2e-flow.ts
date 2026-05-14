import { prisma } from "@medora/db";
import {
  getDoctorSummaryPageData,
  getInboxPageData,
  getInsightsPageData,
  getProfilePageData,
  getTimelinePageData,
} from "../src/server/health-record.js";
import {
  processInboxTextNote,
  sampleGlucoseTextNote,
} from "../src/server/mvp-flow.js";

async function main() {
  const patient = await ensureDemoPatient();
  const result = await processInboxTextNote({
    patientId: patient.id,
    title: `E2E glucose text note ${Date.now()}`,
    text: sampleGlucoseTextNote,
    locale: "en",
  });

  const [
    fileObject,
    document,
    parsingJob,
    extractionJob,
    uploadTimelineEvent,
    documentAgentRun,
    extraction,
    extractedFactCount,
    metricCount,
    glucoseAgentRun,
    insight,
    insightSafetyReview,
    insightSourceReferenceCount,
    doctorAgentRun,
    doctorSummary,
    doctorSourceReferenceCount,
  ] = await Promise.all([
    prisma.fileObject.findUnique({ where: { id: result.fileObjectId } }),
    prisma.healthDocument.findUnique({ where: { id: result.healthDocumentId } }),
    prisma.parsingJob.findUnique({ where: { id: result.parsingJobId } }),
    prisma.extractionJob.findUnique({ where: { id: result.extractionJobId } }),
    prisma.timelineEvent.findUnique({
      where: { id: result.documentUploadedTimelineEventId },
    }),
    prisma.agentRun.findUnique({
      where: { id: result.documentUnderstandingRunId },
    }),
    prisma.healthDocumentExtraction.findFirst({
      where: { documentId: result.healthDocumentId },
    }),
    prisma.extractedFact.count({
      where: {
        patientId: patient.id,
        documentId: result.healthDocumentId,
        confidence: { gt: 0 },
        confirmationStatus: { in: ["ai_extracted", "needs_user_confirmation"] },
      },
    }),
    prisma.healthMetric.count({
      where: {
        patientId: patient.id,
        sourceDocumentId: result.healthDocumentId,
        confidence: { gt: 0 },
        confirmationStatus: "ai_extracted",
      },
    }),
    result.glucoseReviewRunId
      ? prisma.agentRun.findUnique({ where: { id: result.glucoseReviewRunId } })
      : null,
    result.insightId
      ? prisma.insight.findUnique({ where: { id: result.insightId } })
      : null,
    result.insightId
      ? prisma.safetyReview.findFirst({
          where: {
            patientId: patient.id,
            reviewedOutputType: "insight",
            reviewedOutputId: result.insightId,
          },
        })
      : null,
    result.insightId
      ? prisma.sourceReference.count({
          where: {
            patientId: patient.id,
            outputType: "insight",
            outputId: result.insightId,
          },
        })
      : 0,
    prisma.agentRun.findUnique({ where: { id: result.doctorSummaryRunId } }),
    result.doctorSummaryId
      ? prisma.doctorSummary.findUnique({ where: { id: result.doctorSummaryId } })
      : null,
    result.doctorSummaryId
      ? prisma.sourceReference.count({
          where: {
            patientId: patient.id,
            outputType: "doctor_summary",
            outputId: result.doctorSummaryId,
          },
        })
      : 0,
  ]);

  assert(fileObject, "FileObject should be created.");
  assert(document, "HealthDocument should be created.");
  assert(parsingJob, "ParsingJob should be created.");
  assert(extractionJob, "ExtractionJob should be created.");
  assert(uploadTimelineEvent, "TimelineEvent(document_uploaded) should exist.");
  assert(
    uploadTimelineEvent.eventType === "document_uploaded",
    "Upload timeline event should use document_uploaded."
  );
  assert(
    documentAgentRun?.workflowName === "DocumentUnderstandingWorkflow",
    "DocumentUnderstandingWorkflow should create an AgentRun."
  );
  assert(
    documentAgentRun.state === "completed",
    "DocumentUnderstandingWorkflow AgentRun should complete."
  );
  assert(extraction, "HealthDocumentExtraction should be persisted.");
  assert(
    extractedFactCount > 0 || metricCount > 0,
    "Extracted facts and/or HealthMetric records should be persisted with confidence and confirmationStatus."
  );
  assert(
    glucoseAgentRun?.workflowName === "GlucoseReviewWorkflow",
    "GlucoseReviewWorkflow should create an AgentRun."
  );
  assert(insight, "GlucoseReviewWorkflow should persist an Insight.");
  assert(
    ["allowed", "rewritten"].includes(insight.safetyStatus),
    "Displayable Insight should have allowed or rewritten safety status."
  );
  assert(insightSafetyReview, "Insight SafetyReview should be persisted.");
  assert(insightSourceReferenceCount > 0, "Insight SourceReference should exist.");
  assert(
    doctorAgentRun?.workflowName === "DoctorSummaryWorkflow",
    "DoctorSummaryWorkflow should create an AgentRun."
  );
  assert(doctorSummary, "DoctorSummary should be persisted.");
  assert(
    ["allowed", "rewritten"].includes(doctorSummary.safetyStatus),
    "DoctorSummary should have allowed or rewritten safety status."
  );
  assert(
    doctorSourceReferenceCount > 0,
    "DoctorSummary SourceReference should exist."
  );

  const blockedInsight = await prisma.insight.create({
    data: {
      patientId: patient.id,
      category: "glucose_pattern",
      title: "Blocked unsafe validation insight",
      summary: "Increase your insulin by 2 units.",
      severity: "high",
      confidence: 0.99,
      state: "blocked",
      safetyStatus: "blocked",
    },
  });

  const [inboxData, timelineData, insightsData, doctorSummaryData, profileData] =
    await Promise.all([
      getInboxPageData(),
      getTimelinePageData(),
      getInsightsPageData(),
      getDoctorSummaryPageData(),
      getProfilePageData(),
    ]);

  assert(
    inboxData?.documents.some((item) => item.id === result.healthDocumentId),
    "Inbox loader should read the newly persisted HealthDocument."
  );
  assert(
    timelineData?.timelineEvents.some(
      (event) =>
        event.eventType === "document_uploaded" &&
        event.sourceId === result.healthDocumentId
    ),
    "Timeline loader should show document upload events from the database."
  );
  assert(
    timelineData?.timelineEvents.some((event) => event.eventType === "insight_generated"),
    "Timeline loader should show insight generation events."
  );
  assert(
    timelineData?.timelineEvents.some(
      (event) => event.eventType === "doctor_summary_generated"
    ),
    "Timeline loader should show doctor summary generation events."
  );
  assert(
    insightsData?.insights.some((item) => item.id === result.insightId),
    "Insights loader should show the allowed or rewritten persisted insight."
  );
  assert(
    !insightsData?.insights.some((item) => item.id === blockedInsight.id),
    "Blocked unsafe outputs should not be displayed by the insights loader."
  );
  assert(
    doctorSummaryData?.summary?.id === result.doctorSummaryId,
    "Doctor summary loader should read the latest persisted safety-reviewed summary."
  );
  assert(
    (profileData?.extractedFacts.length ?? 0) > 0 ||
      (profileData?.metrics.length ?? 0) > 0,
    "Profile loader should show reviewable extracted facts or metrics from the database."
  );

  const displayText = [
    ...((insightsData?.insights ?? []).map((item) => `${item.title}\n${item.summary}`)),
    doctorSummaryData?.summary?.summary.conciseSummaryForDoctor ?? "",
  ].join("\n");

  assert(
    !/(increase your insulin|stop taking|you definitely have|probably nothing)/i.test(
      displayText
    ),
    "Displayable UI text should not include prohibited medical advice."
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        patientId: patient.id,
        healthDocumentId: result.healthDocumentId,
        documentUnderstandingRunId: result.documentUnderstandingRunId,
        glucoseReviewRunId: result.glucoseReviewRunId,
        insightId: result.insightId,
        doctorSummaryRunId: result.doctorSummaryRunId,
        doctorSummaryId: result.doctorSummaryId,
        loaderCounts: {
          inboxDocuments: inboxData?.documents.length ?? 0,
          timelineEvents: timelineData?.timelineEvents.length ?? 0,
          insights: insightsData?.insights.length ?? 0,
          profileReviewableFacts: profileData?.extractedFacts.length ?? 0,
        },
      },
      null,
      2
    )
  );
}

async function ensureDemoPatient() {
  const user = await prisma.user.upsert({
    where: { email: "demo.patient@medora.local" },
    update: {},
    create: {
      email: "demo.patient@medora.local",
      name: "Demo Patient",
    },
  });

  const existing = await prisma.patientProfile.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  if (existing) {
    return existing;
  }

  return prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Demo Patient",
      age: 52,
      sex: "female",
      state: "active",
      primaryHealthGoal: "Improve glucose stability before endocrinology visit",
      locale: "en",
    },
  });
}

function assert(condition: unknown, message: string): asserts condition {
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
