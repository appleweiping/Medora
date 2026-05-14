import { formatDateTime, formatPercent, humanize } from "../../src/components/format";
import {
  EmptyState,
  PageHeader,
  Section,
  SourceList,
  StatusBadge,
} from "../../src/components/ui";
import { getInsightsPageData, parseJsonArray } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const data = await getInsightsPageData();

  if (!data) {
    return <EmptyState>No patient records were found.</EmptyState>;
  }

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Safety-Reviewed Observations"
        description={`${data.insights.length} displayable insight records for ${data.patient.displayName}`}
      />

      <Section title="Active And Context-Limited Insights">
        {data.insights.length === 0 ? (
          <EmptyState>No allowed or rewritten insights are available.</EmptyState>
        ) : (
          <div className="record-list">
            {data.insights.map((insight) => {
              const questions = parseJsonArray(
                JSON.stringify(insight.details.questionsForDoctor ?? [])
              );
              const observations = parseJsonArray(
                JSON.stringify(insight.details.suggestedObservations ?? [])
              );

              return (
                <article className="record" key={insight.id}>
                  <div className="record-header">
                    <div className="record-title">
                      <h3>{insight.title}</h3>
                      <p className="muted">{insight.summary}</p>
                    </div>
                    <div className="badge-row">
                      <StatusBadge value={insight.safetyStatus} tone="success" />
                      <StatusBadge
                        value={insight.state}
                        tone={insight.state === "needs_user_context" ? "warning" : "success"}
                      />
                    </div>
                  </div>

                  <dl className="key-grid">
                    <div className="key-value">
                      <dt>Category</dt>
                      <dd>{humanize(insight.category)}</dd>
                    </div>
                    <div className="key-value">
                      <dt>Severity</dt>
                      <dd>{humanize(insight.severity)}</dd>
                    </div>
                    <div className="key-value">
                      <dt>Confidence</dt>
                      <dd>{formatPercent(insight.confidence)}</dd>
                    </div>
                    <div className="key-value">
                      <dt>Generated</dt>
                      <dd>{formatDateTime(insight.createdAt)}</dd>
                    </div>
                  </dl>

                  {questions.length > 0 || observations.length > 0 ? (
                    <div className="split-grid">
                      <div>
                        <h3>Questions For Clinician</h3>
                        <ul>
                          {questions.map((question, index) => (
                            <li key={`${insight.id}-question-${index}`}>
                              {String(question)}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3>Observation Focus</h3>
                        <ul>
                          {observations.map((observation, index) => (
                            <li key={`${insight.id}-observation-${index}`}>
                              {String(observation)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : null}

                  <Section title="Source References">
                    <SourceList sources={insight.sourceReferences} />
                  </Section>

                  {insight.safetyReview ? (
                    <div className="meta-row">
                      <span className="muted">
                        Safety review: {humanize(insight.safetyReview.status)}
                      </span>
                      <span className="muted">
                        Flags: {parseJsonArray(insight.safetyReview.flagsJson).length}
                      </span>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}
