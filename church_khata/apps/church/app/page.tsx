import React from "react";
import { headers } from "next/headers";
import { ChurchDashboardView } from "../components/church-dashboard-view";
import { extractTenantSlug } from "../lib/tenant-context";

export default function ChurchDashboard() {
  let tenantSlug: string | undefined = undefined;
  try {
    const headersList = headers();
    const host = headersList.get("x-forwarded-host") || headersList.get("host") || "";
    const slug = extractTenantSlug(host);
    if (slug) {
      tenantSlug = slug;
    }
  } catch {
    // Graceful fallback when next/headers is unavailable (e.g. unit tests)
  }

  return <ChurchDashboardView initialTenantSlug={tenantSlug} />;
}
