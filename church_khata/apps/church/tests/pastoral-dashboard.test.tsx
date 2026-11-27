import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchDashboardView } from "../components/church-dashboard-view";

describe("Task 3: Adaptive Pastoral Dashboard for Branch Head", () => {
  test("renders zero financial indicators and displays pastoral readiness for BRANCH_HEAD", () => {
    const html = renderToString(
      <ChurchDashboardView role="BRANCH_HEAD" />
    );

    // Strict financial isolation: NO currency or ledger figures
    expect(html).not.toContain("Cash on Hand");
    expect(html).not.toContain("Contributions (YTD)");
    expect(html).not.toContain("Smart Khata");
    expect(html).not.toContain("Pending Two-Person Verification");
    expect(html).not.toContain("Fund Balances");

    // Pastoral readiness & ministry metrics MUST be present
    expect(html).toContain("Sunday Service Attendance");
    expect(html).toContain("Pastoral Care Risk Radar");
    expect(html).toContain("Next Service Readiness");
    expect(html).toContain("Active Bible Studies");

    // Sunday Order of Service preview panel
    expect(html).toContain("Upcoming Sunday Order of Service");
    expect(html).toContain("Worship Setlist");
    expect(html).toContain("Preaching Outline");
  });

  test("renders financial dashboard cards for TREASURER", () => {
    const html = renderToString(
      <ChurchDashboardView role="TREASURER" />
    );

    // Financial tools present
    expect(html).toContain("Cash on Hand");
    expect(html).toContain("Contributions (YTD)");
    expect(html).toContain("Total Fund Reserves");
  });
});
