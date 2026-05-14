import { formatDate, formatDateTime, formatPercent, humanize } from "../../src/components/format";
import {
  EmptyState,
  PageHeader,
  Section,
  StatusBadge,
} from "../../src/components/ui";
import { getInboxPageData, parseJsonArray } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const data = await getInboxPageData();

  if (!data) {
    return <EmptyState>No patient records were found.</EmptyState>;
  }

  return (
    <>
      <PageHeader
        eyebrow="Health Inbox"
        title="Documents"
        description={`${data.documents.length} document records for ${data.patient.displayName}`}
      />

      <Section title="Document Queue">
        {data.documents.length === 0 ? (
          <EmptyState>No documents have been created.</EmptyState>
        ) : (
          <div className="record-list">
            {data.documents.map((document) => {
              const latestExtraction = document.extractions[0];
              const warnings = parseJsonArray(latestExtraction?.warningsJson);

              return (
                <article className="record" key={document.id}>
                  <div className="record-header">
                    <div className="record-title">
                      <h3>{document.title ?? humanize(document.type)}</h3>
                      <p className="muted">{document.summary ?? "No summary recorded."}</p>
                    </div>
                    <div className="badge-row">
                      <StatusBadge value={document.state} tone={document.state.includes("review") ? "warning" : "success"} />
                      <StatusBadge value={document.type} tone="info" />
                    </div>
                  </div>

                  <dl className="key-grid">
                    <div className="key-value">
                      <dt>Source</dt>
                      <dd>{humanize(document.source)}</dd>
                    </div>
                    <div className="key-value">
                      <dt>Document date</dt>
                      <dd>{formatDate(document.documentDate)}</dd>
                    </div>
                    <div className="key-value">
                      <dt>Date range</dt>
                      <dd>
                        {formatDate(document.dateRangeStart)} - {formatDate(document.dateRangeEnd)}
                      </dd>
                    </div>
                    <div className="key-value">
                      <dt>File</dt>
                      <dd>{document.fileObject?.originalFilename ?? "No file object"}</dd>
                    </div>
                  </dl>

                  <div className="split-grid">
                    <div>
                      <h3>Processing</h3>
                      <div className="badge-row">
                        {document.parsingJobs.map((job) => (
                          <StatusBadge key={job.id} value={`Parsing ${job.state}`} tone="info" />
                        ))}
                        {document.extractionJobs.map((job) => (
                          <StatusBadge key={job.id} value={`Extraction ${job.state}`} tone="info" />
                        ))}
                        {document.parsingJobs.length + document.extractionJobs.length === 0 ? (
                          <span className="muted">No processing jobs recorded.</span>
                        ) : null}
                      </div>
                    </div>
                    <div>
                      <h3>Latest Extraction</h3>
                      {latestExtraction ? (
                        <div className="badge-row">
                          <StatusBadge value={latestExtraction.status} tone="success" />
                          <span className="muted">
                            Confidence {formatPercent(latestExtraction.confidence)}
                          </span>
                          <span className="muted">
                            {formatDateTime(latestExtraction.createdAt)}
                          </span>
                        </div>
                      ) : (
                        <span className="muted">No extraction yet.</span>
                      )}
                    </div>
                  </div>

                  {warnings.length > 0 ? (
                    <ul>
                      {warnings.map((warning, index) => (
                        <li key={`${document.id}-warning-${index}`}>{String(warning)}</li>
                      ))}
                    </ul>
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
