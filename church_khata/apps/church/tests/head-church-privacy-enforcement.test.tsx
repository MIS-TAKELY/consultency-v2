import React from "react";
import { describe, it, expect, beforeEach } from "bun:test";
import { renderToString } from "react-dom/server";
import { BranchProvider } from "../lib/branch-context";
import MembersPage from "../app/members/page";
import PastoralCarePage from "../app/pastoral-care/page";
import AttendancePage from "../app/attendance/page";
import ChurchSettingsPage from "../app/settings/page";
import { FinanceRouteGuard } from "../components/finance-route-guard";
import {
  getBranchPolicy,
  updateBranchPolicy,
  resetBranchPolicies,
} from "../lib/branch-visibility-store";

describe("Head Church Oversight & Branch Privacy Enforcement Suite", () => {
  beforeEach(() => {
    resetBranchPolicies();
  });

  it("allows Head Church to view branch member directory when branch has sharing enabled", () => {
    updateBranchPolicy("br-ktm-central", {
      shareMembers: true,
    });
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <MembersPage />
      </BranchProvider>
    );

    // Kathmandu members should be visible
    expect(html).toContain("Silas");
    expect(html).toContain("Church Member Directory");
    expect(html).not.toContain("Member Directory Restricted");
  });

  it("blocks Head Church and displays privacy notice when branch disables member sharing", () => {
    // Kathmandu branch turns off member sharing
    updateBranchPolicy("br-ktm-central", {
      shareMembers: false,
    });

    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <MembersPage />
      </BranchProvider>
    );

    // Must show branch-restricted notice
    expect(html).toContain("Member Directory Restricted");
    expect(html).toContain("Kathmandu Central Hall has set its member directory to private");
    expect(html).toContain("Local branch administration has configured privacy settings to restrict central visibility");

    // Must NOT leak member records
    expect(html).not.toContain("Total Congregants");
    expect(html).not.toContain("Silas");
  });

  it("strictly blocks Head Church from viewing local branch finances under any circumstances", () => {
    // 1. When Head Church inspects a specific branch (e.g. Kathmandu Central)
    const ktmFinanceHtml = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <FinanceRouteGuard>
          <div data-testid="secret-branch-ledger">Kathmandu Cash Ledger NPR 500,000</div>
        </FinanceRouteGuard>
      </BranchProvider>
    );

    // Private branch cash books must NOT be rendered
    expect(ktmFinanceHtml).not.toContain("Kathmandu Cash Ledger NPR 500,000");

    // Strict quarantine notice must be displayed
    expect(ktmFinanceHtml).toContain("Branch Finances are Confidential");
    expect(ktmFinanceHtml).toContain(
      "Branch Finances are Confidential: Local cash books, collections, and expense vouchers are quarantined to local branch management"
    );
    expect(ktmFinanceHtml).toContain("Kathmandu Central Hall");

    // 2. When Head Church inspects Lalitpur
    const lalitpurFinanceHtml = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-lalitpur">
        <FinanceRouteGuard>
          <div data-testid="secret-branch-ledger">Lalitpur Cash Ledger NPR 250,000</div>
        </FinanceRouteGuard>
      </BranchProvider>
    );

    expect(lalitpurFinanceHtml).not.toContain("Lalitpur Cash Ledger NPR 250,000");
    expect(lalitpurFinanceHtml).toContain("Branch Finances are Confidential");
    expect(lalitpurFinanceHtml).toContain("Lalitpur Grace Fellowship");
  });

  it("hides pastoral counseling cases when branch keeps care records confidential", () => {
    // Default policy has shareCareNotes = false
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <PastoralCarePage />
      </BranchProvider>
    );

    expect(html).toContain("Pastoral Care Records Confidential");
    expect(html).toContain(
      "Pastoral counseling records are kept strictly confidential by local branch pastors"
    );
    expect(html).toContain("Kathmandu Central Hall");

    // Counseling cases must be quarantined
    expect(html).not.toContain("Elderly brother recovering from surgery");
    expect(html).not.toContain("Bereavement counseling");
  });

  it("excludes private branch members from consolidated ALL view when branch disables member sharing", () => {
    // Branches that allow sharing remain visible
    updateBranchPolicy("br-lalitpur", { shareMembers: true });
    updateBranchPolicy("br-bhaktapur", { shareMembers: true });
    // Kathmandu branch explicitly disables member sharing
    updateBranchPolicy("br-ktm-central", {
      shareMembers: false,
    });

    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <MembersPage />
      </BranchProvider>
    );

    // Kathmandu members must be excluded from the consolidated directory
    expect(html).not.toContain("Silas");
    expect(html).not.toContain("Barnabas");

    // Other branches that allow sharing (e.g. Lalitpur, Bhaktapur) remain visible
    expect(html).toContain("Timothy");
    expect(html).toContain("Esther");
  });

  it("blocks Head Church and displays privacy notice when branch disables attendance sharing", () => {
    // Lalitpur disables attendance sharing
    updateBranchPolicy("br-lalitpur", {
      shareAttendance: false,
    });

    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-lalitpur">
        <AttendancePage />
      </BranchProvider>
    );

    expect(html).toContain("Attendance Records Restricted");
    expect(html).toContain("Lalitpur Grace Fellowship has set its attendance metrics to private");
    expect(html).not.toContain("Rapid Sunday Headcount Entry");
  });

  it("renders read-only oversight view in Settings for CHURCH_HEAD with disabled controls", () => {
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="br-ktm-central">
        <ChurchSettingsPage initialTab="SHARING" />
      </BranchProvider>
    );

    expect(html).toContain("Oversight View (Read-Only)");
    expect(html).toContain("Data sharing and privacy settings are managed exclusively by local branch pastors");
    expect(html).toContain("disabled");
    // Reset defaults button must NOT be present for Head Church
    expect(html).not.toContain("Reset Privacy Defaults");
  });
});
