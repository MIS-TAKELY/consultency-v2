import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import SmartKhataFinancePage from "../app/finance/page";
import ChurchDashboard from "../app/page";
import { ChurchDashboardView } from "../components/church-dashboard-view";
import { mockTransactions } from "../lib/mock-finance-data";
import { mockMembers } from "../lib/mock-members-data";
import RecordOfferingPage from "../app/finance/offerings/new/page";
import RecordExpensePage from "../app/finance/expenses/new/page";
import FinancialReportsPage from "../app/finance/reports/page";
import { TwoPersonVerifierModal } from "../components/two-person-verifier-modal";

describe("Task 4: Redesigned Operations Hub and Smart Khata Finance", () => {
  describe("SmartKhataFinancePage (/finance)", () => {
    test("renders header bar with title and clean action buttons", () => {
      const html = renderToString(<SmartKhataFinancePage />);
      expect(html).toContain("Smart Khata: Fund Accounting");
      expect(html).toContain("Record Offering");
      expect(html).toContain("Record Expense");
      expect(html).toContain("Financial Statements");
    });

    test("renders top 4 KPI stat cards with tabular figures", () => {
      const html = renderToString(<SmartKhataFinancePage />);
      expect(html).toContain("Total Fund Reserves");
      expect(html).toContain("General Operating");
      expect(html).toContain("Building Project");
      expect(html).toContain("Missions &amp; Outreach");
      expect(html).toContain("tabular-nums");
    });

    test("renders main card with fund filter tabs and transactions table", () => {
      const html = renderToString(<SmartKhataFinancePage />);
      expect(html).toContain("All Funds");
      expect(html).toContain("Search category, memo, or witness");
      expect(html).toContain("Date (BS / AD)");
      expect(html).toContain("Fund Allocation");
      expect(html).toContain("Witness &amp; Verifier");
      expect(html).toContain("Amount (NPR)");
      // No raw emoji characters in the table headers or icons
      expect(html).not.toContain("🟢");
      expect(html).not.toContain("🔴");
      expect(html).not.toContain("📊");
    });
  });

  describe("ChurchDashboard (/)", () => {
    test("renders Church Operations Hub title and quick actions", () => {
      const html = renderToString(<ChurchDashboard />);
      expect(html).toContain("Church Operations Hub");
      expect(html).toContain("Kathmandu Central Hall");
      expect(html).toContain("Record Offering");
      expect(html).toContain("Record Expense");
      expect(html).toContain("Monthly Pack");
    });

    test("renders top 3 KPI cards: Total Reserves, Active Members, Last Sunday Attendance", () => {
      const html = renderToString(
        <ChurchDashboardView
          initialTransactions={mockTransactions}
          initialMembers={mockMembers}
        />
      );
      expect(html).toContain("Total Fund Reserves");
      expect(html).toContain("Active Members");
      expect(html).toContain("Last Sunday Attendance");
    });

    test("renders Two-Person Verification alert card with PIN action button when pending draft exists", () => {
      const draftTx = mockTransactions.find((t) => t.status === "DRAFT_PENDING_VERIFICATION");
      const html = renderToString(
        <ChurchDashboardView
          initialTransactions={draftTx ? [draftTx] : []}
          initialMembers={[]}
        />
      );
      expect(html).toContain("Offering Collection Awaiting 2nd Counter Verification");
      expect(html).toContain("Enter Counter 2 PIN");
    });

    test("renders Fund Allocation Breakdown progress bars and recent transactions", () => {
      const html = renderToString(<ChurchDashboard />);
      expect(html).toContain("Smart Khata: Fund Allocation Breakdown");
      expect(html).toContain("Recent Smart Khata Transactions");
      expect(html).toContain("View all");
    });
  });

  describe("TwoPersonVerifierModal", () => {
    test("renders dual-auth title, batch amount, and counter inputs", () => {
      const html = renderToString(
        <TwoPersonVerifierModal
          isOpen={true}
          onClose={() => {}}
          onVerified={() => {}}
          batchAmount={48500}
          counter1Name="Deacon Mark Gurung"
        />
      );

      expect(html).toContain("Dual-Authentication: Two-Person Offering Sign-Off");
      expect(html).toContain("48,500");
      expect(html).toContain("Deacon Mark Gurung");
      expect(html).toContain("Elder Silas Shrestha");
      expect(html).toContain("Counter 2 Secret 4-Digit PIN");
      expect(html).toContain("Confirm &amp; Post Offering");
    });
  });

  describe("Secondary Finance Forms & Reports", () => {
    test("RecordOfferingPage renders offering form and dual-witness details", () => {
      const html = renderToString(<RecordOfferingPage />);
      expect(html).toContain("Record Sunday Offering");
      expect(html).toContain("Calculated Batch Total");
      expect(html).toContain("Proceed to Two-Person Counter Sign-Off");
    });

    test("RecordExpensePage renders voucher entry and digital receipt snap button", () => {
      const html = renderToString(<RecordExpensePage />);
      expect(html).toContain("Record Expense Voucher");
      expect(html).toContain("Attach Photo Receipt / Bill Voucher");
      expect(html).toContain("Snap / Upload Bill");
      expect(html).toContain("Save &amp; Post Expense Voucher");
    });

    test("FinancialReportsPage renders financial statements and statements generator", () => {
      const html = renderToString(<FinancialReportsPage />);
      expect(html).toContain("Smart Khata: Financial Statements");
      expect(html).toContain("Statement of Financial Position (Fund Balances)");
      expect(html).toContain("Download Audit PDF");
      expect(html).toContain("Member Contribution Tax &amp; Giving Statements");
      expect(html).toContain("Batch Generate Giving Statements");
    });
  });
});
