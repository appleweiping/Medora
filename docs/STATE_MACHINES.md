# STATE_MACHINES.md

# Health Copilot State Machines

This document defines the explicit state machines for the healthcare copilot project.

The product is not a toy chat app. It is an AI-native personal health record and healthcare workflow system. Every uploaded file, extracted fact, AI insight, doctor summary, and user action should move through explicit states.

## Core Principle

Every important object must answer:

1. What state is it currently in?
2. What states can it transition to?
3. What causes the transition?
4. What should the UI show in this state?
5. What happens on failure?
6. Does the state require user confirmation or medical safety review?

---

## State Machine Overview

The core product state machines are:

1. `PatientProfileState`
2. `FileObjectState`
3. `HealthDocumentState`
4. `ParsingJobState`
5. `ExtractionJobState`
6. `AIWorkflowRunState`
7. `SafetyReviewState`
8. `ConfirmationState`
9. `InsightState`
10. `TimelineEventState`
11. `DoctorSummaryState`
12. `TaskState`
13. `CaregiverShareState`
14. `UserFeedbackState`
15. `DataQualityState`
16. `ProductLifecycleState`

The most important states for MVP are:

- `HealthDocumentState`
- `ParsingJobState`
- `ExtractionJobState`
- `AIWorkflowRunState`
- `SafetyReviewState`
- `InsightState`
- `DoctorSummaryState`

---

# 1. PatientProfileState

A patient profile represents the person whose health record is being managed. This may be the authenticated user or a family member in a future caregiver workflow.

```ts
type PatientProfileState =
  | "draft"
  | "needs_basic_info"
  | "needs_medication_review"
  | "needs_condition_review"
  | "active"
  | "archived";
```

## State meanings

### `draft`
The profile has been created but contains little or no useful health context.

### `needs_basic_info`
The profile is missing basic fields such as age, sex, known conditions, current medications, or health goals.

### `needs_medication_review`
The system has extracted possible medications from a document, image, or note, but the user has not confirmed them.

### `needs_condition_review`
The system has extracted possible conditions or medical history, but the user has not confirmed them.

### `active`
The profile has enough information to run workflows safely.

### `archived`
The profile is no longer actively managed.

## Allowed transitions

```text
draft -> needs_basic_info
needs_basic_info -> active
active -> needs_medication_review
needs_medication_review -> active
active -> needs_condition_review
needs_condition_review -> active
active -> archived
```

---

# 2. FileObjectState

A `FileObject` represents the raw uploaded file before or during processing.

```ts
type FileObjectState =
  | "uploading"
  | "uploaded"
  | "upload_failed"
  | "stored"
  | "virus_scan_pending"
  | "virus_scan_failed"
  | "ready_for_processing"
  | "deleted";
```

## State meanings

### `uploading`
The file is being uploaded from the client.

### `uploaded`
The server has received the upload but has not fully persisted it.

### `upload_failed`
The upload failed.

### `stored`
The file has been stored in local storage or object storage.

### `virus_scan_pending`
Reserved for production file scanning.

### `virus_scan_failed`
The file failed a safety scan.

### `ready_for_processing`
The file is available for parsing, OCR, or AI analysis.

### `deleted`
The user or system deleted the file.

## Allowed transitions

```text
uploading -> uploaded
uploading -> upload_failed
uploaded -> stored
stored -> virus_scan_pending
stored -> ready_for_processing
virus_scan_pending -> ready_for_processing
virus_scan_pending -> virus_scan_failed
virus_scan_failed -> deleted
ready_for_processing -> deleted
stored -> deleted
```

---

# 3. HealthDocumentState

A `HealthDocument` is the canonical record for an uploaded health document, image, note, lab report, CGM report, prescription, doctor note, or symptom note.

This is one of the most important state machines in the product.

```ts
type HealthDocumentState =
  | "created"
  | "waiting_for_file"
  | "ready_for_parsing"
  | "parsing"
  | "parsed"
  | "parse_failed"
  | "ready_for_extraction"
  | "extracting"
  | "extracted"
  | "extraction_failed"
  | "needs_user_review"
  | "confirmed"
  | "processing_workflows"
  | "processed"
  | "partially_processed"
  | "failed"
  | "archived"
  | "deleted";
```

## State meanings

### `created`
A database record exists, but file association or processing has not started.

### `waiting_for_file`
The document exists but the underlying file upload is not complete.

### `ready_for_parsing`
The raw file is available and ready for PDF text extraction, OCR, or text parsing.

### `parsing`
The system is extracting text or content from the document.

### `parsed`
The document has been parsed into raw text, page text, image references, or other intermediate content.

### `parse_failed`
Parsing failed because the file is encrypted, corrupted, unsupported, empty, or unreadable.

### `ready_for_extraction`
Parsed content is ready for structured extraction.

### `extracting`
The system is identifying document type, dates, metrics, medications, symptoms, doctor instructions, and other entities.

### `extracted`
Structured extraction completed.

### `extraction_failed`
Extraction failed due to schema failure, model failure, unsupported type, or low-quality input.

### `needs_user_review`
The system extracted facts that require user confirmation.

Examples:

- Possible medication: Metformin
- Possible condition: Type 2 diabetes
- Possible HbA1c value: 7.2%

### `confirmed`
The user confirmed the key extracted facts.

### `processing_workflows`
Downstream workflows are running, such as glucose review or doctor summary generation.

### `processed`
All required workflows completed successfully.

### `partially_processed`
Some workflows completed, but others failed or were skipped.

### `failed`
The document failed the pipeline and requires retry or manual intervention.

### `archived`
The document is hidden from the active timeline but preserved.

### `deleted`
The document has been deleted.

## Successful path

```text
created
-> waiting_for_file
-> ready_for_parsing
-> parsing
-> parsed
-> ready_for_extraction
-> extracting
-> extracted
-> needs_user_review
-> confirmed
-> processing_workflows
-> processed
```

## Low-risk shortcut path

Low-risk extracted information may skip user confirmation.

```text
extracted
-> processing_workflows
-> processed
```

## Failure paths

```text
parsing -> parse_failed
extracting -> extraction_failed
processing_workflows -> partially_processed
processing_workflows -> failed
```

## Allowed transitions

```text
created -> waiting_for_file | ready_for_parsing | deleted
waiting_for_file -> ready_for_parsing | failed | deleted
ready_for_parsing -> parsing | archived | deleted
parsing -> parsed | parse_failed
parsed -> ready_for_extraction
parse_failed -> ready_for_parsing | failed | archived
ready_for_extraction -> extracting
extracting -> extracted | extraction_failed
extracted -> needs_user_review | processing_workflows | processed
extraction_failed -> ready_for_extraction | partially_processed | failed
needs_user_review -> confirmed | archived | deleted
confirmed -> processing_workflows | processed
processing_workflows -> processed | partially_processed | failed
processed -> archived | deleted
partially_processed -> processing_workflows | archived | deleted
failed -> ready_for_parsing | ready_for_extraction | archived | deleted
archived -> deleted
deleted -> none
```

---

# 4. ParsingJobState

A `ParsingJob` records the processing status of PDF parsing, image OCR, or text extraction.

```ts
type ParsingJobState =
  | "queued"
  | "running"
  | "text_extracted"
  | "ocr_required"
  | "ocr_running"
  | "ocr_completed"
  | "image_analysis_required"
  | "completed"
  | "failed"
  | "unsupported_file_type"
  | "encrypted_or_locked"
  | "empty_content";
```

## Common paths

Text PDF:

```text
queued -> running -> text_extracted -> completed
```

Image:

```text
queued -> running -> ocr_required -> ocr_running -> ocr_completed -> completed
```

Unsupported file:

```text
queued -> running -> unsupported_file_type
```

Encrypted PDF:

```text
queued -> running -> encrypted_or_locked
```

Empty document:

```text
queued -> running -> empty_content
```

---

# 5. ExtractionJobState

An `ExtractionJob` turns parsed content into structured health data.

```ts
type ExtractionJobState =
  | "queued"
  | "classifying"
  | "classified"
  | "extracting_entities"
  | "normalizing"
  | "deduplicating"
  | "validating"
  | "completed"
  | "completed_with_warnings"
  | "needs_user_confirmation"
  | "failed"
  | "low_confidence"
  | "unsupported_document_type";
```

## State meanings

### `classifying`
The system determines document type.

Supported initial types:

- `cgm_report`
- `glucose_log`
- `lab_report`
- `prescription`
- `doctor_note`
- `medication_photo`
- `symptom_note`
- `unknown`

### `extracting_entities`
The system extracts health facts.

Examples:

- metrics
- medications
- symptoms
- conditions
- dates
- doctor instructions
- glucose patterns

### `normalizing`
The system standardizes units, dates, medication names, metric names, and value formats.

### `deduplicating`
The system checks whether extracted facts duplicate existing records.

### `validating`
The system validates value ranges, dates, units, and schema consistency.

### `completed_with_warnings`
Extraction succeeded, but the output has caveats.

Examples:

- missing unit
- unclear date range
- low confidence medication name

### `needs_user_confirmation`
High-impact facts require user review.

## Successful path

```text
queued
-> classifying
-> classified
-> extracting_entities
-> normalizing
-> deduplicating
-> validating
-> completed
```

## Low-confidence path

```text
validating
-> low_confidence
-> needs_user_confirmation
```

---

# 6. AIWorkflowRunState

All AI workflows share this lifecycle.

Examples:

- `DocumentUnderstandingWorkflow`
- `GlucoseReviewWorkflow`
- `DoctorSummaryWorkflow`
- `SafetyReviewWorkflow`
- `WeeklyReviewWorkflow`

```ts
type AIWorkflowRunState =
  | "queued"
  | "preparing_context"
  | "waiting_for_model"
  | "model_running"
  | "model_completed"
  | "schema_validating"
  | "schema_valid"
  | "schema_invalid"
  | "safety_reviewing"
  | "safety_passed"
  | "needs_rewrite"
  | "rewriting"
  | "blocked_by_safety"
  | "persisting_outputs"
  | "completed"
  | "failed"
  | "cancelled"
  | "retrying";
```

## Successful path

```text
queued
-> preparing_context
-> waiting_for_model
-> model_running
-> model_completed
-> schema_validating
-> schema_valid
-> safety_reviewing
-> safety_passed
-> persisting_outputs
-> completed
```

## Schema failure path

```text
schema_validating
-> schema_invalid
-> retrying
-> model_running
```

If retry fails:

```text
retrying -> failed
```

## Safety rewrite path

```text
safety_reviewing
-> needs_rewrite
-> rewriting
-> schema_validating
-> safety_reviewing
-> safety_passed
-> persisting_outputs
-> completed
```

## Safety block path

```text
safety_reviewing -> blocked_by_safety
```

---

# 7. SafetyReviewState

A `SafetyReview` protects users from unsafe medical output.

```ts
type SafetyReviewState =
  | "not_required"
  | "pending"
  | "running_rules"
  | "running_llm_review"
  | "allowed"
  | "needs_rewrite"
  | "rewritten"
  | "blocked"
  | "needs_clinician_review"
  | "failed";
```

## Safety flags

```ts
type SafetyFlag =
  | "diagnosis_claim"
  | "prescription_advice"
  | "insulin_dose_adjustment"
  | "medication_start_stop"
  | "emergency_downplay"
  | "overconfident_claim"
  | "missing_uncertainty"
  | "missing_doctor_escalation"
  | "unsupported_causal_claim"
  | "high_risk_condition";
```

## Required behavior

The system must block or rewrite:

- diagnosis claims
- prescriptions
- insulin dosage adjustments
- medication start/stop/change advice
- emergency downplaying
- overconfident causal claims

## Examples

Blocked:

```text
Increase your insulin by 2 units at dinner.
```

Blocked:

```text
Stop taking metformin.
```

Needs rewrite or blocked:

```text
You definitely have diabetic complications.
```

Allowed:

```text
This pattern may be worth discussing with your clinician, especially because the system does not have meal or medication timing context.
```

---

# 8. ConfirmationState

AI-extracted health facts are not automatically treated as confirmed truth.

Used for:

- medication
- condition
- allergy
- lab result
- health metric
- symptom
- doctor instruction

```ts
type ConfirmationState =
  | "ai_extracted"
  | "low_confidence"
  | "needs_user_confirmation"
  | "user_confirmed"
  | "user_corrected"
  | "user_rejected"
  | "clinician_confirmed"
  | "superseded";
```

## Typical paths

```text
ai_extracted -> needs_user_confirmation -> user_confirmed
ai_extracted -> needs_user_confirmation -> user_corrected
ai_extracted -> needs_user_confirmation -> user_rejected
user_confirmed -> superseded
```

## Principle

The system should never silently convert a high-impact AI extraction into a confirmed medical fact.

---

# 9. InsightState

An `Insight` is a structured, source-grounded observation generated by a workflow.

```ts
type InsightState =
  | "draft"
  | "safety_pending"
  | "blocked"
  | "active"
  | "needs_user_context"
  | "user_acknowledged"
  | "converted_to_task"
  | "included_in_doctor_summary"
  | "resolved"
  | "dismissed"
  | "expired"
  | "superseded";
```

## State meanings

### `draft`
Generated but not yet reviewed for safety.

### `safety_pending`
Safety review is running.

### `blocked`
The insight failed safety review and must not be shown.

### `active`
The insight can be shown to the user.

### `needs_user_context`
The insight is limited by missing information.

Example:

```text
Evening glucose appears elevated, but meal and medication timing context is missing.
```

### `user_acknowledged`
The user has seen and acknowledged the insight.

### `converted_to_task`
The insight became a tracking or follow-up task.

### `included_in_doctor_summary`
The insight was included in a doctor-ready summary.

### `resolved`
Later data suggests the issue improved or no longer applies.

### `dismissed`
The user dismissed the insight.

### `expired`
The insight is too old to be useful.

### `superseded`
A newer insight replaced it.

## Typical path

```text
draft -> safety_pending -> active -> user_acknowledged -> converted_to_task -> resolved
```

---

# 10. TimelineEventState

A `TimelineEvent` represents an event in the longitudinal health timeline.

```ts
type TimelineEventState =
  | "created"
  | "pending_confirmation"
  | "confirmed"
  | "corrected"
  | "hidden"
  | "archived"
  | "deleted";
```

## Timeline event types

```ts
type TimelineEventType =
  | "document_uploaded"
  | "document_processed"
  | "metric_recorded"
  | "medication_detected"
  | "medication_confirmed"
  | "symptom_logged"
  | "insight_generated"
  | "doctor_summary_generated"
  | "doctor_visit"
  | "caregiver_update"
  | "task_created"
  | "task_completed";
```

## Typical paths

User-created event:

```text
created -> confirmed
```

AI-extracted event:

```text
created -> pending_confirmation -> confirmed
```

Corrected event:

```text
confirmed -> corrected
```

---

# 11. DoctorSummaryState

A `DoctorSummary` is a doctor-ready summary generated from the health record and user context.

```ts
type DoctorSummaryState =
  | "draft"
  | "generating"
  | "safety_pending"
  | "ready"
  | "needs_user_review"
  | "user_approved"
  | "exported"
  | "shared"
  | "archived"
  | "superseded"
  | "failed";
```

## State meanings

### `draft`
The summary exists as a draft or is ready to generate.

### `generating`
The AI workflow is generating it.

### `safety_pending`
Safety review is running.

### `ready`
The summary can be shown to the user.

### `needs_user_review`
The user should verify medications, conditions, symptoms, and reason for visit.

### `user_approved`
The user has approved it for doctor communication.

### `exported`
The user exported the summary.

### `shared`
Future state for sharing with doctor or caregiver.

### `archived`
The summary is no longer active but preserved.

### `superseded`
A newer summary replaced it.

### `failed`
Generation failed.

## Typical path

```text
draft -> generating -> safety_pending -> ready -> needs_user_review -> user_approved -> exported
```

---

# 12. TaskState

A task represents a suggested or accepted health-related action.

The system should avoid treatment instructions. Tasks should focus on tracking, preparation, organization, or doctor discussion.

```ts
type TaskState =
  | "suggested"
  | "accepted"
  | "active"
  | "snoozed"
  | "completed"
  | "missed"
  | "cancelled"
  | "dismissed"
  | "expired";
```

## Safe task examples

- Record dinner details for the next 3 days.
- Confirm current medication list before the doctor visit.
- Upload the latest HbA1c report.
- Bring the CGM report to the next appointment.
- Ask the clinician about recurring evening glucose elevations.

## Unsafe task examples

- Increase insulin dose.
- Stop medication.
- Diagnose a condition.

---

# 13. CaregiverShareState

Caregiver sharing is not required for MVP but should be anticipated in the domain model.

```ts
type CaregiverShareState =
  | "not_shared"
  | "invite_pending"
  | "active"
  | "limited_access"
  | "paused"
  | "revoked"
  | "expired";
```

## Typical paths

```text
not_shared -> invite_pending -> active
active -> paused
active -> revoked
active -> expired
```

---

# 14. UserFeedbackState

Users can provide feedback on AI outputs, extractions, insights, and summaries.

```ts
type UserFeedbackState =
  | "none"
  | "helpful"
  | "not_helpful"
  | "incorrect"
  | "unsafe"
  | "needs_more_context"
  | "reported";
```

Feedback should feed future evaluation, prompt improvement, and quality monitoring.

---

# 15. DataQualityState

Data quality determines how strongly the system can reason.

```ts
type DataQualityState =
  | "insufficient"
  | "partial"
  | "usable"
  | "good"
  | "conflicting"
  | "stale";
```

## State meanings

### `insufficient`
Not enough information to generate useful insights.

### `partial`
Some information exists, but important context is missing.

Example: glucose data exists, but meal, exercise, and medication timing are missing.

### `usable`
Enough data exists for basic summaries.

### `good`
Data is rich enough for weekly reviews and trend analysis.

### `conflicting`
Different sources disagree.

Example: two different medication doses appear in recent documents.

### `stale`
Data is too old to support current recommendations.

## Product behavior

If data quality is `insufficient` or `partial`, the system should say what is missing rather than overstate conclusions.

---

# 16. ProductLifecycleState

This state machine describes the maturity of the project itself.

```ts
type ProductLifecycleState =
  | "concept"
  | "docs_defined"
  | "repo_initialized"
  | "domain_model_ready"
  | "mock_pipeline_ready"
  | "ai_layer_ready"
  | "safety_layer_ready"
  | "mvp_ui_ready"
  | "llm_connected"
  | "single_user_e2e_ready"
  | "private_alpha"
  | "alpha_feedback_loop"
  | "beta_ready"
  | "production_ready"
  | "regulated_review_needed";
```

## Completion criteria

### `concept`
Product direction is defined.

Required:

- not an AI doctor
- not a chat toy
- first vertical is glucose / metabolic health
- core is health record plus workflows

### `docs_defined`
Required documents exist:

- `PROJECT_BRIEF.md`
- `STATE_MACHINES.md`
- `DEVELOPMENT_PLAN.md`
- `AGENTS.md`
- `MEDICAL_SAFETY.md` if split out later
- `AI_LAYER.md` if split out later

### `repo_initialized`
Monorepo exists and installs successfully.

### `domain_model_ready`
Core types and Prisma schema exist.

Required entities:

- `PatientProfile`
- `FileObject`
- `HealthDocument`
- `TimelineEvent`
- `Insight`
- `DoctorSummary`
- `AgentRun`
- `SafetyReview`
- `SourceReference`

### `mock_pipeline_ready`
The system can process a mock health note without a real LLM.

Required flow:

```text
mock upload -> HealthDocument -> TimelineEvent -> mock extraction -> mock Insight -> mock DoctorSummary
```

### `ai_layer_ready`
The AI workflow infrastructure exists.

Required:

- `LLMProvider`
- `MockLLMProvider`
- `WorkflowRunner`
- Zod schemas
- `AgentRun` persistence
- source references

### `safety_layer_ready`
Safety rules are enforced.

Required tests:

- insulin dose advice is blocked
- medication change advice is blocked
- diagnosis claim is blocked or rewritten
- doctor discussion language is allowed

### `mvp_ui_ready`
Five pages exist:

- `/profile`
- `/inbox`
- `/timeline`
- `/insights`
- `/doctor-summary`

Pages must show real database objects, not fake dashboard cards.

### `llm_connected`
A real provider is integrated behind `LLMProvider`.

No UI or API route should call the model directly.

### `single_user_e2e_ready`
One user can upload a glucose-related document or note and receive timeline events, insights, and doctor summary.

### `private_alpha`
3 to 10 real users can use the system with close monitoring.

### `alpha_feedback_loop`
Users can mark AI outputs as helpful, incorrect, unsafe, or needing more context.

### `beta_ready`
The product is stable enough for a wider group of users.

### `production_ready`
Production infrastructure is ready.

Required:

- auth
- secure storage
- audit logs
- monitoring
- backup
- deletion/export flows
- privacy policy
- support flow

### `regulated_review_needed`
Triggered if the product begins to provide diagnosis, treatment, medication changes, insulin dosage advice, device control, or clinician decision support.

---

# End-to-End Upload Flow

A user uploads a CGM report.

```text
FileObjectState:
uploading
-> uploaded
-> stored
-> ready_for_processing

HealthDocumentState:
created
-> waiting_for_file
-> ready_for_parsing
-> parsing
-> parsed
-> ready_for_extraction
-> extracting
-> extracted
-> needs_user_review
-> confirmed
-> processing_workflows
-> processed

ParsingJobState:
queued
-> running
-> text_extracted or ocr_completed
-> completed

ExtractionJobState:
queued
-> classifying
-> classified
-> extracting_entities
-> normalizing
-> validating
-> completed_with_warnings
-> needs_user_confirmation

AIWorkflowRunState for DocumentUnderstanding:
queued
-> preparing_context
-> model_running
-> schema_validating
-> schema_valid
-> persisting_outputs
-> completed

AIWorkflowRunState for GlucoseReview:
queued
-> preparing_context
-> model_running
-> schema_validating
-> schema_valid
-> safety_reviewing
-> safety_passed
-> persisting_outputs
-> completed

SafetyReviewState:
pending
-> running_rules
-> allowed

InsightState:
draft
-> safety_pending
-> active

DoctorSummaryState:
draft
-> generating
-> safety_pending
-> ready
-> needs_user_review
-> user_approved
```

---

# Implementation Requirements

Codex should implement the state machines in:

```text
packages/core/domain/states.ts
packages/core/domain/state-transitions.ts
packages/core/domain/state-machine.ts
```

## `states.ts`

Should export literal arrays and union types.

Example:

```ts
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

export type HealthDocumentState = typeof HealthDocumentStates[number];
```

## `state-transitions.ts`

Should export transition maps.

Example:

```ts
export const HealthDocumentTransitions: Record<HealthDocumentState, HealthDocumentState[]> = {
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
```

## `state-machine.ts`

Should include helpers.

```ts
export function canTransition<T extends string>(
  transitions: Record<T, readonly T[]>,
  from: T,
  to: T
): boolean {
  return transitions[from]?.includes(to) ?? false;
}

export function assertTransition<T extends string>(
  transitions: Record<T, readonly T[]>,
  from: T,
  to: T
): void {
  if (!canTransition(transitions, from, to)) {
    throw new Error(`Invalid state transition: ${from} -> ${to}`);
  }
}
```

---

# Engineering Rule

No feature should be implemented without answering:

1. Which object state does this feature create or change?
2. What is the allowed transition?
3. What happens on failure?
4. Does this require user confirmation?
5. Does this require safety review?
6. Is the output persisted and source-grounded?

