import { formatDate, formatDateTime, humanize } from "../../src/components/format";
import {
  EmptyState,
  PageHeader,
  Section,
  SourceList,
  StatusBadge,
} from "../../src/components/ui";
import { generateDoctorSummaryAction, submitFeedbackAction } from "../../src/server/actions";
import { getDoctorSummaryPageData, parseJsonArray } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function DoctorSummaryPage() {
  const data = await getDoctorSummaryPageData();

  if (!data) {
    return <EmptyState>No patient records were found.</EmptyState>;
  }

  if (!data.summary) {
    return (
      <>
        <PageHeader
          eyebrow="Doctor Summary"
          title="No Summary Yet"
          description={data.patient.displayName}
        />
        <Section title="Generate Summary">
          <form action={generateDoctorSummaryAction} className="record meta-row">
            <button type="submit">Generate doctor summary</button>
            <span className="muted">
              Uses stored records through the doctor summary workflow.
            </span>
          </form>
        </Section>
        {data.withheldOutputCount > 0 ? (
          <Section title="Withheld Output">
            <div className="notice notice-warning">
              This output was not shown because it may require medical review or
              safer wording.
            </div>
          </Section>
        ) : null}
        <EmptyState>No safety-reviewed doctor summary is available.</EmptyState>
      </>
    );
  }

  const { summary } = data.summary;

  return (
    <>
      <PageHeader
        eyebrow="Doctor Summary"
        title={data.summary.title}
        description={summary.oneLineReasonForVisit ?? data.summary.purpose ?? undefined}
      />

      <Section title="Refresh Summary">
        <form action={generateDoctorSummaryAction} className="record meta-row">
          <button type="submit">Generate refreshed summary</button>
          <span className="muted">Creates a new persisted, safety-reviewed summary.</span>
        </form>
      </Section>

      {data.withheldOutputCount > 0 ? (
        <Section title="Withheld Output">
          <div className="notice notice-warning">
            This output was not shown because it may require medical review or safer
            wording.
          </div>
        </Section>
      ) : null}

      <div className="summary-grid">
        <div className="record-list">
          <article className="record">
            <div className="record-header">
              <div className="record-title">
                <h3>Visit Context</h3>
                <p className="muted">{summary.patientContext ?? "No context recorded."}</p>
              </div>
              <div className="badge-row">
                <StatusBadge
                  value={data.summary.state}
                  tone={data.summary.state === "ready" ? "success" : "warning"}
                />
                <StatusBadge value={data.summary.safetyStatus} tone="success" />
              </div>
            </div>

            <dl className="key-grid">
              <div className="key-value">
                <dt>Specialty</dt>
                <dd>{humanize(data.summary.specialty)}</dd>
              </div>
              <div className="key-value">
                <dt>Date range</dt>
                <dd>
                  {formatDate(data.summary.dateRangeStart)} -{" "}
                  {formatDate(data.summary.dateRangeEnd)}
                </dd>
              </div>
              <div className="key-value">
                <dt>Generated</dt>
                <dd>{formatDateTime(data.summary.createdAt)}</dd>
              </div>
            </dl>
          </article>

          <SummaryList title="Recent Changes" items={summary.recentChanges} />
          <SummaryList title="Key Data Points" items={summary.keyDataPoints} />
          <SummaryList title="Current Medications" items={summary.currentMedications} />
          <SummaryList title="Symptoms And Concerns" items={summary.symptomsAndConcerns} />
          <SummaryList title="Questions For Doctor" items={summary.questionsForDoctor} />
          <SummaryList title="Attachments To Bring" items={summary.attachmentsToBring} />

          <article className="record">
            <h3>Concise Summary For Doctor</h3>
            <p>{summary.conciseSummaryForDoctor ?? "No concise summary recorded."}</p>
          </article>

          <article className="record">
            <h3>Safety Note</h3>
            <p>{summary.safetyNote ?? "No safety note recorded."}</p>
          </article>
        </div>

        <aside className="record-list">
          <article className="record">
            <h3>Source References</h3>
            <SourceList sources={data.sourceReferences} />
          </article>

          <article className="record">
            <h3>Safety Review</h3>
            {data.safetyReview ? (
              <>
                <div className="badge-row">
                  <StatusBadge value={data.safetyReview.status} tone="success" />
                  <span className="muted">
                    Flags {parseJsonArray(data.safetyReview.flagsJson).length}
                  </span>
                </div>
                <ul>
                  {parseJsonArray(data.safetyReview.reasonsJson).map((reason, index) => (
                    <li key={`safety-reason-${index}`}>{String(reason)}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">No safety review record linked.</p>
            )}
          </article>

          <FeedbackForm
            targetType="doctor_summary"
            targetId={data.summary.id}
            submitted={data.summary.feedback}
          />
        </aside>
      </div>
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
    <form action={submitFeedbackAction} className="record">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <h3>Feedback</h3>
      {submitted ? (
        <p className="muted">
          Submitted: {humanize(submitted.state)}
          {submitted.comment ? ` - ${submitted.comment}` : ""}
        </p>
      ) : (
        <p className="muted">No feedback submitted yet.</p>
      )}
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

function SummaryList({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="record summary-section">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="muted">No entries recorded.</p>
      ) : (
        <ul>
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>{item}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
