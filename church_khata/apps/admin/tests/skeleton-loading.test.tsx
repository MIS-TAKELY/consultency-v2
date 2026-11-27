import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import SuperAdminDashboard from "../app/page";
import { AdminDashboardSkeleton } from "../components/admin-dashboard-skeleton";
import AdminLoading from "../app/loading";

describe("Admin App Skeleton Loading Suite", () => {
  test("SuperAdminDashboard with loading={true} renders skeleton instead of mock platform metrics", () => {
    const html = renderToString(<SuperAdminDashboard loading={true} />);

    expect(html).toContain("admin-dashboard-skeleton");
    expect(html).toContain("animate-pulse");

    // Must NOT display mock numbers while loading
    expect(html).not.toContain("142,500");
    expect(html).not.toContain("Grace Community Church");
    expect(html).not.toContain("Pokhara Christian Fellowship");
  });

  test("AdminDashboardSkeleton renders 4 metric KPI and table skeletons", () => {
    const html = renderToString(<AdminDashboardSkeleton />);
    expect(html).toContain("admin-dashboard-skeleton");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("data-testid=\"skeleton\"");
  });

  test("AdminLoading (loading.tsx) renders framework streaming skeleton", () => {
    const html = renderToString(<AdminLoading />);
    expect(html).toContain("admin-page-skeleton");
    expect(html).toContain("animate-pulse");
  });
});

