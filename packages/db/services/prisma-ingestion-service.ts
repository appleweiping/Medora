import type { PrismaClient } from "@prisma/client";
import {
  assertTransition,
  FileObjectTransitions,
  HealthDocumentTransitions,
  MockDocumentParser,
  ParsingJobTransitions,
  type DocumentParser,
  type ExtractionJobState,
  type FileStorage,
  type HealthDocumentSource,
  type HealthDocumentState,
  type HealthDocumentType,
  type IngestDocumentInput,
  type IngestDocumentResult,
  type IngestionService,
  type ParsingJobState,
} from "@medora/core";
import { LocalFileStorage } from "../storage/index.js";

function json(value: unknown): string {
  return JSON.stringify(value);
}

export interface PrismaIngestionServiceOptions {
  db: PrismaClient;
  fileStorage?: FileStorage;
  parser?: DocumentParser;
}

export class PrismaIngestionService implements IngestionService {
  private readonly db: PrismaClient;
  private readonly fileStorage: FileStorage;
  private readonly parser: DocumentParser;

  constructor(options: PrismaIngestionServiceOptions) {
    this.db = options.db;
    this.fileStorage = options.fileStorage ?? new LocalFileStorage();
    this.parser = options.parser ?? new MockDocumentParser();
  }

  async createTextNote(input: {
    patientId: string;
    title: string;
    text: string;
  }): Promise<IngestDocumentResult> {
    return this.ingestDocument({
      patientId: input.patientId,
      originalFilename: `${slugify(input.title)}.txt`,
      mimeType: "text/plain",
      content: input.text,
      source: "text_note",
      title: input.title,
    });
  }

  async ingestDocument(input: IngestDocumentInput): Promise<IngestDocumentResult> {
    const patient = await this.db.patientProfile.findUnique({
      where: { id: input.patientId },
      select: { id: true },
    });

    if (!patient) {
      throw new Error(`PatientProfile not found: ${input.patientId}`);
    }

    const storedFile = await this.fileStorage.save(input);
    const source = input.source ?? inferSource(input.mimeType);
    const fileObjectState = advanceFileObjectState();

    const fileObject = await this.db.fileObject.create({
      data: {
        patientId: input.patientId,
        originalFilename: storedFile.originalFilename,
        mimeType: storedFile.mimeType,
        sizeBytes: storedFile.sizeBytes,
        storageProvider: storedFile.storageProvider,
        storageKey: storedFile.storageKey,
        checksum: storedFile.checksum,
        state: fileObjectState,
      },
    });

    const initialDocumentState = advanceHealthDocumentState([
      "created",
      "ready_for_parsing",
    ]);

    const healthDocument = await this.db.healthDocument.create({
      data: {
        patientId: input.patientId,
        fileObjectId: fileObject.id,
        type: input.documentType ?? "unknown",
        source,
        title: input.title ?? storedFile.originalFilename,
        state: initialDocumentState,
      },
    });

    const timelineEvent = await this.db.timelineEvent.create({
      data: {
        patientId: input.patientId,
        eventType: "document_uploaded",
        title: `Document uploaded: ${healthDocument.title ?? storedFile.originalFilename}`,
        description: "Document entered the ingestion pipeline.",
        occurredAt: new Date(),
        state: "confirmed",
        sourceType: "health_document",
        sourceId: healthDocument.id,
        metadataJson: json({
          fileObjectId: fileObject.id,
          source,
          mimeType: storedFile.mimeType,
        }),
      },
    });

    const parsingJob = await this.db.parsingJob.create({
      data: {
        patientId: input.patientId,
        documentId: healthDocument.id,
        fileObjectId: fileObject.id,
        state: "queued",
        parserName: "MockDocumentParser",
        inputMimeType: storedFile.mimeType,
      },
    });

    const stored = await this.fileStorage.read(storedFile.storageKey);
    const parsingResult = await this.parser.parse({
      originalFilename: storedFile.originalFilename,
      mimeType: storedFile.mimeType,
      content: stored.content,
    });

    const parsingJobState = advanceParsingJobState(parsingResult.state);
    const parsedSuccessfully = parsingJobState === "completed";
    const parsedText = parsingResult.extractedText;
    const documentType = input.documentType ?? inferDocumentType(parsedText ?? "");
    const documentState = parsedSuccessfully
      ? advanceHealthDocumentState([
          "ready_for_parsing",
          "parsing",
          "parsed",
          "ready_for_extraction",
        ])
      : advanceHealthDocumentState([
          "ready_for_parsing",
          "parsing",
          "parse_failed",
        ]);

    await this.db.parsingJob.update({
      where: { id: parsingJob.id },
      data: {
        state: parsingJobState,
        parserName: parsingResult.parserName,
        extractedText: parsedText,
        metadataJson: parsingResult.metadata
          ? json(parsingResult.metadata)
          : undefined,
        errorMessage: parsingResult.errorMessage,
        startedAt: parsingJob.createdAt,
        completedAt: new Date(),
      },
    });

    await this.db.healthDocument.update({
      where: { id: healthDocument.id },
      data: {
        state: documentState,
        type: documentType,
        summary: parsedSuccessfully
          ? summarizeParsedText(parsedText ?? "")
          : parsingResult.errorMessage,
      },
    });

    const extractionJobState: ExtractionJobState = parsedSuccessfully
      ? "queued"
      : "failed";

    const extractionJob = await this.db.extractionJob.create({
      data: {
        patientId: input.patientId,
        documentId: healthDocument.id,
        parsingJobId: parsingJob.id,
        state: extractionJobState,
        documentType,
        warningsJson: parsedSuccessfully
          ? json(["Structured extraction is queued; no LLM has been called."])
          : undefined,
        errorMessage: parsedSuccessfully ? undefined : parsingResult.errorMessage,
      },
    });

    return {
      fileObjectId: fileObject.id,
      healthDocumentId: healthDocument.id,
      parsingJobId: parsingJob.id,
      extractionJobId: extractionJob.id,
      timelineEventId: timelineEvent.id,
      fileObjectState,
      healthDocumentState: documentState,
      parsingJobState,
      extractionJobState,
    };
  }
}

function advanceFileObjectState(): string {
  let state: "uploading" | "uploaded" | "stored" | "ready_for_processing" =
    "uploading";
  assertTransition(FileObjectTransitions, state, "uploaded");
  state = "uploaded";
  assertTransition(FileObjectTransitions, state, "stored");
  state = "stored";
  assertTransition(FileObjectTransitions, state, "ready_for_processing");
  return "ready_for_processing";
}

function advanceParsingJobState(target: ParsingJobState): ParsingJobState {
  let state: ParsingJobState = "queued";
  assertTransition(ParsingJobTransitions, state, "running");
  state = "running";

  if (target === "completed") {
    assertTransition(ParsingJobTransitions, state, "text_extracted");
    state = "text_extracted";
    assertTransition(ParsingJobTransitions, state, "completed");
    return "completed";
  }

  assertTransition(ParsingJobTransitions, state, target);
  return target;
}

function advanceHealthDocumentState(
  path: readonly HealthDocumentState[]
): HealthDocumentState {
  let state = path[0];

  for (const next of path.slice(1)) {
    assertTransition(HealthDocumentTransitions, state, next);
    state = next;
  }

  return state;
}

function inferSource(mimeType: string): HealthDocumentSource {
  if (mimeType.startsWith("image/")) {
    return "image_upload";
  }

  if (mimeType.startsWith("text/")) {
    return "text_note";
  }

  return "file_upload";
}

function inferDocumentType(text: string): HealthDocumentType {
  const normalized = text.toLowerCase();

  if (
    normalized.includes("time in range") ||
    normalized.includes("average glucose") ||
    normalized.includes("cgm")
  ) {
    return "cgm_report";
  }

  if (normalized.includes("metformin") || normalized.includes("mg")) {
    return "prescription";
  }

  if (normalized.includes("symptom") || normalized.includes("tired")) {
    return "symptom_note";
  }

  return "unknown";
}

function summarizeParsedText(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length <= 180
    ? normalized
    : `${normalized.slice(0, 177)}...`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "text-note";
}
