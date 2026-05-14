import { AlphaRecordService, prisma } from "@medora/db";

async function main() {
  const owner = await createDeletionScenario("owner");
  const other = await createDeletionScenario("other");
  const service = new AlphaRecordService(prisma);
  const result = await service.deletePatientHealthRecord({
    userId: owner.user.id,
    patientId: owner.patient.id,
  });

  const [ownerPatient, ownerDocument, ownerFile, ownerInsightCount, ownerSummaryCount, otherPatient, otherDocument] =
    await Promise.all([
      prisma.patientProfile.findUnique({ where: { id: owner.patient.id } }),
      prisma.healthDocument.findUnique({ where: { id: owner.document.id } }),
      prisma.fileObject.findUnique({ where: { id: owner.fileObject.id } }),
      prisma.insight.count({ where: { patientId: owner.patient.id } }),
      prisma.doctorSummary.count({ where: { patientId: owner.patient.id } }),
      prisma.patientProfile.findUnique({ where: { id: other.patient.id } }),
      prisma.healthDocument.findUnique({ where: { id: other.document.id } }),
    ]);

  assert(ownerPatient?.archivedAt, "Deleted user PatientProfile should be archived.");
  assert(ownerPatient.state === "archived", "Deleted user PatientProfile state should be archived.");
  assert(ownerDocument?.state === "deleted", "Deleted user's HealthDocument should be marked deleted.");
  assert(ownerDocument.deletedAt, "Deleted user's HealthDocument should have deletedAt.");
  assert(ownerFile?.state === "deleted", "Deleted user's FileObject should be marked deleted.");
  assert(ownerFile.deletedAt, "Deleted user's FileObject should have deletedAt.");
  assert(ownerInsightCount === 0, "Deleted user's Insight records should be hard deleted.");
  assert(ownerSummaryCount === 0, "Deleted user's DoctorSummary records should be hard deleted.");
  assert(otherPatient?.archivedAt === null, "Deletion must not archive another user's patient.");
  assert(otherDocument?.state === "processed", "Deletion must not modify another user's document.");

  const normalCounts = await service.countNormalDisplayRecords({
    userId: owner.user.id,
    patientId: owner.patient.id,
  });
  assert(normalCounts.documents === 0, "Deleted documents should not be shown in normal UI.");
  assert(normalCounts.timelineEvents === 0, "Deleted timeline events should not be shown in normal UI.");
  assert(normalCounts.insights === 0, "Deleted insights should not be shown in normal UI.");
  assert(normalCounts.doctorSummaries === 0, "Deleted summaries should not be shown in normal UI.");

  await prisma.user.delete({ where: { id: owner.user.id } });
  await prisma.user.delete({ where: { id: other.user.id } });

  console.log(
    JSON.stringify(
      {
        ok: true,
        deletedPatientId: result.patientId,
        hardDeleted: result.hardDeleted,
        softDeleted: result.softDeleted,
      },
      null,
      2
    )
  );
}

async function createDeletionScenario(label: "owner" | "other") {
  const user = await prisma.user.create({
    data: {
      email: `alpha-deletion-${label}-${Date.now()}@medora.local`,
      name: `Alpha Deletion ${label}`,
    },
  });
  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: `Alpha Deletion ${label}`,
      state: "active",
      locale: "en",
    },
  });
  const fileObject = await prisma.fileObject.create({
    data: {
      patientId: patient.id,
      originalFilename: `${label}.txt`,
      mimeType: "text/plain",
      sizeBytes: 48,
      storageProvider: "local",
      storageKey: `validation/${label}.txt`,
      state: "ready_for_processing",
    },
  });
  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      fileObjectId: fileObject.id,
      type: "glucose_log",
      source: "text_note",
      title: `Deletion validation ${label}`,
      state: "processed",
    },
  });
  const agentRun = await prisma.agentRun.create({
    data: {
      patientId: patient.id,
      workflowName: "GlucoseReviewWorkflow",
      workflowVersion: "0.1.0",
      promptVersion: "validation",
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
      title: `Deletion insight ${label}`,
      summary: "A cautious validation insight.",
      severity: "low",
      confidence: 0.8,
      state: "active",
      safetyStatus: "allowed",
    },
  });
  const doctorSummary = await prisma.doctorSummary.create({
    data: {
      patientId: patient.id,
      agentRunId: agentRun.id,
      title: `Deletion summary ${label}`,
      state: "ready",
      safetyStatus: "allowed",
      summaryJson: JSON.stringify({ oneLineReasonForVisit: "Validation" }),
    },
  });

  await prisma.healthMetric.create({
    data: {
      patientId: patient.id,
      metricType: "average_glucose",
      value: 142,
      unit: "mg/dL",
      sourceDocumentId: document.id,
      sourceAgentRunId: agentRun.id,
      confirmationStatus: "ai_extracted",
    },
  });
  await prisma.timelineEvent.create({
    data: {
      patientId: patient.id,
      eventType: "insight_generated",
      title: `Deletion timeline ${label}`,
      occurredAt: new Date(),
      state: "confirmed",
      sourceType: "insight",
      sourceId: insight.id,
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
      reasonsJson: JSON.stringify(["Validation safe output."]),
    },
  });
  await prisma.sourceReference.create({
    data: {
      patientId: patient.id,
      agentRunId: agentRun.id,
      outputType: "doctor_summary",
      outputId: doctorSummary.id,
      sourceType: "health_document",
      sourceId: document.id,
    },
  });
  await prisma.userFeedback.create({
    data: {
      patientId: patient.id,
      userId: user.id,
      feedbackTargetType: "insight",
      feedbackTargetId: insight.id,
      state: "helpful",
    },
  });

  return { user, patient, fileObject, document, agentRun, insight, doctorSummary };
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
