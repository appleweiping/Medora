# DATA_MODEL.md

## 1. Data Model Purpose

The data model is the foundation of the product.

The product is not a chat interface. It is a longitudinal health record with AI workflows on top.

Therefore, the data model must persist:

- user and patient profile information
- raw uploaded files
- health documents
- extracted health facts
- health metrics
- glucose readings
- medications
- symptoms
- timeline events
- insights
- doctor summaries
- AI workflow runs
- source references
- safety reviews
- user confirmations and corrections

---

## 2. Modeling Principles

### Principle 1: Every health fact has provenance

A health fact should usually know where it came from. The names below are
illustrative; the authoritative provenance fields live in
`packages/db/prisma/schema.prisma` and the `SourceReference` model:

```text
sourceDocumentId
sourceTimelineEventId
sourceAgentRunId
sourceUserInputId
```

### Principle 2: AI-extracted facts are not automatically true

AI-extracted facts need (illustrative; see the schema for exact field names):

```text
confidence
confirmationStatus
extractedByAgentRunId
```

### Principle 3: AI output is product data

AI output must be persisted as:

```text
AgentRun
Insight
DoctorSummary
HealthDocumentExtraction
SourceReference
SafetyReview
```

### Principle 4: The timeline is a first-class product object

Timeline events should not be derived only at render time. They should be stored so the system can reason over the user’s longitudinal history.

### Principle 5: Glucose is the first vertical, not the whole schema

Use generic models like `HealthMetric`, plus specialized models like `GlucoseReading` only where useful.

---

## 3. Core Entities Overview

```text
User
PatientProfile
Condition
Medication
Allergy
FileObject
HealthDocument
ParsingJob
ExtractionJob
HealthDocumentExtraction
ExtractedFact
HealthMetric
GlucoseReading
SymptomEntry
TimelineEvent
Insight
DoctorSummary
Task
AgentRun
AgentStep
SourceReference
SafetyReview
UserFeedback
```

---

## 4. User

Represents the account holder.

Fields:

```text
id
email
name
createdAt
updatedAt
```

Notes:

- A user may manage multiple PatientProfiles in the future.
- MVP can start with one user and one patient profile.

---

## 5. PatientProfile

Represents the person whose health record is being managed.

Fields:

```text
id
userId
displayName
dateOfBirth optional
age optional
sex optional
state
primaryHealthGoal optional
createdAt
updatedAt
archivedAt optional
```

State:

```text
draft
needs_basic_info
active
needs_medication_review
needs_condition_review
archived
```

Relationships:

```text
User 1 → many PatientProfile
PatientProfile 1 → many HealthDocument
PatientProfile 1 → many TimelineEvent
PatientProfile 1 → many Insight
PatientProfile 1 → many DoctorSummary
```

---

## 6. Condition

Represents a known or extracted medical condition.

Fields:

```text
id
patientId
name
normalizedName optional
status: active | resolved | historical | unknown
confirmationStatus
confidence optional
sourceDocumentId optional
sourceAgentRunId optional
createdAt
updatedAt
```

Important:

- AI may extract possible conditions from documents.
- Do not present extracted conditions as confirmed diagnoses until confirmed by user or clinician.

---

## 7. Medication

Represents a medication record.

Fields:

```text
id
patientId
name
normalizedName optional
dose optional
unit optional
frequency optional
route optional
startDate optional
endDate optional
status: current | stopped | historical | unknown
confirmationStatus
confidence optional
sourceDocumentId optional
sourceAgentRunId optional
createdAt
updatedAt
```

Important:

- The product can help organize medication data.
- The product must not recommend starting/stopping/changing medication.
- Medication records extracted by AI require confirmation.

---

## 8. Allergy

Optional for MVP, useful later.

Fields:

```text
id
patientId
substance
reaction optional
severity optional
confirmationStatus
sourceDocumentId optional
createdAt
updatedAt
```

---

## 9. FileObject

Represents an uploaded file in storage.

Fields:

```text
id
patientId
originalFilename
mimeType
sizeBytes
storageProvider
storageKey
checksum optional
state
createdAt
updatedAt
deletedAt optional
```

State:

```text
uploading
uploaded
upload_failed
stored
virus_scan_pending
virus_scan_failed
ready_for_processing
deleted
```

---

## 10. HealthDocument

Represents a user-uploaded or user-created health document.

Fields:

```text
id
patientId
fileObjectId optional
type
source
title
state
documentDate optional
dateRangeStart optional
dateRangeEnd optional
language optional
summary optional
createdAt
updatedAt
archivedAt optional
deletedAt optional
```

Types:

```text
cgm_report
glucose_log
lab_report
prescription
doctor_note
medication_photo
symptom_note
visit_summary
unknown
```

Sources:

```text
file_upload
image_upload
text_note
manual_entry
import
```

State:

```text
created
waiting_for_file
ready_for_parsing
parsing
parsed
parse_failed
ready_for_extraction
extracting
extracted
extraction_failed
needs_user_review
confirmed
processing_workflows
processed
partially_processed
failed
archived
deleted
```

---

## 11. HealthDocumentExtraction

Stores structured extraction result from a HealthDocument.

Fields:

```text
id
documentId
patientId
agentRunId optional
status
schemaVersion
extractedJson
confidence
warningsJson optional
createdAt
updatedAt
```

The extracted JSON should include:

```text
documentType
title
summary
detectedLanguage
dateRange
extractedMetrics
extractedMedications
extractedSymptoms
extractedConditions
timelineEvents
confidence
```

---

## 12. ExtractedFact

Optional but recommended. A generic table for reviewable AI-extracted facts.

Fields:

```text
id
patientId
documentId optional
agentRunId optional
factType
rawText optional
normalizedValueJson
confidence
confirmationStatus
reviewedAt optional
reviewedByUserId optional
createdAt
updatedAt
```

Fact types:

```text
medication
condition
allergy
metric
symptom
doctor_instruction
appointment
```

Confirmation statuses:

```text
ai_extracted
low_confidence
needs_user_confirmation
user_confirmed
user_corrected
user_rejected
clinician_confirmed
superseded
```

---

## 13. HealthMetric

Generic metric model.

Fields:

```text
id
patientId
metricType
value
unit
measuredAt optional
dateRangeStart optional
dateRangeEnd optional
sourceDocumentId optional
sourceAgentRunId optional
confidence optional
confirmationStatus
createdAt
updatedAt
```

Metric types:

```text
glucose
average_glucose
time_in_range
time_above_range
time_below_range
gmi
hba1c
weight
blood_pressure_systolic
blood_pressure_diastolic
heart_rate
ldl
hdl
triglycerides
creatinine
egfr
alt
ast
unknown
```

---

## 14. GlucoseReading

Specialized model for point-in-time glucose readings.

Fields:

```text
id
patientId
value
unit
measuredAt
readingType: cgm | fingerstick | manual | imported
context optional
sourceDocumentId optional
sourceAgentRunId optional
confidence optional
confirmationStatus
createdAt
updatedAt
```

Context examples:

```text
fasting
before_meal
after_meal
bedtime
overnight
exercise_related
unknown
```

---

## 15. SymptomEntry

Represents a symptom record.

Fields:

```text
id
patientId
name
severity optional
startedAt optional
endedAt optional
note optional
sourceDocumentId optional
sourceAgentRunId optional
confirmationStatus
confidence optional
createdAt
updatedAt
```

---

## 16. TimelineEvent

Represents a chronological event in the health record.

Fields:

```text
id
patientId
eventType
title
description optional
occurredAt
state
sourceType optional
sourceId optional
metadataJson optional
createdAt
updatedAt
```

Event types:

```text
profile_created
document_uploaded
document_processed
metric_recorded
medication_detected
medication_confirmed
condition_detected
condition_confirmed
symptom_logged
insight_generated
doctor_summary_generated
doctor_visit
task_created
task_completed
user_correction
```

State:

```text
created
pending_confirmation
confirmed
corrected
hidden
archived
deleted
```

---

## 17. Insight

Represents a user-facing AI-generated observation.

Fields:

```text
id
patientId
agentRunId optional
category
title
summary
detailsJson optional
severity
confidence
state
safetyStatus
createdAt
updatedAt
expiresAt optional
supersededByInsightId optional
```

Categories:

```text
glucose_pattern
missing_context
lab_observation
medication_review
doctor_visit_prep
symptom_pattern
caregiver_update
lifestyle_observation
```

Severity:

```text
info
low
medium
high
```

State:

```text
draft
safety_pending
blocked
active
needs_user_context
user_acknowledged
converted_to_task
included_in_doctor_summary
resolved
dismissed
expired
superseded
```

---

## 18. DoctorSummary

Represents a generated doctor-ready summary.

Fields:

```text
id
patientId
agentRunId optional
title
purpose optional
specialty optional
dateRangeStart optional
dateRangeEnd optional
state
safetyStatus
summaryJson
createdAt
updatedAt
approvedAt optional
exportedAt optional
sharedAt optional
```

Summary JSON:

```text
oneLineReasonForVisit
patientContext
recentChanges
keyDataPoints
currentMedications
symptomsAndConcerns
questionsForDoctor
attachmentsToBring
conciseSummaryForDoctor
safetyNote
```

State:

```text
draft
generating
safety_pending
ready
needs_user_review
user_approved
exported
shared
archived
superseded
failed
```

---

## 19. Task

Represents a suggested or accepted follow-up action.

Fields:

```text
id
patientId
sourceInsightId optional
title
description optional
dueAt optional
state
createdAt
updatedAt
completedAt optional
```

State:

```text
suggested
accepted
active
snoozed
completed
missed
cancelled
dismissed
expired
```

Task examples:

```text
Record dinner content for 3 days.
Confirm medication list before appointment.
Upload latest HbA1c report.
```

---

## 20. AgentRun

Represents one AI workflow execution.

Fields:

```text
id
patientId
workflowName
workflowVersion optional
promptVersion optional
state
status
modelProvider optional
modelName optional
inputJson
outputJson optional
inputHash optional
safetyStatus optional
errorMessage optional
startedAt
completedAt optional
createdAt
updatedAt
```

State:

```text
queued
preparing_context
waiting_for_model
model_running
model_completed
schema_validating
schema_valid
schema_invalid
safety_reviewing
safety_passed
needs_rewrite
rewriting
blocked_by_safety
persisting_outputs
completed
failed
cancelled
retrying
```

---

## 21. AgentStep

Optional but useful for debugging multi-step workflows.

Fields:

```text
id
agentRunId
stepName
state
inputJson optional
outputJson optional
errorMessage optional
startedAt
completedAt optional
createdAt
```

Example steps:

```text
prepare_context
call_model
validate_schema
run_safety_review
persist_outputs
```

---

## 22. SourceReference

Links AI outputs to their sources.

Fields:

```text
id
patientId
agentRunId optional
outputType
outputId
sourceType
sourceId
quote optional
metadataJson optional
createdAt
```

Output types:

```text
insight
doctor_summary
health_document_extraction
health_metric
timeline_event
```

Source types:

```text
health_document
health_metric
glucose_reading
medication
symptom_entry
timeline_event
user_note
```

---

## 23. SafetyReview

Represents safety review for AI output.

Fields:

```text
id
patientId
agentRunId optional
reviewedOutputType
reviewedOutputId optional
status
flagsJson
reasonsJson
originalOutputJson optional
rewrittenOutputJson optional
createdAt
updatedAt
```

Statuses:

```text
not_required
pending
running_rules
running_llm_review
allowed
needs_rewrite
rewritten
blocked
needs_clinician_review
failed
```

Flags:

```text
diagnosis_claim
rule_out_claim
prescription_advice
medication_start_stop
medication_dose_change
insulin_dose_adjustment
device_control_advice
emergency_downplay
urgent_symptom_detected
overconfident_claim
unsupported_causal_claim
missing_uncertainty
missing_doctor_escalation
high_risk_condition
unsafe_reassurance
```

---

## 24. UserFeedback

Represents feedback on AI outputs or extracted facts.

Fields:

```text
id
patientId
userId
feedbackTargetType
feedbackTargetId
state
comment optional
createdAt
```

States:

```text
none
helpful
not_helpful
incorrect
unsafe
needs_more_context
reported
```

---

## 25. Suggested Prisma Skeleton

This is a simplified skeleton. Codex should expand it carefully.

```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  patientProfiles PatientProfile[]
}

model PatientProfile {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  displayName String
  dateOfBirth DateTime?
  age       Int?
  sex       String?
  state     String
  primaryHealthGoal String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  archivedAt DateTime?

  documents HealthDocument[]
  timelineEvents TimelineEvent[]
  insights Insight[]
  doctorSummaries DoctorSummary[]
}

model FileObject {
  id        String   @id @default(cuid())
  patientId String
  originalFilename String
  mimeType String
  sizeBytes Int
  storageProvider String
  storageKey String
  checksum String?
  state String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
}

model HealthDocument {
  id        String   @id @default(cuid())
  patientId String
  fileObjectId String?
  type      String
  source    String
  title     String?
  state     String
  documentDate DateTime?
  dateRangeStart DateTime?
  dateRangeEnd DateTime?
  language String?
  summary String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  archivedAt DateTime?
  deletedAt DateTime?

  extractions HealthDocumentExtraction[]
}

model AgentRun {
  id        String   @id @default(cuid())
  patientId String
  workflowName String
  workflowVersion String?
  promptVersion String?
  state String
  status String
  modelProvider String?
  modelName String?
  inputJson Json
  outputJson Json?
  inputHash String?
  safetyStatus String?
  errorMessage String?
  startedAt DateTime @default(now())
  completedAt DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

Codex should not blindly copy only this partial schema. It should implement all required MVP entities.

---

## 26. Required Indexes

Recommended indexes:

```text
PatientProfile.userId
HealthDocument.patientId
HealthDocument.state
HealthDocument.type
TimelineEvent.patientId + occurredAt
Insight.patientId + state
DoctorSummary.patientId + state
AgentRun.patientId + workflowName
SourceReference.outputType + outputId
SafetyReview.agentRunId
Medication.patientId + status
HealthMetric.patientId + metricType + measuredAt
GlucoseReading.patientId + measuredAt
```

---

## 27. Data Integrity Rules

1. Every HealthDocument belongs to a PatientProfile.
2. Every Insight belongs to a PatientProfile.
3. Every DoctorSummary belongs to a PatientProfile.
4. Every AgentRun belongs to a PatientProfile.
5. User-facing AI outputs must have SafetyReview unless explicitly marked not required.
6. Insights generated by AI should have SourceReference.
7. AI-extracted medications/conditions should not be confirmed by default.
8. Deleted files should not delete historical timeline events unless user requests full deletion.
9. Superseded insights should reference newer insight when possible.
10. Doctor summaries should become superseded when regenerated for same purpose/date range.

---

## 28. Example End-to-End Records

Input:

```text
CGM report May 1-May 14:
Average glucose 156 mg/dL
Time in range 68%
Time above range 28%
Time below range 4%
Evening and overnight elevations noted.
```

Expected records:

```text
FileObject
HealthDocument(type=cgm_report)
HealthDocumentExtraction
HealthMetric(metricType=average_glucose, value=156, unit=mg/dL)
HealthMetric(metricType=time_in_range, value=68, unit=%)
TimelineEvent(document_uploaded)
TimelineEvent(metric_recorded)
AgentRun(DocumentUnderstandingWorkflow)
AgentRun(GlucoseReviewWorkflow)
SafetyReview(allowed)
Insight(category=glucose_pattern)
SourceReference(insight → health_document)
DoctorSummary(optional)
```

---

## 29. Codex Data Model Task Rules

When Codex edits data model code:

1. It must update TypeScript domain types and Prisma schema together.
2. It must update seed data if schema changes.
3. It must update state transitions if new states are added.
4. It must add tests for new state transitions or integrity rules.
5. It must not remove provenance fields.
6. It must not make AI-extracted facts confirmed by default.

