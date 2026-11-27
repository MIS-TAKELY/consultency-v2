import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChartOfAccountsView } from "../components/chart-of-accounts-view";
import { MOCK_CHART_ACCOUNTS } from "../lib/api-client";

describe("Chart of accounts page", () => {
  test("groups accounts into the five statement classes", () => {
    const html = renderToString(
      <ChartOfAccountsView initialAccounts={MOCK_CHART_ACCOUNTS} />,
    );

    expect(html).toContain("Chart of Accounts");
    expect(html).toContain("Assets");
    expect(html).toContain("Liabilities");
    expect(html).toContain("Equity &amp; Net Assets");
    expect(html).toContain("Income");
    expect(html).toContain("Expenses");

    expect(html).toContain("Cash in Hand");
    expect(html).toContain("Bank / Church Loan");
    expect(html).toContain("LIA-LOAN");
    expect(html).toContain("Pastor &amp; Staff Salary");
    expect(html).toContain("Add account");
  });

  test("explains what to do when a church has no accounts yet", () => {
    const html = renderToString(<ChartOfAccountsView />);
    expect(html).toContain("No accounts yet");
    expect(html).toContain("set the opening balances");
  });
});
