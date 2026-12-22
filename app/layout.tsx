import type { Metadata } from "next";
import ThemeScript from "@/components/ThemeScript";
import PublicAnalytics from "@/components/PublicAnalytics";
import { SITE_URL } from "@/lib/site";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
import "./welcome.css";


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "FinDash — Company research and financial modeling", template: "%s | FinDash" },
  description: "Explore SEC financial statements, model scenarios and run Python in your browser for free.",
  openGraph: { type: "website", siteName: "FinDash", title: "FinDash — Company research and financial modeling", description: "Explore SEC filings, compare scenarios and run Python in your browser. No account or API key needed." },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        className="min-h-full bg-[var(--bg-primary)] text-[var(--text-primary)] antialiased"
      >
        <ThemeScript />
        {children}
        <PublicAnalytics />
      </body>
    </html>
  );
}
