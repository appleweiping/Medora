import type { Metadata } from "next";
import { AppShell } from "../src/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Medora",
  description: "AI-native personal health record workflow MVP.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
