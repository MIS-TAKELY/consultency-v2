import React from "react";
import { describe, it, expect, beforeEach } from "bun:test";
import { renderToString } from "react-dom/server";
import ChurchSettingsPage from "../app/settings/page";
import { BranchProvider } from "../lib/branch-context";
import {
  getBranchPolicy,
  updateBranchPolicy,
  resetBranchPolicies,
  getDefaultBranchPolicy,
} from "../lib/branch-visibility-store";

describe("Branch Visibility Controls & Privacy Settings Suite", () => {
  beforeEach(() => {
    resetBranchPolicies();
  });

  it("initializes default branch visibility policy with the member directory shared and sensitive data hidden/locked", () => {
    const policy = getBranchPolicy("br-ktm-central");

    expect(policy.branchId).toBe("br-ktm-central");
    expect(policy.headChurch.shareMembers).toBe(true);
    expect(policy.headChurch.shareAttendance).toBe(false);
    expect(policy.headChurch.shareEvents).toBe(false);
    expect(policy.headChurch.shareCareNotes).toBe(false); // Confidential by default
    expect(policy.headChurch.shareFinances).toBe(false); // Strictly locked
    expect(policy.sisterBranches.allowCrossVisibility).toBe(false); // Strict silo
    expect(policy.umbrellaVisibility).toBe(false); // Default hidden
  });

  it("allows branch pastor to toggle sharing settings while keeping finances locked", () => {
    // 1. Branch pastor enables member sharing
    const updated = updateBranchPolicy("br-ktm-central", {
      shareMembers: true,
      shareAttendance: true,
    });

    expect(updated.headChurch.shareMembers).toBe(true);
    expect(updated.headChurch.shareAttendance).toBe(true);

    // 2. Attempting to force shareFinances to true must be rejected
    const tamperAttempt = updateBranchPolicy("br-ktm-central", {
      headChurch: {
        shareFinances: true as any,
      },
    });

    expect(tamperAttempt.headChurch.shareFinances).toBe(false);
  });

  it("renders Data Sharing & Privacy settings panel in Settings Page", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central" assignedBranchId="br-ktm-central">
        <ChurchSettingsPage initialTab="SHARING" />
      </BranchProvider>
    );

    // Tab & Header
    expect(html).toContain("Data Sharing &amp; Privacy");
    expect(html).toContain("Branch Data Sharing &amp; Privacy Policy");
    expect(html).toContain("Kathmandu Central Hall");

    // Controls
    expect(html).toContain("Member Directory &amp; Households");
    expect(html).toContain("Attendance Metrics &amp; Services");
    expect(html).toContain("Pastoral Counseling &amp; Care Records");

    // Finance Quarantine Notice
    expect(html).toContain("Branch Finances &amp; Double-Entry Cash Books");
    expect(html).toContain("Strictly Quarantined");
    expect(html).toContain("Branch Finances are strictly quarantined to local administration and cannot be accessed by Head Church");
    expect(html).toContain("Permanently Locked");

    // Sister Branch Isolation
    expect(html).toContain("Sister Branch Isolation");
    expect(html).toContain("Isolated (Default)");
  });
});
