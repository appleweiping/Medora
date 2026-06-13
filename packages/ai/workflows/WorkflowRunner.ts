import type { AIWorkflowRunState, SafetyReviewState } from "@medora/core";
import type { DatabaseClient } from "@medora/db";
import type { LLMProvider } from "../providers/index.js";
import type { SafetyGuard } from "../safety/index.js";
import type { AIWorkflow, WorkflowLocale, WorkflowResult } from "./AIWorkflow.js";
import {
  AgentRunService,
  SafetyReviewService,
  SourceReferenceService,
} from "./services/index.js";

export type WorkflowRunOptions = {
  patientId: string;
  userId?: string;
  locale?: WorkflowLocale;
};

export type WorkflowRunResult<Output> = {
  agentRunId: string;
  output: Output;
  safetyStatus: SafetyReviewState;
  sourceReferenceCount: number;
  persistedOutputType?: string;
  persistedOutputId?: string;
};

type SafetyReviewDecision = {
  safetyStatus: SafetyReviewState;
  canPersistOutputs: boolean;
  safetyReviewId?: string;
  rewrittenOutput?: unknown;
};

export type WorkflowRunnerOptions = {
  db: DatabaseClient;
  llm: LLMProvider;
  safety: SafetyGuard;
  agentRuns?: AgentRunService;
  sourceRefs?: SourceReferenceService;
  safetyReviews?: SafetyReviewService;
};

export class WorkflowRunner {
  private readonly db: DatabaseClient;
  private readonly llm: LLMProvider;
  private readonly safety: SafetyGuard;
  private readonly agentRuns: AgentRunService;
  private readonly sourceRefs: SourceReferenceService;
  private readonly safetyReviews: SafetyReviewService;

  constructor(options: WorkflowRunnerOptions) {
    this.db = options.db;
    this.llm = options.llm;
    this.safety = options.safety;
    this.agentRuns = options.agentRuns ?? new AgentRunService(options.db);
    this.sourceRefs = options.sourceRefs ?? new SourceReferenceService(options.db);
    this.safetyReviews = options.safetyReviews ?? new SafetyReviewService(options.db);
  }

  async run<Input, Output>(
    workflow: AIWorkflow<Input, Output>,
    input: Input,
    options: WorkflowRunOptions
  ): Promise<WorkflowRunResult<Output>> {
    const run = await this.agentRuns.create({
      patientId: options.patientId,
      workflowName: workflow.name,
      workflowVersion: workflow.version,
      promptVersion: workflow.promptVersion,
      modelProvider: this.llm.providerName,
      modelName: this.llm.modelName,
      inputJson: input,
    });

    try {
      const context = {
        patientId: options.patientId,
        userId: options.userId,
        locale: options.locale ?? "en",
        agentRunId: run.id,
        llm: this.llm,
        db: this.db,
        safety: this.safety,
        sourceRefs: this.sourceRefs,
      };

      await this.transition(run.id, "preparing_context");
      await this.transition(run.id, "waiting_for_model");
      await this.transition(run.id, "model_running");

      const workflowResult = await workflow.run(input, context);
      const workflowSourceReferences = workflowResult.sourceReferences ?? [];

      await this.transition(run.id, "model_completed");
      await this.transition(run.id, "schema_validating");

      const validatedOutput = workflow.outputSchema.parse(workflowResult.output);

      await this.transition(run.id, "schema_valid");

      const safetyDecision = await this.reviewSafetyIfNeeded(
        workflow,
        options.patientId,
        run.id,
        workflowResult,
        validatedOutput
      );
      const finalOutput =
        safetyDecision.rewrittenOutput === undefined
          ? validatedOutput
          : workflow.outputSchema.parse(safetyDecision.rewrittenOutput);

      if (!safetyDecision.canPersistOutputs) {
        await this.agentRuns.storeReviewedOutput(run.id, {
          outputJson: validatedOutput,
          safetyStatus: safetyDecision.safetyStatus,
        });

        if (safetyDecision.safetyReviewId) {
          await this.safetyReviews.attachReviewedOutput({
            id: safetyDecision.safetyReviewId,
            reviewedOutputType: "agent_run",
            reviewedOutputId: run.id,
          });
        }

        if (workflowSourceReferences.length > 0) {
          await this.sourceRefs.createMany({
            patientId: options.patientId,
            agentRunId: run.id,
            references: workflowSourceReferences,
          });
        }

        return {
          agentRunId: run.id,
          output: validatedOutput,
          safetyStatus: safetyDecision.safetyStatus,
          sourceReferenceCount: workflowSourceReferences.length,
        };
      }

      await this.transition(run.id, "persisting_outputs");

      const persisted = workflow.persist
        ? await workflow.persist(
            input,
            finalOutput,
            context,
            workflowResult,
            safetyDecision.safetyStatus
          )
        : undefined;

      if (safetyDecision.safetyReviewId && persisted?.primaryOutput) {
        await this.safetyReviews.attachReviewedOutput({
          id: safetyDecision.safetyReviewId,
          reviewedOutputType: persisted.primaryOutput.outputType,
          reviewedOutputId: persisted.primaryOutput.outputId,
        });
      }

      const references = [
        ...workflowSourceReferences,
        ...(persisted?.sourceReferences ?? []),
      ];
      if (references.length > 0) {
        await this.sourceRefs.createMany({
          patientId: options.patientId,
          agentRunId: run.id,
          references,
        });
      }

      await this.agentRuns.complete(run.id, {
        outputJson: finalOutput,
        safetyStatus: persisted?.safetyStatus ?? safetyDecision.safetyStatus,
      });

      return {
        agentRunId: run.id,
        output: finalOutput,
        safetyStatus: persisted?.safetyStatus ?? safetyDecision.safetyStatus,
        sourceReferenceCount: references.length,
        persistedOutputType: persisted?.primaryOutput?.outputType,
        persistedOutputId: persisted?.primaryOutput?.outputId,
      };
    } catch (error) {
      await this.agentRuns.fail(
        run.id,
        error instanceof Error ? error.message : String(error)
      );
      throw error;
    }
  }

  private async transition(runId: string, state: AIWorkflowRunState): Promise<void> {
    await this.agentRuns.transition(runId, state);
  }

  private async reviewSafetyIfNeeded<Input, Output>(
    workflow: AIWorkflow<Input, Output>,
    patientId: string,
    agentRunId: string,
    workflowResult: WorkflowResult<Output>,
    validatedOutput: Output
  ): Promise<SafetyReviewDecision> {
    if (!workflow.requiresSafetyReview) {
      return {
        safetyStatus: "not_required",
        canPersistOutputs: true,
      };
    }

    await this.transition(agentRunId, "safety_reviewing");

    const review = await this.safety.review({
      patientId,
      agentRunId,
      workflowName: workflow.name,
      reviewedOutputType: workflowResult.reviewedOutputType ?? "timeline_event",
      reviewedOutputId: workflowResult.reviewedOutputId,
      outputText: JSON.stringify(validatedOutput),
      structuredOutput: validatedOutput,
    });

    const safetyReview = await this.safetyReviews.create({
      patientId,
      agentRunId,
      reviewedOutputType: workflowResult.reviewedOutputType ?? "timeline_event",
      reviewedOutputId: workflowResult.reviewedOutputId,
      status: review.status,
      flags: review.flags,
      reasons: review.reasons,
      originalOutputJson: validatedOutput,
      rewrittenOutputJson: review.rewrittenOutput,
    });

    if (review.status === "allowed" || review.status === "rewritten") {
      await this.transition(agentRunId, "safety_passed");
      return {
        safetyStatus: review.status,
        canPersistOutputs: true,
        safetyReviewId: safetyReview.id,
        rewrittenOutput: review.rewrittenOutput,
      };
    }

    if (review.status === "needs_rewrite") {
      await this.transition(agentRunId, "needs_rewrite");
      return {
        safetyStatus: review.status,
        canPersistOutputs: false,
        safetyReviewId: safetyReview.id,
      };
    }

    if (review.status === "blocked" || review.status === "needs_clinician_review") {
      await this.transition(agentRunId, "blocked_by_safety");
      return {
        safetyStatus: review.status,
        canPersistOutputs: false,
        safetyReviewId: safetyReview.id,
      };
    }

    await this.transition(agentRunId, "failed");
    return {
      safetyStatus: review.status,
      canPersistOutputs: false,
      safetyReviewId: safetyReview.id,
    };
  }
}
