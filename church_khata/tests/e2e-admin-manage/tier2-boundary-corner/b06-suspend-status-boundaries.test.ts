import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 2 — B06: Suspend / Activate & Session Enforcement Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F06-01: Invalid status enum ('ARCHIVED' or 'DELETED') on PATCH /status returns 400 Bad Request", async () => {
    const archivedRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ARCHIVED" },
    );
    assertStatus(archivedRes, 400, "ARCHIVED not valid for status patch");

    const deletedRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "DELETED" },
    );
    assertStatus(deletedRes, 400, "DELETED invalid");
  });

  test("T2-F06-02: PATCH /tenants/non-existent/status returns 404 Not Found", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${crypto.randomUUID()}/status`,
      { status: "SUSPENDED" },
    );
    assertStatus(res, 404, "missing tenant");
  });

  test("T2-F06-03: Pre-existing active session cookie of newly suspended tenant is rejected on subsequent requests", async () => {
    const { cookie } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(cookie).toBeTruthy();

    const suspendRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Session eviction test" },
    );
    assertStatus(suspendRes, 200);

    const sessionRes = await srv.client
      .withCookie(cookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
      });
    expect(sessionRes.data).toBeNull();

    // Restore ACTIVE
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T2-F06-04: Whitespace reason is normalized and overlong reason (>500 chars) returns 400", async () => {
    const wsRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "   " },
    );
    assertStatus(wsRes, 200);
    expect(wsRes.data.suspensionReason === null || wsRes.data.suspensionReason === "").toBe(true);

    const longReasonRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "x".repeat(501) },
    );
    assertStatus(longReasonRes, 400, "overlong reason rejected");

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T2-F06-05: Idempotent SUSPENDED -> SUSPENDED and ACTIVE -> ACTIVE transitions succeed cleanly", async () => {
    const s1 = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Hold 1" },
    );
    assertStatus(s1, 200);

    const s2 = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Hold 2" },
    );
    assertStatus(s2, 200);
    expect(s2.data.status).toBe("SUSPENDED");

    const a1 = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );
    assertStatus(a1, 200);

    const a2 = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );
    assertStatus(a2, 200);
    expect(a2.data.status).toBe("ACTIVE");
  });
});
