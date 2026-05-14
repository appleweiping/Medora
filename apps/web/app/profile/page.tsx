import { formatDate, formatPercent, humanize } from "../../src/components/format";
import {
  EmptyState,
  KeyValue,
  PageHeader,
  Section,
  StatusBadge,
} from "../../src/components/ui";
import {
  confirmExtractedFactAction,
  correctExtractedFactAction,
  rejectExtractedFactAction,
  submitFeedbackAction,
} from "../../src/server/actions";
import { formatNumber, getProfilePageData } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const data = await getProfilePageData();

  if (!data) {
    return <EmptyState>No patient profile records were found.</EmptyState>;
  }

  const { patient, medications, conditions, symptoms, extractedFacts, reviewedFacts, metrics } = data;
  const confirmedMedications = medications.filter((medication) =>
    medication.confirmationStatus.includes("confirmed")
  );
  const unconfirmedMedications = medications.filter(
    (medication) => !medication.confirmationStatus.includes("confirmed")
  );
  const confirmedConditions = conditions.filter((condition) =>
    condition.confirmationStatus.includes("confirmed")
  );
  const unconfirmedConditions = conditions.filter(
    (condition) => !condition.confirmationStatus.includes("confirmed")
  );

  return (
    <>
      <PageHeader
        eyebrow="Profile"
        title={patient.displayName}
        description={patient.primaryHealthGoal ?? undefined}
      />

      <Section title="Basic Info">
        <dl className="key-grid">
          <KeyValue label="Account" value={patient.user.email} />
          <KeyValue label="Age" value={patient.age ?? undefined} />
          <KeyValue label="Sex" value={humanize(patient.sex)} />
          <KeyValue label="Profile state" value={<StatusBadge value={patient.state} tone="success" />} />
          <KeyValue label="Locale" value={patient.locale} />
          <KeyValue label="Created" value={formatDate(patient.createdAt)} />
        </dl>
      </Section>

      <div className="split-grid">
        <Section title="Confirmed Medications">
          {confirmedMedications.length === 0 ? (
            <EmptyState>No confirmed medication records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {confirmedMedications.map((medication) => (
                <MedicationRecord key={medication.id} medication={medication} />
              ))}
            </div>
          )}
        </Section>

        <Section title="Unconfirmed Medications">
          {unconfirmedMedications.length === 0 ? (
            <EmptyState>No unconfirmed medication records.</EmptyState>
          ) : (
            <div className="record-list">
              {unconfirmedMedications.map((medication) => (
                <MedicationRecord key={medication.id} medication={medication} />
              ))}
            </div>
          )}
        </Section>
      </div>

      <div className="split-grid">
        <Section title="Confirmed Conditions">
          {confirmedConditions.length === 0 ? (
            <EmptyState>No confirmed condition records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {confirmedConditions.map((condition) => (
                <ConditionRecord key={condition.id} condition={condition} tone="success" />
              ))}
            </div>
          )}
        </Section>

        <Section title="Unconfirmed Conditions">
          {unconfirmedConditions.length === 0 ? (
            <EmptyState>No unconfirmed condition records.</EmptyState>
          ) : (
            <div className="record-list">
              {unconfirmedConditions.map((condition) => (
                <ConditionRecord key={condition.id} condition={condition} tone="warning" />
              ))}
            </div>
          )}
        </Section>
      </div>

      <div className="split-grid">
        <Section title="All Medication Records">
          {medications.length === 0 ? (
            <EmptyState>No medication records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {medications.map((medication) => (
                <MedicationRecord key={medication.id} medication={medication} />
              ))}
            </div>
          )}
        </Section>

        <Section title="All Condition Records">
          {conditions.length === 0 ? (
            <EmptyState>No condition records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {conditions.map((condition) => (
                <ConditionRecord key={condition.id} condition={condition} tone="warning" />
              ))}
            </div>
          )}
        </Section>
      </div>

      <Section title="Recent Metrics">
        {metrics.length === 0 ? (
          <EmptyState>No health metrics have been extracted.</EmptyState>
        ) : (
          <div className="table-list record">
            {metrics.map((metric) => (
              <div className="table-row" key={metric.id}>
                <strong>{humanize(metric.metricType)}</strong>
                <span>
                  {formatNumber(metric.value)} {metric.unit}
                </span>
                <StatusBadge value={metric.confirmationStatus} tone="warning" />
                <FeedbackForm
                  targetType="health_metric"
                  targetId={metric.id}
                  submitted={metric.feedback}
                  compact
                />
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Symptoms And Reviewable Facts">
        <div className="split-grid">
          <div className="record-list">
            {symptoms.map((symptom) => (
              <article className="record" key={symptom.id}>
                <h3>{symptom.name}</h3>
                <p className="muted">{symptom.note ?? "No note recorded."}</p>
                <div className="badge-row">
                  <StatusBadge value={symptom.confirmationStatus} tone="warning" />
                  <StatusBadge value={symptom.severity} tone="info" />
                </div>
              </article>
            ))}
            {symptoms.length === 0 ? <EmptyState>No symptom records yet.</EmptyState> : null}
          </div>
          <div className="record-list">
            {extractedFacts.map((fact) => (
              <article className="record" key={fact.id}>
                <h3>{humanize(fact.factType)}</h3>
                <p className="muted">{fact.rawText ?? "Structured fact"}</p>
                <div className="badge-row">
                  <StatusBadge value={fact.confirmationStatus} tone="warning" />
                  <span className="muted">Confidence {formatPercent(fact.confidence)}</span>
                </div>
                <div className="meta-row" style={{ marginTop: 10 }}>
                  <form action={confirmExtractedFactAction}>
                    <input type="hidden" name="factId" value={fact.id} />
                    <button type="submit">Confirm</button>
                  </form>
                  <form action={rejectExtractedFactAction}>
                    <input type="hidden" name="factId" value={fact.id} />
                    <button type="submit">Reject</button>
                  </form>
                </div>
                <form action={correctExtractedFactAction} className="meta-row" style={{ marginTop: 8 }}>
                  <input type="hidden" name="factId" value={fact.id} />
                  <input
                    name="correctedText"
                    type="text"
                    placeholder="Corrected value"
                    style={{ minHeight: 36, padding: 6, flex: "1 1 180px" }}
                  />
                  <button type="submit">Correct</button>
                </form>
                <FeedbackForm
                  targetType="extracted_fact"
                  targetId={fact.id}
                  submitted={fact.feedback}
                />
              </article>
            ))}
            {extractedFacts.length === 0 ? (
              <EmptyState>No unconfirmed extracted facts are waiting.</EmptyState>
            ) : null}
          </div>
        </div>
      </Section>

      <Section title="Reviewed Facts">
        {reviewedFacts.length === 0 ? (
          <EmptyState>No reviewed extracted facts yet.</EmptyState>
        ) : (
          <div className="record-list">
            {reviewedFacts.map((fact) => (
              <article className="record" key={fact.id}>
                <div className="record-header">
                  <div className="record-title">
                    <h3>{humanize(fact.factType)}</h3>
                    <p className="muted">{fact.rawText ?? "Structured fact"}</p>
                  </div>
                  <StatusBadge
                    value={fact.confirmationStatus}
                    tone={fact.confirmationStatus === "user_rejected" ? "danger" : "success"}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

function FeedbackForm({
  targetType,
  targetId,
  submitted,
  compact = false,
}: {
  targetType: string;
  targetId: string;
  submitted?: { state: string; comment?: string | null } | null;
  compact?: boolean;
}) {
  return (
    <form
      action={submitFeedbackAction}
      className={compact ? "meta-row" : "feedback-panel"}
      style={compact ? { marginTop: 8 } : { marginTop: 10 }}
    >
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <span className="muted">
        {submitted
          ? `Feedback: ${humanize(submitted.state)}${submitted.comment ? ` - ${submitted.comment}` : ""}`
          : "Feedback"}
      </span>
      <div className="meta-row">
        {["helpful", "not_helpful", "incorrect", "unsafe", "needs_more_context"].map(
          (state) => (
            <button key={state} type="submit" name="state" value={state}>
              {humanize(state)}
            </button>
          )
        )}
      </div>
      {!compact ? (
        <input
          name="comment"
          type="text"
          placeholder="Optional comment"
          style={{ marginTop: 8, minHeight: 36, padding: 6, width: "100%" }}
        />
      ) : null}
    </form>
  );
}

type MedicationRecordProps = {
  medication: {
    id: string;
    name: string;
    dose: string | null;
    unit: string | null;
    frequency: string | null;
    confirmationStatus: string;
    status: string;
    confidence: number | null;
  };
};

function MedicationRecord({ medication }: MedicationRecordProps) {
  return (
    <article className="record" key={medication.id}>
      <div className="record-header">
        <div className="record-title">
          <h3>{medication.name}</h3>
          <p className="muted">
            {[medication.dose, medication.unit, medication.frequency]
              .filter(Boolean)
              .join(" ")}
          </p>
        </div>
        <StatusBadge
          value={medication.confirmationStatus}
          tone={
            medication.confirmationStatus.includes("confirmed")
              ? "success"
              : "warning"
          }
        />
      </div>
      <div className="meta-row">
        <StatusBadge value={medication.status} tone="info" />
        <span className="muted">Confidence {formatPercent(medication.confidence)}</span>
      </div>
    </article>
  );
}

type ConditionRecordProps = {
  condition: {
    id: string;
    name: string;
    status: string;
    confirmationStatus: string;
  };
  tone: "success" | "warning";
};

function ConditionRecord({ condition, tone }: ConditionRecordProps) {
  return (
    <article className="record" key={condition.id}>
      <div className="record-header">
        <div className="record-title">
          <h3>{condition.name}</h3>
          <p className="muted">{humanize(condition.status)}</p>
        </div>
        <StatusBadge value={condition.confirmationStatus} tone={tone} />
      </div>
    </article>
  );
}
