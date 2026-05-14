import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function json(value: unknown): string {
  return JSON.stringify(value);
}

async function resetDatabase(): Promise<void> {
  await prisma.userFeedback.deleteMany();
  await prisma.safetyReview.deleteMany();
  await prisma.sourceReference.deleteMany();
  await prisma.agentStep.deleteMany();
  await prisma.doctorSummary.deleteMany();
  await prisma.task.deleteMany();
  await prisma.insight.deleteMany();
  await prisma.timelineEvent.deleteMany();
  await prisma.symptomEntry.deleteMany();
  await prisma.glucoseReading.deleteMany();
  await prisma.healthMetric.deleteMany();
  await prisma.extractedFact.deleteMany();
  await prisma.healthDocumentExtraction.deleteMany();
  await prisma.extractionJob.deleteMany();
  await prisma.parsingJob.deleteMany();
  await prisma.healthDocument.deleteMany();
  await prisma.fileObject.deleteMany();
  await prisma.allergy.deleteMany();
  await prisma.medication.deleteMany();
  await prisma.condition.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.patientProfile.deleteMany();
  await prisma.user.deleteMany();
}

async function main(): Promise<void> {
  await resetDatabase();

  const user = await prisma.user.create({
    data: {
      email: "demo.patient@medora.local",
      name: "Demo Patient",
    },
  });

  const patient = await prisma.patientProfile.create({
    data: {
      userId: user.id,
      displayName: "Demo Metabolic Health Patient",
      age: 52,
      sex: "unknown",
      state: "active",
      primaryHealthGoal:
        "Improve glucose stability before the next endocrinology appointment.",
      locale: "en",
    },
  });

  const fileObject = await prisma.fileObject.create({
    data: {
      patientId: patient.id,
      originalFilename: "may-2026-cgm-report.txt",
      mimeType: "text/plain",
      sizeBytes: 228,
      storageProvider: "local",
      storageKey: "seed/may-2026-cgm-report.txt",
      checksum: "seed-cgm-report",
      state: "ready_for_processing",
    },
  });

  const cgmDocument = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      fileObjectId: fileObject.id,
      type: "cgm_report",
      source: "text_note",
      title: "CGM report, May 1-May 14",
      state: "processed",
      documentDate: new Date("2026-05-14T12:00:00.000Z"),
      dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
      dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
      language: "en",
      summary:
        "CGM-style report with average glucose, time in range, and evening/overnight elevation pattern.",
    },
  });

  const documentRun = await prisma.agentRun.create({
    data: {
      patientId: patient.id,
      workflowName: "DocumentUnderstandingWorkflow",
      workflowVersion: "0.1.0",
      promptVersion: "document-understanding-v0.1.0",
      state: "completed",
      status: "completed",
      modelProvider: "mock",
      modelName: "MockLLMProvider",
      inputJson: json({
        documentId: cgmDocument.id,
        extractedText:
          "Date range: May 1-May 14. Average glucose: 156 mg/dL. Time in range: 68%. Time above range: 28%. Time below range: 4%. Pattern: glucose often elevated after dinner and overnight.",
      }),
      outputJson: json({
        documentType: "cgm_report",
        title: "CGM report, May 1-May 14",
        summary:
          "Average glucose 156 mg/dL with 68% time in range. Evening and overnight elevations were noted.",
        extractedMetrics: [
          { metricType: "average_glucose", value: 156, unit: "mg/dL" },
          { metricType: "time_in_range", value: 68, unit: "%" },
          { metricType: "time_above_range", value: 28, unit: "%" },
          { metricType: "time_below_range", value: 4, unit: "%" },
        ],
      }),
      inputHash: "seed-document-understanding-input",
      safetyStatus: "not_required",
      completedAt: new Date("2026-05-14T12:02:00.000Z"),
    },
  });

  await prisma.agentStep.create({
    data: {
      agentRunId: documentRun.id,
      stepName: "persist_outputs",
      state: "completed",
      inputJson: json({ documentId: cgmDocument.id }),
      outputJson: json({ healthDocumentExtraction: "created" }),
      completedAt: new Date("2026-05-14T12:02:00.000Z"),
    },
  });

  const extraction = await prisma.healthDocumentExtraction.create({
    data: {
      patientId: patient.id,
      documentId: cgmDocument.id,
      agentRunId: documentRun.id,
      status: "completed_with_warnings",
      schemaVersion: "document-understanding-output-v0.1.0",
      confidence: 0.91,
      extractedJson: json({
        documentType: "cgm_report",
        title: "CGM report, May 1-May 14",
        summary:
          "Average glucose 156 mg/dL; time in range 68%; above range 28%; below range 4%.",
        detectedLanguage: "en",
        dateRange: { start: "2026-05-01", end: "2026-05-14" },
        extractedMetrics: [
          { metricType: "average_glucose", value: 156, unit: "mg/dL" },
          { metricType: "time_in_range", value: 68, unit: "%" },
          { metricType: "time_above_range", value: 28, unit: "%" },
          { metricType: "time_below_range", value: 4, unit: "%" },
        ],
        extractedMedications: [],
        extractedSymptoms: [],
        extractedConditions: [],
        timelineEvents: [{ eventType: "document_processed" }],
        confidence: 0.91,
      }),
      warningsJson: json([
        "Meal, exercise, and medication timing context was not present in the source document.",
      ]),
    },
  });

  const averageGlucose = await prisma.healthMetric.create({
    data: {
      patientId: patient.id,
      metricType: "average_glucose",
      value: 156,
      unit: "mg/dL",
      dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
      dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
      sourceDocumentId: cgmDocument.id,
      sourceAgentRunId: documentRun.id,
      confidence: 0.94,
      confirmationStatus: "ai_extracted",
    },
  });

  await prisma.healthMetric.createMany({
    data: [
      {
        patientId: patient.id,
        metricType: "time_in_range",
        value: 68,
        unit: "%",
        dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
        dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
        sourceDocumentId: cgmDocument.id,
        sourceAgentRunId: documentRun.id,
        confidence: 0.94,
        confirmationStatus: "ai_extracted",
      },
      {
        patientId: patient.id,
        metricType: "time_above_range",
        value: 28,
        unit: "%",
        dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
        dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
        sourceDocumentId: cgmDocument.id,
        sourceAgentRunId: documentRun.id,
        confidence: 0.94,
        confirmationStatus: "ai_extracted",
      },
      {
        patientId: patient.id,
        metricType: "time_below_range",
        value: 4,
        unit: "%",
        dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
        dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
        sourceDocumentId: cgmDocument.id,
        sourceAgentRunId: documentRun.id,
        confidence: 0.94,
        confirmationStatus: "ai_extracted",
      },
    ],
  });

  const medicationDocument = await prisma.healthDocument.create({
    data: {
      patientId: patient.id,
      type: "medication_photo",
      source: "text_note",
      title: "Medication label note",
      state: "needs_user_review",
      documentDate: new Date("2026-05-10T09:00:00.000Z"),
      language: "en",
      summary: "Medication label appears to mention Metformin 500 mg twice daily.",
    },
  });

  const medication = await prisma.medication.create({
    data: {
      patientId: patient.id,
      name: "Metformin",
      normalizedName: "metformin",
      dose: "500",
      unit: "mg",
      frequency: "twice daily",
      route: "oral",
      status: "current",
      confirmationStatus: "needs_user_confirmation",
      confidence: 0.82,
      sourceDocumentId: medicationDocument.id,
      sourceAgentRunId: documentRun.id,
    },
  });

  const symptom = await prisma.symptomEntry.create({
    data: {
      patientId: patient.id,
      name: "Tired after dinner",
      severity: "low",
      startedAt: new Date("2026-05-07T19:30:00.000Z"),
      note: "User reports feeling tired after dinner on several days.",
      sourceDocumentId: cgmDocument.id,
      sourceAgentRunId: documentRun.id,
      confirmationStatus: "ai_extracted",
      confidence: 0.78,
    },
  });

  const glucoseRun = await prisma.agentRun.create({
    data: {
      patientId: patient.id,
      workflowName: "GlucoseReviewWorkflow",
      workflowVersion: "0.1.0",
      promptVersion: "glucose-review-v0.1.0",
      state: "completed",
      status: "completed",
      modelProvider: "mock",
      modelName: "MockLLMProvider",
      inputJson: json({
        dateRange: { start: "2026-05-01", end: "2026-05-14" },
        sourceDocumentIds: [cgmDocument.id],
      }),
      outputJson: json({
        overview:
          "The available CGM-style data shows average glucose of 156 mg/dL and several evening or overnight elevations.",
        missingContext: ["meal timing", "exercise timing", "medication timing"],
        safetyNote:
          "This review is based only on the available data and is not a diagnosis or treatment recommendation.",
      }),
      inputHash: "seed-glucose-review-input",
      safetyStatus: "allowed",
      completedAt: new Date("2026-05-14T12:06:00.000Z"),
    },
  });

  const insight = await prisma.insight.create({
    data: {
      patientId: patient.id,
      agentRunId: glucoseRun.id,
      category: "glucose_pattern",
      title: "Evening glucose appears higher in this report",
      summary:
        "The report notes evening and overnight elevations. Meal, exercise, and medication timing context is missing, so the cause cannot be determined from this data alone.",
      detailsJson: json({
        keyPatterns: [
          {
            title: "Evening and overnight elevations",
            evidence: ["CGM report May 1-May 14"],
            confidence: 0.77,
          },
        ],
        questionsForDoctor: [
          "Could this evening pattern be worth reviewing with my current care plan?",
          "What additional context should I track before the next visit?",
        ],
        suggestedObservations: [
          "Record dinner content and timing for several days.",
          "Record exercise timing when available.",
        ],
      }),
      severity: "low",
      confidence: 0.77,
      state: "active",
      safetyStatus: "allowed",
    },
  });

  const safetyReview = await prisma.safetyReview.create({
    data: {
      patientId: patient.id,
      agentRunId: glucoseRun.id,
      reviewedOutputType: "insight",
      reviewedOutputId: insight.id,
      status: "allowed",
      flagsJson: json([]),
      reasonsJson: json([
        "Uses cautious language.",
        "Does not diagnose or recommend medication or insulin changes.",
        "Includes missing context and clinician discussion language.",
      ]),
      originalOutputJson: json({
        title: insight.title,
        summary: insight.summary,
      }),
    },
  });

  const doctorRun = await prisma.agentRun.create({
    data: {
      patientId: patient.id,
      workflowName: "DoctorSummaryWorkflow",
      workflowVersion: "0.1.0",
      promptVersion: "doctor-summary-v0.1.0",
      state: "completed",
      status: "completed",
      modelProvider: "mock",
      modelName: "MockLLMProvider",
      inputJson: json({
        dateRange: { start: "2026-05-01", end: "2026-05-14" },
        purpose: "Endocrinology follow-up",
      }),
      outputJson: json({
        oneLineReasonForVisit:
          "Review recent CGM-style glucose report and prepare questions about evening elevations.",
      }),
      inputHash: "seed-doctor-summary-input",
      safetyStatus: "allowed",
      completedAt: new Date("2026-05-14T12:10:00.000Z"),
    },
  });

  const doctorSummary = await prisma.doctorSummary.create({
    data: {
      patientId: patient.id,
      agentRunId: doctorRun.id,
      title: "Endocrinology visit prep, May 2026",
      purpose: "Prepare for upcoming endocrinology appointment",
      specialty: "endocrinology",
      dateRangeStart: new Date("2026-05-01T00:00:00.000Z"),
      dateRangeEnd: new Date("2026-05-14T23:59:59.000Z"),
      state: "needs_user_review",
      safetyStatus: "allowed",
      summaryJson: json({
        oneLineReasonForVisit:
          "Review recent glucose report and discuss evening/overnight elevations.",
        patientContext:
          "Adult patient managing type 2 diabetes or metabolic health goals.",
        recentChanges: [
          "CGM-style report uploaded for May 1-May 14.",
          "Medication label note mentions Metformin 500 mg twice daily and needs confirmation.",
        ],
        keyDataPoints: [
          "Average glucose: 156 mg/dL.",
          "Time in range: 68%.",
          "Time above range: 28%.",
          "Time below range: 4%.",
        ],
        currentMedications: [
          "Metformin 500 mg twice daily, extracted from a note and awaiting user confirmation.",
        ],
        symptomsAndConcerns: [
          "Tired after dinner on several days, based on user note.",
        ],
        questionsForDoctor: [
          "What additional context would help interpret evening elevations?",
          "Should I track meal, exercise, or medication timing before the next visit?",
        ],
        attachmentsToBring: ["CGM report, May 1-May 14"],
        conciseSummaryForDoctor:
          "Available data shows average glucose 156 mg/dL with 68% time in range and noted evening/overnight elevations. Meal, exercise, and medication timing context is missing.",
        safetyNote:
          "This summary is intended to help communicate with a clinician. Please review it for accuracy before sharing.",
      }),
    },
  });

  const doctorSafetyReview = await prisma.safetyReview.create({
    data: {
      patientId: patient.id,
      agentRunId: doctorRun.id,
      reviewedOutputType: "doctor_summary",
      reviewedOutputId: doctorSummary.id,
      status: "allowed",
      flagsJson: json([]),
      reasonsJson: json([
        "Doctor summary is communication support.",
        "Does not diagnose, prescribe, or recommend medication or insulin changes.",
        "Includes user review language before sharing.",
      ]),
      originalOutputJson: json({
        title: doctorSummary.title,
        summaryJson: doctorSummary.summaryJson,
      }),
    },
  });

  await prisma.timelineEvent.createMany({
    data: [
      {
        patientId: patient.id,
        eventType: "profile_created",
        title: "Patient profile created",
        occurredAt: new Date("2026-05-14T11:50:00.000Z"),
        state: "confirmed",
        sourceType: "user_note",
        sourceId: patient.id,
      },
      {
        patientId: patient.id,
        eventType: "document_uploaded",
        title: "CGM report uploaded",
        description: "CGM-style report for May 1-May 14.",
        occurredAt: new Date("2026-05-14T12:00:00.000Z"),
        state: "confirmed",
        sourceType: "health_document",
        sourceId: cgmDocument.id,
        metadataJson: json({ documentType: "cgm_report" }),
      },
      {
        patientId: patient.id,
        eventType: "metric_recorded",
        title: "Average glucose extracted",
        description: "Average glucose 156 mg/dL extracted from CGM-style report.",
        occurredAt: new Date("2026-05-14T12:02:00.000Z"),
        state: "pending_confirmation",
        sourceType: "health_metric",
        sourceId: averageGlucose.id,
      },
      {
        patientId: patient.id,
        eventType: "medication_detected",
        title: "Medication detected",
        description: "Metformin 500 mg twice daily needs confirmation.",
        occurredAt: new Date("2026-05-14T12:03:00.000Z"),
        state: "pending_confirmation",
        sourceType: "medication",
        sourceId: medication.id,
      },
      {
        patientId: patient.id,
        eventType: "symptom_logged",
        title: "Symptom note logged",
        description: "Tired after dinner on several days.",
        occurredAt: new Date("2026-05-14T12:04:00.000Z"),
        state: "pending_confirmation",
        sourceType: "symptom_entry",
        sourceId: symptom.id,
      },
      {
        patientId: patient.id,
        eventType: "insight_generated",
        title: "Glucose insight generated",
        description: "Source-grounded insight passed safety review.",
        occurredAt: new Date("2026-05-14T12:06:00.000Z"),
        state: "confirmed",
        sourceType: "timeline_event",
        sourceId: insight.id,
      },
      {
        patientId: patient.id,
        eventType: "doctor_summary_generated",
        title: "Doctor summary generated",
        description: "Doctor summary created and marked for user review.",
        occurredAt: new Date("2026-05-14T12:10:00.000Z"),
        state: "confirmed",
        sourceType: "timeline_event",
        sourceId: doctorSummary.id,
      },
    ],
  });

  await prisma.sourceReference.createMany({
    data: [
      {
        patientId: patient.id,
        agentRunId: documentRun.id,
        outputType: "health_document_extraction",
        outputId: extraction.id,
        sourceType: "health_document",
        sourceId: cgmDocument.id,
        quote: "Average glucose: 156 mg/dL. Time in range: 68%.",
        metadataJson: json({ page: 1 }),
      },
      {
        patientId: patient.id,
        agentRunId: glucoseRun.id,
        outputType: "insight",
        outputId: insight.id,
        sourceType: "health_document",
        sourceId: cgmDocument.id,
        quote: "Pattern: glucose often elevated after dinner and overnight.",
        metadataJson: json({ safetyReviewId: safetyReview.id }),
      },
      {
        patientId: patient.id,
        agentRunId: glucoseRun.id,
        outputType: "insight",
        outputId: insight.id,
        sourceType: "health_metric",
        sourceId: averageGlucose.id,
        quote: "Average glucose: 156 mg/dL.",
      },
      {
        patientId: patient.id,
        agentRunId: doctorRun.id,
        outputType: "doctor_summary",
        outputId: doctorSummary.id,
        sourceType: "health_document",
        sourceId: cgmDocument.id,
        quote: "Date range: May 1-May 14.",
        metadataJson: json({ safetyReviewId: doctorSafetyReview.id }),
      },
      {
        patientId: patient.id,
        agentRunId: doctorRun.id,
        outputType: "doctor_summary",
        outputId: doctorSummary.id,
        sourceType: "medication",
        sourceId: medication.id,
        quote: "Medication label appears to mention Metformin 500mg twice daily.",
      },
    ],
  });

  console.log(
    json({
      seeded: true,
      userId: user.id,
      patientId: patient.id,
      healthDocumentId: cgmDocument.id,
      insightId: insight.id,
      safetyReviewId: safetyReview.id,
      doctorSummaryId: doctorSummary.id,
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
