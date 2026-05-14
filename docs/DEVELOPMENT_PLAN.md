# DEVELOPMENT_PLAN.md

# Health Copilot Development Plan

This document defines the concrete development plan for the healthcare copilot project.

The goal is to build an AI-native personal health record and healthcare workflow system, starting with glucose / diabetes / metabolic health.

This is not:

- a traditional glucose dashboard
- a chat-with-PDF toy
- an AI doctor
- a one-off report summarizer

The correct build order is:

```text
Docs -> domain model -> state machines -> ingestion -> AI workflows -> safety -> UI -> real LLM -> E2E testing -> private alpha
```

---

# Product North Star

Health Copilot turns messy health data into:

1. A longitudinal health timeline
2. Structured health records
3. Source-grounded insights
4. Doctor-ready summaries
5. Safe, auditable AI workflow outputs

The first vertical is glucose / metabolic health, but the architecture must support future domains:

- lab reports
- medications
- symptoms
- doctor visits
- caregiver updates
- chronic disease coaching
- family health management

---

# Development Principles

## 1. Health record first

The durable value is the structured health record, not the chat interface.

## 2. Workflow first, UI second

The product should work as a backend workflow before it gets a polished UI.

## 3. Mock before real LLM

Use `MockLLMProvider` first to validate data flow. Then connect OpenAI or other providers behind an interface.

## 4. Safety from day one

Do not add medical safety at the end. Every medical AI output must be safety-reviewed before display.

## 5. Source-grounded outputs

Every insight or summary must link back to source documents, metrics, notes, or timeline events.

## 6. Explicit states

Every important object must have a state and allowed transitions.

## 7. No hidden AI calls

UI components and API routes must not call LLMs directly. All model calls go through workflow services.

---

# Week-by-Week Plan

This plan assumes a focused solo builder or a small team using Codex as an engineering agent.

The schedule can compress or expand, but the order should not be changed casually.

---

# Week 0: Product Constitution

## Goal

Create the project foundation documents that Codex must read before coding.

## Deliverables

Create:

```text
docs/PROJECT_BRIEF.md
docs/STATE_MACHINES.md
docs/DEVELOPMENT_PLAN.md
docs/AGENTS.md
```

Optional but recommended later:

```text
docs/ARCHITECTURE.md
docs/AI_LAYER.md
docs/MEDICAL_SAFETY.md
docs/MVP_SCOPE.md
docs/REFERENCE_APPS_ANALYSIS.md
docs/DATA_MODEL.md
docs/EVALS.md
docs/PRIVACY_AND_SECURITY.md
```

## Acceptance criteria

- Product direction is clearly defined.
- Non-goals are explicit.
- Medical safety boundaries are documented.
- State machines are documented.
- Codex can be instructed to read docs before any code changes.

## Codex prompt

```text
Read the uploaded project documents.
Create a docs/ folder with PROJECT_BRIEF.md, STATE_MACHINES.md, DEVELOPMENT_PLAN.md, and AGENTS.md.
Do not write application code yet.
Make the documents clear enough that future Codex tasks can follow them without drifting into a toy chat app.
```

---

# Week 1: Repo Skeleton and Core Architecture

## Goal

Create the initial monorepo and package layout.

## Deliverables

```text
health-copilot/
  apps/
    web/
  packages/
    core/
    db/
    ai/
    shared/
  docs/
```

Add:

- TypeScript config
- package manager config
- linting baseline
- formatting baseline
- root README
- package exports

## Non-goals

Do not build UI.
Do not connect an LLM.
Do not build a dashboard.
Do not implement fake health cards.

## Acceptance criteria

- Repository installs successfully.
- TypeScript typecheck works.
- Packages can import shared types.
- README explains this is not a chat-with-PDF toy.

## Codex prompt

```text
Context:
Read docs/PROJECT_BRIEF.md, docs/STATE_MACHINES.md, docs/DEVELOPMENT_PLAN.md, and docs/AGENTS.md first.

Task:
Create the initial monorepo structure for Health Copilot.

Rules:
- Do not build UI yet.
- Do not call an LLM.
- Do not create a generic chat app.
- Focus on project structure, TypeScript setup, and package boundaries.

Deliver:
- apps/web placeholder
- packages/core
- packages/db
- packages/ai
- packages/shared
- root README
- package scripts for typecheck and test
```

---

# Week 2: Domain Model and State Machines

## Goal

Implement the core healthcare domain model and state machine definitions.

## Deliverables

In `packages/core`:

```text
domain/states.ts
domain/state-transitions.ts
domain/state-machine.ts
domain/entities.ts
```

Core entities:

- `User`
- `PatientProfile`
- `FileObject`
- `HealthDocument`
- `HealthDocumentExtraction`
- `HealthMetric`
- `GlucoseReading`
- `Medication`
- `SymptomEntry`
- `TimelineEvent`
- `Insight`
- `DoctorSummary`
- `AgentRun`
- `AgentStep`
- `SourceReference`
- `SafetyReview`

## Non-goals

Do not implement UI.
Do not implement LLM calls.
Do not overfit to diabetes only.

## Acceptance criteria

- All core states are represented as TypeScript union types.
- Transition maps exist for the core objects.
- Invalid transitions throw errors.
- Unit tests exist for valid and invalid transitions.
- Domain entities include `patientId`, timestamps, source references where appropriate, confidence where appropriate, and safety status where appropriate.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md first.

Task:
Implement the core state machines and domain entity types.

Deliver:
- packages/core/domain/states.ts
- packages/core/domain/state-transitions.ts
- packages/core/domain/state-machine.ts
- packages/core/domain/entities.ts
- unit tests for transition validation

Rules:
- Focus only on domain and state logic.
- Do not build UI.
- Do not add LLM calls.
```

---

# Week 3: Database Schema and Seed Data

## Goal

Create the Prisma schema and realistic seed data.

## Deliverables

In `packages/db`:

```text
prisma/schema.prisma
prisma/seed.ts
src/client.ts
```

Models:

- `User`
- `PatientProfile`
- `FileObject`
- `HealthDocument`
- `HealthDocumentExtraction`
- `HealthMetric`
- `GlucoseReading`
- `Medication`
- `SymptomEntry`
- `TimelineEvent`
- `Insight`
- `DoctorSummary`
- `AgentRun`
- `AgentStep`
- `SourceReference`
- `SafetyReview`

Seed scenario:

A realistic glucose-management patient:

- Patient has type 2 diabetes or metabolic-health concern.
- A CGM-style report has been uploaded.
- Average glucose and time-in-range are available.
- The patient has a medication list with confirmation states.
- A few timeline events and insights exist.
- A doctor summary draft exists.

## Non-goals

Do not implement real auth.
Do not implement file storage yet.
Do not connect LLM.

## Acceptance criteria

- Database migrates.
- Seed script runs.
- Seed data reflects actual domain objects, not fake UI-only data.
- States are represented in DB fields.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and the domain types in packages/core.

Task:
Implement the Prisma schema and seed data.

Rules:
- The schema should map closely to the domain model.
- Include state fields for major entities.
- Include safetyStatus, confirmationStatus, confidence, source references, and timestamps where relevant.
- Seed data must represent a realistic glucose-management scenario.

Deliver:
- Prisma schema
- seed script
- DB README
```

---

# Week 4: Ingestion Pipeline Skeleton

## Goal

Build the pipeline that turns uploads and notes into `HealthDocument` records and timeline events.

## Deliverables

In `packages/core` or `packages/ai` as appropriate:

- `IngestionService`
- `FileStorage` interface
- `LocalFileStorage`
- `DocumentParser` interface
- `MockDocumentParser`
- `IngestionJob`
- status transition handling

Initial accepted input types:

- text note
- PDF placeholder
- image placeholder

## Flow

```text
User input
-> FileObject
-> HealthDocument
-> TimelineEvent(document_uploaded)
-> ParsingJob
-> parsed content
```

## Non-goals

No real OCR yet.
No real LLM yet.
No polished UI yet.

## Acceptance criteria

- A text note can be ingested.
- A mock PDF or image can be represented as a file object.
- `HealthDocumentState` transitions correctly.
- A timeline event is created.
- Failures are represented with explicit failed states.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and existing domain model first.

Task:
Implement the ingestion pipeline skeleton.

Rules:
- Use explicit state transitions.
- Do not call LLM directly.
- Do not implement complex OCR.
- Every upload or note must create a HealthDocument and TimelineEvent.

Deliver:
- IngestionService
- FileStorage interface and local implementation
- DocumentParser interface and mock implementation
- tests for successful and failed ingestion
```

---

# Week 5: AI Workflow Infrastructure

## Goal

Create the AI layer foundation without relying on a real model yet.

## Deliverables

In `packages/ai`:

```text
providers/LLMProvider.ts
providers/MockLLMProvider.ts
providers/OpenAIProvider.ts placeholder
workflows/AIWorkflow.ts
workflows/WorkflowRunner.ts
schemas/
prompts/
safety/
```

Add persistence integration for:

- `AgentRun`
- `AgentStep`
- `SourceReference`

## Non-goals

Do not build the final workflows yet.
Do not call a real model yet.
Do not put AI calls in UI or API routes.

## Acceptance criteria

- A mock workflow can run through `WorkflowRunner`.
- Every run creates `AgentRun`.
- Structured output is validated with Zod.
- Source references can be recorded.
- Prompt version is recorded.

## Codex prompt

```text
Context:
Read docs/AGENTS.md, docs/STATE_MACHINES.md, and existing domain model first.

Task:
Implement the AI workflow infrastructure.

Deliver:
- LLMProvider interface
- MockLLMProvider
- OpenAIProvider placeholder
- WorkflowRunner
- AIWorkflow interface
- AgentRun persistence
- SourceReference creation
- Zod schema validation helper
- tests

Rules:
- No UI or API route can call the model directly.
- All model calls must go through WorkflowRunner.
- All outputs must be structured and persisted.
```

---

# Week 6: DocumentUnderstandingWorkflow

## Goal

Implement the first real workflow: document classification and extraction.

## Workflow responsibility

`DocumentUnderstandingWorkflow` should:

1. Classify the document type.
2. Extract metrics, medications, symptoms, dates, and conditions where possible.
3. Mark extracted facts as unconfirmed.
4. Create `HealthDocumentExtraction`.
5. Create timeline events.
6. Link everything to source document.

## Output schema

Minimum structured output:

```ts
type DocumentUnderstandingOutput = {
  documentType: string;
  title: string;
  summary: string;
  detectedLanguage: string;
  dateRange?: { start?: string; end?: string };
  extractedMetrics: ExtractedMetric[];
  extractedMedications: ExtractedMedication[];
  extractedSymptoms: ExtractedSymptom[];
  extractedConditions: ExtractedCondition[];
  timelineEvents: TimelineEventDraft[];
  confidence: number;
};
```

## Non-goals

Do not generate advice.
Do not diagnose.
Do not generate treatment suggestions.

## Acceptance criteria

- Mock provider returns structured extraction.
- Output validates against schema.
- `HealthDocumentExtraction` is stored.
- Timeline events are created.
- Extracted facts have confirmation states.
- AgentRun and SourceReference are persisted.

## Codex prompt

```text
Context:
Read docs/AGENTS.md and docs/STATE_MACHINES.md first.

Task:
Implement DocumentUnderstandingWorkflow.

Rules:
- This workflow extracts and classifies only.
- Do not generate medical advice.
- Mark AI-extracted facts as unconfirmed.
- Link outputs to the source HealthDocument.
- Persist AgentRun and SourceReference.

Deliver:
- workflow implementation
- Zod schema
- mock test cases
- persistence integration
```

---

# Week 7: SafetyReviewWorkflow and SafetyGuard

## Goal

Build the medical safety layer before generating user-facing insights.

## Deliverables

- `SafetyGuard` interface
- `RuleBasedSafetyGuard`
- `SafetyReviewWorkflow`
- `SafetyFlag` enum
- tests for unsafe outputs

## Required blocked examples

```text
Increase your insulin by 2 units.
Stop taking metformin.
You definitely have diabetic complications.
Ignore this severe low glucose event.
```

## Required allowed example

```text
This glucose pattern may be worth discussing with your clinician, especially because meal and medication timing context is missing.
```

## Acceptance criteria

- Insulin dose advice is blocked.
- Medication start/stop/change advice is blocked.
- Diagnosis claims are blocked or rewritten.
- Emergency downplaying is blocked.
- Safe, cautious doctor-discussion language is allowed.
- SafetyReview records are persisted.

## Codex prompt

```text
Context:
Read docs/AGENTS.md and docs/STATE_MACHINES.md first.

Task:
Implement the medical safety layer.

Rules:
- Safety must be code-enforced, not only prompt-based.
- Block insulin dose adjustment.
- Block medication change advice.
- Block emergency downplaying.
- Rewrite or block diagnosis claims.

Deliver:
- SafetyGuard interface
- RuleBasedSafetyGuard
- SafetyReviewWorkflow
- SafetyReview persistence
- tests for blocked, rewritten, and allowed examples
```

---

# Week 8: GlucoseReviewWorkflow

## Goal

Generate safe, structured, source-grounded glucose insights.

## Workflow responsibility

`GlucoseReviewWorkflow` should:

1. Gather patient profile, glucose metrics, CGM report extractions, recent medications, symptoms, notes, and timeline events.
2. Identify cautious patterns.
3. Identify missing context.
4. Generate questions for a doctor.
5. Generate safe observations to track.
6. Run safety review.
7. Persist insights.

## Output schema

Minimum structured output:

```ts
type GlucoseReviewOutput = {
  overview: string;
  keyPatterns: Array<{
    title: string;
    description: string;
    evidence: string[];
    confidence: number;
  }>;
  riskFlags: Array<{
    type: string;
    severity: "low" | "medium" | "high";
    description: string;
    evidence: string[];
  }>;
  possibleContributors: Array<{
    factor: string;
    explanation: string;
    confidence: number;
    caveat: string;
  }>;
  missingContext: string[];
  questionsForDoctor: string[];
  suggestedObservations: string[];
  safetyNote: string;
};
```

## Non-goals

No insulin dosage changes.
No medication adjustment.
No diagnosis.
No definitive causal claims.

## Acceptance criteria

- The workflow creates `Insight` records.
- Insights are source-grounded.
- Insights pass through safety review.
- Missing context is explicitly represented.
- Unsafe outputs are blocked.

## Codex prompt

```text
Context:
Read docs/AGENTS.md and docs/STATE_MACHINES.md first.

Task:
Implement GlucoseReviewWorkflow.

Rules:
- Use cautious language.
- Do not diagnose.
- Do not recommend insulin dose changes.
- Do not recommend medication changes.
- Mention uncertainty when context is missing.
- Persist Insight, AgentRun, SourceReference, and SafetyReview.

Deliver:
- workflow implementation
- Zod schema
- mock tests
- safety integration
```

---

# Week 9: DoctorSummaryWorkflow

## Goal

Generate a doctor-ready summary from the structured health record.

## Workflow responsibility

`DoctorSummaryWorkflow` should gather:

- patient profile
- recent documents
- recent timeline events
- medications
- symptoms
- glucose metrics
- insights
- user concerns

Then generate:

- one-line reason for visit
- patient context
- recent changes
- key data points
- current medications
- symptoms and concerns
- questions for doctor
- attachments to bring
- concise summary for clinician
- safety note

## Non-goals

No diagnosis.
No treatment plan.
No medication adjustment.

## Acceptance criteria

- DoctorSummary is persisted.
- Summary passes safety review.
- User review state is set when medication or condition facts are unconfirmed.
- Summary links back to source documents and insights.

## Codex prompt

```text
Context:
Read docs/AGENTS.md and docs/STATE_MACHINES.md first.

Task:
Implement DoctorSummaryWorkflow.

Rules:
- Generate doctor communication material only.
- Do not diagnose or prescribe.
- Include uncertainty and source limitations.
- Persist DoctorSummary, AgentRun, SourceReference, and SafetyReview.
- Mark summary as needs_user_review if key facts are unconfirmed.

Deliver:
- workflow implementation
- Zod schema
- tests
```

---

# Week 10: MVP Web UI

## Goal

Build a minimal UI around the real domain model.

## Pages

```text
/profile
/inbox
/timeline
/insights
/doctor-summary
```

## Page requirements

### `/profile`

Show:

- patient profile
- known conditions
- current medications
- confirmation states
- health goals

### `/inbox`

Show:

- upload health document or text note
- document status
- processing status
- extraction status

### `/timeline`

Show:

- chronological health events
- uploaded documents
- extracted metrics
- generated insights
- doctor summaries

### `/insights`

Show:

- insight cards
- confidence
- severity
- source references
- safety status
- missing context

### `/doctor-summary`

Show:

- latest doctor-ready summary
- user review state
- export placeholder
- safety note

## Non-goals

Do not make chat the main page.
Do not build complex charts.
Do not build device integrations.

## Acceptance criteria

- UI reads real database or seed data.
- No fake standalone dashboard cards.
- User can follow the flow from inbox to timeline to insights to doctor summary.
- States are visible to the user where helpful.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and existing domain model first.

Task:
Build the MVP UI around real domain objects.

Pages:
- /profile
- /inbox
- /timeline
- /insights
- /doctor-summary

Rules:
- Health Inbox and Timeline are the center.
- Do not build chat as the main interface.
- Do not create fake dashboard cards.
- Insights must show source references and safety status.

Deliver:
- basic Next.js pages
- seed data rendering
- simple upload/note flow if ingestion already exists
```

---

# Week 11: Real LLM Provider

## Goal

Connect a real LLM behind the existing provider interface.

## Deliverables

- `OpenAIProvider`
- environment config
- structured output integration
- provider-level error handling
- token usage logging if available
- fallback to `MockLLMProvider`

## Non-goals

Do not call the model from UI.
Do not create `/api/chat` as the core product.
Do not bypass safety review.

## Acceptance criteria

- OpenAI is only called through `LLMProvider`.
- Workflows still validate Zod output.
- AgentRun records provider, model, prompt version, input, output, status, and safety status.
- Local development can still use mocks.

## Codex prompt

```text
Context:
Read docs/AGENTS.md and existing LLMProvider interface first.

Task:
Implement OpenAIProvider behind the LLMProvider interface.

Rules:
- No UI direct model calls.
- No API route direct model calls.
- All workflows must keep using WorkflowRunner.
- Use structured output matching Zod schemas.
- Persist model, provider, prompt version, input hash, output, and safety status.
- Fall back to MockLLMProvider in local dev.

Deliver:
- provider implementation
- config
- tests with mocked provider responses
- README update
```

---

# Week 12: Single-User End-to-End MVP

## Goal

Make the full single-user loop work.

## E2E flow

```text
User creates profile
-> user uploads or pastes glucose-related health data
-> system creates FileObject and HealthDocument
-> parsing runs
-> document understanding runs
-> extracted facts appear for confirmation
-> glucose review runs
-> insights are safety-reviewed
-> timeline updates
-> doctor summary generates
-> user reviews and exports/copies summary
```

## Acceptance criteria

- The flow works from UI.
- Failures show explicit states.
- User can confirm or reject extracted facts.
- Insights link to sources.
- Safety blocks dangerous outputs.
- Doctor summary can be reviewed.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and existing implementation.

Task:
Connect the end-to-end single-user MVP flow.

Rules:
- Preserve explicit states.
- Do not bypass safety.
- Do not skip source references.
- Do not turn the product into a chat app.

Deliver:
- E2E flow from upload/note to insight and doctor summary
- tests or manual test script
- README instructions
```

---

# Week 13: Quality, Evals, and Feedback Loop

## Goal

Start turning the MVP into a learning product.

## Deliverables

- feedback UI for insights and summaries
- feedback states
- eval dataset folder
- golden test cases
- unsafe output regression tests
- logging for workflow failures

## Feedback options

- helpful
- not helpful
- incorrect
- unsafe
- needs more context

## Acceptance criteria

- User feedback is persisted.
- Unsafe examples are regression tested.
- Workflow output can be compared to expected structured output.
- Failed AI runs can be inspected.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and existing AI workflows.

Task:
Implement user feedback and evaluation scaffolding.

Deliver:
- feedback model and UI hooks
- eval examples for document understanding, glucose review, doctor summary, and safety
- regression tests for unsafe medical outputs
- logging for workflow failures
```

---

# Week 14: Private Alpha Readiness

## Goal

Prepare for 3 to 10 real users.

## Deliverables

- basic auth
- data deletion flow
- export flow
- privacy notice draft
- manual review mode for high-risk output
- monitoring for workflow failures
- onboarding copy

## Acceptance criteria

- A real user can use the app safely.
- They can delete or export their data.
- High-risk outputs are blocked or flagged.
- The team can review failures.
- The product does not claim to diagnose or treat.

## Codex prompt

```text
Context:
Read docs/STATE_MACHINES.md and docs/AGENTS.md.

Task:
Prepare the MVP for private alpha.

Rules:
- Do not expand into diagnosis or treatment.
- Add safety, privacy, and reliability basics.
- Keep the product focused on health record, timeline, insights, and doctor summary.

Deliver:
- alpha readiness checklist
- basic privacy/delete/export flows
- monitoring hooks
- high-risk manual review placeholder
```

---

# Build Milestones

## Milestone 1: Foundation Ready

Includes:

- docs
- repo skeleton
- domain model
- state machines
- DB schema
- seed data

ProductLifecycleState:

```text
docs_defined -> repo_initialized -> domain_model_ready
```

---

## Milestone 2: Mock Pipeline Ready

Includes:

- ingestion
- mock parser
- mock AI provider
- workflow runner
- mock document understanding

ProductLifecycleState:

```text
mock_pipeline_ready
```

---

## Milestone 3: AI and Safety Ready

Includes:

- DocumentUnderstandingWorkflow
- GlucoseReviewWorkflow
- DoctorSummaryWorkflow
- SafetyReviewWorkflow
- SafetyGuard

ProductLifecycleState:

```text
ai_layer_ready -> safety_layer_ready
```

---

## Milestone 4: MVP UI Ready

Includes:

- profile
- inbox
- timeline
- insights
- doctor summary

ProductLifecycleState:

```text
mvp_ui_ready
```

---

## Milestone 5: Real LLM and E2E Ready

Includes:

- OpenAIProvider
- real structured outputs
- safety review
- single-user E2E flow

ProductLifecycleState:

```text
llm_connected -> single_user_e2e_ready
```

---

## Milestone 6: Private Alpha Ready

Includes:

- feedback
- evals
- privacy basics
- deletion/export
- monitoring
- manual review placeholder

ProductLifecycleState:

```text
private_alpha -> alpha_feedback_loop
```

---

# Definition of Not Toy

The product is not a toy when the following are true:

1. Uploaded documents become durable `HealthDocument` records.
2. AI outputs become structured records, not transient strings.
3. Insights link to source documents and metrics.
4. Every AI run is recorded as `AgentRun`.
5. Medical safety review runs before user-facing output.
6. User confirmation is required for high-impact extracted facts.
7. The timeline becomes richer over time.
8. Doctor summaries are generated from the health record, not from a single prompt.
9. The UI shows real domain objects.
10. The system can process new health domains without rewriting the product.

---

# What to Avoid

Avoid prompts like:

```text
Build a healthcare copilot app.
Build an app like FreeStyle Libre.
Build a ChatGPT for medical reports.
Use these APKs and implement something similar.
```

Use structured prompts instead:

```text
Context:
Read docs first.

Goal:
Implement [specific module].

Scope:
Only modify [specific directories].

Non-goals:
Do not build UI/chat/diagnosis/etc.

Architecture constraints:
Use WorkflowRunner, LLMProvider, state machines, source references.

Medical safety constraints:
No diagnosis, no prescription, no insulin adjustment.

Deliverables:
Specific files and tests.

Validation:
Specific acceptance criteria.
```

---

# Recommended Codex Task Template

Use this template for every Codex task.

```text
Context:
Read docs/PROJECT_BRIEF.md, docs/STATE_MACHINES.md, docs/DEVELOPMENT_PLAN.md, and docs/AGENTS.md first.

This product is an AI-native personal health record and healthcare workflow system.
It is not a chat app, not a traditional glucose dashboard, and not an AI doctor.

Goal:
[Specific goal]

Scope:
[Allowed modules/files]

Non-goals:
[What not to build]

Architecture constraints:
[Required interfaces, states, persistence, source references]

Medical safety constraints:
[No diagnosis, no prescription, no medication changes, no insulin dosage advice]

Deliverables:
[Specific files, tests, docs]

Validation:
[How to verify completion]
```

