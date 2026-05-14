import type { TransitionMap } from "./state-machine.js";
import type {
  AIWorkflowRunState,
  CaregiverShareState,
  ConfirmationState,
  DoctorSummaryState,
  ExtractionJobState,
  FileObjectState,
  HealthDocumentState,
  InsightState,
  ParsingJobState,
  PatientProfileState,
  ProductLifecycleState,
  SafetyReviewState,
  TaskState,
  TimelineEventState,
  UserFeedbackState,
} from "./states.js";

export const PatientProfileTransitions: TransitionMap<PatientProfileState> = {
  draft: ["needs_basic_info"],
  needs_basic_info: ["active"],
  needs_medication_review: ["active"],
  needs_condition_review: ["active"],
  active: ["needs_medication_review", "needs_condition_review", "archived"],
  archived: [],
};

export const FileObjectTransitions: TransitionMap<FileObjectState> = {
  uploading: ["uploaded", "upload_failed"],
  uploaded: ["stored"],
  upload_failed: [],
  stored: ["virus_scan_pending", "ready_for_processing", "deleted"],
  virus_scan_pending: ["ready_for_processing", "virus_scan_failed"],
  virus_scan_failed: ["deleted"],
  ready_for_processing: ["deleted"],
  deleted: [],
};

export const HealthDocumentTransitions: TransitionMap<HealthDocumentState> = {
  created: ["waiting_for_file", "ready_for_parsing", "deleted"],
  waiting_for_file: ["ready_for_parsing", "failed", "deleted"],
  ready_for_parsing: ["parsing", "archived", "deleted"],
  parsing: ["parsed", "parse_failed"],
  parsed: ["ready_for_extraction"],
  parse_failed: ["ready_for_parsing", "failed", "archived"],
  ready_for_extraction: ["extracting"],
  extracting: ["extracted", "extraction_failed"],
  extracted: ["needs_user_review", "processing_workflows", "processed"],
  extraction_failed: ["ready_for_extraction", "partially_processed", "failed"],
  needs_user_review: ["confirmed", "archived", "deleted"],
  confirmed: ["processing_workflows", "processed"],
  processing_workflows: ["processed", "partially_processed", "failed"],
  processed: ["archived", "deleted"],
  partially_processed: ["processing_workflows", "archived", "deleted"],
  failed: ["ready_for_parsing", "ready_for_extraction", "archived", "deleted"],
  archived: ["deleted"],
  deleted: [],
};

export const ParsingJobTransitions: TransitionMap<ParsingJobState> = {
  queued: ["running"],
  running: [
    "text_extracted",
    "ocr_required",
    "image_analysis_required",
    "failed",
    "unsupported_file_type",
    "encrypted_or_locked",
    "empty_content",
  ],
  text_extracted: ["completed"],
  ocr_required: ["ocr_running"],
  ocr_running: ["ocr_completed", "failed"],
  ocr_completed: ["completed"],
  image_analysis_required: ["completed", "failed"],
  completed: [],
  failed: [],
  unsupported_file_type: [],
  encrypted_or_locked: [],
  empty_content: [],
};

export const ExtractionJobTransitions: TransitionMap<ExtractionJobState> = {
  queued: ["classifying"],
  classifying: ["classified", "unsupported_document_type", "failed"],
  classified: ["extracting_entities"],
  extracting_entities: ["normalizing", "failed"],
  normalizing: ["deduplicating", "failed"],
  deduplicating: ["validating", "failed"],
  validating: ["completed", "completed_with_warnings", "low_confidence", "failed"],
  completed: [],
  completed_with_warnings: ["needs_user_confirmation"],
  needs_user_confirmation: ["completed"],
  failed: [],
  low_confidence: ["needs_user_confirmation"],
  unsupported_document_type: [],
};

export const AIWorkflowRunTransitions: TransitionMap<AIWorkflowRunState> = {
  queued: ["preparing_context", "cancelled"],
  preparing_context: ["waiting_for_model", "model_running", "failed", "cancelled"],
  waiting_for_model: ["model_running", "failed", "cancelled"],
  model_running: ["model_completed", "failed", "cancelled"],
  model_completed: ["schema_validating"],
  schema_validating: ["schema_valid", "schema_invalid"],
  schema_valid: ["safety_reviewing", "persisting_outputs"],
  schema_invalid: ["retrying", "failed"],
  safety_reviewing: ["safety_passed", "needs_rewrite", "blocked_by_safety", "failed"],
  safety_passed: ["persisting_outputs"],
  needs_rewrite: ["rewriting"],
  rewriting: ["schema_validating", "failed"],
  blocked_by_safety: [],
  persisting_outputs: ["completed", "failed"],
  completed: [],
  failed: ["retrying"],
  cancelled: [],
  retrying: ["model_running", "failed"],
};

export const SafetyReviewTransitions: TransitionMap<SafetyReviewState> = {
  not_required: [],
  pending: ["running_rules", "failed"],
  running_rules: [
    "running_llm_review",
    "allowed",
    "needs_rewrite",
    "rewritten",
    "blocked",
    "needs_clinician_review",
    "failed",
  ],
  running_llm_review: [
    "allowed",
    "needs_rewrite",
    "rewritten",
    "blocked",
    "needs_clinician_review",
    "failed",
  ],
  allowed: [],
  needs_rewrite: ["rewritten", "blocked"],
  rewritten: ["allowed"],
  blocked: [],
  needs_clinician_review: [],
  failed: [],
};

export const ConfirmationTransitions: TransitionMap<ConfirmationState> = {
  ai_extracted: ["low_confidence", "needs_user_confirmation"],
  low_confidence: ["needs_user_confirmation", "user_rejected"],
  needs_user_confirmation: [
    "user_confirmed",
    "user_corrected",
    "user_rejected",
    "clinician_confirmed",
  ],
  user_confirmed: ["superseded"],
  user_corrected: ["superseded"],
  user_rejected: ["superseded"],
  clinician_confirmed: ["superseded"],
  superseded: [],
};

export const InsightTransitions: TransitionMap<InsightState> = {
  draft: ["safety_pending", "blocked"],
  safety_pending: ["active", "needs_user_context", "blocked"],
  blocked: [],
  active: [
    "needs_user_context",
    "user_acknowledged",
    "converted_to_task",
    "included_in_doctor_summary",
    "resolved",
    "dismissed",
    "expired",
    "superseded",
  ],
  needs_user_context: ["active", "user_acknowledged", "converted_to_task", "dismissed"],
  user_acknowledged: ["converted_to_task", "included_in_doctor_summary", "resolved"],
  converted_to_task: ["resolved"],
  included_in_doctor_summary: ["resolved", "superseded"],
  resolved: ["superseded"],
  dismissed: [],
  expired: [],
  superseded: [],
};

export const TimelineEventTransitions: TransitionMap<TimelineEventState> = {
  created: ["pending_confirmation", "confirmed", "hidden", "archived", "deleted"],
  pending_confirmation: ["confirmed", "corrected", "hidden", "archived", "deleted"],
  confirmed: ["corrected", "hidden", "archived", "deleted"],
  corrected: ["hidden", "archived", "deleted"],
  hidden: ["archived", "deleted"],
  archived: ["deleted"],
  deleted: [],
};

export const DoctorSummaryTransitions: TransitionMap<DoctorSummaryState> = {
  draft: ["generating", "archived"],
  generating: ["safety_pending", "failed"],
  safety_pending: ["ready", "needs_user_review", "failed"],
  ready: ["needs_user_review", "user_approved", "archived", "superseded"],
  needs_user_review: ["user_approved", "archived", "superseded"],
  user_approved: ["exported", "shared", "archived", "superseded"],
  exported: ["shared", "archived", "superseded"],
  shared: ["archived", "superseded"],
  archived: [],
  superseded: [],
  failed: ["draft"],
};

export const TaskTransitions: TransitionMap<TaskState> = {
  suggested: ["accepted", "dismissed", "expired"],
  accepted: ["active", "cancelled"],
  active: ["snoozed", "completed", "missed", "cancelled"],
  snoozed: ["active", "expired", "cancelled"],
  completed: [],
  missed: ["active", "expired", "dismissed"],
  cancelled: [],
  dismissed: [],
  expired: [],
};

export const CaregiverShareTransitions: TransitionMap<CaregiverShareState> = {
  not_shared: ["invite_pending"],
  invite_pending: ["active", "revoked", "expired"],
  active: ["limited_access", "paused", "revoked", "expired"],
  limited_access: ["active", "paused", "revoked", "expired"],
  paused: ["active", "revoked", "expired"],
  revoked: [],
  expired: [],
};

export const UserFeedbackTransitions: TransitionMap<UserFeedbackState> = {
  none: ["helpful", "not_helpful", "incorrect", "unsafe", "needs_more_context", "reported"],
  helpful: ["not_helpful", "incorrect", "unsafe", "needs_more_context", "reported"],
  not_helpful: ["helpful", "incorrect", "unsafe", "needs_more_context", "reported"],
  incorrect: ["helpful", "not_helpful", "unsafe", "needs_more_context", "reported"],
  unsafe: ["reported"],
  needs_more_context: ["helpful", "not_helpful", "incorrect", "unsafe", "reported"],
  reported: [],
};

export const ProductLifecycleTransitions: TransitionMap<ProductLifecycleState> = {
  concept: ["docs_defined"],
  docs_defined: ["repo_initialized"],
  repo_initialized: ["domain_model_ready"],
  domain_model_ready: ["mock_pipeline_ready"],
  mock_pipeline_ready: ["ai_layer_ready"],
  ai_layer_ready: ["safety_layer_ready"],
  safety_layer_ready: ["mvp_ui_ready"],
  mvp_ui_ready: ["llm_connected"],
  llm_connected: ["single_user_e2e_ready"],
  single_user_e2e_ready: ["private_alpha"],
  private_alpha: ["alpha_feedback_loop"],
  alpha_feedback_loop: ["beta_ready"],
  beta_ready: ["production_ready", "regulated_review_needed"],
  production_ready: ["regulated_review_needed"],
  regulated_review_needed: [],
};
