import type {
  SafetyFlag,
  SafetyReviewState,
  SourceReferenceOutputType,
} from "@medora/core";
import type { DatabaseClient } from "@medora/db";

export type CreateSafetyReviewInput = {
  patientId: string;
  agentRunId: string;
  reviewedOutputType: SourceReferenceOutputType;
  reviewedOutputId?: string;
  status: SafetyReviewState;
  flags: SafetyFlag[];
  reasons: string[];
  originalOutputJson?: unknown;
  rewrittenOutputJson?: unknown;
};

export type AttachReviewedOutputInput = {
  id: string;
  reviewedOutputType: SourceReferenceOutputType;
  reviewedOutputId: string;
};

export class SafetyReviewService {
  constructor(private readonly db: DatabaseClient) {}

  async create(input: CreateSafetyReviewInput) {
    return this.db.safetyReview.create({
      data: {
        patientId: input.patientId,
        agentRunId: input.agentRunId,
        reviewedOutputType: input.reviewedOutputType,
        reviewedOutputId: input.reviewedOutputId,
        status: input.status,
        flagsJson: JSON.stringify(input.flags),
        reasonsJson: JSON.stringify(input.reasons),
        originalOutputJson:
          input.originalOutputJson === undefined
            ? undefined
            : JSON.stringify(input.originalOutputJson),
        rewrittenOutputJson:
          input.rewrittenOutputJson === undefined
            ? undefined
            : JSON.stringify(input.rewrittenOutputJson),
      },
    });
  }

  async attachReviewedOutput(input: AttachReviewedOutputInput) {
    return this.db.safetyReview.update({
      where: { id: input.id },
      data: {
        reviewedOutputType: input.reviewedOutputType,
        reviewedOutputId: input.reviewedOutputId,
      },
    });
  }
}
