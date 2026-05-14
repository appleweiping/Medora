import { formatDate, formatPercent, humanize } from "../../src/components/format";
import {
  EmptyState,
  KeyValue,
  PageHeader,
  Section,
  StatusBadge,
} from "../../src/components/ui";
import { formatNumber, getProfilePageData } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const data = await getProfilePageData();

  if (!data) {
    return <EmptyState>No patient profile records were found.</EmptyState>;
  }

  const { patient, medications, conditions, symptoms, extractedFacts, metrics } = data;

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
        <Section title="Current Medications">
          {medications.length === 0 ? (
            <EmptyState>No medication records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {medications.map((medication) => (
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
                    <span className="muted">
                      Confidence {formatPercent(medication.confidence)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Section>

        <Section title="Known Conditions">
          {conditions.length === 0 ? (
            <EmptyState>No condition records yet.</EmptyState>
          ) : (
            <div className="record-list">
              {conditions.map((condition) => (
                <article className="record" key={condition.id}>
                  <div className="record-header">
                    <div className="record-title">
                      <h3>{condition.name}</h3>
                      <p className="muted">{humanize(condition.status)}</p>
                    </div>
                    <StatusBadge value={condition.confirmationStatus} tone="warning" />
                  </div>
                </article>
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
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Symptoms And Unconfirmed Facts">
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
                <StatusBadge value={fact.confirmationStatus} tone="warning" />
              </article>
            ))}
            {extractedFacts.length === 0 ? (
              <EmptyState>No unconfirmed extracted facts are waiting.</EmptyState>
            ) : null}
          </div>
        </div>
      </Section>
    </>
  );
}
