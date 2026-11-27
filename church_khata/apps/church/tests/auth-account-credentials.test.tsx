import React from "react";
import { describe, it, expect, beforeEach } from "bun:test";
import { renderToString } from "react-dom/server";
import { LoginForm } from "../components/login-form";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { ChurchSidebar } from "../components/church-sidebar";
import {
  resolveUserFromEmail,
  isAccountAuthorizedForTenant,
  isKnownAccountForMockFallback,
  DEDICATED_ACCOUNTS,
  setStoredSession,
  clearStoredSession,
} from "../lib/auth-session";
import { BranchProvider } from "../lib/branch-context";

describe("Credential-Based Authentication & Role Isolation Suite", () => {
  beforeEach(() => {
    clearStoredSession();
  });

  it("defines dedicated credential mappings for all leadership and branch pastor roles", () => {
    // 1. Head Church Pastor
    const head = resolveUserFromEmail("head@grace.org.np");
    expect(head.role).toBe("CHURCH_HEAD");
    expect(head.assignedBranchId).toBe("ALL");

    // 2. Kathmandu Branch Pastor
    const ktm = resolveUserFromEmail("ktm.pastor@grace.org.np");
    expect(ktm.role).toBe("BRANCH_HEAD");
    expect(ktm.assignedBranchId).toBe("br-ktm-central");

    // 3. Lalitpur Branch Pastor
    const lalitpur = resolveUserFromEmail("lalitpur.pastor@grace.org.np");
    expect(lalitpur.role).toBe("BRANCH_HEAD");
    expect(lalitpur.assignedBranchId).toBe("br-lalitpur");

    // 4. Pokhara Branch Pastor
    const pokhara = resolveUserFromEmail("pokhara.pastor@grace.org.np");
    expect(pokhara.role).toBe("BRANCH_HEAD");
    expect(pokhara.assignedBranchId).toBe("br-pokhara");

    // 5. Church Treasurer
    const treasurer = resolveUserFromEmail("treasurer@grace.org.np");
    expect(treasurer.role).toBe("TREASURER");
    expect(treasurer.assignedBranchId).toBe("br-ktm-central");
  });

  it("renders dedicated login buttons for each distinct account on the login screen", () => {
    const html = renderToString(<LoginForm />);

    // Head Church
    expect(html).toContain("head@grace.org.np");
    expect(html).toContain("Senior Pastor (Head Church)");

    // Kathmandu Branch
    expect(html).toContain("ktm.pastor@grace.org.np");
    expect(html).toContain("Kathmandu Branch Pastor");

    // Lalitpur Branch
    expect(html).toContain("lalitpur.pastor@grace.org.np");
    expect(html).toContain("Lalitpur Branch Pastor");

    // Pokhara Branch
    expect(html).toContain("pokhara.pastor@grace.org.np");
    expect(html).toContain("Pokhara Branch Pastor");

    // Treasurer
    expect(html).toContain("treasurer@grace.org.np");
    expect(html).toContain("Demo Treasurer");
  });

  it("eliminates in-app role-switching buttons from ChurchDashboardShell", () => {
    const html = renderToString(
      <ChurchDashboardShell initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <div>Dashboard Area</div>
      </ChurchDashboardShell>
    );

    // Verifies static role badge is rendered
    expect(html).toContain("user-role-badge");
    expect(html).toContain("Branch Head");

    // Verifies NO interactive role switcher button exists
    expect(html).not.toContain("Click to toggle oversight role");
    expect(html).not.toContain("Church Head (Network)");
  });

  it("renders static identity footer in ChurchSidebar without role switching controls", () => {
    const html = renderToString(
      <ChurchSidebar currentRole="BRANCH_HEAD" />
    );

    expect(html).toContain("Branch Pastor");
    expect(html).toContain("Sign Out");
    expect(html).not.toContain("Role Adaptive View Switcher");
    expect(html).not.toContain("Click to toggle");
  });

  it("binds Kathmandu Branch Pastor to branchhead@sachin.org.np when tenant is sachin", () => {
    const sachinBranchHead = resolveUserFromEmail("branchhead@sachin.org.np");
    expect(sachinBranchHead.role).toBe("BRANCH_HEAD");
    expect(sachinBranchHead.assignedBranchId).toBe("br-ktm-central");

    const html = renderToString(<LoginForm initialHostname="sachin.localhost" />);
    expect(html).toContain("branchhead@sachin.org.np");
    expect(html).toContain("Kathmandu Branch Pastor");
  });

  it("renders dedicated branch name in sidebar footer for different branch pastors", () => {
    const branch = (id: string, name: string, city: string) => ({
      id,
      name,
      code: "MAIN-01",
      city,
      address: "",
      phone: "",
      email: "",
      isMainBranch: false,
      isActive: true,
      parentBranchId: null,
      parentBranchName: null,
      childrenCount: 0,
    });

    // Lalitpur Branch Pastor
    const lalitpurHtml = renderToString(
      <BranchProvider
        initialRole="BRANCH_HEAD"
        assignedBranchId="br-lalitpur"
        initialBranches={[branch("br-lalitpur", "Lalitpur Grace Fellowship", "Lalitpur")]}
      >
        <ChurchSidebar currentRole="BRANCH_HEAD" />
      </BranchProvider>
    );
    expect(lalitpurHtml).toContain("Lalitpur Grace Fellowship");

    // Pokhara Branch Pastor
    const pokharaHtml = renderToString(
      <BranchProvider
        initialRole="BRANCH_HEAD"
        assignedBranchId="br-pokhara"
        initialBranches={[branch("br-pokhara", "Pokhara Lakeside Branch", "Pokhara")]}
      >
        <ChurchSidebar currentRole="BRANCH_HEAD" />
      </BranchProvider>
    );
    expect(pokharaHtml).toContain("Pokhara Lakeside Branch");
  });

  it("enforces strict cross-tenant authorization boundaries for church accounts", () => {
    // Dedicated church/branch accounts cannot cross into other churches
    expect(isAccountAuthorizedForTenant("pastor@pokhara.org.np", "lalitpur")).toBe(false);
    expect(isAccountAuthorizedForTenant("pastor@ktm.org.np", "pokhara")).toBe(false);
    expect(isAccountAuthorizedForTenant("pastor@lalitpur.org.np", "head")).toBe(false);
    expect(isAccountAuthorizedForTenant("pastor@sachin.org.np", "ktm")).toBe(false);
    expect(isAccountAuthorizedForTenant("pastor@sachin.org.np", "grace")).toBe(false);
    expect(isAccountAuthorizedForTenant("ktm.pastor@grace.org.np", "sachin")).toBe(false);
    expect(isAccountAuthorizedForTenant("head@grace.org.np", "sachin")).toBe(false);
    expect(isAccountAuthorizedForTenant("pastor@ktm.org.np", "bethel")).toBe(false);

    // Legitimate same-tenant and Central Network Head oversight are allowed
    expect(isAccountAuthorizedForTenant("pastor@pokhara.org.np", "pokhara")).toBe(true);
    expect(isAccountAuthorizedForTenant("pastor@sachin.org.np", "sachin")).toBe(true);
    expect(isAccountAuthorizedForTenant("head@grace.org.np", "head")).toBe(true);
    expect(isAccountAuthorizedForTenant("head@grace.org.np", "ktm")).toBe(true);

    // Custom/dynamic church emails (e.g. Gmail) pass to backend DB check, but are blocked from mock fallback
    expect(isAccountAuthorizedForTenant("john.pastor@gmail.com", "bethel")).toBe(true);
    expect(isKnownAccountForMockFallback("john.pastor@gmail.com", "bethel")).toBe(false);
    expect(isKnownAccountForMockFallback("pastor@pokhara.org.np", "lalitpur")).toBe(false);
    expect(isKnownAccountForMockFallback("pastor@pokhara.org.np", "pokhara")).toBe(true);
  });
});
