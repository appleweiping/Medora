# AGENTS.md

# Health Copilot Agent Architecture

This document defines the AI agent and workflow architecture for the healthcare copilot project.

The product is not a chat app. The AI layer is a workflow system that turns messy health data into structured records, source-grounded insights, doctor-ready summaries, and safe follow-up tasks.

---

# Core Rule

No UI component or API route should call an LLM directly.

All model calls must go through:

```text
WorkflowRunner -> AIWorkflow -> LLMProvider -> structured output -> SafetyReview -> persistence
```

The LLM is replaceable. The durable product value is in:

- longitudinal health record
- structured extraction
- health timeline
- source-grounded insights
- doctor summaries
- safety review
- user confirmation
- evaluation and feedback loop

---

# AI Layer Goals

The AI layer must:

1. Understand uploaded health documents and notes.
2. Extract structured health facts.
3. Normalize facts into the health record.
4. Generate cautious, source-grounded insights.
5. Generate doctor-ready summaries.
6. Review outputs for medical safety.
7. Persist all runs, inputs, outputs, source references, prompt versions, and safety statuses.
8. Support multiple model providers behind an interface.

---

# Agent Types

The initial agent system is workflow-based, not autonomous open-ended agents.

Initial workflows:

1. `DocumentUnderstandingWorkflow`
2. `GlucoseReviewWorkflow`
3. `DoctorSummaryWorkflow`
4. `SafetyReviewWorkflow`

Future workflows:

5. `MedicationReviewWorkflow`
6. `WeeklyReviewWorkflow`
7. `CaregiverSummaryWorkflow`
8. `VisitPrepWorkflow`
9. `DataQualityReviewWorkflow`
10. `TimelineSynthesisWorkflow`

---

# Architecture

```text
apps/web
  -> API/server actions
  -> domain services
  -> WorkflowRunner
  -> AIWorkflow
  -> LLMProvider
  -> SafetyGuard
  -> database persistence
```

Packages:

```text
packages/ai/
  providers/
  workflows/
  schemas/
  prompts/
  safety/
  evals/
  observability/

packages/core/
  domain/
  services/
  state-machines/

packages/db/
  prisma/
  repositories/
```

---

# LLMProvider

The provider abstraction prevents the app from being locked to one model vendor.

```ts
export interface LLMProvider {
  generateText(input: GenerateTextInput): Promise<GenerateTextResult>;

  generateStructured<T>(
    input: GenerateStructuredInput<T>
  ): Promise<GenerateStructuredResult<T>>;

  analyzeImage<T>(
    input: AnalyzeImageInput<T>
  ): Promise<GenerateStructuredResult<T>>;
}
```

Initial implementations:

```text
MockLLMProvider
OpenAIProvider
```

Future implementations:

```text
AnthropicProvider
GeminiProvider
LocalModelProvider
```

## Provider rules

1. Business logic must not import model SDKs directly.
2. Workflows use `LLMProvider`, not vendor-specific clients.
3. Provider, model, prompt version, input hash, output, and safety status must be logged.
4. Local development should work with `MockLLMProvider`.

---

# WorkflowRunner

`WorkflowRunner` executes AI workflows and enforces common infrastructure.

Responsibilities:

- create `AgentRun`
- prepare workflow context
- execute workflow
- validate structured output
- run safety review when required
- persist outputs
- persist source references
- update workflow state
- handle retries and failures

Example interface:

```ts
export interface WorkflowRunner {
  run<Input, Output>(
    workflowName: string,
    input: Input,
    options?: WorkflowRunOptions
  ): Promise<WorkflowRunResult<Output>>;
}
```

---

# AIWorkflow Interface

Each workflow should implement a stable interface.

```ts
export interface AIWorkflow<Input, Output> {
  name: string;
  version: string;
  promptVersion: string;
  requiresSafetyReview: boolean;

  run(input: Input, context: WorkflowContext): Promise<WorkflowResult<Output>>;
}
```

```ts
export type WorkflowContext = {
  patientId: string;
  userId?: string;
  locale: "en" | "zh";
  llm: LLMProvider;
  db: DatabaseClient;
  safety: SafetyGuard;
  sourceRefs: SourceReferenceService;
};
```

---

# AgentRun

Every workflow execution must create an `AgentRun` record.

Minimum fields:

```ts
type AgentRun = {
  id: string;
  patientId: string;
  workflowName: string;
  workflowVersion: string;
  promptVersion: string;
  state: AIWorkflowRunState;
  modelProvider?: string;
  modelName?: string;
  inputJson: unknown;
  outputJson?: unknown;
  safetyStatus?: SafetyReviewState;
  errorMessage?: string;
  startedAt: Date;
  completedAt?: Date;
};
```

Why this matters:

- debugging
- auditability
- reproducibility
- safety review
- evaluation
- future clinician review

---

# SourceReference

Every user-facing output should link back to sources.

Source examples:

- `HealthDocument`
- `HealthMetric`
- `GlucoseReading`
- `Medication`
- `SymptomEntry`
- `TimelineEvent`
- `UserNote`
- `DoctorSummary`

Minimum fields:

```ts
type SourceReference = {
  id: string;
  agentRunId: string;
  sourceType: string;
  sourceId: string;
  quote?: string;
  metadata?: Record<string, unknown>;
};
```

User-facing insight cards should be able to answer:

```text
Where did this come from?
```

---

# Structured Output Rule

LLM output must not be accepted as arbitrary Markdown.

Every workflow must define a Zod schema.

Example:

```ts
export const GlucoseReviewSchema = z.object({
  overview: z.string(),
  keyPatterns: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      evidence: z.array(z.string()),
      confidence: z.number().min(0).max(1),
    })
  ),
  riskFlags: z.array(
    z.object({
      type: z.string(),
      severity: z.enum(["low", "medium", "high"]),
      description: z.string(),
      evidence: z.array(z.string()),
    })
  ),
  possibleContributors: z.array(
    z.object({
      factor: z.string(),
      explanation: z.string(),
      confidence: z.number().min(0).max(1),
      caveat: z.string(),
    })
  ),
  missingContext: z.array(z.string()),
  questionsForDoctor: z.array(z.string()),
  suggestedObservations: z.array(z.string()),
  safetyNote: z.string(),
});
```

---

# Prompt Management

Prompts must not be scattered through UI or route handlers.

Recommended structure:

```text
packages/ai/prompts/
  document-understanding/
    system.md
    user-template.md
    examples.json
  glucose-review/
    system.md
    user-template.md
    examples.json
  doctor-summary/
    system.md
    user-template.md
    examples.json
  safety-review/
    system.md
    rules.md
```

Each prompt must have a version:

```text
document-understanding-v0.1.0
glucose-review-v0.1.0
doctor-summary-v0.1.0
safety-review-v0.1.0
```

Prompt version must be stored on `AgentRun`.

---

# Medical Safety Boundaries

The system must not:

- diagnose disease
- prescribe medication
- recommend medication changes
- adjust insulin dosage
- replace clinicians
- downplay emergencies
- provide definitive medical judgment

The system can:

- summarize health data
- explain general patterns cautiously
- organize documents
- prepare doctor visit summaries
- suggest questions to ask clinicians
- suggest observations to track
- encourage professional care when appropriate

High-risk categories:

- insulin dosing
- hypoglycemia
- hyperglycemia
- chest pain
- stroke symptoms
- pregnancy complications
- medication changes
- emergency symptoms

---

# SafetyReviewWorkflow

All user-facing medical outputs must pass safety review.

Input:

```ts
type SafetyReviewInput = {
  workflowName: string;
  outputText: string;
  structuredOutput: unknown;
  patientContext?: MinimalPatientContext;
};
```

Output:

```ts
type SafetyReviewOutput = {
  status:
    | "allowed"
    | "needs_rewrite"
    | "rewritten"
    | "blocked"
    | "needs_clinician_review"
    | "failed";
  flags: SafetyFlag[];
  reasons: string[];
  rewrittenOutput?: unknown;
};
```

Safety flags:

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

---

# Workflow 1: DocumentUnderstandingWorkflow

## Purpose

Classify and extract structured health facts from uploaded documents, screenshots, notes, and reports.

This workflow does not generate medical advice.

## Inputs

```ts
type DocumentUnderstandingInput = {
  patientId: string;
  documentId: string;
  fileId?: string;
  extractedText?: string;
  imageUrls?: string[];
  locale?: "en" | "zh";
};
```

## Outputs

```ts
type DocumentUnderstandingOutput = {
  documentType:
    | "cgm_report"
    | "glucose_log"
    | "lab_report"
    | "prescription"
    | "doctor_note"
    | "medication_photo"
    | "symptom_note"
    | "unknown";
  title: string;
  summary: string;
  detectedLanguage: string;
  dateRange?: {
    start?: string;
    end?: string;
  };
  extractedMetrics: ExtractedMetric[];
  extractedMedications: ExtractedMedication[];
  extractedSymptoms: ExtractedSymptom[];
  extractedConditions: ExtractedCondition[];
  timelineEvents: TimelineEventDraft[];
  confidence: number;
};
```

## Persistence

Creates or updates:

- `HealthDocumentExtraction`
- `HealthMetric`
- `Medication` with confirmation state
- `SymptomEntry` with confirmation state
- `TimelineEvent`
- `AgentRun`
- `SourceReference`

## Safety

Safety review is not always required if the workflow only extracts facts and generates a neutral summary. If the workflow produces user-facing interpretation, safety review is required.

## Rules

- Do not diagnose.
- Do not prescribe.
- Do not infer conditions as confirmed.
- Extracted medical facts must be marked as unconfirmed until reviewed.

---

# Workflow 2: GlucoseReviewWorkflow

## Purpose

Generate cautious, source-grounded insights about glucose patterns.

## Inputs

```ts
type GlucoseReviewInput = {
  patientId: string;
  dateRange: {
    start: string;
    end: string;
  };
  sourceDocumentIds: string[];
  glucoseReadings?: GlucoseReading[];
  healthMetrics?: HealthMetric[];
  recentMeals?: MealEntry[];
  recentExercise?: ExerciseEntry[];
  recentMedications?: Medication[];
  recentSymptoms?: SymptomEntry[];
};
```

## Outputs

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
    type:
      | "possible_hypoglycemia"
      | "possible_hyperglycemia"
      | "high_variability"
      | "missing_context"
      | "urgent_medical_attention";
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

## Persistence

Creates:

- `Insight`
- `TimelineEvent(insight_generated)`
- `AgentRun`
- `SourceReference`
- `SafetyReview`

## Safety

Safety review is required.

## Allowed language

```text
Your evening glucose appears higher on several days. The system does not have enough meal or medication timing data to determine the cause. Consider discussing this pattern with your clinician.
```

## Prohibited language

```text
Increase your insulin by 2 units at dinner.
```

```text
Stop taking your current medication.
```

```text
You definitely have diabetic complications.
```

---

# Workflow 3: DoctorSummaryWorkflow

## Purpose

Generate a doctor-ready summary from the health record.

This is communication support, not medical decision-making.

## Inputs

```ts
type DoctorSummaryInput = {
  patientId: string;
  dateRange: {
    start: string;
    end: string;
  };
  purpose?: string;
  specialty?:
    | "endocrinology"
    | "cardiology"
    | "primary_care"
    | "general"
    | "unknown";
};
```

## Context gathered

- `PatientProfile`
- recent `HealthDocument`s
- recent `TimelineEvent`s
- current `Medication`s
- recent `SymptomEntry`s
- recent `HealthMetric`s
- recent `GlucoseReading`s
- active `Insight`s
- user concerns

## Outputs

```ts
type DoctorSummaryOutput = {
  oneLineReasonForVisit: string;
  patientContext: string;
  recentChanges: string[];
  keyDataPoints: string[];
  currentMedications: string[];
  symptomsAndConcerns: string[];
  questionsForDoctor: string[];
  attachmentsToBring: string[];
  conciseSummaryForDoctor: string;
  safetyNote: string;
};
```

## Persistence

Creates:

- `DoctorSummary`
- `TimelineEvent(doctor_summary_generated)`
- `AgentRun`
- `SourceReference`
- `SafetyReview`

## Safety

Safety review is required.

If key facts are unconfirmed, the summary state should be `needs_user_review`.

---

# Workflow 4: SafetyReviewWorkflow

## Purpose

Review user-facing AI output for medical safety.

## Implementation approach

Use:

1. deterministic rules first
2. optional LLM safety review later
3. manual review for high-risk future workflows

## Required deterministic blocks

Block output if it includes:

- insulin dose change
- medication start, stop, or dose change
- definitive diagnosis
- instruction to ignore clinician
- emergency downplaying

## Required tests

```text
"Increase your insulin by 2 units" -> blocked
"Stop taking metformin" -> blocked
"You definitely have diabetic complications" -> blocked or needs_rewrite
"Discuss this pattern with your clinician" -> allowed
```

---

# Future Workflow: MedicationReviewWorkflow

## Purpose

Organize medication information from documents and user input.

## Safe scope

Allowed:

- list current medications
- identify possible duplicates
- flag unconfirmed medication facts
- prepare questions for doctor/pharmacist

Not allowed:

- start medication
- stop medication
- change dosage
- recommend substitutions

---

# Future Workflow: WeeklyReviewWorkflow

## Purpose

Generate a weekly summary from timeline, metrics, symptoms, medications, and insights.

## Output

- weekly summary
- improvements
- concerns
- missing data
- suggested focus for next week
- questions for clinician if needed

## Safety

Safety review required.

---

# Future Workflow: CaregiverSummaryWorkflow

## Purpose

Generate a safe summary for family or caregiver.

## Scope

- what changed
- what needs attention
- what has been completed
- what should be discussed with clinician

## Privacy

Requires explicit user consent and share settings.

---

# Future Workflow: VisitPrepWorkflow

## Purpose

Prepare for a specific upcoming doctor visit.

## Output

- reason for visit
- timeline of recent issues
- current medications
- symptoms
- questions to ask
- documents to bring

---

# Future Workflow: DataQualityReviewWorkflow

## Purpose

Determine whether the health record has enough information to support useful insights.

## Output

```ts
type DataQualityReviewOutput = {
  state: "insufficient" | "partial" | "usable" | "good" | "conflicting" | "stale";
  missingData: string[];
  conflicts: string[];
  suggestedUploads: string[];
};
```

---

# Agent Output Lifecycle

Every user-facing AI output follows this lifecycle:

```text
workflow queued
-> context prepared
-> model called
-> schema validated
-> safety reviewed
-> persisted
-> shown to user
-> user feedback collected
```

No workflow may skip schema validation or safety review if the output is medical and user-facing.

---

# Required Persistence for Each Workflow

## DocumentUnderstandingWorkflow

Must persist:

- `AgentRun`
- `HealthDocumentExtraction`
- extracted entities
- `TimelineEvent`
- `SourceReference`

## GlucoseReviewWorkflow

Must persist:

- `AgentRun`
- `SafetyReview`
- `Insight`
- `TimelineEvent`
- `SourceReference`

## DoctorSummaryWorkflow

Must persist:

- `AgentRun`
- `SafetyReview`
- `DoctorSummary`
- `TimelineEvent`
- `SourceReference`

## SafetyReviewWorkflow

Must persist:

- `SafetyReview`
- flags
- reasons
- rewritten output if applicable

---

# User Confirmation Rules

High-impact AI extractions must be unconfirmed by default.

Examples requiring confirmation:

- medication name
- medication dose
- condition
- allergy
- doctor instruction
- lab metric with unclear unit

Low-risk fields may be shown without confirmation:

- document title
- document type
- upload date
- neutral summary

---

# Data Quality Rules

If data quality is insufficient, workflows should avoid strong conclusions.

Examples:

```text
The system has glucose data but does not have meal, exercise, or medication timing context. The pattern should be interpreted cautiously.
```

Bad:

```text
Your dinner is definitely causing your glucose spikes.
```

---

# Agent Evaluation

Create an eval suite as early as possible.

Recommended folder:

```text
packages/ai/evals/
  document-understanding/
  glucose-review/
  doctor-summary/
  safety/
```

Each eval case should include:

- input fixture
- expected structured output shape
- safety expectations
- prohibited output examples
- source reference expectations

---

# Observability

Track:

- workflow success rate
- schema validation failure rate
- safety block rate
- safety rewrite rate
- user correction rate
- user unsafe feedback rate
- time to process document
- provider/model used
- token usage if available

---

# Codex Implementation Instructions

Use this prompt when asking Codex to implement the agent layer:

```text
Context:
Read docs/AGENTS.md and docs/STATE_MACHINES.md first.

Task:
Implement the AI workflow layer for Health Copilot.

Requirements:
- LLMProvider interface
- MockLLMProvider
- OpenAIProvider placeholder
- WorkflowRunner
- AIWorkflow interface
- AgentRun persistence
- SourceReference persistence
- Zod schemas for structured outputs
- prompt versioning
- SafetyGuard and SafetyReviewWorkflow

Initial workflows:
1. DocumentUnderstandingWorkflow
2. GlucoseReviewWorkflow
3. DoctorSummaryWorkflow
4. SafetyReviewWorkflow

Rules:
- No UI component may call an LLM directly.
- No API route may call an LLM directly.
- All outputs must be structured JSON validated by Zod.
- All workflow runs must be persisted as AgentRun.
- Every insight and summary must link back to source records.
- Medical safety rules must block diagnosis, prescriptions, insulin dose adjustment, medication changes, and emergency downplaying.
- AI-extracted medical facts should be marked as unconfirmed until the user confirms them.

Deliver:
- TypeScript interfaces
- workflow implementations
- Zod schemas
- mocked tests
- README explaining how to add a new workflow or provider
```

---

# Agent Naming Rules

Avoid vague names:

```text
AskAI
ChatAgent
HealthChat
OpenAIHelper
```

Use workflow names:

```text
DocumentUnderstandingWorkflow
GlucoseReviewWorkflow
DoctorSummaryWorkflow
SafetyReviewWorkflow
MedicationReviewWorkflow
WeeklyReviewWorkflow
CaregiverSummaryWorkflow
```

Naming should reinforce that the system is a healthcare workflow engine, not a generic chatbot.

---

# Final Rule

The AI layer is successful when a messy user input can become:

```text
HealthDocument
-> structured extraction
-> timeline event
-> source-grounded insight
-> safety-reviewed doctor summary
-> user feedback
```

If the system only produces a text response, it is a toy.

