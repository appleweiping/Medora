import { prisma, PrismaIngestionService } from "../index.js";

function assertRecord(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function ensurePatientProfile(): Promise<string> {
  const existing = await prisma.patientProfile.findFirst({
    select: { id: true },
  });

  if (existing) {
    return existing.id;
  }

  const user = await prisma.user.create({
    data: {
      email: "ingestion.validation@medora.local",
      name: "Ingestion Validation",
    },
  });

  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Ingestion Validation Patient",
      state: "active",
      primaryHealthGoal: "Validate ingestion pipeline skeleton.",
      locale: "en",
    },
  });

  return patient.id;
}

async function main(): Promise<void> {
  const patientId = await ensurePatientProfile();
  const ingestion = new PrismaIngestionService({ db: prisma });

  const result = await ingestion.createTextNote({
    patientId,
    title: "Mock CGM report note",
    text: [
      "Date range: May 1-May 14",
      "Average glucose: 156 mg/dL",
      "Time in range: 68%",
      "Pattern: glucose often elevated after dinner and overnight.",
    ].join("\n"),
  });

  const fileObject = await prisma.fileObject.findUnique({
    where: { id: result.fileObjectId },
  });
  const healthDocument = await prisma.healthDocument.findUnique({
    where: { id: result.healthDocumentId },
  });
  const parsingJob = await prisma.parsingJob.findUnique({
    where: { id: result.parsingJobId },
  });
  const extractionJob = await prisma.extractionJob.findUnique({
    where: { id: result.extractionJobId },
  });
  const timelineEvent = await prisma.timelineEvent.findUnique({
    where: { id: result.timelineEventId },
  });

  assertRecord(fileObject, "FileObject was not created.");
  assertRecord(healthDocument, "HealthDocument was not created.");
  assertRecord(parsingJob, "ParsingJob was not created.");
  assertRecord(extractionJob, "ExtractionJob was not created.");
  assertRecord(timelineEvent, "TimelineEvent was not created.");

  assertRecord(
    fileObject.state === "ready_for_processing",
    `Unexpected FileObject state: ${fileObject.state}`
  );
  assertRecord(
    healthDocument.state === "ready_for_extraction",
    `Unexpected HealthDocument state: ${healthDocument.state}`
  );
  assertRecord(
    parsingJob.state === "completed",
    `Unexpected ParsingJob state: ${parsingJob.state}`
  );
  assertRecord(
    extractionJob.state === "queued",
    `Unexpected ExtractionJob state: ${extractionJob.state}`
  );
  assertRecord(
    timelineEvent.eventType === "document_uploaded" &&
      timelineEvent.state === "confirmed",
    `Unexpected TimelineEvent state: ${timelineEvent.eventType}/${timelineEvent.state}`
  );

  console.log(
    JSON.stringify({
      validated: true,
      fileObjectId: fileObject.id,
      healthDocumentId: healthDocument.id,
      parsingJobId: parsingJob.id,
      extractionJobId: extractionJob.id,
      timelineEventId: timelineEvent.id,
      states: {
        fileObject: fileObject.state,
        healthDocument: healthDocument.state,
        parsingJob: parsingJob.state,
        extractionJob: extractionJob.state,
        timelineEvent: timelineEvent.state,
      },
    })
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
