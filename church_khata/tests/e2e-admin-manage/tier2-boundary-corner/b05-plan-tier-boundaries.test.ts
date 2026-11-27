import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 2 — B05: Plan Tier Validation Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F05-01: Invalid plan enum ('ULTIMATE') returns 400 Bad Request", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "ULTIMATE" },
    );
    assertStatus(res, 400, "invalid plan enum");
  });

  test("T2-F05-02: Missing plan ({}) or non-string plan (123) returns 400 Bad Request", async () => {
    const missing = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      {},
    );
    assertStatus(missing, 400, "missing plan");

    const nonString = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: 123 },
    );
    assertStatus(nonString, 400, "non-string plan");
  });

  test("T2-F05-03: PATCH /tenants/non-existent/plan returns 404 Not Found", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${crypto.randomUUID()}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(res, 404, "missing tenant");
  });

  test("T2-F05-04: Lowercase plan string ('starter') is rejected with 400 Bad Request", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "starter" },
    );
    assertStatus(res, 400, "lowercase plan rejected");
  });

  test("T2-F05-05: Downgrading GROWTH tenant with 2 branches to STARTER does not delete or corrupt existing branches", async () => {
    const res = await srv.superAdminClient.patch<Partial<TenantDetailRecord>>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/plan`,
      { plan: "STARTER" },
    );
    assertStatus(res, 200, "downgrade preserves branches");
    expect(res.data.subscriptionPlan).toBe("STARTER");

    const detailRes = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(detailRes, 200, "get detail after downgrade");
    expect(detailRes.data.subscriptionPlan).toBe("STARTER");
    expect(detailRes.data.branchesCount).toBe(2);
    expect(detailRes.data.branches.length).toBe(2);

    // Restore GROWTH
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/plan`,
      { plan: "GROWTH" },
    );
  });
});
