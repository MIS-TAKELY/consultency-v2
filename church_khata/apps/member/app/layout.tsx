import type { Metadata } from "next";
import React from "react";
import { headers } from "next/headers";
import "@church-khata/ui/src/styles/tokens.css";
import { MemberShell } from "../components/member-shell";
import { extractTenantSlug } from "../lib/tenant-context";

export const metadata: Metadata = {
  title: "Church Khata — Congregation Member App",
  description: "My Giving, Duty Rosters, Family Trees & Attendance",
};

export default function MemberRootLayout({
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
      <body className="min-h-screen bg-[#FBFBFA] text-foreground antialiased selection:bg-zinc-200 dark:bg-[#090A0F] dark:text-[#F8FAFC] dark:selection:bg-zinc-800">
        <MemberShell tenantSlug={tenantSlug}>{children}</MemberShell>
      </body>
    </html>
  );
}
