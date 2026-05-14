# @medora/ai

Workflow layer for Medora's health copilot.

This package follows the docs-defined path:

```text
WorkflowRunner -> AIWorkflow -> LLMProvider -> Zod schema validation -> SafetyGuard -> persistence
```

Current implementation:

- `LLMProvider` interface plus `MockLLMProvider`
- `OpenAIProvider`, enabled through environment variables
- `AIWorkflow` interface
- `WorkflowRunner`
- `AgentRunService`
- `SourceReferenceService`
- `SafetyReviewService`
- `DocumentUnderstandingWorkflow`
- `GlucoseReviewWorkflow`
- `DoctorSummaryWorkflow`
- `SafetyReviewWorkflow`
- Zod schemas and a schema registry for structured provider outputs
- `SafetyGuard` interface plus `MockSafetyGuard` and `RuleBasedSafetyGuard`

Local validation uses a deterministic mock provider and writes `AgentRun`, `SourceReference`, and `SafetyReview` records through Prisma. Real model calls stay behind `LLMProvider`; UI components and API routes must not call OpenAI directly.

## Provider Configuration

Mock remains the default for local development:

```bash
MEDORA_LLM_PROVIDER=mock
```

Enable OpenAI without changing workflow code:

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

`OpenAIProvider` uses the Responses API structured output path with the same Zod schemas that `WorkflowRunner` validates after workflow execution.

Run the mock workflow validation from the repo root:

```bash
npm run ai:validate-workflow
```

Run the initial end-to-end mock workflow validation:

```bash
npm run ai:validate-initial-workflows
```

Validate provider environment switching without making a network call:

```bash
npm run ai:validate-provider-config
```
