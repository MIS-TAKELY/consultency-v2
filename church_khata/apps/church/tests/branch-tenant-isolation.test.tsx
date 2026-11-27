import { describe, expect, test, beforeEach } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { LoginForm } from "../components/login-form";
import {
  getBranchPolicy,
  updateBranchPolicy,
  resetBranchPolicies,
} from "../lib/branch-visibility-store";
import {
  resolveUserFromEmail,
  clearStoredSession,
  setStoredSession,
} from "../lib/auth-session";

describe("Branch Tenant Isolation & Domain Branding Suite", () => {
  beforeEach(() => {
    resetBranchPolicies();
  });

  describe("Dashboard Shell Domain-Aware Context & Branch Lockdown", () => {
    test("visiting Kathmandu branch domain locks shell and suppresses multi-branch switcher", () => {
      const html = renderToString(
        React.createElement(
          ChurchDashboardShell,
          {
            tenantSlug: "ktm",
            initialRole: "CHURCH_HEAD",
          },
          React.createElement("div", { "data-testid": "content" }, "Kathmandu Portal")
        )
      );

      // Verify Kathmandu branding
      expect(html).toContain("Kathmandu Central Hall");
      expect(html).toContain("KC");
      expect(html).toContain("Dedicated Branch Portal");

      // Verify multi-branch dropdown is suppressed on dedicated branch domain
      expect(html).not.toContain("All Branches (Consolidated)");
      expect(html).not.toContain('aria-label="Select active branch"');
      expect(html).toContain("Kathmandu Portal");
    });

    test("visiting Lalitpur branch domain displays local branch identity and suppresses dropdown", () => {
      const html = renderToString(
        React.createElement(
          ChurchDashboardShell,
          {
            tenantSlug: "lalitpur",
            initialRole: "BRANCH_HEAD",
          },
          React.createElement("div", { "data-testid": "content" }, "Lalitpur Portal")
        )
      );

      expect(html).toContain("Lalitpur Grace Fellowship");
      expect(html).toContain("LG");
      expect(html).toContain("Dedicated Branch Portal");
      expect(html).not.toContain("All Branches (Consolidated)");
    });

    test("visiting Head Church domain preserves network oversight switcher for Central Leadership", () => {
      const html = renderToString(
        React.createElement(
          ChurchDashboardShell,
          {
            tenantSlug: "head",
            initialRole: "CHURCH_HEAD",
            initialBranchId: "ALL",
          },
          React.createElement("div", { "data-testid": "content" }, "Head Church Portal")
        )
      );

      // Verify Head Church central identity
      expect(html).toContain("Grace Central");
      expect(html).toContain("GC");
      expect(html).toContain("Church Leadership");

      // Branch switching has been removed: no dropdown anywhere, even for CHURCH_HEAD
      expect(html).toContain("All Branches");
      expect(html).not.toContain("All Branches (Consolidated)");
      expect(html).not.toContain('aria-label="Select active branch"');
      expect(html).toContain("Head Church Portal");
    });
  });

  describe("Federated Visibility Store & Strict Financial Quarantine", () => {
    test("policies are synchronized between tenant slug 'ktm' and branch ID 'br-ktm-central'", () => {
      const policyBySlug = getBranchPolicy("ktm");
      const policyById = getBranchPolicy("br-ktm-central");

      expect(policyBySlug.branchId).toBe("br-ktm-central");
      expect(policyById.branchId).toBe("br-ktm-central");
      expect(policyBySlug.headChurch.shareFinances).toBe(false);
      expect(policyById.headChurch.shareFinances).toBe(false);

      // Update policy via slug
      updateBranchPolicy("ktm", {
        headChurch: { shareMembers: false },
      });

      // Reading via ID must reflect the update
      const updatedById = getBranchPolicy("br-ktm-central");
      expect(updatedById.headChurch.shareMembers).toBe(false);

      // Reading via slug must also reflect the update
      const updatedBySlug = getBranchPolicy("ktm");
      expect(updatedBySlug.headChurch.shareMembers).toBe(false);
    });

    test("strictly blocks branch finances from being shared with Head Church under any circumstances", () => {
      // Attempt to tamper/force shareFinances to true via branch slug
      const tamperedSlug = updateBranchPolicy("ktm", {
        shareFinances: true as any,
      });
      expect(tamperedSlug.headChurch.shareFinances).toBe(false);

      // Attempt to tamper via branch ID
      const tamperedId = updateBranchPolicy("br-lalitpur", {
        headChurch: { shareFinances: true as any },
      });
      expect(tamperedId.headChurch.shareFinances).toBe(false);

      // Reading back verifies persistent lockdown
      const verified = getBranchPolicy("ktm");
      expect(verified.headChurch.shareFinances).toBe(false);
    });
  });

  describe("LoginForm Dynamic Branch Adaptation", () => {
    test("LoginForm adapts to Kathmandu subdomain with dedicated branding and demo credentials", () => {
      const html = renderToString(
        React.createElement(LoginForm as any, {
          initialHostname: "ktm.localhost:3002",
        })
      );

      // Title & badge
      expect(html).toContain("Sign in to Kathmandu Central Hall");
      expect(html).toContain("KC");
      expect(html).toContain("Subdomain:");
      expect(html).toContain("ktm");

      // Kathmandu demo credentials
      expect(html).toContain("pastor@ktm.org.np");
      expect(html).toContain("treasurer@ktm.org.np");
      expect(html).toContain("Kathmandu Central Hall");
    });

    test("LoginForm adapts to Lalitpur subdomain with dedicated branding and demo credentials", () => {
      const html = renderToString(
        React.createElement(LoginForm as any, {
          initialHostname: "lalitpur.localhost:3002",
        })
      );

      expect(html).toContain("Sign in to Lalitpur Grace Fellowship");
      expect(html).toContain("LG");
      expect(html).toContain("lalitpur");
      expect(html).toContain("pastor@lalitpur.org.np");
      expect(html).toContain("treasurer@lalitpur.org.np");
    });

    test("LoginForm adapts to Pokhara subdomain with dedicated branding and demo credentials", () => {
      const html = renderToString(
        React.createElement(LoginForm as any, {
          initialHostname: "pokhara.localhost:3002",
        })
      );

      expect(html).toContain("Sign in to Pokhara Lakeside Branch");
      expect(html).toContain("PL");
      expect(html).toContain("pokhara");
      expect(html).toContain("pastor@pokhara.org.np");
      expect(html).toContain("treasurer@pokhara.org.np");
    });

    test("LoginForm adapts to Head Church domain with Central Leadership branding", () => {
      const html = renderToString(
        React.createElement(LoginForm as any, {
          initialHostname: "head.localhost:3002",
        })
      );

      expect(html).toContain("Sign in to Central Church Leadership");
      expect(html).toContain("GC");
      expect(html).toContain("head");
      expect(html).toContain("head@grace.org.np");
      expect(html).toContain("Central Leadership");
    });

    test("branch treasurer credentials strictly resolve to their respective branch ID and never leak to Kathmandu", () => {
      const lalitpurTreas = resolveUserFromEmail("treasurer@lalitpur.org.np");
      expect(lalitpurTreas.role).toBe("TREASURER");
      expect(lalitpurTreas.assignedBranchId).toBe("br-lalitpur");
      expect(lalitpurTreas.assignedBranchName).toBe("Lalitpur Grace Fellowship");

      const pokharaTreas = resolveUserFromEmail("treasurer@pokhara.org.np");
      expect(pokharaTreas.role).toBe("TREASURER");
      expect(pokharaTreas.assignedBranchId).toBe("br-pokhara");
      expect(pokharaTreas.assignedBranchName).toBe("Pokhara Lakeside Branch");

      const ktmTreas = resolveUserFromEmail("treasurer@ktm.org.np");
      expect(ktmTreas.role).toBe("TREASURER");
      expect(ktmTreas.assignedBranchId).toBe("br-ktm-central");
    });

    test("clearStoredSession purges all tenant and session tokens", () => {
      // Mock document cookie
      const cookies: Record<string, string> = {};
      globalThis.document = {
        get cookie(): string {
          return Object.entries(cookies)
            .map(([k, v]) => `${k}=${v}`)
            .join("; ");
        },
        set cookie(val: string) {
          const [keyVal] = val.split(";");
          const [k, v] = keyVal.split("=");
          if (val.includes("Thu, 01 Jan 1970")) {
            delete cookies[k.trim()];
          } else {
            cookies[k.trim()] = v ? v.trim() : "";
          }
        },
      } as any;

      cookies["better-auth.session_tenant"] = "ktm";
      cookies["better-auth.session_token"] = "token-123";

      clearStoredSession();

      expect(cookies["better-auth.session_tenant"]).toBeUndefined();
      expect(cookies["better-auth.session_token"]).toBeUndefined();
    });
  });
});
