# PROJECT_BRIEF.md

## 1. One-Line Product Definition

**Health Copilot is an AI-native personal health record and healthcare workflow system.**

It turns messy health data — reports, screenshots, notes, medication photos, glucose data, symptoms, and doctor visit records — into a longitudinal health timeline, structured health record, safe AI-generated insights, and doctor-ready summaries.

The first vertical is **glucose / diabetes / metabolic health**, but the architecture must support future expansion into broader chronic disease management, medical document organization, medication tracking, symptom timelines, caregiver updates, and doctor visit preparation.

---

## 2. What This Product Is

This product is:

1. **A longitudinal personal health record**
   - The user should gradually build a durable health history.
   - Every uploaded document, health metric, medication, symptom, note, insight, and doctor summary should become part of a structured timeline.

2. **A healthcare workflow system**
   - The product is not centered on chat.
   - The product is centered on workflows: ingest, parse, extract, normalize, review, confirm, summarize, prepare, follow up.

3. **An AI-native health data layer**
   - AI helps understand messy inputs and generate structured outputs.
   - The durable product value is the health record, source references, workflow history, safety layer, and user-confirmed context.

4. **A doctor visit preparation assistant**
   - The product helps users explain their health situation clearly.
   - It prepares concise, source-grounded summaries and questions for clinicians.

5. **A chronic condition self-management companion**
   - It helps users see patterns, missing context, and next observations.
   - It does not diagnose, prescribe, or replace clinicians.

---

## 3. What This Product Is Not

This product is **not**:

1. **Not a traditional glucose dashboard**
   - Do not copy FreeStyle Libre, Dexcom, or other CGM app UI patterns as the main product shape.
   - Charts may be useful later, but the core is health record + timeline + workflow + AI insight.

2. **Not a chat-with-PDF toy**
   - Uploading a PDF and returning one Markdown summary is not enough.
   - Every meaningful AI result must be persisted, structured, safety-reviewed, and linked to source records.

3. **Not an AI doctor**
   - It must not diagnose disease.
   - It must not recommend prescriptions.
   - It must not adjust medication or insulin dosage.
   - It must not replace clinicians.

4. **Not a medical device controller**
   - MVP must not control insulin pumps, CGM sensors, glucose meters, or medication devices.

5. **Not a hospital EHR**
   - The system is personal-health-record-first.
   - It can prepare summaries for clinicians, but it is not initially a clinical system of record.

---

## 4. Product Thesis

Healthcare users do not lack apps; they lack continuity, interpretation, and preparation.

Traditional health apps often provide:

- dashboards
- logs
- charts
- alerts
- reports
- device sync

But users still ask:

- What changed recently?
- What should I pay attention to?
- Why does this pattern keep happening?
- What should I ask my doctor?
- What data is missing?
- How do I explain this clearly to my family or clinician?

The product thesis is:

> AI should not merely answer health questions. It should maintain a structured, longitudinal health context and run safe healthcare workflows on top of that context.

---

## 5. Target Initial User

The initial user is a person managing glucose or metabolic health, or a caregiver helping someone manage it.

Example user profiles:

1. **Type 2 diabetes patient**
   - Has lab reports, medication history, occasional glucose readings, and doctor visits.
   - Needs help understanding trends and preparing for appointments.

2. **CGM user**
   - Has CGM screenshots or reports.
   - Wants to understand time-in-range, meal-related patterns, nighttime patterns, and what to discuss with a clinician.

3. **Caregiver for parent or child**
   - Needs a clear summary of what is happening.
   - Wants to know whether something is worth discussing with a doctor.

4. **Pre-diabetes / metabolic health user**
   - Has blood tests, weight, diet notes, and health goals.
   - Wants longitudinal tracking and interpretation without medical overreach.

---

## 6. Core User Jobs

The product should support these jobs:

### Job 1: Collect messy health data

The user can upload or enter:

- CGM reports
- glucose screenshots
- lab reports
- medication photos
- doctor notes
- prescriptions
- symptom notes
- food/exercise notes
- manual glucose readings

### Job 2: Convert messy data into structured records

The system extracts:

- document type
- date range
- metrics
- medications
- symptoms
- health events
- possible conditions
- doctor instructions
- user concerns

Important: AI-extracted facts are initially unconfirmed unless low-risk.

### Job 3: Build a longitudinal timeline

The system creates timeline events for:

- document upload
- metric recorded
- medication detected / confirmed
- symptom logged
- insight generated
- doctor summary generated
- doctor visit
- user corrections
- follow-up tasks

### Job 4: Generate safe insights

The system can generate cautious, source-grounded insights such as:

- glucose appears higher after dinner on several days
- nighttime glucose appears elevated in this date range
- data is insufficient to identify a cause
- meal, exercise, and medication timing context is missing
- this pattern may be worth discussing with a clinician

### Job 5: Prepare for doctor visits

The system can generate:

- one-line reason for visit
- recent changes
- key data points
- current medications
- symptoms and concerns
- questions for doctor
- attachments to bring
- concise summary for doctor

### Job 6: Create follow-up tasks

The system can suggest non-clinical observation tasks:

- record dinner content for 3 days
- upload most recent HbA1c report
- confirm medication list before appointment
- note timing of exercise relative to glucose readings

---

## 7. Product Principles

### Principle 1: Health record first, chat last

The center of the product is not a chat interface.

The center is:

- PatientProfile
- HealthDocument
- HealthMetric
- Medication
- SymptomEntry
- TimelineEvent
- Insight
- DoctorSummary
- AgentRun
- SafetyReview
- SourceReference

Chat may become an interface later, but it must operate on the health record.

### Principle 2: Every AI output must become product data

AI output should not disappear after rendering.

It must be:

- structured
- validated
- persisted
- source-linked
- safety-reviewed
- auditable

### Principle 3: The system must show provenance

For every insight or summary, the user should be able to answer:

- Which document or metric did this come from?
- When was it generated?
- What model/workflow generated it?
- Was it safety-reviewed?
- Is it confirmed or AI-extracted?

### Principle 4: Cautious language is required

The product should avoid overconfident medical claims.

Allowed tone:

- "This pattern appears..."
- "The available data suggests..."
- "The system does not have enough context to determine why..."
- "Consider discussing this with your clinician..."

Disallowed tone:

- "You have..."
- "You should take..."
- "Increase your insulin..."
- "Stop this medication..."

### Principle 5: Missing context is a first-class output

In healthcare, what is missing is often as important as what is present.

The system should explicitly identify missing context:

- no meal data
- no medication timing
- no exercise timing
- no symptom notes
- old lab report
- conflicting medication records

### Principle 6: Safety must be implemented in code, not only in prompts

Prompts should instruct the model to behave safely, but safety cannot depend only on prompts.

The system must have:

- rule-based safety checks
- structured safety flags
- blocked states
- rewrite states
- source references
- logs
- tests for prohibited outputs

---

## 8. Initial Product Surface

The MVP should have these primary surfaces:

### 1. Health Inbox

Purpose:

- Upload and manage documents, screenshots, and notes.
- Show processing status.
- Show what the system extracted.

Core objects:

- FileObject
- HealthDocument
- ParsingJob
- ExtractionJob
- HealthDocumentExtraction

### 2. Health Timeline

Purpose:

- Show chronological health events.
- Make the user’s health history understandable.

Core objects:

- TimelineEvent
- HealthMetric
- Medication
- SymptomEntry
- Insight
- DoctorSummary

### 3. Insights

Purpose:

- Show AI-generated health observations.
- Show confidence, source references, safety status, and missing context.

Core objects:

- Insight
- SourceReference
- SafetyReview
- AgentRun

### 4. Doctor Summary

Purpose:

- Generate a concise summary for a doctor visit.
- Help the user prepare questions and attachments.

Core objects:

- DoctorSummary
- PatientProfile
- TimelineEvent
- Insight
- Medication
- HealthDocument

### 5. Profile

Purpose:

- Maintain user-confirmed health context.

Core objects:

- PatientProfile
- Condition
- Medication
- Allergy
- CaregiverContact
- DoctorContact

---

## 9. MVP Success Criteria

The MVP is successful if a single user can complete this flow:

1. Create a patient profile.
2. Upload or paste one glucose-related health document.
3. System creates FileObject and HealthDocument.
4. System parses/extracts data.
5. System creates TimelineEvent records.
6. System generates safe glucose-related insights.
7. System links insights to source documents/metrics.
8. System creates a doctor-ready summary.
9. User can review or correct extracted facts.
10. All AI activity is recorded as AgentRun + SafetyReview + SourceReference.

The MVP is **not** successful if it only:

- uploads a document
- calls an LLM
- displays a summary
- stores nothing structured

---

## 10. MVP Non-Goals

The MVP should not include:

- real CGM device integration
- insulin pump integration
- medication dose recommendations
- diagnosis
- treatment planning
- clinician portal
- caregiver permission system
- payments
- native mobile app
- complex charts
- EHR integration
- emergency triage
- regulated medical device features

---

## 11. Long-Term Expansion Paths

The architecture should support future modules:

1. **Medication management**
   - medication list confirmation
   - refill reminders
   - medication change history
   - adherence observations

2. **Lab report understanding**
   - HbA1c, lipids, kidney function, liver function
   - trend comparison
   - doctor questions

3. **Symptom timeline**
   - symptoms over time
   - severity and context
   - visit preparation

4. **Caregiver summaries**
   - simplified updates for family
   - limited access sharing
   - daily/weekly check-ins

5. **Doctor visit workflow**
   - pre-visit summary
   - visit notes
   - post-visit tasks
   - follow-up reminders

6. **Weekly chronic disease review**
   - week-over-week changes
   - missing data
   - observation focus

7. **Integrations**
   - Apple Health
   - Google Fit
   - CGM providers
   - lab portals
   - PDF exports

---

## 12. Engineering North Star

Build the system in this order:

1. Project documents
2. Domain model
3. State machines
4. Ingestion pipeline
5. AI workflow layer
6. Safety layer
7. Mock end-to-end flow
8. UI on top of real domain data
9. Real LLM provider
10. Real samples and evaluation

Do not build UI before the domain model exists.
Do not build chat before workflows exist.
Do not connect a real LLM before mock workflows pass end-to-end.

---

## 13. Codex Operating Rule

Before any implementation task, Codex must read:

- `docs/PROJECT_BRIEF.md`
- `docs/ARCHITECTURE.md`
- `docs/MVP_SCOPE.md`
- `docs/MEDICAL_SAFETY.md`
- `docs/AGENTS.md`
- `docs/STATE_MACHINES.md`

For AI-related tasks, also read:

- `docs/AI_LAYER.md` if present
- `docs/DATA_MODEL.md`

Every Codex task should specify:

- goal
- scope
- non-goals
- architecture constraints
- safety constraints
- deliverables
- validation

