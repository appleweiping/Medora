import { formatDateTime, humanize } from "../../src/components/format";
import {
  EmptyState,
  PageHeader,
  Section,
  StatusBadge,
} from "../../src/components/ui";
import { formatNumber, getTimelinePageData } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function TimelinePage() {
  const data = await getTimelinePageData();

  if (!data) {
    return <EmptyState>No patient records were found.</EmptyState>;
  }

  return (
    <>
      <PageHeader
        eyebrow="Timeline"
        title="Health History"
        description={`${data.timelineEvents.length} stored timeline events for ${data.patient.displayName}`}
      />

      <Section title="Chronological Events">
        {data.timelineEvents.length === 0 ? (
          <EmptyState>No timeline events have been recorded.</EmptyState>
        ) : (
          <div className="timeline-list">
            {data.timelineEvents.map((event) => (
              <div className="timeline-item" key={event.id}>
                <article className="record">
                  <div className="record-header">
                    <div className="record-title">
                      <h3>{event.title}</h3>
                      <p className="muted">{event.description ?? humanize(event.eventType)}</p>
                    </div>
                    <div className="badge-row">
                      <StatusBadge value={event.eventType} tone="info" />
                      <StatusBadge
                        value={event.state}
                        tone={event.state === "confirmed" ? "success" : "warning"}
                      />
                    </div>
                  </div>
                  <div className="meta-row">
                    <span className="muted">{formatDateTime(event.occurredAt)}</span>
                    {event.sourceType && event.sourceId ? (
                      <span className="muted">
                        Source: {humanize(event.sourceType)} {event.sourceId.slice(0, 8)}
                      </span>
                    ) : null}
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </Section>

      <div className="split-grid">
        <Section title="Extracted Metrics">
          {data.metrics.length === 0 ? (
            <EmptyState>No metrics yet.</EmptyState>
          ) : (
            <div className="record-list">
              {data.metrics.map((metric) => (
                <article className="record" key={metric.id}>
                  <h3>{humanize(metric.metricType)}</h3>
                  <p>
                    {formatNumber(metric.value)} {metric.unit}
                  </p>
                  <StatusBadge value={metric.confirmationStatus} tone="warning" />
                </article>
              ))}
            </div>
          )}
        </Section>

        <Section title="Generated Outputs">
          <div className="record-list">
            {data.insights.map((insight) => (
              <article className="record" key={insight.id}>
                <h3>{insight.title}</h3>
                <p className="muted">{insight.summary}</p>
                <div className="badge-row">
                  <StatusBadge value={insight.state} tone="success" />
                  <StatusBadge value={insight.safetyStatus} tone="success" />
                </div>
              </article>
            ))}
            {data.summaries.map((summary) => (
              <article className="record" key={summary.id}>
                <h3>{summary.title}</h3>
                <p className="muted">{summary.purpose ?? "Doctor summary"}</p>
                <div className="badge-row">
                  <StatusBadge value={summary.state} tone="warning" />
                  <StatusBadge value={summary.safetyStatus} tone="success" />
                </div>
              </article>
            ))}
            {data.insights.length + data.summaries.length === 0 ? (
              <EmptyState>No AI outputs are ready to show.</EmptyState>
            ) : null}
          </div>
        </Section>
      </div>
    </>
  );
}
