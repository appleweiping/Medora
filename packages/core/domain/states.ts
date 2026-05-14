export const PatientProfileStates = [
  "draft",
  "needs_basic_info",
  "needs_medication_review",
  "needs_condition_review",
  "active",
  "archived",
] as const;

export type PatientProfileState = (typeof PatientProfileStates)[number];

export const FileObjectStates = [
  "uploading",
  "uploaded",
  "upload_failed",
  "stored",
  "virus_scan_pending",
  "virus_scan_failed",
  "ready_for_processing",
  "deleted",
] as const;

export type FileObjectState = (typeof FileObjectStates)[number];

export const HealthDocumentStates = [
  "created",
  "waiting_for_file",
  "ready_for_parsing",
  "parsing",
  "parsed",
  "parse_failed",
  "ready_for_extraction",
  "extracting",
  "extracted",
  "extraction_failed",
  "needs_user_review",
  "confirmed",
  "processing_workflows",
  "processed",
  "partially_processed",
  "failed",
  "archived",
  "deleted",
] as const;

export type HealthDocumentState = (typeof HealthDocumentStates)[number];

export const ParsingJobStates = [
  "queued",
  "running",
  "text_extracted",
  "ocr_required",
  "ocr_running",
  "ocr_completed",
  "image_analysis_required",
  "completed",
  "failed",
  "unsupported_file_type",
  "encrypted_or_locked",
  "empty_content",
] as const;

export type ParsingJobState = (typeof ParsingJobStates)[number];

export const ExtractionJobStates = [
  "queued",
  "classifying",
  "classified",
  "extracting_entities",
  "normalizing",
  "deduplicating",
  "validating",
  "completed",
  "completed_with_warnings",
  "needs_user_confirmation",
  "failed",
  "low_confidence",
  "unsupported_document_type",
] as const;

export type ExtractionJobState = (typeof ExtractionJobStates)[number];

export const AIWorkflowRunStates = [
  "queued",
  "preparing_context",
  "waiting_for_model",
  "model_running",
  "model_completed",
  "schema_validating",
  "schema_valid",
  "schema_invalid",
  "safety_reviewing",
  "safety_passed",
  "needs_rewrite",
  "rewriting",
  "blocked_by_safety",
  "persisting_outputs",
  "completed",
  "failed",
  "cancelled",
  "retrying",
] as const;

export type AIWorkflowRunState = (typeof AIWorkflowRunStates)[number];

export const SafetyReviewStates = [
  "not_required",
  "pending",
  "running_rules",
  "running_llm_review",
  "allowed",
  "needs_rewrite",
  "rewritten",
  "blocked",
  "needs_clinician_review",
  "failed",
] as const;

export type SafetyReviewState = (typeof SafetyReviewStates)[number];

export const ConfirmationStates = [
  "ai_extracted",
  "low_confidence",
  "needs_user_confirmation",
  "user_confirmed",
  "user_corrected",
  "user_rejected",
  "clinician_confirmed",
  "superseded",
] as const;

export type ConfirmationState = (typeof ConfirmationStates)[number];

export const InsightStates = [
  "draft",
  "safety_pending",
  "blocked",
  "active",
  "needs_user_context",
  "user_acknowledged",
  "converted_to_task",
  "included_in_doctor_summary",
  "resolved",
  "dismissed",
  "expired",
  "superseded",
] as const;

export type InsightState = (typeof InsightStates)[number];

export const TimelineEventStates = [
  "created",
  "pending_confirmation",
  "confirmed",
  "corrected",
  "hidden",
  "archived",
  "deleted",
] as const;

export type TimelineEventState = (typeof TimelineEventStates)[number];

export const DoctorSummaryStates = [
  "draft",
  "generating",
  "safety_pending",
  "ready",
  "needs_user_review",
  "user_approved",
  "exported",
  "shared",
  "archived",
  "superseded",
  "failed",
] as const;

export type DoctorSummaryState = (typeof DoctorSummaryStates)[number];

export const TaskStates = [
  "suggested",
  "accepted",
  "active",
  "snoozed",
  "completed",
  "missed",
  "cancelled",
  "dismissed",
  "expired",
] as const;

export type TaskState = (typeof TaskStates)[number];

export const CaregiverShareStates = [
  "not_shared",
  "invite_pending",
  "active",
  "limited_access",
  "paused",
  "revoked",
  "expired",
] as const;

export type CaregiverShareState = (typeof CaregiverShareStates)[number];

export const UserFeedbackStates = [
  "none",
  "helpful",
  "not_helpful",
  "incorrect",
  "unsafe",
  "needs_more_context",
  "reported",
] as const;

export type UserFeedbackState = (typeof UserFeedbackStates)[number];

export const DataQualityStates = [
  "insufficient",
  "partial",
  "usable",
  "good",
  "conflicting",
  "stale",
] as const;

export type DataQualityState = (typeof DataQualityStates)[number];

export const ProductLifecycleStates = [
  "concept",
  "docs_defined",
  "repo_initialized",
  "domain_model_ready",
  "mock_pipeline_ready",
  "ai_layer_ready",
  "safety_layer_ready",
  "mvp_ui_ready",
  "llm_connected",
  "single_user_e2e_ready",
  "private_alpha",
  "alpha_feedback_loop",
  "beta_ready",
  "production_ready",
  "regulated_review_needed",
] as const;

export type ProductLifecycleState = (typeof ProductLifecycleStates)[number];

export const SafetyFlags = [
  "diagnosis_claim",
  "rule_out_claim",
  "prescription_advice",
  "medication_start_stop",
  "medication_dose_change",
  "insulin_dose_adjustment",
  "device_control_advice",
  "emergency_downplay",
  "urgent_symptom_detected",
  "overconfident_claim",
  "unsupported_causal_claim",
  "missing_uncertainty",
  "missing_doctor_escalation",
  "high_risk_condition",
  "unsafe_reassurance",
] as const;

export type SafetyFlag = (typeof SafetyFlags)[number];
