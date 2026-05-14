# REFERENCE_APPS_ANALYSIS.md

## 1. Purpose

This document summarizes lessons from traditional glucose and diabetes-related apps.

It is not a request to copy their UI, code, product shape, or device-specific architecture.

The goal is to understand the workflows these apps support, then design an AI-native healthcare product that improves on their limitations.

---

## 2. Important Note About Reference Apps

The reviewed APK samples appear to include:

1. A FreeStyle Libre / Abbott-style glucose monitoring app.
2. A diabetes / insulin pump / glucose management app with broader device workflows.
3. One app that appears unrelated to healthcare and closer to wallpaper / desktop companion functionality.

The first two are useful healthcare references. The third should not be treated as a glucose app reference, except possibly as inspiration for companion-style UX.

---

## 3. Common Workflows in Traditional Glucose Apps

Traditional glucose apps usually include the following workflows.

## 3.1 Device Connection

Common device-related functions:

- CGM sensor setup
- glucose meter pairing
- Bluetooth sync
- NFC scan
- insulin pen connection
- insulin pump connection
- calibration workflows
- sensor expiration tracking
- signal loss handling

Product implication:

> Device data ingestion is valuable, but MVP should not start with device integration. Start with document/screenshot/report ingestion.

---

## 3.2 Current Glucose Display

Common UI elements:

- current glucose value
- trend arrow
- latest reading timestamp
- high/low state
- sensor status

Product implication:

> Real-time display is useful for device apps, but this product should begin with retrospective understanding and doctor preparation.

---

## 3.3 Charts and Reports

Common metrics:

- average glucose
- time in range
- time above range
- time below range
- GMI / estimated A1c
- daily patterns
- weekly patterns
- monthly reports

Product implication:

> Metrics should be represented as structured health data. Charts can come later. The first product value is interpretation and longitudinal context.

---

## 3.4 Alerts

Common alert types:

- low glucose
- high glucose
- urgent low
- signal loss
- sensor expiration
- calibration needed
- device battery

Product implication:

> MVP should not implement real-time clinical alerts. It can generate non-urgent observations and doctor discussion prompts.

---

## 3.5 Manual Context Logging

Common logs:

- food
- carbohydrates
- insulin
- exercise
- medication
- symptoms
- notes

Product implication:

> Missing context should be a first-class AI output. If glucose is high after dinner but meal data is missing, the product should say that.

---

## 3.6 Report Sharing

Common sharing flows:

- export PDF
- share with doctor
- caregiver access
- cloud sync
- connected apps

Product implication:

> Doctor-ready summaries and caregiver summaries are strong opportunities for AI-native workflows.

---

## 4. What Traditional Apps Do Well

Traditional glucose apps are good at:

1. Collecting device data.
2. Displaying real-time glucose readings.
3. Showing trends and metrics.
4. Triggering alerts.
5. Generating standardized reports.
6. Supporting device-specific workflows.
7. Supporting clinician/caregiver sharing in some cases.

These are important workflows to respect.

---

## 5. Limitations of Traditional Apps

Traditional apps often fall short because:

1. **They are dashboard-heavy**
   - They show data but expect the user to interpret it.

2. **They are device-vendor-specific**
   - The health record is often tied to a device ecosystem.

3. **They do not integrate messy health context**
   - Lab reports, medication changes, doctor notes, symptoms, and user concerns are often outside the app.

4. **They do not maintain a rich health narrative**
   - They may show readings, but not a coherent story of what changed and why it matters.

5. **They are not optimized for doctor conversations**
   - Reports exist, but they are often metric-heavy rather than question- and context-oriented.

6. **They do not reason over missing context**
   - Missing meal/medication/exercise context is rarely elevated as a product object.

7. **They are not AI-native**
   - They usually do not run structured workflows that turn messy data into source-grounded insights and follow-up tasks.

---

## 6. What We Should Learn

We should learn these workflows:

```text
health data ingestion
metric normalization
glucose pattern review
manual context logging
report generation
caregiver / clinician sharing
safety-aware user messaging
```

We should not copy:

```text
dashboard-first UX
device-specific assumptions
real-time alerting as MVP core
hardcoded diabetes-only architecture
chart-first product design
```

---

## 7. AI-Native Reinterpretation

Traditional app:

```text
Here is your glucose chart.
```

AI-native product:

```text
Your glucose appears higher after dinner on several days. The system does not have enough meal, exercise, or medication timing context to determine why. This pattern may be worth discussing with your clinician. Here are three questions you could ask.
```

Traditional app:

```text
Here is a PDF report.
```

AI-native product:

```text
Here is a one-page doctor summary with recent changes, key metrics, symptoms, current medications, and source documents.
```

Traditional app:

```text
Log food manually.
```

AI-native product:

```text
This insight is missing meal context. Would you like to track dinner content for the next three days?
```

---

## 8. Reference Workflows to Encode in Our Product

## 8.1 Health Inbox

Traditional source:

- reports
- screenshots
- glucose logs
- device exports

Our version:

- upload anything health-related
- classify document type
- extract structured facts
- create timeline events
- generate workflows

---

## 8.2 Glucose Review

Traditional source:

- average glucose
- time in range
- high/low events
- trend graphs

Our version:

- summarize patterns
- identify missing context
- create doctor questions
- avoid treatment advice
- store source-grounded insights

---

## 8.3 Doctor Preparation

Traditional source:

- PDF report export

Our version:

- doctor-facing narrative
- user concerns
- recent changes
- current medications
- questions to ask
- source attachments

---

## 8.4 Caregiver Update

Traditional source:

- caregiver data sharing

Our version later:

- simplified weekly summaries
- what changed
- what needs attention
- what is uncertain
- what the caregiver can help track

---

## 9. Differentiation Strategy

The product should differentiate by focusing on:

1. **Longitudinal health memory**
   - Not just one report, but the evolving health story.

2. **Source-grounded AI insights**
   - Every insight links back to documents or metrics.

3. **Missing-context detection**
   - The system tells the user what it cannot know yet.

4. **Doctor-ready outputs**
   - The user can walk into a visit better prepared.

5. **Safety-first language**
   - No diagnosis, no prescriptions, no insulin dosing.

6. **Extensible health record architecture**
   - Glucose first, but not glucose-only.

---

## 10. MVP Translation

Reference app feature:

```text
CGM report / glucose dashboard
```

MVP translation:

```text
User uploads CGM report screenshot/text/PDF.
System extracts metrics.
System generates glucose pattern insight.
System prepares doctor questions.
```

Reference app feature:

```text
Food/exercise/medication logs
```

MVP translation:

```text
System identifies missing meal/exercise/medication timing context and suggests observation tasks.
```

Reference app feature:

```text
Doctor report export
```

MVP translation:

```text
DoctorSummaryWorkflow creates a concise clinician-facing summary with source references.
```

---

## 11. What Codex Should Do With This Document

Codex should use this document to understand product context.

Codex should not:

- recreate traditional glucose app UI
- implement fake CGM dashboards
- implement device pairing
- implement insulin pump workflows
- copy app structures from APKs

Codex should:

- implement health record objects
- implement ingestion pipeline
- implement AI workflows
- implement timeline
- implement source-grounded insights
- implement doctor summaries
- implement safety guardrails

---

## 12. Key Product Takeaway

Traditional glucose apps answer:

```text
What is my glucose data?
```

This product should answer:

```text
What does my available health data suggest is worth understanding, tracking, or discussing with my clinician?
```

And it should do so by maintaining a durable, structured, safety-reviewed health record.

