import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  assertValidTenantDetail,
  M2_ARTIFACT_PATHS,
  PLAN_LIMITS_MAP,
  readRepoFile,
  renderRepoPageToHtml,
  repoFileExists,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F02: Tenant Detail Endpoint & /tenants/[id] Workspace", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F02-01: GET /api/v1/admin/tenants/:id returns full TenantDetailRecord per Contract #1", async () => {
    const res = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(res, 200, "T1-F02-01");
    assertValidTenantDetail(res.data);

    expect(res.data.id).toBe(srv.fixtures.tenantA.id);
    expect(res.data.name).toBe(srv.fixtures.tenantA.name);
    expect(res.data.slug).toBe(srv.fixtures.tenantA.slug);
    expect(res.data.denomination).toBe(srv.fixtures.tenantA.denomination);
    expect(res.data.status).toBe("ACTIVE");
    expect(res.data.isActive).toBe(true);
    expect(res.data.contactEmail).toBe(srv.fixtures.tenantA.contactEmail);
    expect("customDomain" in res.data).toBe(true);
    expect("isNetworkHead" in res.data).toBe(true);
    expect("parentOrganizationId" in res.data).toBe(true);
    expect("suspensionReason" in res.data).toBe(true);
    expect("archivedAt" in res.data).toBe(true);
    expect("memberLimitOverride" in res.data).toBe(true);
    expect("branchLimitOverride" in res.data).toBe(true);
  });

  test("T1-F02-02: Response includes accurate planLimits for STARTER, GROWTH, and ENTERPRISE", async () => {
    const resA = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(resA, 200);
    expect(resA.data.planLimits).toEqual(PLAN_LIMITS_MAP.STARTER);

    const resB = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(resB, 200);
    expect(resB.data.planLimits).toEqual(PLAN_LIMITS_MAP.GROWTH);

    const resHead = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantHead.id}`,
    );
    assertStatus(resHead, 200);
    expect(resHead.data.planLimits).toEqual(PLAN_LIMITS_MAP.ENTERPRISE);
  });

  test("T1-F02-03: Response includes scoped branches, users with session/ban state, and recentAuditLogs", async () => {
    const res = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(res, 200);

    expect(res.data.branchesCount).toBe(2);
    expect(res.data.branches.length).toBe(2);
    expect(res.data.branches.some((b) => b.code === "MAIN-01")).toBe(true);

    expect(res.data.users.length).toBeGreaterThanOrEqual(3);
    const pastor = res.data.users.find((u) => u.id === srv.fixtures.pastorB.id);
    expect(pastor).toBeDefined();
    expect(typeof pastor!.needsPasswordChange).toBe("boolean");
    expect(typeof pastor!.banned).toBe("boolean");
    expect(typeof pastor!.activeSessionsCount).toBe("number");

    expect(Array.isArray(res.data.recentAuditLogs)).toBe(true);
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F02-04: Manage links on / and /tenants navigate directly to /tenants/[id]",
    async () => {
      const dashboardSrc = readRepoFile(M2_ARTIFACT_PATHS.adminDashboardPage);
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);

      expect(dashboardSrc).toContain("/tenants/${");
      expect(dashboardSrc).not.toContain("/tenants?manage=");
      expect(tenantsSrc).toContain("/tenants/${");
      expect(tenantsSrc).not.toContain("TenantManageDrawer");
    },
  );

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F02-05: /tenants/[id] page renders workspace tabs (Overview, Users, Branches, Audit, Danger Zone)",
    async () => {
      expect(repoFileExists(M2_ARTIFACT_PATHS.tenantDetailPage)).toBe(true);
      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html).toContain("Overview");
      expect(html).toContain("Users");
      expect(html).toContain("Branches");
      expect(html).toContain("Audit");
      expect(html).toContain("Danger Zone");
    },
  );
});
