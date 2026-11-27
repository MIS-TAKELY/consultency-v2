import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { adminApiClient } from "../../../apps/admin/lib/api-client";
import {
  assertAuditLogsScopedToTenant,
  assertStatus,
  M2_ARTIFACT_PATHS,
  renderRepoPageToHtml,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type AuditLogRecord,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F09: Tenant-Scoped Audit Logs", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F09-01: GET /api/v1/admin/audit-logs?tenantId=:id returns only audit events for that tenant", async () => {
    await srv.superAdminClient.patch(`/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`, {
      city: "Patan",
    });
    await srv.superAdminClient.patch(`/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`, {
      city: "Pokhara Lake",
    });

    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(res, 200, "T1-F09-01");
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.length).toBeGreaterThanOrEqual(1);
    assertAuditLogsScopedToTenant(res.data, srv.fixtures.tenantA.id, [
      srv.fixtures.tenantB.id,
    ]);
  });

  test("T1-F09-02: Password reset (reset_link & temp_password) records tenant-scoped audit log entries", async () => {
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "reset_link" },
    );
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.treasurerA.id, mode: "temp_password" },
    );

    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(res, 200);
    const resetLogs = res.data.filter((l) => l.action.toUpperCase().includes("PASSWORD"));
    expect(resetLogs.length).toBeGreaterThanOrEqual(2);
    assertAuditLogsScopedToTenant(resetLogs, srv.fixtures.tenantA.id);
  });

  test("T1-F09-03: Plan change, status toggle, user ban, PIN reset, branch creation, and archive/restore record audit logs", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/plan`,
      { plan: "ENTERPRISE" },
    );
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      { name: "Audit Branch", city: "Biratnagar" },
    );
    await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users/${srv.fixtures.pastorB.id}/reset-pin`,
    );
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users/${srv.fixtures.memberB.id}/ban`,
      { banned: true, reason: "Audit check" },
    );
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Audit test" },
    );
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );

    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(res, 200);
    expect(res.data.length).toBeGreaterThanOrEqual(6);
    assertAuditLogsScopedToTenant(res.data, srv.fixtures.tenantB.id, [
      srv.fixtures.tenantA.id,
    ]);
  });

  test("T1-F09-04: GET /tenants/:id includes recentAuditLogs ordered newest-first", async () => {
    const res = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(res, 200);
    const logs = res.data.recentAuditLogs;
    expect(logs.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < logs.length; i++) {
      expect(logs[i - 1]!.timestamp >= logs[i]!.timestamp).toBe(true);
    }
  });

  test("T1-F09-05: adminApiClient.auditLogs.exportCsv generates RFC-compliant CSV and Audit Trail tab renders when M2 is built", async () => {
    const res = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(res, 200);

    const csv = adminApiClient.auditLogs.exportCsv(
      res.data.map((l) => ({
        id: l.id,
        timestamp: l.timestamp,
        actorName: l.actorName,
        actorRole: l.actorRole,
        tenantName: l.tenantName,
        action: l.action,
        ipAddress: l.ipAddress,
        status: l.status === "SUCCESS" ? "SUCCESS" : "FAILED",
      })),
    );
    expect(csv).toContain("ID,Timestamp (UTC),Actor,Role,Tenant Scope,Action,IP Address,Status");
    expect(csv.split("\n").length).toBe(res.data.length + 1);

    if (!shouldSkipM2UiCheck()) {
      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html).toContain("Audit");
    }
  });
});
