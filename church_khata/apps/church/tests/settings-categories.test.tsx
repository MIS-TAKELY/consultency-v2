import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { navLinks } from "../components/church-sidebar";
import ChurchSettingsPage from "../app/settings/page";
import { BranchProvider } from "../lib/branch-context";

describe("Task 2: Church Settings & Category Management", () => {
  test("church-sidebar includes Settings in navLinks with /settings path", () => {
    const settingsLink = navLinks.find((l) => l.href === "/settings");
    expect(settingsLink).toBeDefined();
    expect(settingsLink?.label).toBe("Settings");
  });

  test("renders Church Settings Page with financial category tabs", () => {
    const html = renderToString(<ChurchSettingsPage />);
    expect(html).toContain("Finance &amp; Category Settings");
    expect(html).toContain("Income Categories");
    expect(html).toContain("Expense Categories");
    expect(html).toContain("Add Category");
    expect(html).toContain("Reset to Defaults");
  });

  test("renders presets and optional fields (default fund and description)", () => {
    const incomeHtml = renderToString(<ChurchSettingsPage initialTab="INCOME" />);
    expect(incomeHtml).toContain("Sunday Service Offering");
    expect(incomeHtml).toContain("Tithes &amp; Regular Giving");
    expect(incomeHtml).toContain("General Operating Fund");

    const expenseHtml = renderToString(<ChurchSettingsPage initialTab="EXPENSE" />);
    expect(expenseHtml).toContain("Facilities &amp; Rent");
    expect(expenseHtml).toContain("Utilities &amp; Electricity");
  });

  test("renders BRANCHES tab with छोरी मण्डली hierarchy management for CHURCH_HEAD", () => {
    const branchesHtml = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <ChurchSettingsPage initialTab="BRANCHES" />
      </BranchProvider>
    );
    expect(branchesHtml).toContain("मण्डली व्यवस्थापन");
    expect(branchesHtml).toContain("छोरी मण्डली");
    expect(branchesHtml).toContain("Add New Branch or छोरी मण्डली");

    const branchHeadHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-lalitpur" assignedBranchId="br-lalitpur">
        <ChurchSettingsPage initialTab="BRANCHES" />
      </BranchProvider>
    );
    expect(branchHeadHtml).toContain("restricted to Head Church leadership (CHURCH_HEAD)");
  });
});
