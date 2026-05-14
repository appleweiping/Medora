# @medora/db

Database package for Prisma schema, migrations, seed data, typed client, and repositories.

The current development database uses local SQLite so migrations and seed data can run without external infrastructure. The schema keeps explicit state fields, provenance fields, AgentRun records, SafetyReview records, and SourceReference records as described in `docs/DATA_MODEL.md`.

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:validate-ingestion
```
