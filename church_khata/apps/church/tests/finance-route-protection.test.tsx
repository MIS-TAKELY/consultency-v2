import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { FinanceRouteGuard } from "../components/finance-route-guard";

describe("Task 2: Layout Route Protection for Financial Pages", () => {
  test("renders Access Denied banner and blocks children when role is BRANCH_HEAD", () => {
    const html = renderToString(
      <FinanceRouteGuard userRole="BRANCH_HEAD">
        <div data-testid="secret-financial-data">Confidential Bank Ledgers</div>
      </FinanceRouteGuard>
    );

    // Children must not be rendered
    expect(html).not.toContain("Confidential Bank Ledgers");

    // Clear access denied alert
    expect(html).toContain("Access Denied");
    expect(html).toContain("Financial modules are restricted to Church Treasury and Leadership");
    expect(html).toContain("Return to Ministry Desk");
  });

  test("renders children normally when role is TREASURER or CHURCH_HEAD", () => {
    const treasurerHtml = renderToString(
      <FinanceRouteGuard userRole="TREASURER">
        <div data-testid="secret-financial-data">Confidential Bank Ledgers</div>
      </FinanceRouteGuard>
    );
    expect(treasurerHtml).toContain("Confidential Bank Ledgers");
    expect(treasurerHtml).not.toContain("Access Denied");

    const churchHeadHtml = renderToString(
      <FinanceRouteGuard userRole="CHURCH_HEAD">
        <div data-testid="secret-financial-data">Confidential Bank Ledgers</div>
      </FinanceRouteGuard>
    );
    expect(churchHeadHtml).toContain("Confidential Bank Ledgers");
    expect(churchHeadHtml).not.toContain("Access Denied");
  });
});

