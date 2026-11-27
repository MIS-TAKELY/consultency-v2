import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  readTenantWorkspaceSources,
  renderRepoPageToHtml,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type TenantBranchSummary,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F08: Tenant Branches & Archive / Restore Tenant", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F08-01: POST /tenants/:id/branches creates a new branch with explicit code", async () => {
    const res = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      {
        name: "Butwal Outreach",
        code: "BTW-01",
        city: "Butwal",
        address: "Traffic Chowk",
        phone: "+977-71-500001",
        email: `butwal.${srv.fixtures.nonce}@${srv.fixtures.tenantB.slug}.org.np`,
        isMainBranch: false,
      },
    );
    assertStatus(res, [200, 201], "T1-F08-01");
    expect(res.data.name).toBe("Butwal Outreach");
    expect(res.data.code).toBe("BTW-01");
    expect(res.data.city).toBe("Butwal");
    expect(res.data.isMainBranch).toBe(false);
    expect(res.data.isActive).toBe(true);
  });

  test("T1-F08-02: POST /tenants/:id/branches auto-generates unique branch code when code is omitted", async () => {
    const res = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      {
        name: "Dharan Campus",
        city: "Dharan",
      },
    );
    assertStatus(res, [200, 201], "T1-F08-02");
    expect(res.data.code).toBeTruthy();

    const detailRes = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(detailRes, 200);
    expect(detailRes.data.branches.some((b) => b.id === res.data.id)).toBe(true);
  });

  test("T1-F08-03: DELETE /tenants/:id archives tenant, sets isActive=false, sets archivedAt, and revokes sessions", async () => {
    const { cookie } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(cookie).toBeTruthy();

    const delRes = await srv.superAdminClient.delete<any>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(delRes, 200, "T1-F08-03");

    const detail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detail, 200);
    expect(detail.data.status).toBe("ARCHIVED");
    expect(detail.data.isActive).toBe(false);
    expect(detail.data.archivedAt).toBeTruthy();
    expect(detail.data.activeSessionsCount).toBe(0);
  });

  test("T1-F08-04: POST /tenants/:id/restore restores archived tenant, sets status=ACTIVE, and clears archivedAt", async () => {
    const restoreRes = await srv.superAdminClient.post<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/restore`,
    );
    assertStatus(restoreRes, [200, 201], "T1-F08-04");
    expect(restoreRes.data.status).toBe("ACTIVE");
    expect(restoreRes.data.isActive).toBe(true);
    expect(restoreRes.data.archivedAt).toBeNull();
    expect(restoreRes.data.suspensionReason).toBeNull();

    const { response: loginRes } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(loginRes, 200, "login after restore");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F08-05: Danger Zone in /tenants/[id] includes typed-slug confirmation Modal and Restore control",
    async () => {
      const { combined } = readTenantWorkspaceSources();
      expect(combined).toContain("Danger Zone");
      expect(combined.toLowerCase()).toContain("restore");

      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html).toContain("Danger Zone");
    },
  );
});
