import { redirect } from "next/navigation";
import { PageHeader, Section } from "../../src/components/ui";
import { enterAlphaAccessAction } from "../../src/server/actions";
import { getCurrentAlphaSession } from "../../src/server/alpha-auth";

export const dynamic = "force-dynamic";

export default async function AlphaAccessPage() {
  const session = await getCurrentAlphaSession();

  if (session?.patient) {
    redirect("/inbox");
  }

  return (
    <>
      <PageHeader
        eyebrow="Private Alpha"
        title="Alpha Access"
        description="Use the private alpha code to open a local-first Medora workspace."
      />

      <Section title="Access Gate">
        <form action={enterAlphaAccessAction} className="record record-list">
          <label className="record-title">
            <strong>Email</strong>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              style={{ width: "100%", minHeight: 40, padding: 8 }}
            />
          </label>
          <label className="record-title">
            <strong>Name</strong>
            <input
              name="name"
              type="text"
              autoComplete="name"
              style={{ width: "100%", minHeight: 40, padding: 8 }}
            />
          </label>
          <label className="record-title">
            <strong>Access code</strong>
            <input
              name="accessCode"
              type="password"
              required
              autoComplete="off"
              style={{ width: "100%", minHeight: 40, padding: 8 }}
            />
          </label>
          <div className="meta-row">
            <button type="submit">Enter alpha</button>
            <span className="muted">
              This is a simple private-alpha gate, not production authentication.
            </span>
          </div>
        </form>
      </Section>

      <Section title="Safety Boundary">
        <div className="notice">
          Medora helps organize health information and prepare doctor conversations.
          It is not a doctor, diagnosis system, emergency triage system,
          prescription system, insulin dosing system, or medical device.
        </div>
      </Section>
    </>
  );
}
