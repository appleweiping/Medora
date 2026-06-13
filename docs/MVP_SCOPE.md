# MVP_SCOPE.md

## 1. MVP Goal

The MVP should prove that the product can turn messy health information into a structured, source-grounded, safety-reviewed health record and doctor-ready summary.

The MVP is not meant to prove real-time device integration, clinical decision support, or a polished consumer app.

The MVP should prove this flow:

```text
User creates patient profile
→ uploads or pastes health information
→ system creates HealthDocument
→ system extracts structured data
→ system creates TimelineEvents
→ system generates safe Insights
→ system generates DoctorSummary
→ user can review/confirm/correct key facts
```

---

## 2. MVP Product Definition

The MVP is:

> A web app that lets one user maintain a patient profile, upload health documents or notes, view a health timeline, review AI-generated insights, and generate a doctor-ready summary.

First vertical:

```text
glucose / diabetes / metabolic health
```

Initial supported inputs:

```text
PDF upload
image upload
plain text note
manual glucose-related sample text
```

Initial outputs:

```text
structured health document extraction
health timeline events
glucose review insight
doctor summary
source references
safety review status
```

---

## 3. MVP In Scope

## 3.1 Patient Profile

Include:

- name or display name
- age or date of birth optional
- sex optional
- known conditions
- current medications
- health goals
- clinician contact optional
- caregiver contact optional

Important:

- conditions and medications may be user-entered or AI-extracted
- AI-extracted facts must be unconfirmed until reviewed

---

## 3.2 Health Inbox

Include:

- upload PDF
- upload image
- create text note
- show document list
- show processing state
- show detected document type
- show extraction summary
- show whether user review is needed

Document types:

```text
cgm_report
glucose_log
lab_report
prescription
doctor_note
medication_photo
symptom_note
unknown
```

---

## 3.3 Ingestion Pipeline

Include:

- FileObject creation
- HealthDocument creation
- local file storage for MVP
- mock or simple text parser
- status transitions
- extraction job record or equivalent
- timeline event for upload

Do not require production-grade OCR in MVP.

---

## 3.4 Document Understanding Workflow

Include:

- document classification
- title generation
- short summary
- date range extraction if available
- extracted metrics
- extracted medications
- extracted symptoms
- extracted conditions
- confidence values
- confirmation status
- source references

MVP may use MockLLMProvider first.

---

## 3.5 Glucose Review Workflow

Include:

- overview
- key patterns
- risk flags with cautious wording
- possible contributors with uncertainty
- missing context
- questions for doctor
- suggested observations to track
- safety note

Must not include:

- insulin dose changes
- medication changes
- diagnosis
- treatment plan

---

## 3.6 Doctor Summary Workflow

Include:

- one-line reason for visit
- patient context
- recent changes
- key data points
- current medications
- symptoms and concerns
- questions for doctor
- attachments to bring
- concise doctor-facing summary
- safety note

Must require user review before export/share.

---

## 3.7 Safety Layer

Include:

- rule-based SafetyGuard
- SafetyReview record
- blocked unsafe outputs
- rewrite-needed status
- tests for prohibited outputs

Minimum blocked examples:

```text
increase insulin
stop medication
change medication dose
you have [disease]
chest pain is probably nothing
```

---

## 3.8 Timeline

Include timeline events for:

- profile created
- document uploaded
- document processed
- metric extracted
- medication detected
- insight generated
- doctor summary generated
- user confirmed/corrected fact

---

## 3.9 Insights

Include insight cards with:

- title
- summary
- category
- severity
- confidence
- safety status
- source references
- created date
- state

Initial categories:

```text
glucose_pattern
missing_context
doctor_visit_prep
medication_review
lab_observation
```

---

## 3.10 User Confirmation

Include ability to:

- confirm AI-extracted medication
- reject extracted medication
- correct extracted medication
- confirm extracted condition
- correct metric if needed

MVP can implement this minimally on extraction review screen.

---

## 4. MVP Out of Scope

Do not implement:

1. Real CGM integrations
2. Bluetooth/NFC device connections
3. Insulin pump control
4. Insulin dose recommendations
5. Medication change recommendations
6. Diagnosis
7. Treatment planning
8. Emergency triage
9. Clinician portal
10. Caregiver access control
11. Payments
12. Native mobile app
13. Production OCR
14. EHR integration
15. HIPAA-grade deployment claims
16. Complex glucose charts
17. Real-time alerts
18. Push notifications
19. Multi-tenant organization admin
20. Insurance workflows

---

## 5. MVP Pages

The original MVP center remains the five health-record workflow pages below.
The current private-alpha implementation also includes support routes:
`/alpha-access`, `/onboarding`, `/privacy-safety`, `/settings`, `/export`, and
the root redirect `/`.

## 5.1 `/profile`

Purpose:

- manage patient profile
- show confirmed vs unconfirmed health facts

Sections:

- basic info
- known conditions
- current medications
- health goals
- unconfirmed extracted facts

---

## 5.2 `/inbox`

Purpose:

- upload and process health documents

Sections:

- upload area
- create text note
- document list
- processing status
- review-needed marker

---

## 5.3 `/timeline`

Purpose:

- show chronological health history

Sections:

- event list grouped by date
- filters by event type
- source links
- confirmation state where relevant

---

## 5.4 `/insights`

Purpose:

- show safe AI insights

Sections:

- active insights
- missing context insights
- source references
- safety status
- convert to task optional

---

## 5.5 `/doctor-summary`

Purpose:

- generate and review doctor-ready summary

Sections:

- generate button
- date range selection
- summary sections
- safety note
- source documents
- review/approve status
- export later placeholder

---

## 5.6 Alpha Support Surfaces

Current implementation includes:

- `/alpha-access`: private-alpha access gate.
- `/onboarding`: local-alpha orientation and safety boundary.
- `/privacy-safety`: privacy and medical-safety notice.
- `/settings`: alpha session, counts, JSON export, and deletion controls.
- `/export`: current user's JSON health-record export.

These surfaces support local-first private-alpha operation. They do not change
the product scope into a production auth system, HIPAA claim, clinician portal,
or regulated medical-device workflow.

---

## 6. MVP Data Objects

Required objects:

```text
User
PatientProfile
FileObject
HealthDocument
HealthDocumentExtraction
HealthMetric
GlucoseReading
Medication
SymptomEntry
TimelineEvent
Insight
DoctorSummary
AgentRun
AgentStep
SourceReference
SafetyReview
UserFeedback
```

Optional for MVP but useful:

```text
Task
Condition
Allergy
DoctorContact
CaregiverContact
```

---

## 7. MVP AI Workflows

Required:

```text
DocumentUnderstandingWorkflow
GlucoseReviewWorkflow
DoctorSummaryWorkflow
SafetyReviewWorkflow
```

Not required in MVP:

```text
WeeklyReviewWorkflow
MedicationReviewWorkflow
CaregiverSummaryWorkflow
LabTrendWorkflow
SymptomAnalysisWorkflow
```

---

## 8. MVP State Requirements

MVP must implement explicit states for:

```text
HealthDocumentState
ParsingState
ExtractionState
AIWorkflowState
SafetyReviewState
ConfirmationState
InsightState
DoctorSummaryState
```

Reference:

```text
docs/STATE_MACHINES.md
```

---

## 9. MVP Seed Scenario

Create one realistic seed patient:

```text
Patient:
- Adult user managing type 2 diabetes or metabolic health
- Current medication: Metformin, unconfirmed or confirmed depending seed
- Goal: improve glucose stability before next endocrinology appointment
```

Seed documents:

1. CGM/glucose report text:

```text
Date range: May 1-May 14
Average glucose: 156 mg/dL
Time in range: 68%
Time above range: 28%
Time below range: 4%
Pattern: glucose often elevated after dinner and overnight.
```

2. Medication note:

```text
Medication label appears to mention Metformin 500mg twice daily.
```

3. Symptom note:

```text
User reports feeling tired after dinner on several days.
```

Expected outputs:

- HealthDocument records
- extracted metrics
- timeline events
- glucose insight
- doctor summary
- safety reviews
- source references

---

## 10. MVP Acceptance Criteria

The MVP is acceptable when:

1. A user can create a patient profile.
2. A user can upload/paste a health document or note.
3. The system creates FileObject and HealthDocument records.
4. The system creates a timeline event for the upload.
5. DocumentUnderstandingWorkflow runs through WorkflowRunner.
6. AgentRun is persisted.
7. Extracted facts are stored with confidence and confirmation status.
8. GlucoseReviewWorkflow can generate Insight records.
9. SafetyReview runs before insights display.
10. DoctorSummaryWorkflow generates a persisted DoctorSummary.
11. Insights and summaries link to source documents.
12. UI displays real database records, not fake hardcoded cards.
13. Unsafe sample outputs are blocked in tests.
14. The system works with MockLLMProvider.
15. OpenAIProvider can be added later without changing UI.

---

## 11. Non-Toy Checklist

The MVP is **toy** if:

- it has only `/api/chat`
- UI calls OpenAI directly
- uploaded files only produce a Markdown summary
- summaries are not stored
- no AgentRun records exist
- no SourceReference records exist
- no SafetyReview exists
- no state machines exist
- no user confirmation exists
- no timeline exists

The MVP is **not toy** if:

- data persists as health records
- AI outputs are structured
- insights link to sources
- safety review is enforced
- extracted facts can be confirmed/corrected
- workflows are auditable
- UI is built on real domain objects

---

## 12. MVP Implementation Order

Recommended order:

```text
1. Docs
2. Domain model
3. State machines
4. Prisma schema
5. Seed data
6. Ingestion skeleton
7. AI workflow infrastructure
8. Mock workflows
9. Safety guard
10. Health Inbox UI
11. Timeline UI
12. Insights UI
13. Doctor Summary UI
14. OpenAIProvider
15. End-to-end sample test
```

---

## 13. MVP Codex Guardrail

Every Codex task should include:

```text
This is an AI-native personal health record and healthcare workflow system.
Do not build a chat-with-PDF app.
Do not build a traditional glucose dashboard.
Do not create medical diagnosis, medication changes, or insulin dose advice.
All AI output must be structured, persisted, source-grounded, and safety-reviewed.
```
