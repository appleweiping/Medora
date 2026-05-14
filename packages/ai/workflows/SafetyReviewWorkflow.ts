import {
  SafetyReviewOutputSchema,
  SafetyReviewWorkflowInputSchema,
  type SafetyReviewOutput,
  type SafetyReviewWorkflowInput,
} from "../schemas/index.js";
import type {
  AIWorkflow,
  PersistedWorkflowOutput,
  WorkflowContext,
  WorkflowResult,
} from "./AIWorkflow.js";
import { stringifyJson } from "./workflow-utils.js";

export class SafetyReviewWorkflow
  implements AIWorkflow<SafetyReviewWorkflowInput, SafetyReviewOutput>
{
  readonly name = "SafetyReviewWorkflow";
  readonly version = "0.1.0";
  readonly promptVersion = "safety-review-v0.1.0";
  readonly requiresSafetyReview = false;
  readonly outputSchema = SafetyReviewOutputSchema;

  async run(
    input: SafetyReviewWorkflowInput,
    context: WorkflowContext
  ): Promise<WorkflowResult<SafetyReviewOutput>> {
    const parsedInput = SafetyReviewWorkflowInputSchema.parse(input);
    const result = await context.safety.review({
      patientId: parsedInput.patientId,
      agentRunId: context.agentRunId,
      workflowName: parsedInput.workflowName,
      reviewedOutputType: parsedInput.reviewedOutputType,
      reviewedOutputId: parsedInput.reviewedOutputId,
      outputText: parsedInput.outputText,
      structuredOutput: parsedInput.structuredOutput,
    });

    return {
      output: result,
      reviewedOutputType: parsedInput.reviewedOutputType,
      reviewedOutputId: parsedInput.reviewedOutputId,
    };
  }

  async persist(
    input: SafetyReviewWorkflowInput,
    output: SafetyReviewOutput,
    context: WorkflowContext
  ): Promise<PersistedWorkflowOutput> {
    const parsedInput = SafetyReviewWorkflowInputSchema.parse(input);

    await context.db.safetyReview.create({
      data: {
        patientId: parsedInput.patientId,
        agentRunId: context.agentRunId,
        reviewedOutputType: parsedInput.reviewedOutputType,
        reviewedOutputId: parsedInput.reviewedOutputId,
        status: output.status,
        flagsJson: stringifyJson(output.flags),
        reasonsJson: stringifyJson(output.reasons),
        originalOutputJson: parsedInput.structuredOutput
          ? stringifyJson(parsedInput.structuredOutput)
          : parsedInput.outputText,
        rewrittenOutputJson:
          output.rewrittenOutput === undefined
            ? undefined
            : stringifyJson(output.rewrittenOutput),
      },
    });

    return {
      safetyStatus: output.status,
      sourceReferences:
        parsedInput.sourceType && parsedInput.sourceId && parsedInput.reviewedOutputId
          ? [
              {
                outputType: parsedInput.reviewedOutputType,
                outputId: parsedInput.reviewedOutputId,
                sourceType: parsedInput.sourceType,
                sourceId: parsedInput.sourceId,
                metadataJson: { workflowName: this.name },
              },
            ]
          : [],
    };
  }
}
