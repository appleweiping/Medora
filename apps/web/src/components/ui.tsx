import Link from "next/link";
import type { ReactNode } from "react";
import { humanize } from "./format";

const navItems = [
  { href: "/onboarding", label: "Onboarding" },
  { href: "/profile", label: "Profile" },
  { href: "/inbox", label: "Inbox" },
  { href: "/timeline", label: "Timeline" },
  { href: "/insights", label: "Insights" },
  { href: "/doctor-summary", label: "Doctor Summary" },
  { href: "/privacy-safety", label: "Safety Notice" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand-block">
          <Link href="/inbox" className="brand-link">
            Medora
          </Link>
          <span className="brand-subtitle">Health record workflows</span>
        </div>
        <nav className="nav-list">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="nav-link">
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="page-header">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {description ? <p className="page-description">{description}</p> : null}
    </header>
  );
}

export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatusBadge({
  value,
  tone = "neutral",
}: {
  value?: string | null;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
}) {
  return <span className={`status-badge status-${tone}`}>{humanize(value)}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>;
}

export function KeyValue({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  return (
    <div className="key-value">
      <dt>{label}</dt>
      <dd>{value || "Not recorded"}</dd>
    </div>
  );
}

export function SourceList({
  sources,
}: {
  sources: Array<{ id: string; sourceLabel: string; sourceType: string; quote?: string | null }>;
}) {
  if (sources.length === 0) {
    return <p className="muted">No source references recorded.</p>;
  }

  return (
    <ul className="source-list">
      {sources.map((source) => (
        <li key={source.id}>
          <span className="source-type">{humanize(source.sourceType)}</span>
          <span>{source.sourceLabel}</span>
          {source.quote ? <q>{source.quote}</q> : null}
        </li>
      ))}
    </ul>
  );
}
