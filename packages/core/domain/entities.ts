import type { EntityId, ISODateString, Locale } from "@medora/shared";
import type {
  AIWorkflowRunState,
  ConfirmationState,
  DoctorSummaryState,
  ExtractionJobState,
  FileObjectState,
  HealthDocumentState,
  InsightState,
  PatientProfileState,
  ParsingJobState,
  SafetyFlag,
  SafetyReviewState,
  TaskState,
  TimelineEventState,
  UserFeedbackState,
} from "./states.js";

export type JsonRecord = Record<string, unknown>;

export type Sex = "female" | "male" | "intersex" | "unknown";

export type ConditionStatus = "active" | "resolved" | "historical" | "unknown";

export type MedicationStatus = "current" | "stopped" | "historical" | "unknown";

export type HealthDocumentType =
  | "cgm_report"
  | "glucose_log"
  | "lab_report"
  | "prescription"
  | "doctor_note"
  | "medication_photo"
  | "symptom_note"
  | "visit_summary"
  | "unknown";

export type HealthDocumentSource =
  | "file_upload"
  | "image_upload"
  | "text_note"
  | "manual_entry"
  | "import";

export type ExtractedFactType =
  | "medication"
  | "condition"
  | "allergy"
  | "metric"
  | "symptom"
  | "doctor_instruction"
  | "appointment";

export type HealthMetricType =
  | "glucose"
  | "average_glucose"
  | "time_in_range"
  | "time_above_range"
  | "time_below_range"
  | "gmi"
  | "hba1c"
  | "weight"
  | "blood_pressure_systolic"
  | "blood_pressure_diastolic"
  | "heart_rate"
  | "ldl"
  | "hdl"
  | "triglycerides"
  | "creatinine"
  | "egfr"
  | "alt"
  | "ast"
  | "unknown";

export type GlucoseReadingType = "cgm" | "fingerstick" | "manual" | "imported";

export type GlucoseReadingContext =
  | "fasting"
  | "before_meal"
  | "after_meal"
  | "bedtime"
  | "overnight"
  | "exercise_related"
  | "unknown";

export type TimelineEventType =
  | "profile_created"
  | "document_uploaded"
  | "document_processed"
  | "metric_recorded"
  | "medication_detected"
  | "medication_confirmed"
  | "condition_detected"
  | "condition_confirmed"
  | "symptom_logged"
  | "insight_generated"
  | "doctor_summary_generated"
  | "doctor_visit"
  | "task_created"
  | "task_completed"
  | "user_correction";

export type InsightCategory =
  | "glucose_pattern"
  | "missing_context"
  | "lab_observation"
  | "medication_review"
  | "doctor_visit_prep"
  | "symptom_pattern"
  | "caregiver_update"
  | "lifestyle_observation";

export type Severity = "info" | "low" | "medium" | "high";

export type DoctorSummarySpecialty =
  | "endocrinology"
  | "cardiology"
  | "primary_care"
  | "general"
  | "unknown";

export type SourceReferenceOutputType =
  | "agent_run"
  | "insight"
  | "doctor_summary"
  | "health_document_extraction"
  | "health_metric"
  | "timeline_event";

export type SourceReferenceSourceType =
  | "health_document"
  | "health_metric"
  | "glucose_reading"
  | "medication"
  | "symptom_entry"
  | "timeline_event"
  | "user_note";

export type FeedbackTargetType =
  | "insight"
  | "doctor_summary"
  | "health_document_extraction"
  | "extracted_fact"
  | "health_metric";

export interface TimestampedEntity {
  id: EntityId;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface PatientOwnedEntity extends TimestampedEntity {
  patientId: EntityId;
}

export interface User extends TimestampedEntity {
  email: string;
  name?: string;
}

export interface PatientProfile extends TimestampedEntity {
  userId: EntityId;
  displayName: string;
  dateOfBirth?: ISODateString;
  age?: number;
  sex?: Sex;
  state: PatientProfileState;
  primaryHealthGoal?: string;
  locale: Locale;
  archivedAt?: ISODateString;
}

export interface Condition extends PatientOwnedEntity {
  name: string;
  normalizedName?: string;
  status: ConditionStatus;
  confirmationStatus: ConfirmationState;
  confidence?: number;
  sourceDocumentId?: EntityId;
  sourceAgentRunId?: EntityId;
}

export interface Medication extends PatientOwnedEntity {
  name: string;
  normalizedName?: string;
  dose?: string;
  unit?: string;
  frequency?: string;
  route?: string;
  startDate?: ISODateString;
  endDate?: ISODateString;
  status: MedicationStatus;
  confirmationStatus: ConfirmationState;
  confidence?: number;
  sourceDocumentId?: EntityId;
  sourceAgentRunId?: EntityId;
}

export interface Allergy extends PatientOwnedEntity {
  substance: string;
  reaction?: string;
  severity?: Severity;
  confirmationStatus: ConfirmationState;
  sourceDocumentId?: EntityId;
}

export interface FileObject extends PatientOwnedEntity {
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  storageKey: string;
  checksum?: string;
  state: FileObjectState;
  deletedAt?: ISODateString;
}

export interface HealthDocument extends PatientOwnedEntity {
  fileObjectId?: EntityId;
  type: HealthDocumentType;
  source: HealthDocumentSource;
  title?: string;
  state: HealthDocumentState;
  documentDate?: ISODateString;
  dateRangeStart?: ISODateString;
  dateRangeEnd?: ISODateString;
  language?: string;
  summary?: string;
  archivedAt?: ISODateString;
  deletedAt?: ISODateString;
}

export interface ParsingJob extends PatientOwnedEntity {
  documentId: EntityId;
  fileObjectId?: EntityId;
  state: ParsingJobState;
  parserName: string;
  inputMimeType: string;
  extractedText?: string;
  metadataJson?: JsonRecord;
  errorMessage?: string;
  startedAt?: ISODateString;
  completedAt?: ISODateString;
}

export interface ExtractionJob extends PatientOwnedEntity {
  documentId: EntityId;
  parsingJobId?: EntityId;
  state: ExtractionJobState;
  documentType?: HealthDocumentType;
  warningsJson?: JsonRecord;
  metadataJson?: JsonRecord;
  errorMessage?: string;
  startedAt?: ISODateString;
  completedAt?: ISODateString;
}

export interface HealthDocumentExtraction extends PatientOwnedEntity {
  documentId: EntityId;
  agentRunId?: EntityId;
  status: string;
  schemaVersion: string;
  extractedJson: JsonRecord;
  confidence: number;
  warningsJson?: JsonRecord;
}

export interface ExtractedFact extends PatientOwnedEntity {
  documentId?: EntityId;
  agentRunId?: EntityId;
  factType: ExtractedFactType;
  rawText?: string;
  normalizedValueJson: JsonRecord;
  confidence: number;
  confirmationStatus: ConfirmationState;
  reviewedAt?: ISODateString;
  reviewedByUserId?: EntityId;
}

export interface HealthMetric extends PatientOwnedEntity {
  metricType: HealthMetricType;
  value: number;
  unit: string;
  measuredAt?: ISODateString;
  dateRangeStart?: ISODateString;
  dateRangeEnd?: ISODateString;
  sourceDocumentId?: EntityId;
  sourceAgentRunId?: EntityId;
  confidence?: number;
  confirmationStatus: ConfirmationState;
}

export interface GlucoseReading extends PatientOwnedEntity {
  value: number;
  unit: string;
  measuredAt: ISODateString;
  readingType: GlucoseReadingType;
  context?: GlucoseReadingContext;
  sourceDocumentId?: EntityId;
  sourceAgentRunId?: EntityId;
  confidence?: number;
  confirmationStatus: ConfirmationState;
}

export interface SymptomEntry extends PatientOwnedEntity {
  name: string;
  severity?: Severity;
  startedAt?: ISODateString;
  endedAt?: ISODateString;
  note?: string;
  sourceDocumentId?: EntityId;
  sourceAgentRunId?: EntityId;
  confirmationStatus: ConfirmationState;
  confidence?: number;
}

export interface TimelineEvent extends PatientOwnedEntity {
  eventType: TimelineEventType;
  title: string;
  description?: string;
  occurredAt: ISODateString;
  state: TimelineEventState;
  sourceType?: SourceReferenceSourceType;
  sourceId?: EntityId;
  metadataJson?: JsonRecord;
}

export interface Insight extends PatientOwnedEntity {
  agentRunId?: EntityId;
  category: InsightCategory;
  title: string;
  summary: string;
  detailsJson?: JsonRecord;
  severity: Severity;
  confidence: number;
  state: InsightState;
  safetyStatus: SafetyReviewState;
  expiresAt?: ISODateString;
  supersededByInsightId?: EntityId;
}

export interface DoctorSummary extends PatientOwnedEntity {
  agentRunId?: EntityId;
  title: string;
  purpose?: string;
  specialty?: DoctorSummarySpecialty;
  dateRangeStart?: ISODateString;
  dateRangeEnd?: ISODateString;
  state: DoctorSummaryState;
  safetyStatus: SafetyReviewState;
  summaryJson: JsonRecord;
  approvedAt?: ISODateString;
  exportedAt?: ISODateString;
  sharedAt?: ISODateString;
}

export interface Task extends PatientOwnedEntity {
  sourceInsightId?: EntityId;
  title: string;
  description?: string;
  dueAt?: ISODateString;
  state: TaskState;
  completedAt?: ISODateString;
}

export interface AgentRun extends PatientOwnedEntity {
  workflowName: string;
  workflowVersion?: string;
  promptVersion?: string;
  state: AIWorkflowRunState;
  status: string;
  modelProvider?: string;
  modelName?: string;
  inputJson: JsonRecord;
  outputJson?: JsonRecord;
  inputHash?: string;
  safetyStatus?: SafetyReviewState;
  errorMessage?: string;
  startedAt: ISODateString;
  completedAt?: ISODateString;
}

export interface AgentStep extends TimestampedEntity {
  agentRunId: EntityId;
  stepName: string;
  state: AIWorkflowRunState;
  inputJson?: JsonRecord;
  outputJson?: JsonRecord;
  errorMessage?: string;
  startedAt: ISODateString;
  completedAt?: ISODateString;
}

export interface SourceReference extends PatientOwnedEntity {
  agentRunId?: EntityId;
  outputType: SourceReferenceOutputType;
  outputId: EntityId;
  sourceType: SourceReferenceSourceType;
  sourceId: EntityId;
  quote?: string;
  metadataJson?: JsonRecord;
}

export interface SafetyReview extends PatientOwnedEntity {
  agentRunId?: EntityId;
  reviewedOutputType: SourceReferenceOutputType;
  reviewedOutputId?: EntityId;
  status: SafetyReviewState;
  flags: SafetyFlag[];
  reasons: string[];
  originalOutputJson?: JsonRecord;
  rewrittenOutputJson?: JsonRecord;
}

export interface UserFeedback extends TimestampedEntity {
  patientId: EntityId;
  userId: EntityId;
  feedbackTargetType: FeedbackTargetType;
  feedbackTargetId: EntityId;
  state: UserFeedbackState;
  comment?: string;
}
