import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  readRepoFile,
  renderRepoPageToHtml,
  repoFileExists,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  type AdminTestServer,
} from "../harness";

describe("Tier 1 — F01: Super Admin Authorization (SuperAdminGuard)", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F01-01: Authenticated SUPER_ADMIN session accesses GET /api/v1/admin/tenants (200)", async () => {
    const res = await srv.superAdminClient.get<any[]>("/api/v1/admin/tenants");
    assertStatus(res, 200, "T1-F01-01");
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.some((t) => t.id === srv.fixtures.tenantA.id)).toBe(true);
  });

  test("T1-F01-02: Case-insensitive role variant super_admin accesses GET /api/v1/admin/metrics (200)", async () => {
    const res = await srv.superAdminLowerClient.get<any>("/api/v1/admin/metrics");
    assertStatus(res, 200, "T1-F01-02");
    expect(typeof res.data.activeTenants).toBe("number");
    expect(typeof res.data.mrr).toBe("number");
  });

  test("T1-F01-03: Super Admin session cookie authenticates across GET /tenants/:id, PATCH /plan, and GET /audit-logs", async () => {
    const detailRes = await srv.superAdminClient.get(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detailRes, 200, "detail");

    const planRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(planRes, 200, "plan");

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "STARTER" },
    );

    const auditRes = await srv.superAdminClient.get<any[]>("/api/v1/admin/audit-logs", {
      query: { tenantId: srv.fixtures.tenantA.id },
    });
    assertStatus(auditRes, 200, "audit-logs");
    expect(Array.isArray(auditRes.data)).toBe(true);
  });

  test("T1-F01-04: Better Auth POST /api/auth/sign-in/email sets valid better-auth.session_token cookie for SUPER_ADMIN", async () => {
    const { response, cookie } = await srv.client.signIn(
      srv.fixtures.superAdmin.email,
      srv.fixtures.superAdmin.password,
    );
    assertStatus(response, 200, "sign-in");
    expect(cookie).toBeTruthy();
    expect(cookie!).toStartWith("better-auth.session_token=");

    const verifyRes = await srv.client.withCookie(cookie!).get("/api/v1/admin/tenants");
    assertStatus(verifyRes, 200, "authenticated tenants fetch");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F01-05: apps/admin /login page and middleware.ts gate unauthenticated routes to /login",
    async () => {
      expect(repoFileExists(M2_ARTIFACT_PATHS.adminLoginPage)).toBe(true);
      expect(repoFileExists(M2_ARTIFACT_PATHS.adminMiddleware)).toBe(true);

      const middlewareSrc = readRepoFile(M2_ARTIFACT_PATHS.adminMiddleware);
      expect(middlewareSrc).toContain("/login");
      expect(middlewareSrc).toContain("better-auth.session_token");

      const html = await renderRepoPageToHtml(M2_ARTIFACT_PATHS.adminLoginPage);
      expect(html.toLowerCase()).toContain("sign in");
      expect(html).toContain('type="email"');
      expect(html).toContain('type="password"');
    },
  );
});
