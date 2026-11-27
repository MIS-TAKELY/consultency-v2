import React from "react";
import { describe, it, expect, beforeEach } from "bun:test";
import { renderToString } from "react-dom/server";
import RegisterBranchPage from "../app/register-branch/page";
import UmbrellaDirectoryPage from "../app/umbrella/page";
import ChurchSettingsPage from "../app/settings/page";
import { AddMemberDialog } from "../components/members/add-member-dialog";
import { BranchProvider } from "../lib/branch-context";
import { resetBranchPolicies } from "../lib/branch-visibility-store";

const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe("Milestone 3: Umbrella Frontend Suite (church app)", () => {
  beforeEach(() => {
    resetBranchPolicies();
  });

  describe("RegisterBranchPage (/register-branch)", () => {
    it("renders independent sub-branch registration form and autonomy guarantee", () => {
      const html = renderToString(<RegisterBranchPage />);

      // Title & Architecture
      expect(html).toContain("Independent Sub-Branch Registration");
      expect(html).toContain("Autonomous Tenant Architecture");
      expect(html).toContain("Sub-branches work independently without requiring a main branch or head church");

      // Required Inputs
      expect(html).toContain("Branch Name");
      expect(html).toContain("Branch Location / City");
      expect(html).toContain("Parent Head Church ID");
      expect(html).toContain("Register Independent Branch");

      // Privacy default notice
      expect(html).toContain("Default visibility: Hidden from umbrella directory");

      // Zero emojis
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("UmbrellaDirectoryPage (/umbrella)", () => {
    it("renders directory page, empty state, and action link to register sub-branch", () => {
      const html = renderToString(<UmbrellaDirectoryPage />);

      // Title and Network Banner
      expect(html).toContain("Umbrella Network Directory");
      expect(html).toContain("Network Umbrella Group");

      // Register Sub-Branch Action
      expect(html).toContain("Register Sub-Branch");
      expect(html).toContain("/register-branch");

      // Graceful Empty State (AC 3)
      expect(html).toContain("No directory entries found");
      expect(html).toContain("Umbrella branches or members must explicitly opt-in to appear in this shared directory");

      // Zero emojis
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("ChurchSettingsPage SHARING Tab Umbrella Controls", () => {
    it("renders umbrella directory opt-in toggle and granular field checkboxes defaulting to hidden", () => {
      const html = renderToString(
        <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central" assignedBranchId="br-ktm-central">
          <ChurchSettingsPage initialTab="SHARING" />
        </BranchProvider>
      );

      // Section header
      expect(html).toContain("Umbrella Network Directory Opt-In");
      expect(html).toContain("Hidden (Default)");

      // Granular Checkboxes
      expect(html).toContain("Directory Visible Fields (Granular Selection)");
      expect(html).toContain("City / Region");
      expect(html).toContain("Physical Address");
      expect(html).toContain("Phone Number");
      expect(html).toContain("Public Email");
      expect(html).toContain("Member Headcount");

      // Zero emojis
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("AddMemberDialog Sacramental & Umbrella Privacy Controls", () => {
    it("renders umbrella directory appearance toggle defaulting to hidden", () => {
      const html = renderToString(
        <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central" assignedBranchId="br-ktm-central">
          <AddMemberDialog isOpen={true} onClose={() => {}} initialTab="sacraments" />
        </BranchProvider>
      );

      expect(html).toContain("Baptism Milestone");
      expect(html).toContain("Umbrella Directory Appearance");
      expect(html).toContain("Include congregant in the shared umbrella network directory (default: hidden)");

      // Zero emojis
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });
});
