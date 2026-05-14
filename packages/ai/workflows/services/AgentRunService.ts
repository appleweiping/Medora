import { createHash } from "node:crypto";
import {
  AIWorkflowRunTransitions,
  assertTransition,
  type AIWorkflowRunState,
  type SafetyReviewState,
} from "@medora/core";
import type { DatabaseClient } from "@medora/db";

export type CreateAgentRunInput = {
  patientId: string;
  workflowName: string;
  workflowVersion: string;
  promptVersion: string;
  modelProvider?: string;
  modelName?: string;
  inputHash?: string;
  inputJson: unknown;
};

export type CompleteAgentRunInput = {
  outputJson: unknown;
  safetyStatus: SafetyReviewState;
};

export class AgentRunService {
  constructor(private readonly db: DatabaseClient) {}

  async create(input: CreateAgentRunInput) {
    const inputJson = stableStringify(input.inputJson);

    return this.db.agentRun.create({
      data: {
        patientId: input.patientId,
        workflowName: input.workflowName,
        workflowVersion: input.workflowVersion,
        promptVersion: input.promptVersion,
        state: "queued",
        status: "queued",
        modelProvider: input.modelProvider,
        modelName: input.modelName,
        inputHash: input.inputHash ?? hashInputJson(inputJson),
        inputJson,
      },
    });
  }

  async transition(id: string, nextState: AIWorkflowRunState) {
    const current = await this.db.agentRun.findUniqueOrThrow({
      where: { id },
      select: { state: true },
    });

    assertTransition(
      AIWorkflowRunTransitions,
      current.state as AIWorkflowRunState,
      nextState
    );

    return this.db.agentRun.update({
      where: { id },
      data: {
        state: nextState,
        status: nextState,
      },
    });
  }

  async complete(id: string, input: CompleteAgentRunInput) {
    const current = await this.db.agentRun.findUniqueOrThrow({
      where: { id },
      select: { state: true },
    });

    assertTransition(
      AIWorkflowRunTransitions,
      current.state as AIWorkflowRunState,
      "completed"
    );

    return this.db.agentRun.update({
      where: { id },
      data: {
        state: "completed",
        status: "completed",
        outputJson: JSON.stringify(input.outputJson),
        safetyStatus: input.safetyStatus,
        completedAt: new Date(),
      },
    });
  }

  async setSafetyStatus(id: string, safetyStatus: SafetyReviewState) {
    return this.db.agentRun.update({
      where: { id },
      data: {
        safetyStatus,
      },
    });
  }

  async storeReviewedOutput(id: string, input: CompleteAgentRunInput) {
    return this.db.agentRun.update({
      where: { id },
      data: {
        outputJson: JSON.stringify(input.outputJson),
        safetyStatus: input.safetyStatus,
        completedAt: new Date(),
      },
    });
  }

  async fail(id: string, errorMessage: string) {
    const current = await this.db.agentRun.findUnique({
      where: { id },
      select: { state: true },
    });

    if (!current || current.state === "failed" || current.state === "completed") {
      return current;
    }

    return this.db.agentRun.update({
      where: { id },
      data: {
        state: "failed",
        status: "failed",
        errorMessage,
        completedAt: new Date(),
      },
    });
  }
}

function hashInputJson(inputJson: string): string {
  return createHash("sha256").update(inputJson).digest("hex");
}

function stableStringify(value: unknown): string {
  return JSON.stringify(sortJsonValue(value));
}

function sortJsonValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => sortJsonValue(item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, sortJsonValue(item)])
    );
  }

  return value;
}
