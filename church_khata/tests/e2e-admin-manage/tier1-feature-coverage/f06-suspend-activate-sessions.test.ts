import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  readRepoFile,
  renderRepoPageToHtml,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F06: Suspend / Activate Hardening & Session Revocation", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F06-01: PATCH /tenants/:id/status SUSPENDED stores reason and sets isActive=false", async () => {
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Billing overdue" },
    );
    assertStatus(res, 200, "T1-F06-01");
    expect(res.data.status).toBe("SUSPENDED");
    expect(res.data.isActive).toBe(false);
    expect(res.data.suspensionReason).toBe("Billing overdue");

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T1-F06-02: Suspending a tenant revokes all active session rows (activeSessionsCount === 0)", async () => {
    const { response: loginRes, cookie } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(loginRes, 200);
    expect(cookie).toBeTruthy();

    const beforeDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(beforeDetail, 200);
    expect(beforeDetail.data.activeSessionsCount).toBeGreaterThanOrEqual(1);

    const suspendRes = await srv.superAdminClient.patch<Partial<TenantDetailRecord>>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Compliance audit hold" },
    );
    assertStatus(suspendRes, 200);
    expect(suspendRes.data.status).toBe("SUSPENDED");
    expect(suspendRes.data.isActive).toBe(false);

    const afterDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(afterDetail, 200);
    expect(afterDetail.data.activeSessionsCount).toBe(0);

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T1-F06-03: Better Auth sign-in rejects users whose organization has isActive=false", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Subscription paused" },
    );

    const { response } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(response.ok).toBe(false);
    expect([401, 403]).toContain(response.status);

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T1-F06-04: PATCH /tenants/:id/status ACTIVE clears suspensionReason and restores tenant user sign-in", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Temporary hold" },
    );

    const activateRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
    assertStatus(activateRes, 200);
    expect(activateRes.data.status).toBe("ACTIVE");
    expect(activateRes.data.isActive).toBe(true);
    expect(activateRes.data.suspensionReason).toBeNull();

    const { response: loginRes } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(loginRes, 200, "restored sign-in");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F06-05: Suspend/Activate confirmation Modal in apps/admin prompts for optional reason",
    async () => {
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);
      expect(tenantsSrc).toContain("Modal");
      expect(tenantsSrc.toLowerCase()).toContain("reason");

      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html.toLowerCase()).toContain("suspend");
    },
  );
});
