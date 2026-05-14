import Link from "next/link";
import { PageHeader, Section } from "../../src/components/ui";

export const dynamic = "force-dynamic";

const steps = [
  "Create or check your profile so the record has the right basic context.",
  "Paste or upload health information in the inbox.",
  "Review extracted facts, especially medications, symptoms, dates, and metrics.",
  "Inspect the timeline to see how documents, metrics, insights, and summaries connect.",
  "Review safety-reviewed insights with their source references.",
  "Generate a doctor summary and check it for accuracy before using it in a visit.",
  "Give feedback when something is helpful, incorrect, unsafe, or missing context.",
];

export default function OnboardingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Private Alpha"
        title="Getting Started"
        description="Medora is a personal health record and doctor-prep workflow."
      />

      <Section title="Core Loop">
        <div className="record-list">
          {steps.map((step, index) => (
            <article className="record" key={step}>
              <h3>{index + 1}. {step}</h3>
            </article>
          ))}
        </div>
      </Section>

      <Section title="First Alpha Session">
        <div className="record">
          <p>
            Start with the profile, add a glucose-related note in the inbox, then
            check the timeline, insights, and doctor summary. The workflow should
            leave behind structured records, source references, safety reviews,
            and feedback records.
          </p>
          <div className="meta-row">
            <Link className="button-link" href="/profile">Profile</Link>
            <Link className="button-link" href="/inbox">Inbox</Link>
            <Link className="button-link" href="/privacy-safety">Safety notice</Link>
          </div>
        </div>
      </Section>
    </>
  );
}
