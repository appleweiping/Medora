import type { SafetyReviewState } from "@medora/core";
import {
  DoctorSummaryInputSchema,
  DoctorSummaryOutputSchema,
  type DoctorSummaryInput,
  type DoctorSummaryOutput,
} from "../schemas/index.js";
import type {
  AIWorkflow,
  PersistedWorkflowOutput,
  WorkflowContext,
  WorkflowResult,
} from "./AIWorkflow.js";
import { parseOptionalDate, stringifyJson } from "./workflow-utils.js";

export class DoctorSummaryWorkflow
  implements AIWorkflow<DoctorSummaryInput, DoctorSummaryOutput>
{
  readonly name = "DoctorSummaryWorkflow";
  readonly version = "0.1.0";
  readonly promptVersion = "doctor-summary-v0.1.0";
  readonly requiresSafetyReview = true;
  readonly outputSchema = DoctorSummaryOutputSchema;

  async run(
    input: DoctorSummaryInput,
    context: WorkflowContext
  ): Promise<WorkflowResult<DoctorSummaryOutput>> {
    const parsedInput = DoctorSummaryInputSchema.parse(input);
    const [patient, documents, timelineEvents, insights, medications, symptoms, metrics] =
      await Promise.all([
        context.db.patientProfile.findUniqueOrThrow({
          where: { id: context.patientId },
        }),
        context.db.healthDocument.findMany({
          where: { patientId: context.patientId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        context.db.timelineEvent.findMany({
          where: { patientId: context.patientId },
          orderBy: { occurredAt: "desc" },
          take: 20,
        }),
        context.db.insight.findMany({
          where: { patientId: context.patientId, state: { in: ["active", "needs_user_context"] } },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        context.db.medication.findMany({
          where: { patientId: context.patientId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        context.db.symptomEntry.findMany({
          where: { patientId: context.patientId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        context.db.healthMetric.findMany({
          where: { patientId: context.patientId },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      ]);

    const result = await context.llm.generateStructured<DoctorSummaryOutput>({
      schemaName: "DoctorSummaryOutput",
      schema: this.outputSchema,
      promptVersion: this.promptVersion,
      prompt: "Generate a doctor-ready communication summary from stored health records.",
      metadata: {
        workflowName: this.name,
        dateRange: parsedInput.dateRange,
        purpose: parsedInput.purpose,
        specialty: parsedInput.specialty,
        patientName: patient.displayName,
        documentCount: documents.length,
        timelineEventCount: timelineEvents.length,
        insightCount: insights.length,
        medicationCount: medications.length,
        symptomCount: symptoms.length,
        metricCount: metrics.length,
      },
    });

    return {
      output: result.output,
      reviewedOutputType: "doctor_summary",
      sourceReferences: documents.map((document) => ({
        outputType: "agent_run" as const,
        outputId: context.agentRunId,
        sourceType: "health_document" as const,
        sourceId: document.id,
        quote: document.summary ?? document.title ?? undefined,
        metadataJson: {
          workflowName: this.name,
          reviewedOutputType: "doctor_summary",
        },
      })),
    };
  }

  async persist(
    input: DoctorSummaryInput,
    output: DoctorSummaryOutput,
    context: WorkflowContext,
    _workflowResult: WorkflowResult<DoctorSummaryOutput>,
    safetyStatus: SafetyReviewState
  ): Promise<PersistedWorkflowOutput> {
    const parsedInput = DoctorSummaryInputSchema.parse(input);
    const [unconfirmedMedicationCount, unconfirmedConditionCount, unconfirmedSymptomCount] =
      await Promise.all([
        context.db.medication.count({
          where: {
            patientId: context.patientId,
            confirmationStatus: { notIn: ["user_confirmed", "clinician_confirmed"] },
          },
        }),
        context.db.condition.count({
          where: {
            patientId: context.patientId,
            confirmationStatus: { notIn: ["user_confirmed", "clinician_confirmed"] },
          },
        }),
        context.db.symptomEntry.count({
          where: {
            patientId: context.patientId,
            confirmationStatus: { notIn: ["user_confirmed", "clinician_confirmed"] },
          },
        }),
      ]);

    const needsUserReview =
      unconfirmedMedicationCount + unconfirmedConditionCount + unconfirmedSymptomCount > 0;

    const doctorSummary = await context.db.doctorSummary.create({
      data: {
        patientId: context.patientId,
        agentRunId: context.agentRunId,
        title: output.oneLineReasonForVisit,
        purpose: parsedInput.purpose,
        specialty: parsedInput.specialty ?? "general",
        dateRangeStart: parseOptionalDate(parsedInput.dateRange.start),
        dateRangeEnd: parseOptionalDate(parsedInput.dateRange.end),
        state: needsUserReview ? "needs_user_review" : "ready",
        safetyStatus,
        summaryJson: stringifyJson(output),
      },
    });

    const timelineEvent = await context.db.timelineEvent.create({
      data: {
        patientId: context.patientId,
        eventType: "doctor_summary_generated",
        title: "Doctor summary generated",
        description: output.oneLineReasonForVisit,
        occurredAt: new Date(),
        state: "confirmed",
        sourceType: "timeline_event",
        sourceId: undefined,
        metadataJson: stringifyJson({
          doctorSummaryId: doctorSummary.id,
          workflowName: this.name,
          safetyStatus,
          needsUserReview,
        }),
      },
    });

    const sourceDocuments = await context.db.healthDocument.findMany({
      where: { patientId: context.patientId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return {
      primaryOutput: {
        outputType: "doctor_summary",
        outputId: doctorSummary.id,
      },
      sourceReferences: [
        ...sourceDocuments.map((document) => ({
          outputType: "doctor_summary" as const,
          outputId: doctorSummary.id,
          sourceType: "health_document" as const,
          sourceId: document.id,
          quote: document.summary ?? document.title ?? undefined,
          metadataJson: { workflowName: this.name },
        })),
        {
          outputType: "timeline_event",
          outputId: timelineEvent.id,
          sourceType: "timeline_event",
          sourceId: timelineEvent.id,
          metadataJson: { doctorSummaryId: doctorSummary.id },
        },
      ],
    };
  }
}
