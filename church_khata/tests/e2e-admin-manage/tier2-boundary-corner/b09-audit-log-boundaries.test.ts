import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertAuditLogsScopedToTenant,
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type AuditLogRecord,
} from "../harness";

describe("Tier 2 — B09: Tenant-Scoped Audit Log Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F09-01: GET /audit-logs?tenantId=:tenantB returns zero records from :tenantA after Tenant A mutations", async () => {
    await srv.superAdminClient.patch(`/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`, {
      notes: "Mutation only on Tenant A",
    });
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id },
    );

    const logsB = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(logsB, 200);
    assertAuditLogsScopedToTenant(logsB.data, srv.fixtures.tenantB.id, [
      srv.fixtures.tenantA.id,
    ]);
  });

  test("T2-F09-02: GET /audit-logs?tenantId=non-existent returns 200 [] without 500 error", async () => {
    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: crypto.randomUUID() } },
    );
    assertStatus(res, 200);
    expect(res.data).toEqual([]);
  });

  test("T2-F09-03: Audit log details never contain plaintext passwords, reset tokens, or raw PINs", async () => {
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "temp_password" },
    );
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Audit Secret Check Staff",
        email: `audit.staff.${srv.fixtures.nonce}@${srv.fixtures.tenantA.slug}.org.np`,
        role: "TREASURER",
        pin: "7654",
      },
    );

    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(res, 200);
    const serialized = JSON.stringify(res.data);
    expect(serialized).not.toContain("7654");
    expect(serialized).not.toContain("reset-password:");
    expect(serialized).not.toContain(srv.fixtures.pastorA.password);
  });

  test("T2-F09-04: Unauthenticated and non-super-admin GET /audit-logs return 401 and 403", async () => {
    const unauth = await srv.client.get("/api/v1/admin/audit-logs");
    assertStatus(unauth, 401, "unauthenticated audit-logs");

    const { cookie: freshPastorCookie, response: signInRes } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(signInRes, 200, "fresh non-admin sign-in");

    const pastorRes = await srv.client
      .withCookie(freshPastorCookie!)
      .get("/api/v1/admin/audit-logs");
    assertStatus(pastorRes, 403, "pastor audit-logs forbidden");
  });

  test("T2-F09-05: Audit logs record WARNING/failed status when SMTP delivery fails during password reset", async () => {
    srv.mailCapture.setSimulateFailure("Simulated SMTP timeout");
    try {
      const resetRes = await srv.superAdminClient.post<{ emailSent?: boolean }>(
        `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
        { userId: srv.fixtures.pastorB.id, mode: "reset_link" },
      );
      expect(resetRes.status).toBeLessThan(500);
      expect(resetRes.data.emailSent).toBe(false);
    } finally {
      srv.mailCapture.setSimulateFailure(null);
    }

    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(res, 200);
    const warningOrFailed = res.data.find(
      (l) => l.status === "WARNING" || l.status === "FAILED",
    );
    expect(warningOrFailed).toBeDefined();
  });
});
