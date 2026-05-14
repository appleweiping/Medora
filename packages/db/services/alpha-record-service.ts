import type { PrismaClient } from "@prisma/client";

import type { DatabaseClient } from "../client/index.js";

export const DisplayableSafetyStatuses = ["allowed", "rewritten"] as const;
export const HighRiskSafetyStatuses = [
  "blocked",
  "needs_clinician_review",
  "failed",
] as const;
export const DisplayableInsightStates = [
  "active",
  "needs_user_context",
  "user_acknowledged",
  "included_in_doctor_summary",
] as const;
export const DisplayableDoctorSummaryStates = [
  "ready",
  "needs_user_review",
  "user_approved",
  "exported",
] as const;

type PatientSelection = {
  userId: string;
  patientId?: string;
};

export type AlphaHealthRecordExport = {
  version: "medora-alpha-export-v1";
  generatedAt: string;
  readme: {
    title: string;
    purpose: string;
    safetyNotice: string;
    excluded: string[];
  };
  owner: {
    userId: string;
    email: string;
    name: string | null;
  };
  patientProfile: unknown;
  records: {
    healthDocuments: unknown[];
    healthDocumentExtractions: unknown[];
    healthMetrics: unknown[];
    glucoseReadings: unknown[];
    medications: unknown[];
    symptomEntries: unknown[];
    timelineEvents: unknown[];
    insights: unknown[];
    doctorSummaries: unknown[];
  };
  aiAudit: {
    agentRuns: unknown[];
    sourceReferences: unknown[];
    safetyReviews: unknown[];
    userFeedback: unknown[];
  };
};

export type AlphaDeletionResult = {
  patientId: string;
  deletedAt: string;
  before: AlphaRecordCounts;
  hardDeleted: AlphaRecordCounts;
  softDeleted: {
    patientProfile: number;
    fileObjects: number;
    healthDocuments: number;
  };
};

export type AlphaRecordCounts = {
  patientProfiles: number;
  fileObjects: number;
  healthDocuments: number;
  healthDocumentExtractions: number;
  extractedFacts: number;
  healthMetrics: number;
  glucoseReadings: number;
  medications: number;
  symptomEntries: number;
  timelineEvents: number;
  insights: number;
  doctorSummaries: number;
  sourceReferences: number;
  safetyReviews: number;
  userFeedback: number;
  agentRuns: number;
  agentSteps: number;
  parsingJobs: number;
  extractionJobs: number;
  conditions: number;
  allergies: number;
  tasks: number;
};

export class AlphaRecordService {
  constructor(private readonly db: DatabaseClient) {}

  async getActivePatientForUser(input: PatientSelection) {
    const patientWhere = {
      userId: input.userId,
      archivedAt: null,
      state: { not: "archived" },
      ...(input.patientId ? { id: input.patientId } : {}),
    };

    return this.db.patientProfile.findFirst({
      where: patientWhere,
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async ensurePatientForUser(input: {
    userId: string;
    displayName?: string;
    primaryHealthGoal?: string;
    locale?: string;
  }) {
    const existing = await this.getActivePatientForUser({ userId: input.userId });

    if (existing) {
      return existing;
    }

    return this.db.patientProfile.create({
      data: {
        userId: input.userId,
        displayName: input.displayName ?? "Private Alpha Patient",
        state: "active",
        primaryHealthGoal: input.primaryHealthGoal,
        locale: input.locale ?? "en",
      },
      include: { user: true },
    });
  }

  async assertPatientOwnedByUser(input: PatientSelection) {
    const patient = await this.getActivePatientForUser(input);

    if (!patient) {
      throw new Error("Patient profile was not found for the current alpha user.");
    }

    return patient;
  }

  async exportPatientHealthRecord(
    input: PatientSelection
  ): Promise<AlphaHealthRecordExport> {
    const patient = await this.assertPatientOwnedByUser(input);
    const [
      healthDocuments,
      healthDocumentExtractions,
      healthMetrics,
      glucoseReadings,
      medications,
      symptomEntries,
      timelineEvents,
      insights,
      doctorSummaries,
      sourceReferences,
      safetyReviews,
      userFeedback,
      agentRuns,
    ] = await Promise.all([
      this.db.healthDocument.findMany({
        where: { patientId: patient.id },
        include: { fileObject: true },
        orderBy: { createdAt: "asc" },
      }),
      this.db.healthDocumentExtraction.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.healthMetric.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.glucoseReading.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.medication.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.symptomEntry.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.timelineEvent.findMany({
        where: { patientId: patient.id },
        orderBy: { occurredAt: "asc" },
      }),
      this.db.insight.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.doctorSummary.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.sourceReference.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.safetyReview.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
      this.db.userFeedback.findMany({
        where: { patientId: patient.id, userId: patient.userId },
        orderBy: { createdAt: "asc" },
      }),
      this.db.agentRun.findMany({
        where: { patientId: patient.id },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return {
      version: "medora-alpha-export-v1",
      generatedAt: new Date().toISOString(),
      readme: {
        title: "Medora private-alpha health record export",
        purpose:
          "This JSON file contains user-owned personal health record data and AI audit records from Medora.",
        safetyNotice:
          "This export is not medical advice. AI-extracted information may contain errors and should be reviewed for accuracy with a clinician when appropriate.",
        excluded: [
          "Raw local file contents are not included.",
          "Local storage paths and storage keys are not included.",
          "No compliance or medical-device readiness claim is made by this export.",
        ],
      },
      owner: {
        userId: patient.user.id,
        email: patient.user.email,
        name: patient.user.name,
      },
      patientProfile: serializePatientProfile(patient),
      records: {
        healthDocuments: healthDocuments.map(serializeHealthDocument),
        healthDocumentExtractions: healthDocumentExtractions.map((record) => ({
          ...record,
          extractedJson: parseJson(record.extractedJson),
          warningsJson: parseJson(record.warningsJson),
        })),
        healthMetrics,
        glucoseReadings,
        medications,
        symptomEntries,
        timelineEvents: timelineEvents.map((record) => ({
          ...record,
          metadataJson: parseJson(record.metadataJson),
        })),
        insights: insights.map((record) => ({
          ...record,
          detailsJson: parseJson(record.detailsJson),
        })),
        doctorSummaries: doctorSummaries.map((record) => ({
          ...record,
          summaryJson: parseJson(record.summaryJson),
        })),
      },
      aiAudit: {
        agentRuns: agentRuns.map((record) => ({
          id: record.id,
          patientId: record.patientId,
          workflowName: record.workflowName,
          workflowVersion: record.workflowVersion,
          promptVersion: record.promptVersion,
          state: record.state,
          status: record.status,
          modelProvider: record.modelProvider,
          modelName: record.modelName,
          inputHash: record.inputHash,
          safetyStatus: record.safetyStatus,
          errorMessage: record.errorMessage,
          outputJson: parseJson(record.outputJson),
          startedAt: record.startedAt,
          completedAt: record.completedAt,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        })),
        sourceReferences: sourceReferences.map((record) => ({
          ...record,
          metadataJson: parseJson(record.metadataJson),
        })),
        safetyReviews: safetyReviews.map((record) => ({
          ...record,
          flagsJson: parseJson(record.flagsJson),
          reasonsJson: parseJson(record.reasonsJson),
          originalOutputJson: parseJson(record.originalOutputJson),
          rewrittenOutputJson: parseJson(record.rewrittenOutputJson),
        })),
        userFeedback,
      },
    };
  }

  async deletePatientHealthRecord(input: PatientSelection): Promise<AlphaDeletionResult> {
    const patient = await this.assertPatientOwnedByUser(input);
    const deletedAt = new Date();

    return this.db.$transaction(async (tx) => {
      const before = await countPatientRecords(tx, patient.id);
      const agentRuns = await tx.agentRun.findMany({
        where: { patientId: patient.id },
        select: { id: true },
      });
      const agentRunIds = agentRuns.map((run) => run.id);

      const [
        userFeedback,
        sourceReferences,
        safetyReviews,
        healthDocumentExtractions,
        extractedFacts,
        agentSteps,
        tasks,
        doctorSummaries,
        insights,
        timelineEvents,
        symptomEntries,
        glucoseReadings,
        healthMetrics,
        extractionJobs,
        parsingJobs,
        medications,
        conditions,
        allergies,
        agentRunDeletes,
      ] = await Promise.all([
        tx.userFeedback.deleteMany({ where: { patientId: patient.id } }),
        tx.sourceReference.deleteMany({ where: { patientId: patient.id } }),
        tx.safetyReview.deleteMany({ where: { patientId: patient.id } }),
        tx.healthDocumentExtraction.deleteMany({ where: { patientId: patient.id } }),
        tx.extractedFact.deleteMany({ where: { patientId: patient.id } }),
        agentRunIds.length > 0
          ? tx.agentStep.deleteMany({ where: { agentRunId: { in: agentRunIds } } })
          : Promise.resolve({ count: 0 }),
        tx.task.deleteMany({ where: { patientId: patient.id } }),
        tx.doctorSummary.deleteMany({ where: { patientId: patient.id } }),
        tx.insight.deleteMany({ where: { patientId: patient.id } }),
        tx.timelineEvent.deleteMany({ where: { patientId: patient.id } }),
        tx.symptomEntry.deleteMany({ where: { patientId: patient.id } }),
        tx.glucoseReading.deleteMany({ where: { patientId: patient.id } }),
        tx.healthMetric.deleteMany({ where: { patientId: patient.id } }),
        tx.extractionJob.deleteMany({ where: { patientId: patient.id } }),
        tx.parsingJob.deleteMany({ where: { patientId: patient.id } }),
        tx.medication.deleteMany({ where: { patientId: patient.id } }),
        tx.condition.deleteMany({ where: { patientId: patient.id } }),
        tx.allergy.deleteMany({ where: { patientId: patient.id } }),
        tx.agentRun.deleteMany({ where: { patientId: patient.id } }),
      ]);

      const [healthDocuments, fileObjects] = await Promise.all([
        tx.healthDocument.updateMany({
          where: { patientId: patient.id },
          data: {
            state: "deleted",
            archivedAt: deletedAt,
            deletedAt,
          },
        }),
        tx.fileObject.updateMany({
          where: { patientId: patient.id },
          data: {
            state: "deleted",
            deletedAt,
          },
        }),
      ]);

      await tx.patientProfile.update({
        where: { id: patient.id },
        data: {
          state: "archived",
          archivedAt: deletedAt,
        },
      });

      return {
        patientId: patient.id,
        deletedAt: deletedAt.toISOString(),
        before,
        hardDeleted: {
          patientProfiles: 0,
          fileObjects: 0,
          healthDocuments: 0,
          healthDocumentExtractions: healthDocumentExtractions.count,
          extractedFacts: extractedFacts.count,
          healthMetrics: healthMetrics.count,
          glucoseReadings: glucoseReadings.count,
          medications: medications.count,
          symptomEntries: symptomEntries.count,
          timelineEvents: timelineEvents.count,
          insights: insights.count,
          doctorSummaries: doctorSummaries.count,
          sourceReferences: sourceReferences.count,
          safetyReviews: safetyReviews.count,
          userFeedback: userFeedback.count,
          agentRuns: agentRunDeletes.count,
          agentSteps: agentSteps.count,
          parsingJobs: parsingJobs.count,
          extractionJobs: extractionJobs.count,
          conditions: conditions.count,
          allergies: allergies.count,
          tasks: tasks.count,
        },
        softDeleted: {
          patientProfile: 1,
          fileObjects: fileObjects.count,
          healthDocuments: healthDocuments.count,
        },
      };
    });
  }

  async countNormalDisplayRecords(input: PatientSelection): Promise<{
    patient: { id: string; archivedAt: Date | null; state: string } | null;
    documents: number;
    timelineEvents: number;
    insights: number;
    doctorSummaries: number;
  }> {
    const patient = await this.db.patientProfile.findFirst({
      where: {
        userId: input.userId,
        ...(input.patientId ? { id: input.patientId } : {}),
      },
      select: { id: true, archivedAt: true, state: true },
      orderBy: { createdAt: "desc" },
    });

    if (!patient || patient.archivedAt || patient.state === "archived") {
      return {
        patient,
        documents: 0,
        timelineEvents: 0,
        insights: 0,
        doctorSummaries: 0,
      };
    }

    const [documents, timelineEvents, insights, doctorSummaries] = await Promise.all([
      this.db.healthDocument.count({
        where: activeHealthDocumentWhere(patient.id),
      }),
      this.db.timelineEvent.count({
        where: normalTimelineWhere(patient.id),
      }),
      this.db.insight.count({
        where: displayableInsightWhere(patient.id),
      }),
      this.db.doctorSummary.count({
        where: displayableDoctorSummaryWhere(patient.id),
      }),
    ]);

    return { patient, documents, timelineEvents, insights, doctorSummaries };
  }
}

export function activePatientWhere(userId: string) {
  return {
    userId,
    archivedAt: null,
    state: { not: "archived" },
  };
}

export function activeHealthDocumentWhere(patientId: string) {
  return {
    patientId,
    archivedAt: null,
    deletedAt: null,
    state: { notIn: ["archived", "deleted"] },
  };
}

export function normalTimelineWhere(patientId: string) {
  return {
    patientId,
    state: { notIn: ["hidden", "archived", "deleted"] },
  };
}

export function displayableInsightWhere(patientId: string) {
  return {
    patientId,
    safetyStatus: { in: [...DisplayableSafetyStatuses] },
    state: { in: [...DisplayableInsightStates] },
  };
}

export function highRiskInsightWhere(patientId: string) {
  return {
    patientId,
    OR: [
      { safetyStatus: { in: [...HighRiskSafetyStatuses] } },
      { state: "blocked" },
    ],
  };
}

export function displayableDoctorSummaryWhere(patientId: string) {
  return {
    patientId,
    safetyStatus: { in: [...DisplayableSafetyStatuses] },
    state: { in: [...DisplayableDoctorSummaryStates] },
  };
}

export function highRiskDoctorSummaryWhere(patientId: string) {
  return {
    patientId,
    OR: [
      { safetyStatus: { in: [...HighRiskSafetyStatuses] } },
      { state: "failed" },
    ],
  };
}

type PatientRecordCounterClient = Pick<
  PrismaClient,
  | "agentRun"
  | "agentStep"
  | "allergy"
  | "condition"
  | "doctorSummary"
  | "extractionJob"
  | "extractedFact"
  | "fileObject"
  | "glucoseReading"
  | "healthDocument"
  | "healthDocumentExtraction"
  | "healthMetric"
  | "insight"
  | "medication"
  | "parsingJob"
  | "patientProfile"
  | "safetyReview"
  | "sourceReference"
  | "symptomEntry"
  | "task"
  | "timelineEvent"
  | "userFeedback"
>;

async function countPatientRecords(
  db: PatientRecordCounterClient,
  patientId: string
): Promise<AlphaRecordCounts> {
  const agentRuns = await db.agentRun.findMany({
    where: { patientId },
    select: { id: true },
  });
  const agentRunIds = agentRuns.map((run) => run.id);
  const [
    patientProfiles,
    fileObjects,
    healthDocuments,
    healthDocumentExtractions,
    extractedFacts,
    healthMetrics,
    glucoseReadings,
    medications,
    symptomEntries,
    timelineEvents,
    insights,
    doctorSummaries,
    sourceReferences,
    safetyReviews,
    userFeedback,
    agentSteps,
    parsingJobs,
    extractionJobs,
    conditions,
    allergies,
    tasks,
  ] = await Promise.all([
    db.patientProfile.count({ where: { id: patientId } }),
    db.fileObject.count({ where: { patientId } }),
    db.healthDocument.count({ where: { patientId } }),
    db.healthDocumentExtraction.count({ where: { patientId } }),
    db.extractedFact.count({ where: { patientId } }),
    db.healthMetric.count({ where: { patientId } }),
    db.glucoseReading.count({ where: { patientId } }),
    db.medication.count({ where: { patientId } }),
    db.symptomEntry.count({ where: { patientId } }),
    db.timelineEvent.count({ where: { patientId } }),
    db.insight.count({ where: { patientId } }),
    db.doctorSummary.count({ where: { patientId } }),
    db.sourceReference.count({ where: { patientId } }),
    db.safetyReview.count({ where: { patientId } }),
    db.userFeedback.count({ where: { patientId } }),
    agentRunIds.length > 0
      ? db.agentStep.count({ where: { agentRunId: { in: agentRunIds } } })
      : Promise.resolve(0),
    db.parsingJob.count({ where: { patientId } }),
    db.extractionJob.count({ where: { patientId } }),
    db.condition.count({ where: { patientId } }),
    db.allergy.count({ where: { patientId } }),
    db.task.count({ where: { patientId } }),
  ]);

  return {
    patientProfiles,
    fileObjects,
    healthDocuments,
    healthDocumentExtractions,
    extractedFacts,
    healthMetrics,
    glucoseReadings,
    medications,
    symptomEntries,
    timelineEvents,
    insights,
    doctorSummaries,
    sourceReferences,
    safetyReviews,
    userFeedback,
    agentRuns: agentRuns.length,
    agentSteps,
    parsingJobs,
    extractionJobs,
    conditions,
    allergies,
    tasks,
  };
}

function serializePatientProfile(
  patient: Awaited<ReturnType<AlphaRecordService["assertPatientOwnedByUser"]>>
) {
  const { user: _user, ...profile } = patient;
  return profile;
}

function serializeHealthDocument(
  document: Awaited<
    ReturnType<DatabaseClient["healthDocument"]["findMany"]>
  >[number] & {
    fileObject?: {
      id: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      storageProvider: string;
      state: string;
      createdAt: Date;
      updatedAt: Date;
      deletedAt: Date | null;
    } | null;
  }
) {
  const { fileObject, ...metadata } = document;

  return {
    ...metadata,
    fileObject: fileObject
      ? {
          id: fileObject.id,
          originalFilename: fileObject.originalFilename,
          mimeType: fileObject.mimeType,
          sizeBytes: fileObject.sizeBytes,
          storageProvider: fileObject.storageProvider,
          state: fileObject.state,
          createdAt: fileObject.createdAt,
          updatedAt: fileObject.updatedAt,
          deletedAt: fileObject.deletedAt,
        }
      : null,
  };
}

function parseJson(value?: string | null): unknown {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
