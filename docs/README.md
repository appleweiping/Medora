# Healthcare Project Docs

This folder contains the project-control documents for the Health Copilot project.

The goal is to prevent the project from becoming a toy chat-with-PDF app or a traditional glucose dashboard. These docs define the product direction, architecture, state machines, AI workflow layer, safety boundaries, MVP scope, data model, development plan, and reference app lessons.

## Core Project Definition

**Health Copilot is an AI-native personal health record and healthcare workflow system.**

It turns messy health data into:

- structured health records
- longitudinal timeline events
- source-grounded insights
- safety-reviewed AI outputs
- doctor-ready summaries

The first vertical is glucose / diabetes / metabolic health, but the architecture must support broader healthcare workflows later.

## Files

### `PROJECT_BRIEF.md`

The project constitution.

Read this first before any implementation work. It defines:

- what the product is
- what the product is not
- product thesis
- initial users
- user jobs
- product principles
- MVP success criteria
- long-term direction

### `ARCHITECTURE.md`

System architecture and engineering boundaries.

Defines:

- layers
- repository structure
- data flow
- ingestion pipeline
- AI workflow boundary
- safety layer
- testing strategy
- implementation order

### `MVP_SCOPE.md`

Concrete scope for the first usable version.

Defines:

- in-scope features
- out-of-scope features
- required pages
- required workflows
- required data objects
- acceptance criteria
- non-toy checklist

### `DATA_MODEL.md`

Detailed domain model and persistence design.

Defines:

- core entities
- required fields
- relationships
- states
- provenance rules
- suggested Prisma structure
- indexes
- data integrity rules

### `MEDICAL_SAFETY.md`

Medical safety boundaries and implementation rules.

Defines:

- allowed capabilities
- prohibited capabilities
- high-risk domains
- safety statuses
- safety flags
- hard block rules
- rewrite rules
- test cases
- regulatory boundary

### `REFERENCE_APPS_ANALYSIS.md`

Summary of lessons from traditional glucose apps.

Defines:

- what existing glucose apps do
- what they do well
- their limitations
- what we should learn
- what we should not copy
- AI-native reinterpretation

### `STATE_MACHINES.md`

Explicit state machines for the product.

Defines states and transitions for:

- PatientProfile
- FileObject
- HealthDocument
- ParsingJob
- ExtractionJob
- AIWorkflowRun
- SafetyReview
- Confirmation
- Insight
- TimelineEvent
- DoctorSummary
- Task
- CaregiverShare
- UserFeedback
- DataQuality
- ProductLifecycle

### `DEVELOPMENT_PLAN.md`

Week-by-week build plan.

Includes:

- implementation sequence
- Codex prompts
- acceptance criteria
- milestone definitions
- non-goals

### `AGENTS.md`

AI workflow / agent architecture.

Defines:

- LLM provider abstraction
- WorkflowRunner
- AgentRun
- SourceReference
- structured outputs
- initial workflows
- safety review integration

## Required Read Order for Codex

For any task, Codex should read:

```text
docs/PROJECT_BRIEF.md
docs/ARCHITECTURE.md
docs/MVP_SCOPE.md
docs/DATA_MODEL.md
docs/MEDICAL_SAFETY.md
docs/STATE_MACHINES.md
docs/AGENTS.md
```

For tasks related to reference products, also read:

```text
docs/REFERENCE_APPS_ANALYSIS.md
```

For planning tasks, also read:

```text
docs/DEVELOPMENT_PLAN.md
```

## Universal Codex Guardrail

Use this at the top of Codex prompts:

```text
Read the relevant docs first.
This product is an AI-native personal health record and healthcare workflow system.
It is not a chat-with-PDF app, not a traditional glucose dashboard, and not an AI doctor.
Do not let UI components call LLMs directly.
All AI outputs must be structured, persisted, source-grounded, and safety-reviewed.
Do not generate diagnosis, prescription advice, insulin dose adjustment, or medication change advice.
```

## Recommended Implementation Order

```text
1. Docs
2. Monorepo skeleton
3. Domain types
4. Prisma schema
5. State machines
6. Seed data
7. Ingestion pipeline skeleton
8. AI workflow infrastructure
9. Safety layer
10. DocumentUnderstandingWorkflow
11. GlucoseReviewWorkflow
12. DoctorSummaryWorkflow
13. MVP UI
14. OpenAIProvider
15. End-to-end test with realistic health samples
```

## Non-Toy Product Check

The project is not a toy only if it has:

```text
HealthDocument
FileObject
HealthDocumentExtraction
HealthMetric
TimelineEvent
Insight
DoctorSummary
AgentRun
SafetyReview
SourceReference
ConfirmationState
WorkflowRunner
LLMProvider abstraction
SafetyGuard
```

And if:

```text
AI output is structured.
AI output is stored.
AI output links to sources.
AI output passes safety review.
The timeline is built from real domain records.
The UI consumes real database objects, not fake cards.
```
