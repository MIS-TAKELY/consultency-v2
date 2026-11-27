import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { LoginForm } from "../components/login-form";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { ChurchSidebar } from "../components/church-sidebar";
import {
  isMemberInActiveBranch,
  getBranchMembers,
} from "../lib/mock-members-data";

describe("Logout, Forgot Password & Branch Resolution Suite", () => {
  describe("Forgot Password Flow in LoginForm", () => {
    test("renders Forgot password? action on the login screen", () => {
      const html = renderToString(
        <LoginForm initialHostname="sachin.localhost:3002" />
      );
      expect(html).toContain("Forgot password?");
      expect(html).toContain("Sign in to Sachin Community Church");
    });

    test("contains zero emojis across forgot password elements", () => {
      const html = renderToString(
        <LoginForm initialHostname="sachin.localhost:3002" />
      );
      const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
      expect(emojiRegex.test(html)).toBe(false);
    });
  });

  describe("Log Out Feature in Shell and Sidebar", () => {
    test("ChurchDashboardShell renders accessible Log out button in desktop header", () => {
      const html = renderToString(
        <ChurchDashboardShell>
          <div data-testid="content">Dashboard Content</div>
        </ChurchDashboardShell>
      );
      expect(html).toContain("Log out");
      expect(html).toContain('aria-label="Log out"');
    });

    test("ChurchSidebar renders accessible Sign Out button in sidebar footer", () => {
      const html = renderToString(
        <ChurchSidebar currentRole="CHURCH_HEAD" />
      );
      expect(html).toContain("Sign Out");
      expect(html).toContain('aria-label="Sign out"');
    });
  });

  describe("Live Tenant Database Member Branch Matching", () => {
    test("resolves live database branch UUID to central branch", () => {
      const dbBranchUuid = "bb2bcaa9-6e1c-46df-8b1e-136d54b3c7f7";
      // In himalayan-church, the primary branch UUID matches active central branch
      expect(isMemberInActiveBranch(dbBranchUuid, "br-ktm-central", "CHURCH_HEAD")).toBe(true);
      expect(isMemberInActiveBranch(dbBranchUuid, "br-ktm-central", "BRANCH_HEAD")).toBe(true);
    });

    test("strictly excludes satellite branches when activeBranchId is central", () => {
      expect(isMemberInActiveBranch("br-lalitpur", "br-ktm-central", "BRANCH_HEAD")).toBe(false);
      expect(isMemberInActiveBranch("br-pokhara", "br-ktm-central", "BRANCH_HEAD")).toBe(false);
      expect(isMemberInActiveBranch("br-bhaktapur", "br-ktm-central", "BRANCH_HEAD")).toBe(false);
    });

    test("matches satellite branch when that specific branch is selected", () => {
      expect(isMemberInActiveBranch("br-lalitpur", "br-lalitpur", "BRANCH_HEAD")).toBe(true);
      expect(isMemberInActiveBranch("br-pokhara", "br-pok-lake", "BRANCH_HEAD")).toBe(false);
      expect(isMemberInActiveBranch("br-pok-lake", "br-pok-lake", "BRANCH_HEAD")).toBe(true);
    });

    test("matches all members when CHURCH_HEAD selects ALL", () => {
      const dbBranchUuid = "bb2bcaa9-6e1c-46df-8b1e-136d54b3c7f7";
      expect(isMemberInActiveBranch(dbBranchUuid, "ALL", "CHURCH_HEAD")).toBe(true);
      expect(isMemberInActiveBranch("br-lalitpur", "ALL", "CHURCH_HEAD")).toBe(true);
      expect(isMemberInActiveBranch("br-ktm-central", "ALL", "CHURCH_HEAD")).toBe(true);
    });
  });
});

