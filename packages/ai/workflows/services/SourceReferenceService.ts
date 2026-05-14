import type {
  SourceReferenceOutputType,
  SourceReferenceSourceType,
} from "@medora/core";
import type { DatabaseClient } from "@medora/db";

export type SourceReferenceDraft = {
  outputType: SourceReferenceOutputType;
  outputId: string;
  sourceType: SourceReferenceSourceType;
  sourceId: string;
  quote?: string;
  metadataJson?: Record<string, unknown>;
};

export type CreateSourceReferencesInput = {
  patientId: string;
  agentRunId: string;
  references: SourceReferenceDraft[];
};

export class SourceReferenceService {
  constructor(private readonly db: DatabaseClient) {}

  async createMany(input: CreateSourceReferencesInput) {
    return Promise.all(
      input.references.map((reference) =>
        this.db.sourceReference.create({
          data: {
            patientId: input.patientId,
            agentRunId: input.agentRunId,
            outputType: reference.outputType,
            outputId: reference.outputId,
            sourceType: reference.sourceType,
            sourceId: reference.sourceId,
            quote: reference.quote,
            metadataJson: reference.metadataJson
              ? JSON.stringify(reference.metadataJson)
              : undefined,
          },
        })
      )
    );
  }
}
