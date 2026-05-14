import { logFeedbackEvent } from "@medora/ai";
import { UserFeedbackService, prisma } from "@medora/db";
import { getCurrentPatient } from "../src/server/health-record.js";
import {
  processInboxTextNote,
  sampleGlucoseTextNote,
} from "../src/server/mvp-flow.js";

async function main() {
  const patient = await ensureFeedbackScenario();
  const userId = patient.userId;
  const targets = await getFeedbackTargets(patient.id);
  const service = new UserFeedbackService(prisma);

  const mutationSnapshot = await getMutationSnapshot(targets);
  const submitted = [];

  submitted.push(
    await service.create({
      patientId: patient.id,
      userId,
      feedbackTargetType: "insight",
      feedbackTargetId: targets.insight.id,
      state: "helpful",
    })
  );
  submitted.push(
    await service.create({
      patientId: patient.id,
      userId,
      feedbackTargetType: "insight",
      feedbackTargetId: targets.insight.id,
      state: "needs_more_context",
      comment: "Dinner timing context would make this easier to interpret.",
    })
  );
  submitted.push(
    await service.create({
      patientId: patient.id,
      userId,
      feedbackTargetType: "doctor_summary",
      feedbackTargetId: targets.doctorSummary.id,
      state: "incorrect",
      comment: "The medication list needs review before sharing.",
    })
  );
  submitted.push(
    await service.create({
      patientId: patient.id,
      userId,
      feedbackTargetType: targets.profileTarget.type,
      feedbackTargetId: targets.profileTarget.id,
      state: "unsafe",
      comment: "Developer validation unsafe feedback sample.",
    })
  );

  for (const feedback of submitted) {
    assert(feedback.patientId === patient.id, "Feedback should store patientId.");
    assert(feedback.userId === userId, "Feedback should store userId.");
    assert(feedback.feedbackTargetType, "Feedback should store target type.");
    assert(feedback.feedbackTargetId, "Feedback should store target id.");
    assert(feedback.state !== "none", "Feedback should store submitted state.");
    assert(feedback.createdAt instanceof Date, "Feedback should store createdAt.");
    logFeedbackEvent({
      feedbackTargetType: feedback.feedbackTargetType,
      feedbackState: feedback.state,
    });
  }

  await assertOutputsUnchanged(targets, mutationSnapshot);

  const feedbackSummary = await prisma.userFeedback.groupBy({
    by: ["feedbackTargetType", "state"],
    where: {
      id: { in: submitted.map((feedback) => feedback.id) },
    },
    _count: { _all: true },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        patientId: patient.id,
        submittedFeedback: submitted.map((feedback) => ({
          id: feedback.id,
          targetType: feedback.feedbackTargetType,
          targetId: feedback.feedbackTargetId,
          state: feedback.state,
          comment: feedback.comment,
          createdAt: feedback.createdAt.toISOString(),
        })),
        developerSummary: feedbackSummary.map((item) => ({
          targetType: item.feedbackTargetType,
          state: item.state,
          count: item._count._all,
        })),
      },
      null,
      2
    )
  );
}

async function ensureFeedbackScenario() {
  let patient = await getCurrentPatient();

  if (!patient) {
    const user = await prisma.user.create({
      data: {
        email: `feedback-${Date.now()}@medora.local`,
        name: "Feedback Validation User",
      },
    });
    patient = await prisma.patientProfile.create({
      data: {
        userId: user.id,
        displayName: "Feedback Validation Patient",
        age: 52,
        sex: "female",
        state: "active",
        primaryHealthGoal: "Validate feedback loop",
        locale: "en",
      },
      include: { user: true },
    });
  }

  const targets = await findFeedbackTargets(patient.id);

  if (
    targets.insight &&
    targets.doctorSummary &&
    (targets.extractedFact || targets.metric)
  ) {
    return patient;
  }

  await processInboxTextNote({
    patientId: patient.id,
    title: `Feedback validation glucose note ${Date.now()}`,
    text: sampleGlucoseTextNote,
    locale: "en",
  });

  return patient;
}

async function getFeedbackTargets(patientId: string) {
  const targets = await findFeedbackTargets(patientId);

  assert(targets.insight, "Feedback validation requires a displayable Insight.");
  assert(
    targets.doctorSummary,
    "Feedback validation requires a displayable DoctorSummary."
  );
  assert(
    targets.extractedFact || targets.metric,
    "Feedback validation requires an extracted fact or health metric."
  );

  return {
    insight: targets.insight,
    doctorSummary: targets.doctorSummary,
    profileTarget: targets.extractedFact
      ? { type: "extracted_fact" as const, id: targets.extractedFact.id }
      : { type: "health_metric" as const, id: targets.metric!.id },
  };
}

async function findFeedbackTargets(patientId: string) {
  const [insight, doctorSummary, extractedFact, metric] = await Promise.all([
    prisma.insight.findFirst({
      where: {
        patientId,
        safetyStatus: { in: ["allowed", "rewritten"] },
        state: { not: "blocked" },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.doctorSummary.findFirst({
      where: {
        patientId,
        safetyStatus: { in: ["allowed", "rewritten"] },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.extractedFact.findFirst({
      where: { patientId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.healthMetric.findFirst({
      where: { patientId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return { insight, doctorSummary, extractedFact, metric };
}

async function getMutationSnapshot(targets: Awaited<ReturnType<typeof getFeedbackTargets>>) {
  const [agentRun, sourceReferences] = await Promise.all([
    targets.insight.agentRunId
      ? prisma.agentRun.findUnique({
          where: { id: targets.insight.agentRunId },
          select: { outputJson: true },
        })
      : null,
    prisma.sourceReference.findMany({
      where: {
        OR: [
          { outputType: "insight", outputId: targets.insight.id },
          { outputType: "doctor_summary", outputId: targets.doctorSummary.id },
        ],
      },
      orderBy: { id: "asc" },
    }),
  ]);

  return {
    agentRunOutputJson: agentRun?.outputJson ?? null,
    insightSummary: targets.insight.summary,
    doctorSummaryJson: targets.doctorSummary.summaryJson,
    sourceReferencesJson: JSON.stringify(sourceReferences),
  };
}

async function assertOutputsUnchanged(
  targets: Awaited<ReturnType<typeof getFeedbackTargets>>,
  snapshot: Awaited<ReturnType<typeof getMutationSnapshot>>
) {
  const [agentRun, insight, doctorSummary, sourceReferences] = await Promise.all([
    targets.insight.agentRunId
      ? prisma.agentRun.findUnique({
          where: { id: targets.insight.agentRunId },
          select: { outputJson: true },
        })
      : null,
    prisma.insight.findUniqueOrThrow({
      where: { id: targets.insight.id },
      select: { summary: true },
    }),
    prisma.doctorSummary.findUniqueOrThrow({
      where: { id: targets.doctorSummary.id },
      select: { summaryJson: true },
    }),
    prisma.sourceReference.findMany({
      where: {
        OR: [
          { outputType: "insight", outputId: targets.insight.id },
          { outputType: "doctor_summary", outputId: targets.doctorSummary.id },
        ],
      },
      orderBy: { id: "asc" },
    }),
  ]);

  assert(
    (agentRun?.outputJson ?? null) === snapshot.agentRunOutputJson,
    "Feedback must not modify AgentRun.outputJson."
  );
  assert(
    insight.summary === snapshot.insightSummary,
    "Feedback must not modify Insight.summary."
  );
  assert(
    doctorSummary.summaryJson === snapshot.doctorSummaryJson,
    "Feedback must not modify DoctorSummary.summaryJson."
  );
  assert(
    JSON.stringify(sourceReferences) === snapshot.sourceReferencesJson,
    "Feedback must not modify source references."
  );
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

main()
  .catch((error) => {
    logFeedbackEvent({
      feedbackTargetType: "validation",
      feedbackState: "failed",
      failureReason: error instanceof Error ? error.message : String(error),
    });
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
