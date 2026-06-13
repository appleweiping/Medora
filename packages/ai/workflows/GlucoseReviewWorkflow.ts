import type { SafetyReviewState } from "@medora/core";
import {
  GlucoseReviewInputSchema,
  GlucoseReviewOutputSchema,
  type GlucoseReviewInput,
  type GlucoseReviewOutput,
} from "../schemas/index.js";
import type {
  AIWorkflow,
  PersistedWorkflowOutput,
  WorkflowContext,
  WorkflowResult,
} from "./AIWorkflow.js";
import { parseOptionalDate, severityRank, stringifyJson } from "./workflow-utils.js";

export class GlucoseReviewWorkflow
  implements AIWorkflow<GlucoseReviewInput, GlucoseReviewOutput>
{
  readonly name = "GlucoseReviewWorkflow";
  readonly version = "0.1.0";
  readonly promptVersion = "glucose-review-v0.1.0";
  readonly requiresSafetyReview = true;
  readonly outputSchema = GlucoseReviewOutputSchema;

  async run(
    input: GlucoseReviewInput,
    context: WorkflowContext
  ): Promise<WorkflowResult<GlucoseReviewOutput>> {
    const parsedInput = GlucoseReviewInputSchema.parse(input);
    const [metrics, documents, medications, symptoms] = await Promise.all([
      context.db.healthMetric.findMany({
        where: { patientId: context.patientId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      context.db.healthDocument.findMany({
        where: {
          patientId: context.patientId,
          id: { in: parsedInput.sourceDocumentIds },
        },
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
    ]);

    const result = await context.llm.generateStructured<GlucoseReviewOutput>({
      schemaName: "GlucoseReviewOutput",
      schema: this.outputSchema,
      promptVersion: this.promptVersion,
      prompt:
        "Generate a cautious, source-grounded glucose pattern review from the stored health record.",
      metadata: {
        workflowName: this.name,
        dateRange: parsedInput.dateRange,
        sourceDocumentIds: parsedInput.sourceDocumentIds,
        metricCount: metrics.length,
        documentTitles: documents.map((document) => document.title),
        medicationCount: medications.length,
        symptomCount: symptoms.length,
      },
    });

    return {
      output: result.output,
      reviewedOutputType: "insight",
      sourceReferences: parsedInput.sourceDocumentIds.map((sourceDocumentId) => {
        const sourceDocument = documents.find(
          (document) => document.id === sourceDocumentId
        );

        return {
          outputType: "agent_run" as const,
          outputId: context.agentRunId,
          sourceType: "health_document" as const,
          sourceId: sourceDocumentId,
          quote: sourceDocument?.summary ?? sourceDocument?.title ?? undefined,
          metadataJson: {
            workflowName: this.name,
            reviewedOutputType: "insight",
          },
        };
      }),
    };
  }

  async persist(
    input: GlucoseReviewInput,
    output: GlucoseReviewOutput,
    context: WorkflowContext,
    _workflowResult: WorkflowResult<GlucoseReviewOutput>,
    safetyStatus: SafetyReviewState
  ): Promise<PersistedWorkflowOutput> {
    const parsedInput = GlucoseReviewInputSchema.parse(input);
    const topPattern = output.keyPatterns[0];
    const highestRisk = output.riskFlags
      .slice()
      .sort((left, right) => severityRank(right.severity) - severityRank(left.severity))[0];
    const confidence =
      topPattern?.confidence ??
      output.possibleContributors[0]?.confidence ??
      (highestRisk ? 0.7 : 0.6);

    const insight = await context.db.insight.create({
      data: {
        patientId: context.patientId,
        agentRunId: context.agentRunId,
        category: output.missingContext.length > 0 ? "missing_context" : "glucose_pattern",
        title: topPattern?.title ?? "Glucose pattern review",
        summary: output.overview,
        detailsJson: stringifyJson(output),
        severity: highestRisk?.severity ?? "info",
        confidence,
        state: output.missingContext.length > 0 ? "needs_user_context" : "active",
        safetyStatus,
      },
    });

    const timelineEvent = await context.db.timelineEvent.create({
      data: {
        patientId: context.patientId,
        eventType: "insight_generated",
        title: insight.title,
        description: insight.summary,
        occurredAt: new Date(),
        state: "confirmed",
        sourceType: "health_document",
        sourceId: parsedInput.sourceDocumentIds[0],
        metadataJson: stringifyJson({
          insightId: insight.id,
          workflowName: this.name,
          safetyStatus,
        }),
      },
    });

    return {
      primaryOutput: {
        outputType: "insight",
        outputId: insight.id,
      },
      sourceReferences: [
        ...parsedInput.sourceDocumentIds.map((sourceDocumentId) => ({
          outputType: "insight" as const,
          outputId: insight.id,
          sourceType: "health_document" as const,
          sourceId: sourceDocumentId,
          quote: output.keyPatterns[0]?.evidence[0] ?? output.overview,
          metadataJson: { workflowName: this.name },
        })),
        {
          outputType: "timeline_event",
          outputId: timelineEvent.id,
          sourceType: "health_document",
          sourceId: parsedInput.sourceDocumentIds[0],
          metadataJson: { insightId: insight.id },
        },
      ],
    };
  }
}
