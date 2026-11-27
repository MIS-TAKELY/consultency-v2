import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sanitizeRedirect } from "../../../apps/church/components/login-form";
import {
  assertAuditLogsScopedToTenant,
  assertEmailDispatched,
  assertNoSensitiveFields,
  assertStatus,
  extractPin,
  extractResetToken,
  PLAN_LIMITS_MAP,
  startAdminTestServer,
  type AdminTestServer,
  type AuditLogRecord,
  type CreateTenantUserResponse,
  type ResetPinResponse,
  type RevokeSessionsResponse,
  type SendPasswordResetResponse,
  type TenantBranchSummary,
  type TenantDetailRecord,
  type TenantUserSummary,
} from "../harness";

describe("Tier 4 — Real-World Super Admin Workflows (6 End-to-End Scenarios)", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T4-01: Locked-Out Senior Pastor Recovery (Sign-in -> Detail -> reset_link -> Verification -> Reset Password -> Audit)", async () => {
    // 1. Fresh Super Admin login
    const { response: saLogin, cookie: saCookie } = await srv.client.signIn(
      srv.fixtures.superAdmin.email,
      srv.fixtures.superAdmin.password,
    );
    assertStatus(saLogin, 200, "Super Admin login");
    const admin = srv.client.withCookie(saCookie!);

    // 2. Inspect tenant detail
    const detail = await admin.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detail, 200);
    expect(detail.data.users.some((u) => u.id === srv.fixtures.pastorA.id)).toBe(true);

    // 3. Dispatch password reset link
    srv.mailCapture.clear();
    const resetRes = await admin.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "reset_link" },
    );
    assertStatus(resetRes, [200, 201]);
    expect(resetRes.data.emailSent).toBe(true);

    const captured = assertEmailDispatched(
      srv.mailCapture.getLast(),
      srv.fixtures.pastorA.email,
      ["/reset-password?token="],
    );
    const token = extractResetToken(captured)!;
    expect(token).toBeTruthy();
    expect(await srv.hasVerificationToken(token)).toBe(true);

    // 4. Pastor submits new password via Better Auth endpoint
    const newPassword = `RecoveredPastor#${srv.fixtures.nonce}!`;
    const completeRes = await srv.client.post("/api/auth/reset-password", {
      token,
      newPassword,
    });
    assertStatus(completeRes, 200);
    expect(await srv.hasVerificationToken(token)).toBe(false);

    // 5. Old password fails, new password succeeds
    const { response: oldLogin } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(oldLogin.ok).toBe(false);

    const { response: newLogin } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      newPassword,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(newLogin, 200);

    // 6. Verify scoped audit log entry
    const auditRes = await admin.get<AuditLogRecord[]>("/api/v1/admin/audit-logs", {
      query: { tenantId: srv.fixtures.tenantA.id },
    });
    assertStatus(auditRes, 200);
    expect(
      auditRes.data.some((l) => l.action.toUpperCase().includes("PASSWORD")),
    ).toBe(true);
  });

  test("T4-02: Compromised Staff Emergency Lockdown & Counter 2 PIN Rotation", async () => {
    const { cookie: treasurerCookie } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(treasurerCookie).toBeTruthy();

    // 1. Inspect users
    const usersRes = await srv.superAdminClient.get<TenantUserSummary[]>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
    );
    assertStatus(usersRes, 200);
    expect(usersRes.data.some((u) => u.id === srv.fixtures.treasurerA.id)).toBe(true);

    // 2. Ban compromised treasurer with reason & expiry
    const banRes = await srv.superAdminClient.patch<any>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.treasurerA.id}/ban`,
      {
        banned: true,
        reason: "Compromised credential containment",
        expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      },
    );
    assertStatus(banRes, 200);

    const blockedSess = await srv.client
      .withCookie(treasurerCookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
      });
    expect(blockedSess.data).toBeNull();

    const { response: bannedSignIn } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(bannedSignIn.ok).toBe(false);

    // 3. Revoke all church sessions
    const revokeRes = await srv.superAdminClient.post<RevokeSessionsResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/revoke-sessions`,
    );
    assertStatus(revokeRes, [200, 201]);

    // 4. Rotate Pastor's Counter 2 PIN
    srv.mailCapture.clear();
    const pinRes = await srv.superAdminClient.post<ResetPinResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorA.id}/reset-pin`,
    );
    assertStatus(pinRes, [200, 201]);
    expect(pinRes.data.emailSent).toBe(true);
    const pin = extractPin(srv.mailCapture.getLast()!);
    expect(pin).toMatch(/^\d{4}$/);

    // 5. Verify scoped audit logs capture ban, revoke, and PIN reset
    const logsRes = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(logsRes, 200);
    const actions = logsRes.data.map((l) => l.action.toUpperCase());
    expect(actions.some((a) => a.includes("BAN"))).toBe(true);
    expect(actions.some((a) => a.includes("REVOKE") || a.includes("SESSION"))).toBe(true);
    expect(actions.some((a) => a.includes("PIN"))).toBe(true);
  });

  test("T4-03: Growing Church Multi-Branch Expansion & Plan Upgrade", async () => {
    // Provision a fresh STARTER church for clean expansion flow
    const createRes = await srv.superAdminClient.post<any>("/api/v1/admin/tenants", {
      name: `Expansion Church ${srv.fixtures.nonce}`,
      slug: `expand-${srv.fixtures.nonce}`,
      subscriptionPlan: "STARTER",
      city: "Kathmandu",
    });
    assertStatus(createRes, [200, 201]);
    const tenantId = createRes.data.id as string;

    // 1. Branch creation hits STARTER quota (1)
    const quotaFail = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${tenantId}/branches`,
      { name: "Pokhara Campus", code: "POK-01", city: "Pokhara" },
    );
    assertStatus(quotaFail, [400, 403]);

    // 2. Upgrade plan to GROWTH
    const planRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${tenantId}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(planRes, 200);

    // 3. Update profile with customDomain & city
    const customDomain = `expand-${srv.fixtures.nonce}.church.np`;
    const profileRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${tenantId}`,
      { city: "Pokhara", country: "Nepal", customDomain },
    );
    assertStatus(profileRes, 200);

    // 4. Create Pokhara Campus branch
    const branchRes = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${tenantId}/branches`,
      { name: "Pokhara Campus", code: "POK-01", city: "Pokhara" },
    );
    assertStatus(branchRes, [200, 201]);

    // 5. Provision Branch Head staff user & verify MailService email uses customDomain
    srv.mailCapture.clear();
    const headEmail = `pokhara.head.${srv.fixtures.nonce}@expand.org.np`;
    const staffRes = await srv.superAdminClient.post<CreateTenantUserResponse>(
      `/api/v1/admin/tenants/${tenantId}/users`,
      {
        name: "Pokhara Campus Head",
        email: headEmail,
        role: "BRANCH_HEAD",
        branchId: branchRes.data.id,
        pin: "5656",
      },
    );
    assertStatus(staffRes, [200, 201]);
    assertEmailDispatched(srv.mailCapture.getLast(), headEmail, [
      `https://${customDomain}`,
      "BRANCH_HEAD",
    ]);

    // 6. Verify final detail view
    const finalDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${tenantId}`,
    );
    assertStatus(finalDetail, 200);
    expect(finalDetail.data.branchesCount).toBe(2);
    expect(finalDetail.data.planLimits).toEqual(PLAN_LIMITS_MAP.GROWTH);
    expect(finalDetail.data.customDomain).toBe(customDomain);
    expect(finalDetail.data.users.some((u) => u.email === headEmail)).toBe(true);
  });

  test("T4-04: Delinquent Tenant Suspension, Session Eviction & Reactivation", async () => {
    // 1. Staff create active sessions
    const { cookie: pCookie } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    const { cookie: cCookie } = await srv.client.signIn(
      srv.fixtures.churchHeadB.email,
      srv.fixtures.churchHeadB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(pCookie).toBeTruthy();
    expect(cCookie).toBeTruthy();

    // 2. Suspend tenant with reason
    const suspendRes = await srv.superAdminClient.patch<Partial<TenantDetailRecord>>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Invoice #402 overdue" },
    );
    assertStatus(suspendRes, 200);
    expect(suspendRes.data.status).toBe("SUSPENDED");
    expect(suspendRes.data.isActive).toBe(false);
    expect(suspendRes.data.suspensionReason).toBe("Invoice #402 overdue");

    const suspendedDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(suspendedDetail, 200);
    expect(suspendedDetail.data.activeSessionsCount).toBe(0);

    // 3. Existing cookies rejected & new sign-ins blocked
    const oldSessionCheck = await srv.client
      .withCookie(pCookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantB.slug },
      });
    expect(oldSessionCheck.data).toBeNull();

    const { response: blockedLogin } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(blockedLogin.ok).toBe(false);

    // 4. Reactivate after payment
    const activateRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );
    assertStatus(activateRes, 200);
    expect(activateRes.data.status).toBe("ACTIVE");
    expect(activateRes.data.suspensionReason).toBeNull();

    const { response: restoredLogin } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(restoredLogin, 200);

    // 5. Audit logs contain suspend + activate timeline
    const logs = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(logs, 200);
    const actions = logs.data.map((l) => l.action.toUpperCase());
    expect(actions.some((a) => a.includes("SUSPEND"))).toBe(true);
    expect(actions.some((a) => a.includes("ACTIVAT"))).toBe(true);
  });

  test("T4-05: Church Offboarding (Archive) & Mistaken-Archive Restoration", async () => {
    const branchCountBefore = (
      await srv.superAdminClient.get<TenantDetailRecord>(
        `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
      )
    ).data.branchesCount;

    // 1. Archive tenant
    const delRes = await srv.superAdminClient.delete(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(delRes, 200);

    const archivedDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(archivedDetail, 200);
    expect(archivedDetail.data.status).toBe("ARCHIVED");
    expect(archivedDetail.data.isActive).toBe(false);
    expect(archivedDetail.data.archivedAt).toBeTruthy();
    expect(archivedDetail.data.activeSessionsCount).toBe(0);

    const { response: blockedDuringArchive } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(blockedDuringArchive.ok).toBe(false);

    // 2. Restore tenant
    const restoreRes = await srv.superAdminClient.post<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/restore`,
    );
    assertStatus(restoreRes, [200, 201]);
    expect(restoreRes.data.status).toBe("ACTIVE");
    expect(restoreRes.data.isActive).toBe(true);
    expect(restoreRes.data.archivedAt).toBeNull();
    expect(restoreRes.data.suspensionReason).toBeNull();
    expect(restoreRes.data.branchesCount).toBe(branchCountBefore);

    const { response: restoredLogin } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(restoredLogin, 200);

    const logs = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(logs, 200);
    const actions = logs.data.map((l) => l.action.toUpperCase());
    expect(actions.some((a) => a.includes("ARCHIV"))).toBe(true);
    expect(actions.some((a) => a.includes("RESTOR"))).toBe(true);
  });

  test("T4-06: Multi-Tenant Isolation & Adversarial Super Admin Security Audit", async () => {
    // 1. Unauthenticated access rejected with 401
    assertStatus(await srv.client.get("/api/v1/admin/tenants"), 401);
    assertStatus(
      await srv.client.patch(`/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`, {
        plan: "ENTERPRISE",
      }),
      401,
    );

    // 2. Role escalation attempts from fresh Pastor B & Member A sessions rejected with 403
    const { cookie: freshPastorBCookie } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    const { cookie: freshMemberACookie } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      srv.fixtures.memberA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(
      await srv.client.withCookie(freshPastorBCookie!).get("/api/v1/admin/tenants"),
      403,
    );
    assertStatus(
      await srv.client
        .withCookie(freshMemberACookie!)
        .post(`/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`, {}),
      403,
    );

    // 3. Cross-tenant IDORs rejected (password-reset, ban, reset-pin, revoke-sessions, branchId)
    srv.mailCapture.clear();
    assertStatus(
      await srv.superAdminClient.post(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
        { userId: srv.fixtures.pastorB.id },
      ),
      [403, 404],
    );
    assertStatus(
      await srv.superAdminClient.patch(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/ban`,
        { banned: true },
      ),
      [403, 404],
    );
    assertStatus(
      await srv.superAdminClient.post(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/reset-pin`,
      ),
      [403, 404],
    );
    assertStatus(
      await srv.superAdminClient.post(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/revoke-sessions`,
      ),
      [403, 404],
    );
    assertStatus(
      await srv.superAdminClient.post(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
        {
          name: "Injected Branch User",
          email: `inj.${srv.fixtures.nonce}@alpha.org.np`,
          role: "BRANCH_HEAD",
          branchId: srv.fixtures.tenantB.branches[0]!.id,
        },
      ),
      [400, 404],
    );
    expect(srv.mailCapture.count()).toBe(0);

    // 4. Circular parent organization rejected
    assertStatus(
      await srv.superAdminClient.patch(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
        { parentOrganizationId: srv.fixtures.tenantA.id },
      ),
      400,
    );

    // 5. Open redirect payloads neutralized
    expect(sanitizeRedirect("//attacker.example/steal")).toBe("/");
    expect(sanitizeRedirect("https://attacker.example")).toBe("/");

    // 6. Zero cross-tenant leakage and zero exposed secrets in Tenant A detail & audit logs
    const detailA = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detailA, 200);
    assertNoSensitiveFields(detailA.data);
    expect(detailA.data.users.some((u) => u.id === srv.fixtures.pastorB.id)).toBe(false);

    const logsA = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(logsA, 200);
    assertAuditLogsScopedToTenant(logsA.data, srv.fixtures.tenantA.id, [
      srv.fixtures.tenantB.id,
    ]);
  });
});
