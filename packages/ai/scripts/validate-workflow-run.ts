import { prisma } from "@medora/db";
import {
  MockLLMProvider,
  MockSafetyGuard,
  MockSourceGroundedWorkflow,
  WorkflowRunner,
  type MockWorkflowOutput,
} from "../index.js";

async function main() {
  const { patient, document, timelineEvent } = await ensureScenario();

  const mockOutput: MockWorkflowOutput = {
    title: "Mock glucose document review",
    summary:
      "The uploaded glucose log was processed as a mock workflow output with source grounding.",
    safetyNote:
      "This is not medical advice. Discuss glucose patterns with a qualified clinician.",
    confidence: 0.86,
  };

  const runner = new WorkflowRunner({
    db: prisma,
    llm: new MockLLMProvider({
      structuredResponses: {
        MockWorkflowOutput: mockOutput,
      },
    }),
    safety: new MockSafetyGuard({
      status: "allowed",
      reasons: ["Mock output is cautious, source-grounded, and contains no medical advice."],
    }),
  });

  const result = await runner.run(
    new MockSourceGroundedWorkflow(),
    {
      patientId: patient.id,
      outputType: "timeline_event",
      outputId: timelineEvent.id,
      sourceType: "health_document",
      sourceId: document.id,
    },
    {
      patientId: patient.id,
      locale: "en",
    }
  );

  const agentRun = await prisma.agentRun.findUniqueOrThrow({
    where: { id: result.agentRunId },
  });
  const sourceReferenceCount = await prisma.sourceReference.count({
    where: { agentRunId: result.agentRunId },
  });
  const safetyReview = await prisma.safetyReview.findFirstOrThrow({
    where: { agentRunId: result.agentRunId },
  });

  assert(agentRun.state === "completed", "AgentRun should complete");
  assert(agentRun.safetyStatus === "allowed", "AgentRun should store safety status");
  assert(agentRun.outputJson !== null, "AgentRun should store validated output");
  assert(agentRun.inputHash !== null, "AgentRun should store input hash");
  assert(agentRun.modelProvider === "mock", "AgentRun should store provider name");
  assert(agentRun.modelName !== null, "AgentRun should store model name");
  assert(sourceReferenceCount > 0, "Workflow should create SourceReference records");
  assert(safetyReview.status === "allowed", "Workflow should persist SafetyReview");

  console.log(
    JSON.stringify(
      {
        ok: true,
        agentRunId: result.agentRunId,
        agentRunState: agentRun.state,
        inputHash: agentRun.inputHash,
        modelProvider: agentRun.modelProvider,
        modelName: agentRun.modelName,
        safetyStatus: agentRun.safetyStatus,
        sourceReferenceCount,
        safetyReviewStatus: safetyReview.status,
      },
      null,
      2
    )
  );
}

async function ensureScenario() {
  const user = await prisma.user.upsert({
    where: { email: "ai-validation@medora.local" },
    update: {},
    create: {
      email: "ai-validation@medora.local",
      name: "AI Validation User",
    },
  });

  const patient =
    (await prisma.patientProfile.findFirst({
      where: {
        userId: user.id,
        displayName: "AI Workflow Validation Patient",
      },
    })) ??
    (await prisma.patientProfile.create({
      data: {
        userId: user.id,
        displayName: "AI Workflow Validation Patient",
        age: 52,
        sex: "female",
        state: "active",
        primaryHealthGoal: "Understand glucose trends safely",
        locale: "en",
      },
    }));

  const fileObject = await prisma.fileObject.create({
    data: {
      patientId: patient.id,
      originalFilename: "mock-glucose-log.txt",
      mimeType: "text/plain",
      sizeBytes: 128,
      storageProvider: "local",
      storageKey: "validation/mock-glucose-log.txt",
      state: "ready_for_processing",
    },
  });

  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      fileObjectId: fileObject.id,
      type: "glucose_log",
      source: "file_upload",
      title: "Mock Glucose Log",
      state: "ready_for_extraction",
      language: "en",
      summary: "Mock glucose values for AI workflow validation.",
    },
  });

  const timelineEvent = await prisma.timelineEvent.create({
    data: {
      patientId: patient.id,
      eventType: "document_processed",
      title: "Mock workflow validation output",
      description: "Target output record for source reference validation.",
      occurredAt: new Date(),
      state: "confirmed",
      sourceType: "health_document",
      sourceId: document.id,
    },
  });

  return { patient, document, timelineEvent };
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
