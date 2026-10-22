import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Medora — CGM report for a doctor's visit",
  description: "Turn a Dexcom Clarity or FreeStyle Libre CSV export into a one-page glucose report, in your browser.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="no-print">
          <a href="https://github.com/appleweiping/medora">Source on GitHub</a> · MIT licence · Not a medical device
        </footer>
      </body>
    </html>
  );
}
