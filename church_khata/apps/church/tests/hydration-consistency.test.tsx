import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchDashboardView } from "../components/church-dashboard-view";
import SmartKhataFinancePage from "../app/finance/page";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { ChurchSidebar } from "../components/church-sidebar";
import ChurchSettingsPage from "../app/settings/page";
import { LoginForm } from "../components/login-form";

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
        hostname: "sachin.localhost",
        search: "",
        origin: "http://sachin.localhost:3002",
      },
      localStorage: {
        getItem: () =>
          JSON.stringify({
            email: "pastor@sachin.org.np",
            name: "Pastor Sachin",
            role: "CHURCH_HEAD",
            assignedBranchId: "ALL",
            assignedBranchName: "Consolidated Network",
          }),
        setItem: () => {},
        removeItem: () => {},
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

describe("Church App SSR vs Client Hydration Consistency", () => {
  test("ChurchDashboardView SSR HTML matches initial client render in production mode", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <ChurchDashboardView initialTenantSlug="sachin" />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
    expect(ssrHtml).toContain("church-dashboard-skeleton");
  });

  test("SmartKhataFinancePage SSR HTML matches initial client render in production mode", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <SmartKhataFinancePage />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
    expect(ssrHtml).toContain("animate-pulse");
  });

  test("ChurchDashboardShell SSR HTML matches initial client render even when localStorage has a session", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <ChurchDashboardShell tenantSlug="sachin">
        <div>Main Content</div>
      </ChurchDashboardShell>
    );
    expect(ssrHtml).toBe(clientInitialHtml);
  });

  test("ChurchSidebar SSR HTML matches initial client render on tenant subdomain", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <ChurchSidebar />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
  });

  test("ChurchSettingsPage SSR HTML matches initial client render on tenant subdomain", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <ChurchSettingsPage />
    );
    expect(ssrHtml).toBe(clientInitialHtml);
  });

  test("LoginForm SSR HTML matches initial client render", () => {
    const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(
      <LoginForm initialHostname="sachin.localhost:3002" />
    );
    expect(ssrHtml).toBe(clientInitialHtml);

    const noHost = renderServerVsClientInitial(<LoginForm />);
    expect(noHost.ssrHtml).toBe(noHost.clientInitialHtml);
  });
});
