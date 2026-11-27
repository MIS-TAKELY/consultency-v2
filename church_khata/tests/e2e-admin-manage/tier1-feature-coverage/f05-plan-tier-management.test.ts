import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  PLAN_LIMITS_MAP,
  readTenantWorkspaceSources,
  renderRepoPageToHtml,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type PlatformMetricsRecord,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F05: Plan Tier Management Hardening", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F05-01: PATCH /tenants/:id/plan sets plan to STARTER (200)", async () => {
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/plan`,
      { plan: "STARTER" },
    );
    assertStatus(res, 200, "T1-F05-01");
    expect(res.data.subscriptionPlan).toBe("STARTER");
  });

  test("T1-F05-02: PATCH /tenants/:id/plan sets plan to GROWTH (200)", async () => {
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(res, 200, "T1-F05-02");
    expect(res.data.subscriptionPlan).toBe("GROWTH");
  });

  test("T1-F05-03: PATCH /tenants/:id/plan sets plan to ENTERPRISE (200)", async () => {
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "ENTERPRISE" },
    );
    assertStatus(res, 200, "T1-F05-03");
    expect(res.data.subscriptionPlan).toBe("ENTERPRISE");
  });

  test("T1-F05-04: Plan upgrade updates planLimits on GET /tenants/:id and increases MRR in GET /metrics", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "STARTER" },
    );
    const metricsBefore = await srv.superAdminClient.get<PlatformMetricsRecord>(
      "/api/v1/admin/metrics",
    );
    assertStatus(metricsBefore, 200);

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "ENTERPRISE" },
    );

    const detailAfter = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detailAfter, 200);
    expect(detailAfter.data.planLimits).toEqual(PLAN_LIMITS_MAP.ENTERPRISE);

    const metricsAfter = await srv.superAdminClient.get<PlatformMetricsRecord>(
      "/api/v1/admin/metrics",
    );
    assertStatus(metricsAfter, 200);
    expect(metricsAfter.data.mrr).toBeGreaterThan(metricsBefore.data.mrr);
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F05-05: Plan tier confirmation modal in apps/admin shows NPR pricing and quota impact",
    async () => {
      const { combined } = readTenantWorkspaceSources();
      expect(combined).toContain("STARTER");
      expect(combined).toContain("GROWTH");
      expect(combined).toContain("ENTERPRISE");

      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html).toContain("NPR");
    },
  );
});
