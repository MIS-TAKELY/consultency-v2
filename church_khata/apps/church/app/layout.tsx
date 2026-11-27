import type { Metadata } from "next";
import React from "react";
import { headers } from "next/headers";
import "@church-khata/ui/src/styles/tokens.css";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { extractTenantSlug } from "../lib/tenant-context";

export const metadata: Metadata = {
  title: "Church Khata — Church Operations Hub",
  description: "Operations, smart fund accounting, and member stewardship for local churches.",
};

export default function ChurchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let tenantSlug: string | undefined = undefined;
  try {
    const headersList = headers();
    const host = headersList.get("x-forwarded-host") || headersList.get("host") || "";
    const slug = extractTenantSlug(host);
    if (slug) {
      tenantSlug = slug;
    }
  } catch {
    // Graceful fallback for environments where next/headers is not mounted (e.g. unit tests)
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-zinc-200 selection:text-zinc-900 dark:selection:bg-zinc-800 dark:selection:text-zinc-100">
        <ChurchDashboardShell tenantSlug={tenantSlug}>{children}</ChurchDashboardShell>
      </body>
    </html>
  );
}
