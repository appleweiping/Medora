import {
  MockWorkflowInputSchema,
  MockWorkflowOutputSchema,
  type MockWorkflowInput,
  type MockWorkflowOutput,
} from "../schemas/index.js";
import type { AIWorkflow, WorkflowContext, WorkflowResult } from "./AIWorkflow.js";

export class MockSourceGroundedWorkflow
  implements AIWorkflow<MockWorkflowInput, MockWorkflowOutput>
{
  readonly name = "MockSourceGroundedWorkflow";
  readonly version = "0.1.0";
  readonly promptVersion = "mock-source-grounded-v0.1.0";
  readonly requiresSafetyReview = true;
  readonly outputSchema = MockWorkflowOutputSchema;

  async run(
    input: MockWorkflowInput,
    context: WorkflowContext
  ): Promise<WorkflowResult<MockWorkflowOutput>> {
    const parsedInput = MockWorkflowInputSchema.parse(input);
    const result = await context.llm.generateStructured<MockWorkflowOutput>({
      schemaName: "MockWorkflowOutput",
      schema: this.outputSchema,
      promptVersion: this.promptVersion,
      prompt: `Create a cautious source-grounded mock output for patient ${parsedInput.patientId}.`,
      metadata: {
        workflowName: this.name,
        outputType: parsedInput.outputType,
        sourceType: parsedInput.sourceType,
      },
    });

    return {
      output: result.output,
      reviewedOutputType: parsedInput.outputType,
      reviewedOutputId: parsedInput.outputId,
      sourceReferences: [
        {
          outputType: parsedInput.outputType,
          outputId: parsedInput.outputId,
          sourceType: parsedInput.sourceType,
          sourceId: parsedInput.sourceId,
          quote: result.output.summary,
          metadataJson: {
            workflowName: this.name,
            promptVersion: this.promptVersion,
          },
        },
      ],
    };
  }
}
