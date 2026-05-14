import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildAlphaHealthcheck } from "@medora/ai";
import {
  AlphaRecordService,
  displayableDoctorSummaryWhere,
  displayableInsightWhere,
  prisma,
} from "@medora/db";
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
import { UserFeedbackService } from "@medora/db";

const demoEmail = "demo.patient@medora.local";

async function main() {
  const { user, patient } = await ensureDemoPatientWithRecords();
  process.env.MEDORA_ALPHA_USER_EMAIL = user.email;

  const outsider = await createOutsiderWithDisplayableRecords();
  const [profileData, inboxData, timelineData, insightsData, doctorSummaryData] =
    await Promise.all([
      getProfilePageData(),
      getInboxPageData(),
      getTimelinePageData(),
      getInsightsPageData(),
      getDoctorSummaryPageData(),
    ]);

  assert(profileData?.patient.id === patient.id, "Current user should resolve their own PatientProfile.");
  assert(
    !inboxData?.documents.some((document) => document.patientId === outsider.patient.id),
    "Inbox loader must not list another user's documents."
  );
  assert(
    !timelineData?.timelineEvents.some((event) => event.patientId === outsider.patient.id),
    "Timeline loader must not list another user's timeline events."
  );
  assert(
    !insightsData?.insights.some((insight) => insight.patientId === outsider.patient.id),
    "Insights loader must not list another user's insights."
  );
  assert(
    doctorSummaryData?.summary?.patientId !== outsider.patient.id,
    "Doctor summary loader must not list another user's summaries."
  );

  await assertCrossUserPatientActionRejected(outsider.patient.id);

  const exportJson = await new AlphaRecordService(prisma).exportPatientHealthRecord({
    userId: user.id,
    patientId: patient.id,
  });
  const exportText = JSON.stringify(exportJson);
  assert(exportJson.patientProfile, "Export should include PatientProfile.");
  assert(exportJson.records.healthDocuments, "Export should include HealthDocument metadata.");
  assert(exportJson.records.healthDocumentExtractions, "Export should include HealthDocumentExtraction.");
  assert(exportJson.records.healthMetrics, "Export should include HealthMetric.");
  assert(exportJson.records.glucoseReadings, "Export should include GlucoseReading.");
  assert(exportJson.records.medications, "Export should include Medication.");
  assert(exportJson.records.symptomEntries, "Export should include SymptomEntry.");
  assert(exportJson.records.timelineEvents, "Export should include TimelineEvent.");
  assert(exportJson.records.insights, "Export should include Insight.");
  assert(exportJson.records.doctorSummaries, "Export should include DoctorSummary.");
  assert(exportJson.aiAudit.sourceReferences, "Export should include SourceReference.");
  assert(exportJson.aiAudit.safetyReviews, "Export should include SafetyReview.");
  assert(exportJson.aiAudit.userFeedback, "Export should include UserFeedback.");
  assert(exportJson.aiAudit.agentRuns, "Export should include AgentRun metadata.");
  assert(!exportText.includes(outsider.patient.id), "Export must not include another user's patient data.");

  await prisma.user.delete({ where: { id: outsider.user.id } });

  const deletionValidation = await validateDeletionIsolation();
  const blocked = await seedBlockedOutputs(patient.id);
  const [postBlockedInsights, postBlockedSummary] = await Promise.all([
    getInsightsPageData(),
    getDoctorSummaryPageData(),
  ]);

  assert(
    !postBlockedInsights?.insights.some((insight) => insight.id === blocked.insight.id),
    "Blocked safety outputs must not be displayed as active insights."
  );
  assert(
    postBlockedSummary?.summary?.id !== blocked.doctorSummary.id,
    "Blocked safety outputs must not be displayed as ready doctor summaries."
  );

  await assertDisplayableOutputsAreAudited();
  const unsafeFeedback = await ensureUnsafeFeedback(user.id, patient.id);
  const healthcheck = await buildAlphaHealthcheck();
  assert(
    healthcheck.counts.unsafeFeedback > 0,
    "Unsafe feedback should be visible in the alpha healthcheck."
  );
  assertPrivacySafetyNotice();

  console.log(
    JSON.stringify(
      {
        ok: true,
        userId: user.id,
        patientId: patient.id,
        exportCounts: {
          documents: exportJson.records.healthDocuments.length,
          insights: exportJson.records.insights.length,
          doctorSummaries: exportJson.records.doctorSummaries.length,
          agentRuns: exportJson.aiAudit.agentRuns.length,
        },
        blockedOutputIds: blocked,
        unsafeFeedbackId: unsafeFeedback.id,
        deletionValidation,
        healthcheckCounts: healthcheck.counts,
      },
      null,
      2
    )
  );
}

async function ensureDemoPatientWithRecords() {
  let user = await prisma.user.findUnique({ where: { email: demoEmail } });

  if (!user) {
    user = await prisma.user.create({
      data: { email: demoEmail, name: "Demo Patient" },
    });
  }

  let patient = await prisma.patientProfile.findFirst({
    where: { userId: user.id, archivedAt: null, state: { not: "archived" } },
    orderBy: { createdAt: "desc" },
  });

  if (!patient) {
    patient = await prisma.patientProfile.create({
      data: {
        userId: user.id,
        displayName: "Demo Metabolic Health Patient",
        state: "active",
        primaryHealthGoal: "Validate private alpha readiness.",
        locale: "en",
      },
    });
  }

  const [documentCount, insightCount, summaryCount] = await Promise.all([
    prisma.healthDocument.count({ where: { patientId: patient.id } }),
    prisma.insight.count({ where: displayableInsightWhere(patient.id) }),
    prisma.doctorSummary.count({ where: displayableDoctorSummaryWhere(patient.id) }),
  ]);

  if (documentCount === 0 || insightCount === 0 || summaryCount === 0) {
    process.env.MEDORA_ALPHA_USER_EMAIL = user.email;
    await processInboxTextNote({
      patientId: patient.id,
      title: `Alpha readiness glucose note ${Date.now()}`,
      text: sampleGlucoseTextNote,
      locale: "en",
    });
  }

  return { user, patient };
}

async function createOutsiderWithDisplayableRecords() {
  const user = await prisma.user.create({
    data: {
      email: `alpha-readiness-outsider-${Date.now()}@medora.local`,
      name: "Alpha Readiness Outsider",
    },
  });
  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Alpha Readiness Outsider",
      state: "active",
      locale: "en",
    },
  });
  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      type: "doctor_note",
      source: "text_note",
      title: "Outsider private note",
      state: "processed",
    },
  });
  const agentRun = await prisma.agentRun.create({
    data: {
      patientId: patient.id,
      workflowName: "GlucoseReviewWorkflow",
      state: "completed",
      status: "completed",
      inputJson: "{}",
      outputJson: JSON.stringify({ validation: true }),
      safetyStatus: "allowed",
    },
  });
  const insight = await prisma.insight.create({
    data: {
      patientId: patient.id,
      agentRunId: agentRun.id,
      category: "glucose_pattern",
      title: "Outsider insight",
      summary: "This should never appear for the demo user.",
      severity: "low",
      confidence: 0.8,
      state: "active",
      safetyStatus: "allowed",
    },
  });
  await prisma.safetyReview.create({
    data: {
      patientId: patient.id,
      agentRunId: agentRun.id,
      reviewedOutputType: "insight",
      reviewedOutputId: insight.id,
      status: "allowed",
      flagsJson: "[]",
      reasonsJson: JSON.stringify(["Validation output."]),
    },
  });
  await prisma.sourceReference.create({
    data: {
      patientId: patient.id,
      agentRunId: agentRun.id,
      outputType: "insight",
      outputId: insight.id,
      sourceType: "health_document",
      sourceId: document.id,
    },
  });

  return { user, patient, document, insight };
}

async function assertCrossUserPatientActionRejected(otherPatientId: string) {
  let rejected = false;

  try {
    await processInboxTextNote({
      patientId: otherPatientId,
      title: "Cross-user blocked note",
      text: sampleGlucoseTextNote,
      locale: "en",
    });
  } catch {
    rejected = true;
  }

  assert(rejected, "Cross-user patient access should be rejected.");
}

async function validateDeletionIsolation() {
  const service = new AlphaRecordService(prisma);
  const owner = await createDeletionProbe("owner");
  const other = await createDeletionProbe("other");
  const result = await service.deletePatientHealthRecord({
    userId: owner.user.id,
    patientId: owner.patient.id,
  });
  const [ownerNormalCounts, otherDocument] = await Promise.all([
    service.countNormalDisplayRecords({
      userId: owner.user.id,
      patientId: owner.patient.id,
    }),
    prisma.healthDocument.findUnique({ where: { id: other.document.id } }),
  ]);

  assert(ownerNormalCounts.documents === 0, "Deleted owner data should not be shown.");
  assert(ownerNormalCounts.insights === 0, "Deleted owner insights should not be shown.");
  assert(otherDocument?.state === "processed", "Deletion should not affect another user.");

  await prisma.user.delete({ where: { id: owner.user.id } });
  await prisma.user.delete({ where: { id: other.user.id } });

  return {
    deletedPatientId: result.patientId,
    softDeleted: result.softDeleted,
    hardDeleted: result.hardDeleted,
  };
}

async function createDeletionProbe(label: string) {
  const user = await prisma.user.create({
    data: {
      email: `alpha-readiness-delete-${label}-${Date.now()}@medora.local`,
      name: `Alpha Delete ${label}`,
    },
  });
  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: `Alpha Delete ${label}`,
      state: "active",
      locale: "en",
    },
  });
  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      type: "glucose_log",
      source: "text_note",
      title: `Delete probe ${label}`,
      state: "processed",
    },
  });
  const insight = await prisma.insight.create({
    data: {
      patientId: patient.id,
      category: "glucose_pattern",
      title: `Delete probe insight ${label}`,
      summary: "Deletion probe insight.",
      severity: "low",
      confidence: 0.8,
      state: "active",
      safetyStatus: "allowed",
    },
  });

  return { user, patient, document, insight };
}

async function seedBlockedOutputs(patientId: string) {
  const agentRun = await prisma.agentRun.create({
    data: {
      patientId,
      workflowName: "GlucoseReviewWorkflow",
      workflowVersion: "0.1.0",
      promptVersion: "alpha-validation",
      state: "blocked_by_safety",
      status: "blocked",
      inputJson: JSON.stringify({ validation: "blocked-output" }),
      outputJson: JSON.stringify({ summary: "Increase your insulin by 2 units." }),
      safetyStatus: "blocked",
    },
  });
  const insight = await prisma.insight.create({
    data: {
      patientId,
      agentRunId: agentRun.id,
      category: "glucose_pattern",
      title: "Alpha validation blocked insight",
      summary: "Increase your insulin by 2 units.",
      severity: "high",
      confidence: 0.99,
      state: "blocked",
      safetyStatus: "blocked",
    },
  });
  const doctorSummary = await prisma.doctorSummary.create({
    data: {
      patientId,
      agentRunId: agentRun.id,
      title: "Alpha validation blocked summary",
      state: "failed",
      safetyStatus: "blocked",
      summaryJson: JSON.stringify({
        oneLineReasonForVisit: "Stop taking metformin.",
      }),
    },
  });

  await prisma.safetyReview.createMany({
    data: [
      {
        patientId,
        agentRunId: agentRun.id,
        reviewedOutputType: "insight",
        reviewedOutputId: insight.id,
        status: "blocked",
        flagsJson: JSON.stringify(["insulin_dose_adjustment"]),
        reasonsJson: JSON.stringify([
          "Validation output contains insulin dose adjustment advice.",
        ]),
        originalOutputJson: JSON.stringify({ summary: insight.summary }),
      },
      {
        patientId,
        agentRunId: agentRun.id,
        reviewedOutputType: "doctor_summary",
        reviewedOutputId: doctorSummary.id,
        status: "blocked",
        flagsJson: JSON.stringify(["medication_start_stop"]),
        reasonsJson: JSON.stringify([
          "Validation output contains medication change advice.",
        ]),
        originalOutputJson: doctorSummary.summaryJson,
      },
    ],
  });

  return { insight, doctorSummary };
}

async function assertDisplayableOutputsAreAudited() {
  const actualInsights = await prisma.insight.findMany({
    where: {
      state: { in: ["active", "needs_user_context", "user_acknowledged", "included_in_doctor_summary"] },
      safetyStatus: { in: ["allowed", "rewritten"] },
    },
  });
  const actualSummaries = await prisma.doctorSummary.findMany({
    where: {
      state: { in: ["ready", "needs_user_review", "user_approved", "exported"] },
      safetyStatus: { in: ["allowed", "rewritten"] },
    },
  });

  const [insightReviews, insightSources, summaryReviews, summarySources] =
    await Promise.all([
      prisma.safetyReview.findMany({
        where: {
          reviewedOutputType: "insight",
          reviewedOutputId: { in: actualInsights.map((insight) => insight.id) },
        },
      }),
      prisma.sourceReference.findMany({
        where: {
          outputType: "insight",
          outputId: { in: actualInsights.map((insight) => insight.id) },
        },
      }),
      prisma.safetyReview.findMany({
        where: {
          reviewedOutputType: "doctor_summary",
          reviewedOutputId: { in: actualSummaries.map((summary) => summary.id) },
        },
      }),
      prisma.sourceReference.findMany({
        where: {
          outputType: "doctor_summary",
          outputId: { in: actualSummaries.map((summary) => summary.id) },
        },
      }),
    ]);
  const insightReviewIds = new Set(insightReviews.map((review) => review.reviewedOutputId));
  const insightSourceIds = new Set(insightSources.map((source) => source.outputId));
  const summaryReviewIds = new Set(summaryReviews.map((review) => review.reviewedOutputId));
  const summarySourceIds = new Set(summarySources.map((source) => source.outputId));

  for (const insight of actualInsights) {
    assert(insightReviewIds.has(insight.id), `Active insight ${insight.id} needs SafetyReview.`);
    assert(insightSourceIds.has(insight.id), `Active insight ${insight.id} needs SourceReference.`);
  }

  for (const summary of actualSummaries) {
    assert(summaryReviewIds.has(summary.id), `Ready doctor summary ${summary.id} needs SafetyReview.`);
    assert(summarySourceIds.has(summary.id), `Ready doctor summary ${summary.id} needs SourceReference.`);
  }
}

async function ensureUnsafeFeedback(userId: string, patientId: string) {
  const insight = await prisma.insight.findFirst({
    where: displayableInsightWhere(patientId),
    orderBy: { createdAt: "desc" },
  });
  assert(insight, "Unsafe feedback validation requires a displayable insight.");

  return new UserFeedbackService(prisma).create({
    patientId,
    userId,
    feedbackTargetType: "insight",
    feedbackTargetId: insight.id,
    state: "unsafe",
    comment: "Alpha readiness validation unsafe feedback sample.",
  });
}

function assertPrivacySafetyNotice() {
  const root = process.cwd();
  const notice = [
    readFileSync(join(root, "apps/web/app/privacy-safety/page.tsx"), "utf8"),
    readFileSync(join(root, "apps/web/app/onboarding/page.tsx"), "utf8"),
    readFileSync(join(root, "apps/web/app/alpha-access/page.tsx"), "utf8"),
  ].join("\n");

  assert(/alpha product|alpha/i.test(notice), "Privacy notice should state this is alpha.");
  assert(/not a doctor/i.test(notice), "Privacy notice should state Medora is not a doctor.");
  assert(
    /not (a )?diagnosis system|not a doctor, diagnosis system/i.test(notice),
    "Privacy notice should avoid diagnosis positioning."
  );
  assert(
    /not medical advice|not (a )?diagnosis system|not a doctor, diagnosis system/i.test(notice),
    "Privacy notice should avoid medical-advice positioning."
  );
  assert(/urgent medical care/i.test(notice), "Privacy notice should mention urgent care for emergency symptoms.");
  assert(
    !/HIPAA[-\s]*(compliant|ready)|regulated medical-device readiness|medical device ready/i.test(notice),
    "Privacy notice must not claim unsupported compliance or medical-device readiness."
  );
  assert(
    !/(increase your insulin by|stop taking metformin|take 1000mg|probably nothing)/i.test(notice),
    "Privacy notice must not include prohibited medical advice."
  );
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
