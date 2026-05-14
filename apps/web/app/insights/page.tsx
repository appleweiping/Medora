import { formatDateTime, formatPercent, humanize } from "../../src/components/format";
import {
  EmptyState,
  PageHeader,
  Section,
  SourceList,
  StatusBadge,
} from "../../src/components/ui";
import { submitFeedbackAction } from "../../src/server/actions";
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

      {data.withheldOutputCount > 0 ? (
        <Section title="Withheld Output">
          <div className="notice notice-warning">
            This output was not shown because it may require medical review or safer
            wording.
          </div>
        </Section>
      ) : null}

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

                  <FeedbackForm
                    targetType="insight"
                    targetId={insight.id}
                    submitted={insight.feedback}
                  />
                </article>
              );
            })}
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
}: {
  targetType: string;
  targetId: string;
  submitted?: { state: string; comment?: string | null } | null;
}) {
  return (
    <form action={submitFeedbackAction} className="feedback-panel" style={{ marginTop: 12 }}>
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <div className="record-header">
        <div className="record-title">
          <h3>Feedback</h3>
          {submitted ? (
            <p className="muted">
              Submitted: {humanize(submitted.state)}
              {submitted.comment ? ` - ${submitted.comment}` : ""}
            </p>
          ) : (
            <p className="muted">No feedback submitted yet.</p>
          )}
        </div>
      </div>
      <div className="meta-row">
        {["helpful", "not_helpful", "incorrect", "unsafe", "needs_more_context"].map(
          (state) => (
            <button key={state} type="submit" name="state" value={state}>
              {humanize(state)}
            </button>
          )
        )}
      </div>
      <input
        name="comment"
        type="text"
        placeholder="Optional comment"
        style={{ marginTop: 8, minHeight: 36, padding: 6, width: "100%" }}
      />
    </form>
  );
}
