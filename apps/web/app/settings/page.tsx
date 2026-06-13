import Link from "next/link";
import { formatDateTime } from "../../src/components/format";
import { KeyValue, PageHeader, Section, StatusBadge } from "../../src/components/ui";
import {
  deleteCurrentUserDataAction,
  signOutAlphaAccessAction,
} from "../../src/server/actions";
import { requireAlphaSessionOrRedirect } from "../../src/server/alpha-redirect";
import { getSettingsPageData } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAlphaSessionOrRedirect();
  const data = await getSettingsPageData();

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Private Alpha Controls"
        description={`${data.session.user.email} · ${data.patient.displayName}`}
      />

      <Section title="Alpha Session">
        <div className="record">
          <dl className="key-grid">
            <KeyValue label="User" value={data.session.user.email} />
            <KeyValue label="Patient profile" value={data.patient.displayName} />
            <KeyValue label="Profile state" value={<StatusBadge value={data.patient.state} tone="success" />} />
            <KeyValue label="Session source" value={data.session.source} />
          </dl>
          <form action={signOutAlphaAccessAction} className="meta-row" style={{ marginTop: 12 }}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </Section>

      <Section title="Privacy And Safety Notice">
        <div className="notice">
          This alpha helps organize health information and prepare doctor
          conversations. It is not a diagnosis, prescription, emergency triage,
          insulin dosing, or medical-device system.
        </div>
        <Link className="button-link" href="/privacy-safety">Read notice</Link>
      </Section>

      <Section title="Health Record Export">
        <div className="record">
          <p>
            Export your user-owned health record and AI audit records as JSON.
            Raw local file contents are not included.
          </p>
          <div className="meta-row">
            <a className="button-link" href="/export">Export JSON</a>
            <span className="muted">
              Generated when clicked; includes metadata and structured records.
            </span>
          </div>
        </div>
      </Section>

      <Section title="Local Alpha Health">
        <dl className="key-grid">
          <KeyValue label="Normal documents" value={data.recordCounts.documents} />
          <KeyValue label="Timeline events" value={data.recordCounts.timelineEvents} />
          <KeyValue label="Displayable insights" value={data.recordCounts.insights} />
          <KeyValue label="Displayable summaries" value={data.recordCounts.doctorSummaries} />
          <KeyValue label="Withheld outputs" value={data.highRiskOutputCount} />
          <KeyValue label="Unsafe feedback" value={data.unsafeFeedbackCount} />
        </dl>
      </Section>

      <Section title="Delete Current User Data">
        <form action={deleteCurrentUserDataAction} className="record record-list danger-zone">
          <p>
            This deletes or archives the current alpha user's PatientProfile data
            and associated records in a transaction. It does not silently delete
            data owned by another user.
          </p>
          <p className="muted">
            Type DELETE MY MEDORA DATA to confirm. After deletion, normal pages
            will no longer show the deleted or archived records.
          </p>
          <input
            name="confirmation"
            type="text"
            required
            placeholder="DELETE MY MEDORA DATA"
            style={{ width: "100%", minHeight: 40, padding: 8 }}
          />
          <div className="meta-row">
            <button type="submit" className="danger-button">
              Delete my Medora data
            </button>
            <span className="muted">Local time: {formatDateTime(new Date())}</span>
          </div>
        </form>
      </Section>
    </>
  );
}
