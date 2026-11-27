import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 2 — B08: Branches Quota, Duplicate Code & Archive/Restore Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F08-01: POST /tenants/:id/branches with duplicate code in the same tenant returns 409 Conflict", async () => {
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      {
        name: "Duplicate Code Branch",
        code: "MAIN-01",
        city: "Pokhara",
      },
    );
    assertStatus(res, 409, "duplicate branch code");
  });

  test("T2-F08-02: POST /tenants/:id/branches missing required name or city returns 400 Bad Request", async () => {
    const noName = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      { name: "", city: "Kathmandu" },
    );
    assertStatus(noName, 400, "empty branch name");

    const noCity = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      { name: "No City Branch", city: "" },
    );
    assertStatus(noCity, 400, "empty branch city");
  });

  test("T2-F08-03: POST /tenants/:id/branches exceeding STARTER plan maxBranches (1) returns 400/403 quota error", async () => {
    // tenantA is STARTER (maxBranches: 1) and already has 1 branch
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/branches`,
      {
        name: "Second Branch Beyond Quota",
        code: "OVER-01",
        city: "Lalitpur",
      },
    );
    assertStatus(res, [400, 403], "branch quota exceeded");
  });

  test("T2-F08-04: DELETE /tenants/non-existent and POST /tenants/non-existent/restore return 404 Not Found", async () => {
    const missingId = crypto.randomUUID();
    const delRes = await srv.superAdminClient.delete(
      `/api/v1/admin/tenants/${missingId}`,
    );
    assertStatus(delRes, 404, "archive non-existent");

    const restoreRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${missingId}/restore`,
    );
    assertStatus(restoreRes, 404, "restore non-existent");
  });

  test("T2-F08-05: Archiving already ARCHIVED tenant and restoring already ACTIVE tenant preserve data cleanly", async () => {
    const arch1 = await srv.superAdminClient.delete(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(arch1, 200);

    const arch2 = await srv.superAdminClient.delete(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    expect([200, 400, 409]).toContain(arch2.status);

    const rest1 = await srv.superAdminClient.post<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/restore`,
    );
    assertStatus(rest1, [200, 201]);
    expect(rest1.data.branchesCount).toBe(1);
    expect(rest1.data.users.length).toBeGreaterThanOrEqual(3);

    const rest2 = await srv.superAdminClient.post<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/restore`,
    );
    expect([200, 201, 400, 409]).toContain(rest2.status);
  });
});
