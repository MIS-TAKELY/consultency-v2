import { describe, expect, test } from "bun:test";
import { join } from "path";
import { existsSync, readFileSync } from "fs";

describe("Frontend to Backend Integration Suite", () => {
  const rootDir = join(__dirname, "..");
  const frontends = ["apps/church", "apps/member", "apps/admin"];

  test("all 3 frontends configure Next.js rewrites for /api/v1/:path* and /api/auth/:path*", async () => {
    for (const app of frontends) {
      const configPath = join(rootDir, app, "next.config.js");
      expect(existsSync(configPath)).toBe(true);

      const config = require(configPath);
      expect(typeof config.rewrites).toBe("function");

      const rewrites = await config.rewrites();
      expect(rewrites.length).toBeGreaterThanOrEqual(2);

      const apiV1 = rewrites.find((r: any) => r.source === "/api/v1/:path*");
      expect(apiV1).toBeDefined();
      expect(apiV1.destination).toContain("/api/v1/:path*");

      const authApi = rewrites.find((r: any) => r.source === "/api/auth/:path*");
      expect(authApi).toBeDefined();
      expect(authApi.destination).toContain("/api/auth/:path*");
    }
  });

  test("all 3 frontends define auth-client.ts and api-client.ts", () => {
    for (const app of frontends) {
      const authClientPath = join(rootDir, app, "lib/auth-client.ts");
      const apiClientPath = join(rootDir, app, "lib/api-client.ts");

      expect(existsSync(authClientPath)).toBe(true);
      expect(existsSync(apiClientPath)).toBe(true);

      const authContent = readFileSync(authClientPath, "utf8");
      expect(authContent).toContain("createAuthClient");

      const apiContent = readFileSync(apiClientPath, "utf8");
      expect(apiContent).toContain("apiFetch");
      expect(apiContent).toContain("NEXT_PUBLIC_USE_MOCK");
    }
  });

  test("church api-client connects finance, members, transfers, care, rosters, approvals", async () => {
    const { apiClient } = await import("../apps/church/lib/api-client");

    const funds = await apiClient.finance.getFunds();
    expect(funds.length).toBeGreaterThan(0);

    const members = await apiClient.members.getMembers();
    expect(members.length).toBeGreaterThan(0);

    const tree = await apiClient.members.getFamilyTree("mem-101");
    expect(tree).toBeDefined();
    expect(tree.head).toBeDefined();

    const transfers = await apiClient.transfers.getTransfers();
    expect(transfers.length).toBeGreaterThan(0);

    const cases = await apiClient.pastoralCare.getCases();
    expect(cases.length).toBeGreaterThan(0);

    const rosters = await apiClient.rosters.getRosters();
    expect(rosters.length).toBeGreaterThan(0);

    const approvals = await apiClient.approvals.getPendingApprovals();
    expect(approvals.length).toBeGreaterThan(0);
  });

  test("member api-client connects giving summary, QR digital offering, duties, and relocation", async () => {
    const { memberApiClient } = await import("../apps/member/lib/api-client");

    const giving = await memberApiClient.giving.getGivingSummary("mem-101");
    expect(giving.receipts.length).toBeGreaterThan(0);

    const qr = await memberApiClient.giving.initiateDigitalOffering(1500, "General Operating Fund", "FONEPAY_QR");
    expect(qr.qrPayload).toContain("churchkhata://pay");

    const duties = await memberApiClient.roster.getMyDuties("mem-101");
    expect(duties.length).toBeGreaterThan(0);

    const transfer = await memberApiClient.transfer.applyTransfer({
      destBranch: "Pokhara Lakeside Branch",
      reason: "Higher studies",
    });
    expect(transfer.status).toBe("REQUESTED");
  });

  test("admin api-client connects tenant onboarding, platform metrics, and audit logs", async () => {
    const { adminApiClient } = await import("../apps/admin/lib/api-client");

    const tenants = await adminApiClient.tenants.getTenants();
    expect(tenants.length).toBeGreaterThan(0);

    const metrics = await adminApiClient.metrics.getMetrics();
    expect(metrics.activeTenants).toBeGreaterThan(0);

    const logs = await adminApiClient.auditLogs.getAuditLogs();
    expect(logs.length).toBeGreaterThan(0);
  });

  test("graceful fallback toggle respects NEXT_PUBLIC_USE_MOCK === 'true'", async () => {
    const origEnv = process.env.NEXT_PUBLIC_USE_MOCK;
    try {
      process.env.NEXT_PUBLIC_USE_MOCK = "true";
      const { apiClient } = await import("../apps/church/lib/api-client");
      const funds = await apiClient.finance.getFunds();
      expect(funds.length).toBeGreaterThan(0);
    } finally {
      if (origEnv === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = origEnv;
      }
    }
  });

  test("live NestJS HTTP server receives real requests and returns normalized payloads across all 3 frontends", async () => {
    const { bootstrap } = await import("../apps/api/src/main");
    const app = await bootstrap();
    await app.listen(0);
    const server = app.getHttpServer();
    const address = server.address();
    const port = typeof address === "string" ? address : address.port;
    const liveApiUrl = `http://localhost:${port}`;

    const origApiUrl = process.env.NEXT_PUBLIC_API_URL;
    const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
    process.env.NEXT_PUBLIC_API_URL = liveApiUrl;
    process.env.NEXT_PUBLIC_USE_MOCK = "false";

    try {
      // 1. Church App: Live Finance Funds
      const { apiClient } = await import("../apps/church/lib/api-client");
      const funds = await apiClient.finance.getFunds();
      expect(funds.length).toBeGreaterThan(0);
      expect(funds[0].currentBalance).toBeDefined();

      // 2. Church App: Live Members & Normalization
      const members = await apiClient.members.getMembers();
      expect(members.length).toBeGreaterThan(0);
      expect(members[0].firstName).toBeDefined();
      expect(members[0].lastName).toBeDefined();
      expect(members[0].householdName).toBeDefined();

      // 3. Church App: Live Family Tree
      const tree = await apiClient.members.getFamilyTree("mem-101");
      expect(tree.head).toBeDefined();
      expect(tree.head.firstName).toBeDefined();
      expect(tree.relations.length).toBeGreaterThan(0);

      // 4. Church App: Live Rosters & Care
      const rosters = await apiClient.rosters.getRosters();
      expect(rosters.length).toBeGreaterThan(0);
      expect(rosters[0].role).toBeDefined();

      const careCases = await apiClient.pastoralCare.getCases();
      expect(careCases.length).toBeGreaterThan(0);

      // 5. Member App: Live Giving & Duties
      const { memberApiClient } = await import("../apps/member/lib/api-client");
      const giving = await memberApiClient.giving.getGivingSummary("mem-101");
      expect(giving.ytdGiving).toBeGreaterThan(0);
      expect(giving.receipts.length).toBeGreaterThan(0);

      const duties = await memberApiClient.roster.getMyDuties("mem-101");
      expect(duties.length).toBeGreaterThan(0);
      expect(duties[0].serviceName).toBeDefined();

      // 6. Admin App: Verify SuperAdminGuard (401/403) and authenticated live Tenants & Metrics (200)
      const unauthAdminRes = await fetch(`${liveApiUrl}/api/v1/admin/tenants`);
      expect(unauthAdminRes.status).toBe(401);

      const pastorLoginRes = await fetch(`${liveApiUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-slug": "sachin",
        },
        body: JSON.stringify({
          email: "pastor@sachin.org.np",
          password: "Sachin@2026!",
        }),
      });
      expect(pastorLoginRes.status).toBe(200);
      const getPastorSetCookie = (pastorLoginRes.headers as any).getSetCookie;
      const pastorCookies: string[] =
        typeof getPastorSetCookie === "function"
          ? getPastorSetCookie.call(pastorLoginRes.headers)
          : [pastorLoginRes.headers.get("set-cookie") || ""].filter(Boolean);
      const pastorCookieHeader = pastorCookies
        .map((part) => part.split(";")[0].trim())
        .filter((pair) => pair.includes("="))
        .join("; ");

      const forbiddenAdminRes = await fetch(`${liveApiUrl}/api/v1/admin/tenants`, {
        headers: { cookie: pastorCookieHeader },
      });
      expect(forbiddenAdminRes.status).toBe(403);

      const saLoginRes = await fetch(`${liveApiUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "superadmin@churchkhata.org.np",
          password: process.env.SUPER_ADMIN_PASSWORD || "Sachin@2026!",
        }),
      });
      expect(saLoginRes.status).toBe(200);
      const getSetCookie = (saLoginRes.headers as any).getSetCookie;
      const saCookies: string[] =
        typeof getSetCookie === "function"
          ? getSetCookie.call(saLoginRes.headers)
          : [saLoginRes.headers.get("set-cookie") || ""].filter(Boolean);
      const superAdminCookie = saCookies
        .map((entry) => entry.split(";")[0].trim())
        .filter(Boolean)
        .join("; ");
      expect(superAdminCookie).toContain("better-auth.session_token=");

      const { adminApiClient } = await import("../apps/admin/lib/api-client");
      const origFetch = globalThis.fetch;
      let adminHttpStatuses: number[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const urlStr = typeof input === "string" ? input : input.toString();
        if (urlStr.includes("/api/v1/admin")) {
          const headers = new Headers(init?.headers || {});
          headers.set("cookie", superAdminCookie);
          const response = await origFetch(input, { ...init, headers });
          adminHttpStatuses.push(response.status);
          return response;
        }
        return origFetch(input, init);
      }) as typeof fetch;

      try {
        const tenants = await adminApiClient.tenants.getTenants();
        expect(tenants.length).toBeGreaterThan(0);
        expect(tenants[0].name).toBeDefined();

        const metrics = await adminApiClient.metrics.getMetrics();
        expect(metrics.activeTenants).toBeGreaterThan(0);
        expect(adminHttpStatuses).toEqual([200, 200]);
      } finally {
        globalThis.fetch = origFetch;
      }
    } finally {
      if (origApiUrl === undefined) {
        delete process.env.NEXT_PUBLIC_API_URL;
      } else {
        process.env.NEXT_PUBLIC_API_URL = origApiUrl;
      }
      if (origMock === undefined) {
        delete process.env.NEXT_PUBLIC_USE_MOCK;
      } else {
        process.env.NEXT_PUBLIC_USE_MOCK = origMock;
      }
      await app.close();
    }
  }, 15000);
});
