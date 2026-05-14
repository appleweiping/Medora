import type { EntityId } from "@medora/shared";
import type {
  ExtractionJobState,
  HealthDocumentSource,
  HealthDocumentType,
  ParsingJobState,
} from "../domain/index.js";

export type IngestContent = string | Uint8Array;

export interface SaveFileInput {
  patientId: EntityId;
  originalFilename: string;
  mimeType: string;
  content: IngestContent;
}

export interface StoredFileReference {
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  storageKey: string;
  checksum?: string;
}

export interface StoredFile extends StoredFileReference {
  content: Uint8Array;
}

export interface FileStorage {
  save(input: SaveFileInput): Promise<StoredFileReference>;
  read(storageKey: string): Promise<StoredFile>;
  delete(storageKey: string): Promise<void>;
}

export interface ParseDocumentInput {
  originalFilename: string;
  mimeType: string;
  content: Uint8Array;
}

export interface ParseDocumentResult {
  parserName: string;
  state: ParsingJobState;
  extractedText?: string;
  metadata?: Record<string, unknown>;
  errorMessage?: string;
}

export interface DocumentParser {
  parse(input: ParseDocumentInput): Promise<ParseDocumentResult>;
}

export interface IngestDocumentInput extends SaveFileInput {
  source?: HealthDocumentSource;
  title?: string;
  documentType?: HealthDocumentType;
}

export interface CreateTextNoteInput {
  patientId: EntityId;
  title: string;
  text: string;
}

export interface IngestDocumentResult {
  fileObjectId: EntityId;
  healthDocumentId: EntityId;
  parsingJobId: EntityId;
  extractionJobId: EntityId;
  timelineEventId: EntityId;
  fileObjectState: string;
  healthDocumentState: string;
  parsingJobState: ParsingJobState;
  extractionJobState: ExtractionJobState;
}

export interface IngestionService {
  ingestDocument(input: IngestDocumentInput): Promise<IngestDocumentResult>;
  createTextNote(input: CreateTextNoteInput): Promise<IngestDocumentResult>;
}

export class MockDocumentParser implements DocumentParser {
  async parse(input: ParseDocumentInput): Promise<ParseDocumentResult> {
    const extractedText = new TextDecoder().decode(input.content).trim();
    const mimeType = input.mimeType.toLowerCase();
    const filename = input.originalFilename.toLowerCase();

    if (extractedText.length === 0) {
      return {
        parserName: "MockDocumentParser",
        state: "empty_content",
        errorMessage: "No text content was available for mock parsing.",
      };
    }

    if (mimeType.startsWith("text/") || filename.endsWith(".txt") || filename.endsWith(".md")) {
      return {
        parserName: "MockDocumentParser",
        state: "completed",
        extractedText,
        metadata: { mode: "plain_text" },
      };
    }

    if (mimeType === "application/pdf" || filename.endsWith(".pdf")) {
      return {
        parserName: "MockDocumentParser",
        state: "completed",
        extractedText,
        metadata: { mode: "mock_pdf_text" },
      };
    }

    if (mimeType.startsWith("image/")) {
      return {
        parserName: "MockDocumentParser",
        state: "completed",
        extractedText,
        metadata: { mode: "mock_image_ocr_text" },
      };
    }

    return {
      parserName: "MockDocumentParser",
      state: "unsupported_file_type",
      errorMessage: `Unsupported mock parser MIME type: ${input.mimeType}`,
    };
  }
}
