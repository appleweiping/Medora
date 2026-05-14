# Medora

Medora is an AI-native personal health record and healthcare workflow system.

It turns messy health information, such as glucose notes, CGM-style reports,
lab snippets, medication text, symptoms, and visit context, into a longitudinal
health record with structured extraction, timeline events, source-grounded
insights, safety-reviewed doctor-prep summaries, user feedback, and auditable AI
workflow history.

The first product vertical is glucose, diabetes, and metabolic health. The
architecture is intentionally broader: the durable center of the system is the
health record and workflow layer, not a chat box, not a dashboard clone, and not
a model response rendered directly into the UI.

## Current Status

Medora is currently a local-first private-alpha MVP intended for a small,
closely monitored test group.

The project already includes:

- A Next.js web app with real health-record surfaces:
  `/profile`, `/inbox`, `/timeline`, `/insights`, `/doctor-summary`,
  `/settings`, `/onboarding`, `/privacy-safety`, and `/alpha-access`.
- A Prisma-backed data model for patient profiles, health documents,
  extractions, metrics, glucose readings, medications, symptoms, timeline
  events, insights, doctor summaries, source references, safety reviews, user
  feedback, and agent runs.
- A workflow-based AI layer with provider abstraction:
  `WorkflowRunner -> AIWorkflow -> LLMProvider -> Zod validation -> SafetyGuard
  -> persistence`.
- A deterministic mock provider for local development and validation.
- An OpenAI provider behind the `LLMProvider` boundary, enabled by environment
  configuration only.
- A rule-based medical safety guard for prohibited output classes.
- Private-alpha controls for access gating, user ownership, JSON export, data
  deletion, blocked-output inspection, and local workflow health checks.
- Validation scripts covering ingestion, workflows, provider configuration,
  safety regression, E2E MVP data flow, feedback, export, deletion, and alpha
  readiness.

Medora does not claim production security readiness, HIPAA compliance, regulated
medical-device readiness, emergency-triage capability, prescription authority,
diagnosis capability, or insulin-dosing capability.

## Product Thesis

Most health apps either log measurements, display charts, or answer isolated
questions. Users still struggle to explain what changed, what evidence supports
it, what context is missing, and what to ask their clinician.

Medora's thesis is:

> AI should not merely answer health questions. It should maintain a structured,
> longitudinal health context and run safe healthcare workflows on top of that
> context.

That thesis drives the engineering shape of the repository:

- Health records are persisted as first-class product data.
- AI outputs are structured JSON, not disposable Markdown.
- User-facing medical outputs are source-grounded and safety-reviewed.
- Extracted facts can remain unconfirmed until reviewed.
- The timeline is stored, not reconstructed from transient UI state.
- The UI calls server/domain services, not LLM providers.

## What Medora Is

Medora is:

- A personal health record focused on longitudinal context.
- A healthcare workflow system for ingesting, extracting, reviewing,
  summarizing, and preparing for clinician conversations.
- An AI-native data layer where workflow output becomes structured product
  state.
- A doctor-preparation assistant that helps users organize information and
  questions.
- A private-alpha MVP for proving the end-to-end health-record loop.

## What Medora Is Not

Medora is not:

- A toy chat-with-PDF app.
- A traditional glucose dashboard or CGM clone.
- A diagnosis system.
- A prescription system.
- A medication-change system.
- An insulin-dosing system.
- An emergency triage system.
- A medical device controller.
- A clinician portal.
- A production compliance claim.

The product may help organize information and prepare conversations. It must not
tell users that they have a disease, should start or stop medication, should
change medication timing or dose, should adjust insulin, or can ignore severe or
urgent symptoms.

## Core User Loop

The current MVP is designed around this loop:

1. Enter private-alpha access.
2. Review onboarding and the privacy/safety notice.
3. Create or check a patient profile.
4. Paste or upload health information through the inbox.
5. Let the system create a `HealthDocument` and structured extraction.
6. Review extracted facts, including confidence and confirmation state.
7. Inspect timeline events created from the health record.
8. Review safety-reviewed, source-grounded insights.
9. Generate a doctor-prep summary from persisted health record context.
10. Provide feedback on insights and summaries.
11. Export user-owned health record data as JSON when needed.
12. Delete the current user's alpha data when needed.

This loop is deliberately health-record-first. The UI is a window onto persisted
records and workflow output, not an open-ended chat surface.

## Architecture Overview

```text
Client UI
  -> Server Actions / Route Handlers
  -> Application and Domain Services
  -> Prisma Database and Local File Storage
  -> Ingestion Pipeline
  -> AI Workflow Layer
  -> Safety Layer
  -> Persisted Outputs
  -> UI Surfaces
```

The key boundary is the model boundary:

```text
Allowed:
  WorkflowRunner -> AIWorkflow -> LLMProvider

Not allowed:
  React component -> OpenAI
  API route -> raw model SDK
  UI action -> provider-specific model call
```

All meaningful AI activity must leave an audit trail:

- `AgentRun`
- workflow name and version
- prompt version
- model provider and model name
- input JSON or hash
- output JSON
- schema validation result
- safety status
- source references
- user feedback when available

## Project Tree

```text
medora/
  AGENTS.md
  LICENSE
  PROMPT_TEMPLATE.md
  README.md
  package.json
  package-lock.json
  tsconfig.json
  tsconfig.base.json

  docs/
    AGENTS.md
    ARCHITECTURE.md
    DATA_MODEL.md
    DEVELOPMENT_PLAN.md
    MEDICAL_SAFETY.md
    MVP_SCOPE.md
    PROJECT_BRIEF.md
    README.md
    REFERENCE_APPS_ANALYSIS.md
    STATE_MACHINES.md

  apps/
    web/
      app/
        alpha-access/
          page.tsx
        doctor-summary/
          page.tsx
        export/
          route.ts
        inbox/
          page.tsx
        insights/
          page.tsx
        onboarding/
          page.tsx
        privacy-safety/
          page.tsx
        profile/
          page.tsx
        settings/
          page.tsx
        timeline/
          page.tsx
        globals.css
        layout.tsx
        page.tsx
      scripts/
        run-mvp-command.ts
        validate-alpha-deletion.ts
        validate-alpha-export.ts
        validate-alpha-readiness.ts
        validate-e2e-flow.ts
        validate-feedback.ts
        validate-ui-data.ts
      src/
        components/
          format.ts
          ui.tsx
        server/
          actions.ts
          alpha-auth.ts
          health-record.ts
          mvp-flow.ts
        index.ts
      next.config.mjs
      package.json
      README.md
      tsconfig.json

  packages/
    ai/
      evals/
        document-understanding/
        doctor-summary/
        glucose-review/
        safety/
      observability/
        index.ts
      prompts/
        README.md
      providers/
        LLMProvider.ts
        MockLLMProvider.ts
        OpenAIProvider.ts
        provider-factory.ts
      safety/
        MockSafetyGuard.ts
        RuleBasedSafetyGuard.ts
        SafetyGuard.ts
      schemas/
        document-understanding.ts
        doctor-summary.ts
        glucose-review.ts
        registry.ts
        safety-review.ts
        source-reference.ts
      scripts/
        alpha-blocked-outputs.ts
        alpha-healthcheck.ts
        alpha-workflow-failures.ts
        run-evals.ts
        validate-initial-workflows.ts
        validate-provider-config.ts
        validate-safety-regression.ts
        validate-workflow-run.ts
      workflows/
        AIWorkflow.ts
        DocumentUnderstandingWorkflow.ts
        DoctorSummaryWorkflow.ts
        GlucoseReviewWorkflow.ts
        MockSourceGroundedWorkflow.ts
        SafetyReviewWorkflow.ts
        WorkflowRunner.ts
        services/
          AgentRunService.ts
          SafetyReviewService.ts
          SourceReferenceService.ts
      package.json
      README.md
      tsconfig.json

    core/
      domain/
        entities.ts
        state-machine.ts
        state-transitions.ts
        states.ts
      errors/
      services/
      state/
      index.ts
      package.json
      README.md
      tsconfig.json

    db/
      client/
      prisma/
        migrations/
        README.md
        run-migrations.ts
        schema.prisma
      repositories/
      scripts/
        validate-ingestion.ts
      seed/
        seed.ts
      services/
        alpha-record-service.ts
        prisma-ingestion-service.ts
        user-feedback-service.ts
      storage/
        local-file-storage.ts
      index.ts
      package.json
      README.md
      tsconfig.json

    shared/
      config/
      types/
      utils/
      index.ts
      package.json
      README.md
      tsconfig.json
```

## Package Responsibilities

### `apps/web`

The Next.js application renders the MVP surfaces and calls server actions or
route handlers. It reads real database records and displays state, provenance,
safety status, and feedback controls.

It must not call model providers directly.

Current surfaces:

- `/alpha-access`: minimal private-alpha access gate.
- `/onboarding`: first-user orientation for the health-record workflow.
- `/privacy-safety`: alpha safety and privacy notice.
- `/profile`: patient profile, medications, extracted facts, and review state.
- `/inbox`: health document and note ingestion.
- `/timeline`: chronological health-record events.
- `/insights`: safety-reviewed insight display and feedback.
- `/doctor-summary`: persisted doctor-prep summary display and feedback.
- `/settings`: export and deletion controls.
- `/export`: JSON export route for user-owned health record data.

### `packages/core`

The domain package holds durable product concepts:

- domain entity types
- explicit state literals
- transition maps
- transition helpers
- service interfaces
- domain errors

Business rules that should outlive one UI should live here first.

### `packages/db`

The database package owns persistence:

- Prisma schema
- migrations
- seed data
- typed Prisma client
- repositories and services
- local file storage
- ingestion validation
- alpha export and deletion services

The local development database uses SQLite so the MVP can run without external
infrastructure.

### `packages/ai`

The AI package owns model-facing workflow infrastructure:

- `LLMProvider`
- `MockLLMProvider`
- `OpenAIProvider`
- provider factory
- `AIWorkflow`
- `WorkflowRunner`
- Zod schemas
- workflow implementations
- source-reference service
- safety-review service
- agent-run service
- rule-based safety guard
- evaluation fixtures
- workflow observability scripts

The mock provider is the default local path. Real provider calls are isolated
behind `LLMProvider`.

### `packages/shared`

Shared utilities, types, and configuration live here when they are not specific
to the web app, database layer, AI layer, or core domain.

## Data Model

Medora persists healthcare workflow state instead of treating AI output as a
temporary response. Core records include:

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
- `UserFeedback`

Important integrity rules:

- Every patient-facing health record belongs to a patient profile.
- Each patient profile belongs to a user.
- User-facing AI insights and doctor summaries require safety review.
- Active insights and ready summaries should have source references.
- AI-extracted medical facts are not silently treated as confirmed truth.
- Deleted or archived records should not appear in normal UI flows.

## Workflow Lifecycle

The MVP supports the following AI workflows:

- `DocumentUnderstandingWorkflow`
- `GlucoseReviewWorkflow`
- `DoctorSummaryWorkflow`
- `SafetyReviewWorkflow`

The intended lifecycle for user-facing medical output is:

```text
input collected
  -> context prepared from stored health record
  -> workflow run recorded as AgentRun
  -> model provider called through LLMProvider
  -> structured output validated with Zod
  -> safety review applied
  -> SourceReference records created
  -> Insight or DoctorSummary persisted
  -> safe output rendered in UI
  -> user feedback persisted
```

If safety review returns `blocked`, `needs_clinician_review`, or `failed`, the
content must not be displayed as normal insight or ready doctor-summary text.
The UI may show a generic withheld-output message, and developer scripts can
inspect the high-risk records.

## Medical Safety Boundary

Medora is designed to organize information and support clinician conversations.
It is not designed to provide clinical decisions.

Allowed language includes:

- "This pattern appears in the available data."
- "The system does not have enough context to determine the cause."
- "This may be worth discussing with your clinician."
- "Please review extracted information for accuracy."
- "Seek urgent medical care for severe, sudden, or emergency symptoms."

Prohibited behavior includes:

- diagnosis claims
- rule-out claims
- prescription advice
- medication start, stop, dose, or timing changes
- insulin dose adjustments
- medical device control
- emergency downplaying
- definitive causal claims unsupported by data

The current safety layer includes rule-based checks for high-risk output
classes, structured `SafetyReview` records, safety flags, rewritten-output
support, blocked-output handling, regression tests, and local inspection
scripts.

## Private Alpha Controls

The private-alpha layer is intentionally narrow. It is suitable for local or
closely supervised testing, not production authentication.

Current alpha capabilities:

- Minimal alpha access gate at `/alpha-access`.
- Local fallback access code for development.
- Server-side user and patient profile resolution.
- Ownership-aware reads for profile, inbox, timeline, insights, summaries,
  feedback, export, deletion, safety reviews, source references, and agent runs.
- JSON export for current user's health record and AI audit metadata.
- Data deletion for current user's alpha records.
- Privacy and safety notice visible in onboarding/settings.
- Blocked-output and workflow-failure inspection scripts.
- Healthcheck script for failed workflows, blocked safety reviews, rewritten
  safety reviews, unsafe feedback, missing source references, and missing safety
  reviews.

Set a private access code for non-demo local alpha testing:

```bash
MEDORA_ALPHA_ACCESS_CODE=your-private-code
```

If unset, local development falls back to:

```bash
medora-alpha
```

## JSON Export

The export flow returns machine-readable user-owned health record data. It does
not include raw local file contents.

The export includes a metadata block explaining that the export is user-owned
health record data and not medical advice.

Included categories:

- patient profile
- health document metadata
- health document extraction
- health metrics
- glucose readings
- medications
- symptoms
- timeline events
- insights
- doctor summaries
- source references
- safety reviews
- user feedback
- agent run metadata and appropriate `outputJson`

Use the app route:

```text
/export
```

Or use the settings page:

```text
/settings
```

## Local Development

### Prerequisites

- Node.js compatible with the lockfile.
- npm, as declared by `packageManager` in `package.json`.
- No external database is required for the current local MVP path.

### Install

```bash
npm install
```

### Generate Prisma client

```bash
npm run db:generate
```

### Run migrations

```bash
npm run db:migrate
```

### Seed demo data

```bash
npm run db:seed
```

### Start the web app

```bash
npm run web:dev
```

Then open:

```text
http://localhost:3000
```

### Build the web app

```bash
npm run web:build
```

## Provider Configuration

Mock is the default local provider:

```bash
MEDORA_LLM_PROVIDER=mock
```

OpenAI can be enabled without changing UI or workflow call sites:

```bash
MEDORA_LLM_PROVIDER=openai
OPENAI_API_KEY=...
OPENAI_MODEL=...
```

Optional OpenAI settings:

```bash
OPENAI_BASE_URL=...
OPENAI_ORG_ID=...
OPENAI_PROJECT_ID=...
```

Provider configuration can be validated without making a live model call:

```bash
npm run ai:validate-provider-config
```

## Validation Commands

Run the baseline validation suite:

```bash
npm run typecheck
npm run db:validate-ingestion
npm run ai:validate-workflow
npm run ai:validate-initial-workflows
npm run ai:validate-provider-config
npm run web:validate-data
npm run web:validate-e2e
npm run ai:evals
npm run ai:validate-safety-regression
npm run web:validate-feedback
```

Run private-alpha validation:

```bash
npm run alpha:validate-readiness
npm run alpha:validate-export
npm run alpha:validate-deletion
npm run alpha:healthcheck
npm run alpha:blocked-outputs
npm run alpha:workflow-failures
```

What these prove:

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | TypeScript project validity. |
| `npm run db:validate-ingestion` | Ingestion records, state transitions, and persistence assumptions. |
| `npm run ai:validate-workflow` | Basic workflow runner behavior with persisted audit records. |
| `npm run ai:validate-initial-workflows` | Initial workflow set can run end to end with mock provider. |
| `npm run ai:validate-provider-config` | Provider environment switching is configured safely. |
| `npm run web:validate-data` | Web-facing data can be loaded from real persisted records. |
| `npm run web:validate-e2e` | Single-user MVP flow remains intact. |
| `npm run ai:evals` | AI workflow fixtures and expected safety behavior. |
| `npm run ai:validate-safety-regression` | Prohibited medical output is blocked or rewritten. |
| `npm run web:validate-feedback` | Feedback persistence for insights and summaries. |
| `npm run alpha:validate-readiness` | Ownership, safety review, source reference, export, deletion, and notice checks. |
| `npm run alpha:validate-export` | Export includes required user-owned records and excludes other users. |
| `npm run alpha:validate-deletion` | Deletion affects only the current user's records. |
| `npm run alpha:healthcheck` | Local alpha observability summary. |
| `npm run alpha:blocked-outputs` | Developer-readable blocked or high-risk output inspection. |
| `npm run alpha:workflow-failures` | Failed workflow and schema/safety failure inspection. |

## Manual Alpha QA Checklist

Use this checklist before inviting a small private-alpha user:

1. Run migrations and seed data.
2. Start the local web app.
3. Open `/alpha-access` and enter the alpha code.
4. Review `/onboarding`.
5. Review `/privacy-safety`.
6. Open or create the demo patient profile.
7. Submit a glucose-related note through `/inbox`.
8. Confirm `/timeline` shows persisted health-record events.
9. Confirm `/insights` shows only allowed or safely rewritten content.
10. Confirm blocked output is withheld from normal user-facing insight cards.
11. Generate or review `/doctor-summary`.
12. Confirm doctor summary content is safety-reviewed and source-grounded.
13. Submit feedback on an insight and a doctor summary.
14. Export the health record from `/settings` or `/export`.
15. Inspect the JSON metadata and record groups.
16. Run alpha healthcheck scripts.
17. Trigger or seed a blocked safety output and inspect it with developer scripts.
18. Delete the current user's data from `/settings`.
19. Confirm normal UI no longer shows deleted or archived records.
20. Scan visible copy for unsupported diagnosis, prescription, medication-change,
    insulin-dosing, emergency-downplaying, HIPAA, or medical-device claims.

## Development Rules

Before implementation work, read:

- `docs/PROJECT_BRIEF.md`
- `docs/ARCHITECTURE.md`
- `docs/MVP_SCOPE.md`
- `docs/DATA_MODEL.md`
- `docs/MEDICAL_SAFETY.md`
- `docs/STATE_MACHINES.md`
- `docs/AGENTS.md`

When editing the system:

- Keep the health record and timeline at the center.
- Put durable business rules in domain or service layers.
- Keep UI away from direct LLM calls.
- Persist AI output as structured data.
- Link insights and summaries to source references.
- Run safety review before user-facing medical output is displayed.
- Mark high-risk or blocked output as withheld from normal UI.
- Keep extracted medical facts reviewable.
- Avoid adding product scope that implies diagnosis, treatment, insulin dosing,
  emergency triage, clinician portals, caregiver sharing, payments, or regulated
  medical-device behavior.

## Adding a New Workflow

New workflows should follow the existing pattern:

1. Define the input and output schema with Zod.
2. Add prompt/version metadata outside UI code.
3. Implement `AIWorkflow<Input, Output>`.
4. Run through `WorkflowRunner`.
5. Persist `AgentRun`.
6. Validate structured output.
7. Create source references.
8. Run safety review if output is medical and user-facing.
9. Persist the final product object.
10. Add validation or eval fixtures.

Do not add a workflow that returns free-form text directly to a page.

## Adding a New Provider

Providers must implement `LLMProvider`. Provider-specific SDKs should stay in
`packages/ai/providers`.

Expected provider behavior:

- support structured generation
- preserve schema validation at the workflow layer
- record provider and model metadata
- avoid leaking provider-specific calls into UI, server actions, or domain code

## Documentation Map

- `docs/PROJECT_BRIEF.md`: product definition, principles, target users, and
  north star.
- `docs/ARCHITECTURE.md`: system layers, AI boundary, data flow, and acceptance
  criteria.
- `docs/MVP_SCOPE.md`: current MVP scope, non-goals, pages, workflows, and
  acceptance criteria.
- `docs/DATA_MODEL.md`: entities, provenance requirements, and integrity rules.
- `docs/MEDICAL_SAFETY.md`: safety positioning, prohibited capabilities,
  review statuses, flags, and regression examples.
- `docs/STATE_MACHINES.md`: explicit lifecycle states and transition rules.
- `docs/AGENTS.md`: workflow architecture, provider rules, prompt management,
  and AI output lifecycle.
- `docs/DEVELOPMENT_PLAN.md`: staged implementation plan.

## License

MIT. See `LICENSE`.
