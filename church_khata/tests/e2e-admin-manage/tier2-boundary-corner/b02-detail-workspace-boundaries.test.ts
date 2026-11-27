import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertNoSensitiveFields,
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 2 — B02: Tenant Detail & Workspace Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F02-01: GET /api/v1/admin/tenants/:id with unknown UUID returns 404 Not Found", async () => {
    const res = await srv.superAdminClient.get(
      `/api/v1/admin/tenants/${crypto.randomUUID()}`,
    );
    assertStatus(res, 404, "unknown UUID");
  });

  test("T2-F02-02: GET /api/v1/admin/tenants/not-a-uuid-!@# returns 400 or 404 (never 500)", async () => {
    const res = await srv.superAdminClient.get(
      "/api/v1/admin/tenants/not-a-uuid-!@%23",
    );
    assertStatus(res, [400, 404], "malformed tenant id");
  });

  test("T2-F02-03: TenantDetailRecord never leaks password, pinHash, or verification/session tokens", async () => {
    const res = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(res, 200);
    assertNoSensitiveFields(res.data);
  });

  test("T2-F02-04: Tenant with 0 members and 1 branch returns clean numeric counts (no NaN/undefined)", async () => {
    const res = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(res, 200);
    expect(res.data.totalMembers).toBe(0);
    expect(res.data.branchesCount).toBe(1);
    expect(Number.isFinite(res.data.activeSessionsCount)).toBe(true);
  });

  test("T2-F02-05: GET /tenants/:id for Tenant A never leaks users, branches, or audit logs from Tenant B", async () => {
    const resA = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(resA, 200);

    const userIdsA = resA.data.users.map((u) => u.id);
    expect(userIdsA).not.toContain(srv.fixtures.pastorB.id);
    expect(userIdsA).not.toContain(srv.fixtures.churchHeadB.id);

    const branchIdsA = resA.data.branches.map((b) => b.id);
    for (const bB of srv.fixtures.tenantB.branches) {
      expect(branchIdsA).not.toContain(bB.id);
    }

    for (const log of resA.data.recentAuditLogs) {
      if (log.tenantId) {
        expect(log.tenantId).toBe(srv.fixtures.tenantA.id);
      }
    }
  });
});
