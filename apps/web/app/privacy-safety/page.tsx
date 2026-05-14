import { PageHeader, Section } from "../../src/components/ui";

export const dynamic = "force-dynamic";

export default function PrivacySafetyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Private Alpha"
        title="Privacy And Safety Notice"
        description="Plain-language boundaries for using Medora in this alpha."
      />

      <Section title="What Medora Helps With">
        <div className="record">
          <p>
            Medora is an alpha product that helps organize health information,
            keep a longitudinal record, review AI-extracted facts, inspect a
            timeline, and prepare doctor conversations.
          </p>
        </div>
      </Section>

      <Section title="What Medora Is Not">
        <div className="record-list">
          <article className="record">
            Medora is not a doctor, diagnosis system, emergency triage system,
            prescription system, insulin dosing system, or medical device.
          </article>
          <article className="record">
            Do not change medication, insulin dosing, device settings, or a care
            plan based on Medora. Discuss health decisions with a clinician or
            pharmacist.
          </article>
          <article className="record">
            If you have severe, sudden, worsening, or emergency symptoms, seek
            urgent medical care immediately. Medora cannot assess emergencies.
          </article>
        </div>
      </Section>

      <Section title="Review AI Extracted Information">
        <div className="record">
          <p>
            AI-extracted information may contain errors. Review important medical
            information such as medications, symptoms, conditions, dates, and
            metrics before relying on it for a doctor conversation.
          </p>
        </div>
      </Section>

      <Section title="Alpha Data Controls">
        <div className="record">
          <p>
            Private-alpha users can export their Medora health record data as
            JSON and can delete their current user-owned health record data from
            the local alpha database. This notice does not make HIPAA,
            compliance, production security, or regulated medical-device claims.
          </p>
        </div>
      </Section>
    </>
  );
}
