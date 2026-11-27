import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { UnifiedTransactionDrawer } from "../components/unified-transaction-drawer";

describe("Unified Transaction Entry Drawer - Categories & Fund Separation", () => {
  test("renders segmented modes: Income, Expense, Transfer", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} />
    );

    expect(html).toContain("Income (Receipt)");
    expect(html).toContain("Expense (Payment)");
    expect(html).toContain("Transfer");
    expect(html).toContain("Transaction Entry");
  });

  test("renders smart defaults: pre-filled date and current branch", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} />
    );

    expect(html).toContain("Kathmandu Central Hall");
    expect(html).toContain("2026-11-21");
  });

  test("Income mode renders separate Income Category and Credit to Fund selectors", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} initialMode="INCOME" />
    );

    expect(html).toContain("Income Category");
    expect(html).toContain("Credit to Fund");
    expect(html).toContain("Sunday Service Offering");
    expect(html).toContain("General Operating Fund");
    expect(html).toContain("+ Add Custom Category...");
  });

  test("Expense mode renders separate Expense Category and Debit from Fund selectors", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} initialMode="EXPENSE" />
    );

    expect(html).toContain("Expense Category");
    expect(html).toContain("Debit from Fund");
    expect(html).toContain("Facilities &amp; Rent");
    expect(html).toContain("General Operating Fund");
    expect(html).toContain("+ Add Custom Category...");
  });

  test("renders split transaction toggle button", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} />
    );

    expect(html).toContain("Add Split Allocation");
  });

  test("renders progressive disclosure link for double-entry journal preview", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer isOpen={true} onClose={() => {}} />
    );

    expect(html).toContain("Advanced: View Journal");
  });

  test("warns when expense exceeds approval threshold", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer
        isOpen={true}
        onClose={() => {}}
        initialMode="EXPENSE"
        initialAmount={15000}
      />
    );

    expect(html).toContain("Approval Required");
    expect(html).toContain("Approval Inbox");
  });

  test("renders duplicate transaction warning when duplicate condition met", () => {
    const html = renderToString(
      <UnifiedTransactionDrawer
        isOpen={true}
        onClose={() => {}}
        initialDonor="John Ram"
        initialAmount={1000}
      />
    );

    expect(html).toContain("Possible duplicate transaction");
  });

  test("dynamically checks existingTransactions list and requires confirmation to override", () => {
    const existing = [
      { donor: "Ramesh Adhikari", amount: 2500, date: "2026-11-21" },
    ];
    const html = renderToString(
      <UnifiedTransactionDrawer
        isOpen={true}
        onClose={() => {}}
        existingTransactions={existing}
        initialDonor="Ramesh Adhikari"
        initialAmount={2500}
      />
    );
    expect(html).toContain("Possible duplicate transaction");
    expect(html).toContain("Confirm &amp; Proceed anyway");
  });
});
