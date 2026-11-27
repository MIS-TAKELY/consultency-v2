import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import SuperAdminDashboard from "../app/page";
import TenantsManagementPage from "../app/tenants/page";
import TenantDetailPage from "../app/tenants/[id]/page";
import { mockTenants, mockPlatformMetrics, mockAuditLogs, mockSubscriptionPlans } from "../lib/mock-admin-data";

describe("Admin App Mock Data & State", () => {
  test("mockTenants contains realistic churches with active status and branch counts", () => {
    expect(mockTenants.length).toBeGreaterThan(0);
    expect(mockTenants[0].name).toBeDefined();
    expect(mockTenants[0].branchesCount).toBeGreaterThan(0);
    expect(["ACTIVE", "PENDING_APPROVAL", "SUSPENDED"]).toContain(mockTenants[0].status);
  });

  test("mockPlatformMetrics contains active tenants, MRR and total congregants", () => {
    expect(mockPlatformMetrics.activeTenants).toBeGreaterThan(0);
    expect(mockPlatformMetrics.totalCongregants).toBeGreaterThan(0);
    expect(mockPlatformMetrics.mrr).toBeGreaterThan(0);
  });

  test("mockAuditLogs provides security events with timestamp and actor", () => {
    expect(mockAuditLogs.length).toBeGreaterThan(0);
    expect(mockAuditLogs[0].action).toBeDefined();
    expect(mockAuditLogs[0].timestamp).toBeDefined();
  });

  test("mockSubscriptionPlans defines tier limits and pricing", () => {
    expect(mockSubscriptionPlans.length).toBeGreaterThanOrEqual(3);
    const planNames = mockSubscriptionPlans.map(p => p.name);
    expect(planNames).toContain("Starter");
    expect(planNames).toContain("Growth");
  });
});

describe("Tenant Manage entry points", () => {
  test("tenants page exposes a Manage action for every church", () => {
    const originalMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const html = renderToString(<TenantsManagementPage />);
      expect(html).toContain("Manage");
      expect(html).toContain("Onboard New Church");
      expect(html).toContain("Grace Community Fellowship Nepal");
    } finally {
      if (originalMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = originalMock;
      }
    }
  });

  test("dashboard Manage link deep-links into the tenant detail page", () => {
    const originalMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const html = renderToString(<SuperAdminDashboard />);
      expect(html).toContain(`/tenants/${mockTenants[0].id}`);
    } finally {
      if (originalMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = originalMock;
      }
    }
  });

  test("tenant detail page renders overview, users, branches, audit, and danger zone tabs", () => {
    const originalMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const html = renderToString(
        <TenantDetailPage params={{ id: mockTenants[0].id }} />
      );
      expect(html).toContain(mockTenants[0].name);
      expect(html).toContain("Overview");
      expect(html).toContain("Users");
      expect(html).toContain("Branches");
      expect(html).toContain("Audit");
      expect(html).toContain("Danger Zone");
    } finally {
      if (originalMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = originalMock;
      }
    }
  });

  test("tenant detail page initialTab='branches' renders hierarchy, filtered #branch-parent-select, quick-add trigger, and edit/toggle buttons", () => {
    const originalMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const html = renderToString(
        <TenantDetailPage params={{ id: mockTenants[0].id }} initialTab="branches" />
      );

      expect(html).toContain("Physical branches");
      expect(html).toContain("मुख्य मण्डली (Main)");
      expect(html).toContain("छोरी मण्डली of Main Sanctuary");
      expect(html).toContain("1 छोरी मण्डली");
      expect(html).toContain("+ Add Branch / छोरी मण्डली");
      expect(html).toContain('id="branch-parent-select"');
      expect(html).toContain("None (मुख्य मण्डली / Main Branch)");
      expect(html).toContain("Edit / Re-parent");
      expect(html).toContain("Deactivate");

      // Child branch (index 2: Lalitpur Outreach) must not be offered as a parent in #branch-parent-select
      const selectMatch = html.match(/<select[^>]*id="branch-parent-select"[\s\S]*?<\/select>/);
      expect(selectMatch).not.toBeNull();
      const selectHtml = selectMatch![0];
      expect(selectHtml).toContain(`value="branch-${mockTenants[0].id}-0"`);
      expect(selectHtml).toContain(`value="branch-${mockTenants[0].id}-1"`);
      expect(selectHtml).not.toContain(`value="branch-${mockTenants[0].id}-2"`);
    } finally {
      if (originalMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = originalMock;
      }
    }
  });

  test("tenant detail page handles empty id and unknown initialTab gracefully without throwing", () => {
    const originalMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const emptyIdHtml = renderToString(
        <TenantDetailPage params={{ id: "" }} initialTab="branches" />
      );
      expect(emptyIdHtml).toContain("Manage Church");
      expect(emptyIdHtml).toContain("Loading church details");

      const unknownTabHtml = renderToString(
        <TenantDetailPage params={{ id: mockTenants[1].id }} initialTab={"unknown" as any} />
      );
      expect(unknownTabHtml).toContain(mockTenants[1].name);
      expect(unknownTabHtml).toContain("Church profile");
    } finally {
      if (originalMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = originalMock;
      }
    }
  });

  test("tenant detail page enforces active parent filtering, useRef double-submit guards, role=alert errors, and edit locks", () => {
    const pagePath = path.resolve(import.meta.dir, "../app/tenants/[id]/page.tsx");
    const src = fs.readFileSync(pagePath, "utf8");

    expect(src).toContain("!b.parentBranchId && b.isActive !== false");
    expect(src).toContain("isAddingBranchRef");
    expect(src).toContain("isUpdatingBranchRef");
    expect(src).toContain("togglingBranchIdRef");
    expect(src).toContain('role="alert"');
    expect(src).toContain('id="quick-add-branch-parent-select"');
    expect(src).toContain("hasChildren || isMainLocked");
    expect(src).toContain("parentBranchId: editBranchForm.parentBranchId || null");
    expect(src).toContain("branch.isActive === false");
  });
});


