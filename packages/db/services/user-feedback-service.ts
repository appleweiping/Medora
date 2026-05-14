import type { FeedbackTargetType, UserFeedbackState } from "@medora/core";
import type { DatabaseClient } from "../client/index.js";

export const FeedbackTargetTypes = [
  "insight",
  "doctor_summary",
  "extracted_fact",
  "health_document_extraction",
  "health_metric",
] as const satisfies readonly FeedbackTargetType[];

export const SubmittableFeedbackStates = [
  "helpful",
  "not_helpful",
  "incorrect",
  "unsafe",
  "needs_more_context",
  "reported",
] as const satisfies readonly UserFeedbackState[];

export type CreateUserFeedbackInput = {
  patientId: string;
  userId?: string;
  feedbackTargetType: FeedbackTargetType;
  feedbackTargetId: string;
  state: UserFeedbackState;
  comment?: string | null;
};

export type ValidatedUserFeedbackInput = {
  patientId: string;
  userId?: string;
  feedbackTargetType: FeedbackTargetType;
  feedbackTargetId: string;
  state: Exclude<UserFeedbackState, "none">;
  comment?: string;
};

export class UserFeedbackService {
  constructor(private readonly db: DatabaseClient) {}

  async create(input: CreateUserFeedbackInput) {
    const feedback = validateUserFeedbackInput(input);
    const patient = await this.db.patientProfile.findUnique({
      where: { id: feedback.patientId },
      select: { id: true, userId: true },
    });

    if (!patient) {
      throw new Error("Patient profile was not found for feedback.");
    }

    await this.assertTargetBelongsToPatient(feedback);

    return this.db.userFeedback.create({
      data: {
        patientId: feedback.patientId,
        userId: feedback.userId ?? patient.userId,
        feedbackTargetType: feedback.feedbackTargetType,
        feedbackTargetId: feedback.feedbackTargetId,
        state: feedback.state,
        comment: feedback.comment,
      },
    });
  }

  private async assertTargetBelongsToPatient(
    input: ValidatedUserFeedbackInput
  ): Promise<void> {
    const where = {
      id: input.feedbackTargetId,
      patientId: input.patientId,
    };

    const target = await (async () => {
      switch (input.feedbackTargetType) {
        case "insight":
          return this.db.insight.findFirst({ where, select: { id: true } });
        case "doctor_summary":
          return this.db.doctorSummary.findFirst({ where, select: { id: true } });
        case "extracted_fact":
          return this.db.extractedFact.findFirst({ where, select: { id: true } });
        case "health_document_extraction":
          return this.db.healthDocumentExtraction.findFirst({
            where,
            select: { id: true },
          });
        case "health_metric":
          return this.db.healthMetric.findFirst({ where, select: { id: true } });
      }
    })();

    if (!target) {
      throw new Error(
        `Feedback target ${input.feedbackTargetType}:${input.feedbackTargetId} was not found for this patient.`
      );
    }
  }
}

export function validateUserFeedbackInput(
  input: CreateUserFeedbackInput
): ValidatedUserFeedbackInput {
  const patientId = input.patientId.trim();
  const userId = input.userId?.trim();
  const feedbackTargetId = input.feedbackTargetId.trim();
  const comment = input.comment?.trim();

  if (!patientId) {
    throw new Error("patientId is required for feedback.");
  }

  if (!(FeedbackTargetTypes as readonly string[]).includes(input.feedbackTargetType)) {
    throw new Error(`Unsupported feedback target type: ${input.feedbackTargetType}`);
  }

  if (!feedbackTargetId) {
    throw new Error("feedbackTargetId is required for feedback.");
  }

  if (!(SubmittableFeedbackStates as readonly string[]).includes(input.state)) {
    throw new Error(`Unsupported feedback state: ${input.state}`);
  }

  if (comment && comment.length > 1000) {
    throw new Error("Feedback comments must be 1000 characters or fewer.");
  }

  return {
    patientId,
    userId,
    feedbackTargetType: input.feedbackTargetType,
    feedbackTargetId,
    state: input.state as Exclude<UserFeedbackState, "none">,
    comment: comment || undefined,
  };
}
