# Medora

Medora is the initial monorepo for Health Copilot: an AI-native personal health record and healthcare workflow system.

This repository now contains the initial domain, database, ingestion, AI workflow, and MVP UI skeletons. Real model calls remain isolated behind the AI workflow provider boundary.

## Repository Map

The structure follows [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md):

```text
apps/
  web/              MVP app pages backed by seed data and database reads.
packages/
  core/             Domain entities, services, states, and errors.
  db/               Prisma, migrations, seed data, client, repositories.
  ai/               Providers, workflows, schemas, prompts, safety, evals.
  shared/           Shared types, utilities, and configuration.
docs/               Product, architecture, safety, data model, and workflow docs.
```

## Current Scope

The implementation follows [docs/AGENTS.md](docs/AGENTS.md): UI and API code do not call LLMs directly. Model access goes through `WorkflowRunner -> AIWorkflow -> LLMProvider`, with Zod validation, safety review for user-facing medical outputs, and database persistence.

## Commands

```bash
npm install
npm run typecheck
npm run ai:validate-workflow
npm run ai:validate-initial-workflows
npm run ai:validate-provider-config
```

OpenAI can be enabled through environment variables without changing workflow code:

```bash
MEDORA_LLM_PROVIDER=openai
OPENAI_API_KEY=...
OPENAI_MODEL=...
```

Mock remains the local default.

## Private Alpha Controls

The web app now includes a minimal private-alpha gate at `/alpha-access`.
Set `MEDORA_ALPHA_ACCESS_CODE` for real private testing; local development
falls back to `medora-alpha`. This is a narrow alpha gate, not production auth.

Alpha users can:

- review onboarding at `/onboarding`
- read the privacy and safety notice at `/privacy-safety`
- export user-owned health record data as JSON from `/settings` or `/export`
- delete the current user's local alpha health record data from `/settings`

Local alpha inspection commands:

```bash
npm run alpha:healthcheck
npm run alpha:blocked-outputs
npm run alpha:workflow-failures
npm run alpha:validate-readiness
npm run alpha:validate-export
npm run alpha:validate-deletion
```

The export is user-owned health record data and AI audit metadata. It is not
medical advice, does not include raw local file contents, and does not make
HIPAA, production security, or regulated medical-device claims.
