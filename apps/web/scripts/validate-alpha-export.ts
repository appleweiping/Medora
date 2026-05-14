import { AlphaRecordService, prisma } from "@medora/db";

const demoEmail = "demo.patient@medora.local";

async function main() {
  const { user, patient } = await ensureDemoPatient();
  const outsider = await createOutsiderRecord();
  const exportJson = await new AlphaRecordService(prisma).exportPatientHealthRecord({
    userId: user.id,
    patientId: patient.id,
  });
  const serialized = JSON.stringify(exportJson);

  assert(exportJson.version === "medora-alpha-export-v1", "Export version should be stable.");
  assert(Boolean(exportJson.generatedAt), "Export should include generatedAt.");
  assert(exportJson.patientProfile, "Export should include PatientProfile.");
  assert(Array.isArray(exportJson.records.healthDocuments), "Export should include HealthDocument metadata.");
  assert(Array.isArray(exportJson.records.healthDocumentExtractions), "Export should include HealthDocumentExtraction.");
  assert(Array.isArray(exportJson.records.healthMetrics), "Export should include HealthMetric.");
  assert(Array.isArray(exportJson.records.glucoseReadings), "Export should include GlucoseReading.");
  assert(Array.isArray(exportJson.records.medications), "Export should include Medication.");
  assert(Array.isArray(exportJson.records.symptomEntries), "Export should include SymptomEntry.");
  assert(Array.isArray(exportJson.records.timelineEvents), "Export should include TimelineEvent.");
  assert(Array.isArray(exportJson.records.insights), "Export should include Insight.");
  assert(Array.isArray(exportJson.records.doctorSummaries), "Export should include DoctorSummary.");
  assert(Array.isArray(exportJson.aiAudit.sourceReferences), "Export should include SourceReference.");
  assert(Array.isArray(exportJson.aiAudit.safetyReviews), "Export should include SafetyReview.");
  assert(Array.isArray(exportJson.aiAudit.userFeedback), "Export should include UserFeedback.");
  assert(Array.isArray(exportJson.aiAudit.agentRuns), "Export should include AgentRun metadata.");
  assert(
    exportJson.aiAudit.agentRuns.every((run) =>
      Object.prototype.hasOwnProperty.call(run as Record<string, unknown>, "outputJson")
    ),
    "AgentRun export should include outputJson field."
  );
  assert(
    /not medical advice/i.test(exportJson.readme.safetyNotice),
    "Export README should state that the export is not medical advice."
  );
  assert(
    exportJson.readme.excluded.some((item) => /raw local file contents/i.test(item)),
    "Export README should state that raw local file contents are excluded."
  );
  assert(!serialized.includes(outsider.user.id), "Export must not include another user's id.");
  assert(!serialized.includes(outsider.user.email), "Export must not include another user's email.");
  assert(!serialized.includes(outsider.patient.id), "Export must not include another user's patient.");
  assert(!serialized.includes(outsider.document.id), "Export must not include another user's document.");
  assert(!serialized.includes("storageKey"), "Export must not expose raw storage keys.");

  await prisma.user.delete({ where: { id: outsider.user.id } });

  console.log(
    JSON.stringify(
      {
        ok: true,
        patientId: patient.id,
        healthDocuments: exportJson.records.healthDocuments.length,
        agentRuns: exportJson.aiAudit.agentRuns.length,
      },
      null,
      2
    )
  );
}

async function ensureDemoPatient() {
  const user = await prisma.user.findUnique({ where: { email: demoEmail } });
  assert(user, "Demo user should exist after seed.");
  const patient = await prisma.patientProfile.findFirst({
    where: { userId: user.id, archivedAt: null, state: { not: "archived" } },
    orderBy: { createdAt: "desc" },
  });
  assert(patient, "Demo patient should exist after seed.");
  return { user, patient };
}

async function createOutsiderRecord() {
  const user = await prisma.user.create({
    data: {
      email: `alpha-export-outsider-${Date.now()}@medora.local`,
      name: "Alpha Export Outsider",
    },
  });
  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Alpha Export Outsider",
      state: "active",
      locale: "en",
    },
  });
  const document = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      type: "doctor_note",
      source: "text_note",
      title: "Outsider document must not export",
      state: "processed",
    },
  });

  return { user, patient, document };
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
