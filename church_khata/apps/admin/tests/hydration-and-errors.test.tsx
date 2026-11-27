import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import SuperAdminDashboard from "../app/page";
import TenantsManagementPage from "../app/tenants/page";
import SecurityAuditLogsPage from "../app/audit-logs/page";
import { adminApiClient } from "../lib/api-client";

function renderServerVsClientInitial(element: React.ReactElement) {
  const origEnv = process.env.NODE_ENV;
  const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
  const origWindow = globalThis.window;

  try {
    (process.env as any).NODE_ENV = "production";
    delete process.env.NEXT_PUBLIC_USE_MOCK;
    delete (globalThis as any).window;
    const ssrHtml = renderToString(element);

    (globalThis as any).window = {
      location: {
        hostname: "localhost",
        origin: "http://localhost:3001",
      },
    };
    const clientInitialHtml = renderToString(element);
    return { ssrHtml, clientInitialHtml };
  } finally {
    (process.env as any).NODE_ENV = origEnv;
    if (origMock === undefined) {
      delete process.env.NEXT_PUBLIC_USE_MOCK;
    } else {
      process.env.NEXT_PUBLIC_USE_MOCK = origMock;
    }
    if (origWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = origWindow;
    }
  }
}

describe("Admin App Hydration, JSX Entities & Mutation Error Handling", () => {
  test("SuperAdminDashboard SSR HTML matches initial client render in production mode", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <SuperAdminDashboard />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
    expect(ssrHtml).toContain("admin-dashboard-skeleton");
  });

  test("TenantsManagementPage SSR HTML matches initial client render in production mode", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <TenantsManagementPage />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
    expect(ssrHtml).toContain("animate-pulse");
  });

  test("SecurityAuditLogsPage SSR HTML matches initial client render in production mode", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <SecurityAuditLogsPage />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
    expect(ssrHtml).toContain("animate-pulse");
  });

  test("Portal links render clean arrow icon without literal HTML entity '&nearr;' and dashboard has no nested <button> in <a>", () => {
    const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const dashHtml = renderToString(<SuperAdminDashboard />);
      const tenantsHtml = renderToString(<TenantsManagementPage />);

      expect(dashHtml).toContain("Portal");
      expect(tenantsHtml).toContain("Portal");
      expect(dashHtml).not.toContain("&nearr;");
      expect(dashHtml).not.toContain("&amp;nearr;");
      expect(tenantsHtml).not.toContain("&nearr;");
      expect(tenantsHtml).not.toContain("&amp;nearr;");
      expect(dashHtml).not.toMatch(/<a\b[^>]*>\s*<button\b/);
    } finally {
      if (origMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = origMock;
      }
    }
  });

  test("Admin mutation APIs throw backend error message in non-mock runtime instead of returning fake success", async () => {
    const origEnv = process.env.NODE_ENV;
    const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
    const origFetch = globalThis.fetch;

    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.NEXT_PUBLIC_USE_MOCK;
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            statusCode: 409,
            message: 'A church organization with slug "sachin" already exists.',
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )) as unknown as typeof fetch;

      await expect(
        adminApiClient.tenants.createTenant({
          name: "Sachin Community Church",
          slug: "sachin",
          contactEmail: "pastor@sachin.org.np",
        })
      ).rejects.toThrow('A church organization with slug "sachin" already exists.');

      await expect(
        adminApiClient.tenants.updateTenantStatus("ten-1", "SUSPENDED")
      ).rejects.toThrow('A church organization with slug "sachin" already exists.');

      await expect(
        adminApiClient.tenants.updateTenantPlan("ten-1", "ENTERPRISE")
      ).rejects.toThrow('A church organization with slug "sachin" already exists.');

      await expect(
        adminApiClient.tenants.deleteTenant("ten-1")
      ).rejects.toThrow('A church organization with slug "sachin" already exists.');

      await expect(
        adminApiClient.tenants.updateTenantBranch("ten-1", "br-2", {
          code: "MAIN-01",
        })
      ).rejects.toThrow('A church organization with slug "sachin" already exists.');
    } finally {
      (process.env as any).NODE_ENV = origEnv;
      if (origMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = origMock;
      }
      globalThis.fetch = origFetch;
    }
  });

  test("updateTenantBranch propagates 400 validation arrays and 404 errors in production mode", async () => {
    const origEnv = process.env.NODE_ENV;
    const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
    const origFetch = globalThis.fetch;

    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.NEXT_PUBLIC_USE_MOCK;

      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            statusCode: 400,
            message: ["A branch cannot be its own parent."],
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        )) as unknown as typeof fetch;

      await expect(
        adminApiClient.tenants.updateTenantBranch("ten-1", "br-2", {
          parentBranchId: "br-2",
        })
      ).rejects.toThrow("A branch cannot be its own parent.");

      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            statusCode: 404,
            message: "Branch not found in this organization.",
          }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        )) as unknown as typeof fetch;

      await expect(
        adminApiClient.tenants.updateTenantBranch("ten-1", "missing-branch", {
          name: "Ghost Branch",
        })
      ).rejects.toThrow("Branch not found in this organization.");
    } finally {
      (process.env as any).NODE_ENV = origEnv;
      if (origMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = origMock;
      }
      globalThis.fetch = origFetch;
    }
  });
});
