# @medora/web

Next.js MVP UI for Medora's health-record workflow surfaces.

Pages:

- `/alpha-access`
- `/onboarding`
- `/privacy-safety`
- `/profile`
- `/inbox`
- `/timeline`
- `/insights`
- `/doctor-summary`
- `/settings`
- `/export`

The app reads persisted Prisma records from `@medora/db`. It does not call LLM providers or render fake dashboard widgets. Insights and doctor summaries show safety status and source references when present.
