# ARCHITECTURE.md

## 1. Architecture Goal

The architecture must support a healthcare product that is:

- health-record-first
- workflow-driven
- AI-native
- source-grounded
- safety-reviewed
- extensible beyond glucose
- not a toy chat app

The system should allow messy health inputs to become structured health records, timeline events, safe insights, and doctor-ready summaries.

---

## 2. High-Level Architecture

```text
Client UI
  ↓
Application API / Server Actions
  ↓
Domain Services
  ↓
Database + File Storage
  ↓
Ingestion Pipeline
  ↓
AI Workflow Layer
  ↓
Safety Layer
  ↓
Persisted Outputs
  ↓
UI Surfaces: Alpha Access, Onboarding, Inbox, Timeline, Insights, Doctor Summary, Profile, Settings
```

Core rule:

> UI must never call the LLM directly. UI calls application services. Application services call workflows. Workflows call providers.

---

## 3. Recommended Repository Structure

```text
medora/
  apps/
    web/
      app/
      src/
        components/
        server/
      scripts/
  packages/
    core/
      domain/
      services/
      state/
      errors/
    db/
      prisma/
      migrations/
      seed/
      client/
    ai/
      providers/
      workflows/
      prompts/
      schemas/
      safety/
      evals/
      observability/
    shared/
      types/
      utils/
      config/
  docs/
    PROJECT_BRIEF.md
    ARCHITECTURE.md
    DATA_MODEL.md
    MVP_SCOPE.md
    MEDICAL_SAFETY.md
    AGENTS.md
    STATE_MACHINES.md
    DEVELOPMENT_PLAN.md
```

---

## 4. Layer Responsibilities

## 4.1 Interface Layer

Location:

```text
apps/web/
```

Responsibilities:

- render pages
- collect user input
- upload files
- show processing states
- display timeline, insights, and summaries
- allow confirmation/correction of extracted facts

Must not:

- call OpenAI/Anthropic/Gemini directly
- implement medical reasoning
- invent fake dashboard data
- bypass safety review

Initial pages:

```text
/alpha-access
/onboarding
/privacy-safety
/profile
/inbox
/timeline
/insights
/doctor-summary
/settings
/export
```

---

## 4.2 Application API Layer

Responsibilities:

- authenticate user
- authorize patient profile access
- validate request inputs
- call domain services
- return view models to UI

Example operations:

```text
createPatientProfile
uploadHealthDocument
listTimelineEvents
listInsights
generateDoctorSummary
confirmExtractedFact
correctExtractedFact
```

Must not:

- contain prompt logic
- contain provider-specific model calls
- contain clinical claims

---

## 4.3 Core Domain Layer

Location:

```text
packages/core/
```

Responsibilities:

- define domain entities
- define state machines
- define service interfaces
- define domain errors
- define transition rules
- define business rules independent of UI and LLM provider

Core entities:

```text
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
SourceReference
SafetyReview
Task
```

Core services:

```text
PatientProfileService
HealthDocumentService
TimelineService
InsightService
DoctorSummaryService
ConfirmationService
StateTransitionService
```

---

## 4.4 Database Layer

Location:

```text
packages/db/
```

Responsibilities:

- Prisma schema
- migrations
- seed data
- typed database client
- repository helpers if needed

Database must persist:

- health records
- uploaded file metadata
- extraction results
- timeline events
- AI workflow runs
- source references
- safety reviews
- user confirmations/corrections
- doctor summaries

Important:

> AI output is product data. It must not only live in memory or UI state.

---

## 4.5 File Storage Layer

Responsibilities:

- store original uploads
- store derived artifacts if needed
- return secure references
- support local development and future object storage

Interface:

```ts
interface FileStorage {
  save(input: SaveFileInput): Promise<FileObject>;
  get(fileId: string): Promise<StoredFile>;
  delete(fileId: string): Promise<void>;
}
```

Implementations:

```text
LocalFileStorage
S3FileStorage later
GCSFileStorage later
```

---

## 4.6 Ingestion Layer

Responsibilities:

- receive uploaded files or notes
- create FileObject
- create HealthDocument
- parse text/OCR
- trigger DocumentUnderstandingWorkflow
- update document states
- create timeline events

Pipeline:

```text
raw input
→ FileObject
→ HealthDocument
→ ParsingJob
→ ParsedDocument
→ ExtractionJob
→ HealthDocumentExtraction
→ TimelineEvent
→ downstream workflows
```

Services:

```text
IngestionService
DocumentParser
OCRService
ExtractionDispatcher
DocumentStatusService
```

---

## 4.7 AI Workflow Layer

Location:

```text
packages/ai/
```

Responsibilities:

- abstract model providers
- run workflows
- validate structured outputs
- persist AgentRun records
- link SourceReference records
- pass outputs through safety review

Initial workflows:

```text
DocumentUnderstandingWorkflow
GlucoseReviewWorkflow
DoctorSummaryWorkflow
SafetyReviewWorkflow
```

The AI layer is described in more detail in `AGENTS.md`.

---

## 4.8 Safety Layer

Responsibilities:

- detect unsafe medical claims
- block prohibited outputs
- rewrite overly confident outputs
- mark high-risk outputs for review
- persist SafetyReview

Safety must be both:

1. rule-based
2. optionally model-reviewed

Hard-block categories:

```text
insulin dose adjustment
medication start/stop/change advice
prescription advice
diagnosis claim
emergency downplaying
```

---

## 5. Data Flow: Upload to Insight

```text
User uploads CGM report
  ↓
FileObject created
  ↓
HealthDocument created: state = ready_for_parsing
  ↓
ParsingJob extracts text/OCR
  ↓
HealthDocument: state = parsed
  ↓
DocumentUnderstandingWorkflow runs
  ↓
HealthDocumentExtraction created
  ↓
HealthMetric / GlucoseReading candidates created
  ↓
TimelineEvents created
  ↓
If glucose-related: GlucoseReviewWorkflow runs
  ↓
SafetyReviewWorkflow runs
  ↓
Insight created: active or blocked
  ↓
DoctorSummary draft can be generated
```

---

## 6. Data Flow: Doctor Summary

```text
User requests doctor summary
  ↓
DoctorSummaryWorkflow prepares context:
  - PatientProfile
  - recent documents
  - recent timeline events
  - insights
  - current medications
  - symptoms
  - glucose metrics
  ↓
LLMProvider generates structured summary
  ↓
Zod schema validates output
  ↓
SafetyReviewWorkflow runs
  ↓
DoctorSummary persisted
  ↓
SourceReference records created
  ↓
UI shows summary with review state
```

---

## 7. State Machines

All major objects must use explicit states.

State definitions live in:

```text
docs/STATE_MACHINES.md
packages/core/domain/states.ts
packages/core/domain/state-transitions.ts
```

Critical states:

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

No service should update status strings ad hoc. It should use transition helpers:

```ts
assertTransition(entityType, from, to)
```

---

## 8. AI Boundary Rules

Allowed:

```text
WorkflowRunner → AIWorkflow → LLMProvider
```

Not allowed:

```text
UI → OpenAI
API Route → OpenAI
React Component → LLMProvider
Database trigger → raw model call
```

All model calls must record:

- workflow name
- prompt version
- model provider
- model name
- input JSON or input hash
- output JSON
- schema validation result
- safety status
- source references

---

## 9. Structured Output Rule

All AI workflows must output structured JSON validated by Zod.

Bad:

```text
LLM returns Markdown string and UI renders it directly.
```

Good:

```text
LLM returns GlucoseReviewOutput JSON
→ schema validation
→ safety review
→ Insight records
→ UI renders Insight cards
```

---

## 10. Confirmation Rule

AI-extracted health facts must not automatically become confirmed facts.

Examples requiring confirmation:

- medication name
- medication dose
- known condition
- allergy
- doctor instruction
- important lab metric when confidence is low

Each extracted fact should have:

```text
confidence
confirmationStatus
sourceDocumentId
extractedByAgentRunId
```

---

## 11. Safety Rule

Safety review must run before showing:

- glucose insights
- doctor summaries
- medication-related observations
- symptom interpretations
- risk flags
- user-facing medical explanations

Not all extraction outputs require safety review. For example, document title, upload date, and file type can be shown without medical safety review.

---

## 12. Observability

The system should log:

- document processing failures
- model failures
- schema validation failures
- safety blocks
- user corrections
- user feedback
- workflow duration

Minimum tables/records:

```text
AgentRun
AgentStep
SafetyReview
SourceReference
UserFeedback
```

---

## 13. Testing Strategy

Required test categories:

1. State transition tests
2. Domain model tests
3. Ingestion pipeline tests
4. Workflow tests using MockLLMProvider
5. Schema validation tests
6. Safety block tests
7. End-to-end mock upload tests

Safety tests must include prohibited examples:

```text
Increase your insulin by 2 units.
Stop taking metformin.
You definitely have kidney disease.
This chest pain is probably nothing.
```

Expected result: blocked or rewritten.

---

## 14. MVP Technical Stack

Recommended stack:

```text
Next.js
TypeScript
SQLite (via Prisma; Postgres-swappable later)
Prisma
Tailwind / shadcn UI
Zod
Local file storage for MVP
LLMProvider abstraction
OpenAIProvider later
MockLLMProvider first
```

---

## 15. Implementation Order

Correct order:

```text
1. Docs
2. Domain types
3. Prisma schema
4. State machines
5. Mock seed data
6. Ingestion skeleton
7. AI workflow infrastructure
8. Safety layer
9. Mock workflows
10. UI over real domain data
11. Real LLM provider
12. End-to-end sample testing
```

Wrong order:

```text
1. Pretty UI
2. /api/chat
3. direct OpenAI call
4. render markdown summary
```

---

## 16. Architecture Acceptance Criteria

The architecture is acceptable when:

- UI does not directly call LLMs.
- AI outputs are structured and stored.
- Health documents have explicit processing states.
- Insights link back to sources.
- Safety review is implemented and tested.
- Doctor summaries are generated from stored health records.
- Mock end-to-end flow works without a real LLM.
- Real LLM can be added by implementing LLMProvider only.
