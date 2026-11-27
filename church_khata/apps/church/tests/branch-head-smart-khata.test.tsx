import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { FinanceRouteGuard } from "../components/finance-route-guard";
import { BranchProvider } from "../lib/branch-context";
import SmartKhataFinancePage from "../app/finance/page";

describe("Branch Head branch-scoped Smart Khata", () => {
  test("guard admits BRANCH_HEAD only on routes that opt in with allowBranchHead", () => {
    const allowed = renderToString(
      <FinanceRouteGuard userRole="BRANCH_HEAD" allowBranchHead>
        <div>Branch Cash Book</div>
      </FinanceRouteGuard>
    );
    expect(allowed).toContain("Branch Cash Book");
    expect(allowed).not.toContain("Access Denied");

    // Consolidated modules (reports, monthly pack) keep the strict default
    const blocked = renderToString(
      <FinanceRouteGuard userRole="BRANCH_HEAD">
        <div>Consolidated Statements</div>
      </FinanceRouteGuard>
    );
    expect(blocked).not.toContain("Consolidated Statements");
    expect(blocked).toContain("Access Denied");
  });

  test("finance page renders branch cash book without church-wide reports for BRANCH_HEAD", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" assignedBranchId="br-lalitpur">
        <SmartKhataFinancePage />
      </BranchProvider>
    );
    expect(html).toContain("Smart Khata: Branch Cash Book");
    expect(html).toContain("Branch Net Position");
    expect(html).toContain("Record Offering");
    expect(html).toContain("Record Expense");
    expect(html).not.toContain("Financial Statements");
    expect(html).not.toContain("Total Fund Reserves");
  });

  test("finance page keeps full fund accounting view for CHURCH_HEAD and TREASURER", () => {
    for (const role of ["CHURCH_HEAD", "TREASURER"] as const) {
      const html = renderToString(
        <BranchProvider initialRole={role} initialBranchId="ALL" assignedBranchId="br-ktm-central">
          <SmartKhataFinancePage />
        </BranchProvider>
      );
      expect(html).toContain("Smart Khata: Fund Accounting");
      expect(html).toContain("Financial Statements");
      expect(html).toContain("Total Fund Reserves");
    }
  });
});
