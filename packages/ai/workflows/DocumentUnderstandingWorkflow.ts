import type { SafetyReviewState } from "@medora/core";
import {
  DocumentUnderstandingInputSchema,
  DocumentUnderstandingOutputSchema,
  type DocumentUnderstandingInput,
  type DocumentUnderstandingOutput,
} from "../schemas/index.js";
import type {
  AIWorkflow,
  PersistedWorkflowOutput,
  WorkflowContext,
  WorkflowResult,
} from "./AIWorkflow.js";
import {
  parseOptionalDate,
  stringifyJson,
  transitionHealthDocumentIfAllowed,
} from "./workflow-utils.js";

export class DocumentUnderstandingWorkflow
  implements AIWorkflow<DocumentUnderstandingInput, DocumentUnderstandingOutput>
{
  readonly name = "DocumentUnderstandingWorkflow";
  readonly version = "0.1.0";
  readonly promptVersion = "document-understanding-v0.1.0";
  readonly requiresSafetyReview = false;
  readonly outputSchema = DocumentUnderstandingOutputSchema;

  async run(
    input: DocumentUnderstandingInput,
    context: WorkflowContext
  ): Promise<WorkflowResult<DocumentUnderstandingOutput>> {
    const parsedInput = DocumentUnderstandingInputSchema.parse(input);
    const result = await context.llm.generateStructured<DocumentUnderstandingOutput>({
      schemaName: "DocumentUnderstandingOutput",
      schema: this.outputSchema,
      promptVersion: this.promptVersion,
      prompt:
        parsedInput.extractedText ??
        `Classify and extract structured facts for document ${parsedInput.documentId}.`,
      metadata: {
        workflowName: this.name,
        documentId: parsedInput.documentId,
        fileId: parsedInput.fileId,
        locale: parsedInput.locale ?? context.locale,
        imageUrls: parsedInput.imageUrls ?? [],
      },
    });

    return {
      output: result.output,
      reviewedOutputType: "health_document_extraction",
    };
  }

  async persist(
    input: DocumentUnderstandingInput,
    output: DocumentUnderstandingOutput,
    context: WorkflowContext,
    _workflowResult: WorkflowResult<DocumentUnderstandingOutput>,
    _safetyStatus: SafetyReviewState
  ): Promise<PersistedWorkflowOutput> {
    const parsedInput = DocumentUnderstandingInputSchema.parse(input);

    await transitionHealthDocumentIfAllowed(
      context.db,
      parsedInput.documentId,
      "extracting"
    );

    await context.db.healthDocument.update({
      where: { id: parsedInput.documentId },
      data: {
        type: output.documentType,
        title: output.title,
        summary: output.summary,
        language: output.detectedLanguage,
        dateRangeStart: parseOptionalDate(output.dateRange?.start),
        dateRangeEnd: parseOptionalDate(output.dateRange?.end),
      },
    });

    await transitionHealthDocumentIfAllowed(
      context.db,
      parsedInput.documentId,
      "extracted"
    );

    const extraction = await context.db.healthDocumentExtraction.create({
      data: {
        patientId: context.patientId,
        documentId: parsedInput.documentId,
        agentRunId: context.agentRunId,
        status: "completed",
        schemaVersion: this.version,
        extractedJson: stringifyJson(output),
        confidence: output.confidence,
      },
    });

    const metrics = await Promise.all(
      output.extractedMetrics.map((metric) =>
        context.db.healthMetric.create({
          data: {
            patientId: context.patientId,
            metricType: metric.metricType,
            value: metric.value,
            unit: metric.unit,
            measuredAt: parseOptionalDate(metric.measuredAt),
            dateRangeStart: parseOptionalDate(output.dateRange?.start),
            dateRangeEnd: parseOptionalDate(output.dateRange?.end),
            sourceDocumentId: parsedInput.documentId,
            sourceAgentRunId: context.agentRunId,
            confidence: metric.confidence,
            confirmationStatus: "ai_extracted",
          },
        })
      )
    );

    await Promise.all(
      output.extractedMetrics
        .filter((metric) => metric.metricType === "glucose" && metric.measuredAt)
        .map((metric) =>
          context.db.glucoseReading.create({
            data: {
              patientId: context.patientId,
              value: metric.value,
              unit: metric.unit,
              measuredAt: parseOptionalDate(metric.measuredAt) ?? new Date(),
              readingType: "manual",
              context: "unknown",
              sourceDocumentId: parsedInput.documentId,
              sourceAgentRunId: context.agentRunId,
              confidence: metric.confidence,
              confirmationStatus: "ai_extracted",
            },
          })
        )
    );

    await Promise.all(
      output.extractedMedications.map((medication) =>
        context.db.medication.create({
          data: {
            patientId: context.patientId,
            name: medication.name,
            normalizedName: medication.name.toLowerCase(),
            dose: medication.dose,
            frequency: medication.frequency,
            status: "unknown",
            confirmationStatus: medication.confirmationStatus,
            confidence: medication.confidence,
            sourceDocumentId: parsedInput.documentId,
            sourceAgentRunId: context.agentRunId,
          },
        })
      )
    );

    await Promise.all(
      output.extractedSymptoms.map((symptom) =>
        context.db.symptomEntry.create({
          data: {
            patientId: context.patientId,
            name: symptom.name,
            severity: symptom.severity,
            sourceDocumentId: parsedInput.documentId,
            sourceAgentRunId: context.agentRunId,
            confirmationStatus: symptom.confirmationStatus,
            confidence: symptom.confidence,
          },
        })
      )
    );

    await Promise.all(
      output.extractedConditions.map((condition) =>
        context.db.condition.create({
          data: {
            patientId: context.patientId,
            name: condition.name,
            normalizedName: condition.name.toLowerCase(),
            status: "unknown",
            confirmationStatus: condition.confirmationStatus,
            confidence: condition.confidence,
            sourceDocumentId: parsedInput.documentId,
            sourceAgentRunId: context.agentRunId,
          },
        })
      )
    );

    await createExtractedFacts(parsedInput, output, context);

    const timelineEvents = await Promise.all(
      output.timelineEvents.map((event) =>
        context.db.timelineEvent.create({
          data: {
            patientId: context.patientId,
            eventType: event.eventType,
            title: event.title,
            description: event.description,
            occurredAt: parseOptionalDate(event.occurredAt) ?? new Date(),
            state: event.eventType === "document_processed" ? "confirmed" : "pending_confirmation",
            sourceType: "health_document",
            sourceId: parsedInput.documentId,
            metadataJson: stringifyJson({
              confidence: event.confidence,
              workflowName: this.name,
              agentRunId: context.agentRunId,
            }),
          },
        })
      )
    );

    const hasHighImpactFacts =
      output.extractedMedications.length > 0 || output.extractedConditions.length > 0;

    await transitionHealthDocumentIfAllowed(
      context.db,
      parsedInput.documentId,
      hasHighImpactFacts ? "needs_user_review" : "processed"
    );

    return {
      primaryOutput: {
        outputType: "health_document_extraction",
        outputId: extraction.id,
      },
      sourceReferences: [
        {
          outputType: "health_document_extraction",
          outputId: extraction.id,
          sourceType: "health_document",
          sourceId: parsedInput.documentId,
          quote: output.summary,
          metadataJson: { confidence: output.confidence },
        },
        ...metrics.map((metric) => ({
          outputType: "health_metric" as const,
          outputId: metric.id,
          sourceType: "health_document" as const,
          sourceId: parsedInput.documentId,
          metadataJson: { extractedBy: this.name },
        })),
        ...timelineEvents.map((event) => ({
          outputType: "timeline_event" as const,
          outputId: event.id,
          sourceType: "health_document" as const,
          sourceId: parsedInput.documentId,
          metadataJson: { extractedBy: this.name },
        })),
      ],
    };
  }
}

async function createExtractedFacts(
  input: DocumentUnderstandingInput,
  output: DocumentUnderstandingOutput,
  context: WorkflowContext
): Promise<void> {
  await Promise.all([
    ...output.extractedMetrics.map((metric) =>
      context.db.extractedFact.create({
        data: {
          patientId: context.patientId,
          documentId: input.documentId,
          agentRunId: context.agentRunId,
          factType: "metric",
          rawText: `${metric.metricType}: ${metric.value} ${metric.unit}`,
          normalizedValueJson: stringifyJson(metric),
          confidence: metric.confidence,
          confirmationStatus: "ai_extracted",
        },
      })
    ),
    ...output.extractedMedications.map((medication) =>
      context.db.extractedFact.create({
        data: {
          patientId: context.patientId,
          documentId: input.documentId,
          agentRunId: context.agentRunId,
          factType: "medication",
          rawText: medication.name,
          normalizedValueJson: stringifyJson(medication),
          confidence: medication.confidence,
          confirmationStatus: medication.confirmationStatus,
        },
      })
    ),
    ...output.extractedSymptoms.map((symptom) =>
      context.db.extractedFact.create({
        data: {
          patientId: context.patientId,
          documentId: input.documentId,
          agentRunId: context.agentRunId,
          factType: "symptom",
          rawText: symptom.name,
          normalizedValueJson: stringifyJson(symptom),
          confidence: symptom.confidence,
          confirmationStatus: symptom.confirmationStatus,
        },
      })
    ),
    ...output.extractedConditions.map((condition) =>
      context.db.extractedFact.create({
        data: {
          patientId: context.patientId,
          documentId: input.documentId,
          agentRunId: context.agentRunId,
          factType: "condition",
          rawText: condition.name,
          normalizedValueJson: stringifyJson(condition),
          confidence: condition.confidence,
          confirmationStatus: condition.confirmationStatus,
        },
      })
    ),
  ]);
}
