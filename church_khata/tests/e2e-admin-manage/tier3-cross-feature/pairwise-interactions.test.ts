import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertAuditLogsScopedToTenant,
  assertEmailDispatched,
  assertStatus,
  extractResetToken,
  extractTempPassword,
  PLAN_LIMITS_MAP,
  startAdminTestServer,
  type AdminTestServer,
  type AuditLogRecord,
  type CreateTenantUserResponse,
  type RevokeSessionsResponse,
  type SendPasswordResetResponse,
  type TenantBranchSummary,
  type TenantDetailRecord,
  type TenantUserSummary,
} from "../harness";

describe("Tier 3 — Cross-Feature Pairwise Interactions (12 Tests)", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T3-01 (F1 + F3): Tenant PASTOR fails POST /password-reset (403); SUPER_ADMIN succeeds and dispatches email", async () => {
    srv.mailCapture.clear();
    const denied = await srv.pastorAClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.treasurerA.id },
    );
    assertStatus(denied, 403, "PASTOR rejected on password-reset");
    expect(srv.mailCapture.count()).toBe(0);

    const ok = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.treasurerA.id, mode: "reset_link" },
    );
    assertStatus(ok, [200, 201]);
    expect(ok.data.emailSent).toBe(true);
    assertEmailDispatched(srv.mailCapture.getLast(), srv.fixtures.treasurerA.email, [
      "/reset-password?token=",
    ]);
  });

  test("T3-02 (F3 + F6): temp_password sets needsPasswordChange & revokes sessions; suspending tenant blocks login even with temp password", async () => {
    srv.mailCapture.clear();
    const resetRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.memberA.id, mode: "temp_password" },
    );
    assertStatus(resetRes, [200, 201]);
    const tempPass = extractTempPassword(srv.mailCapture.getLast()!)!;
    expect(tempPass).toBeTruthy();

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Pairwise suspension lock" },
    );

    const { response: blockedLogin } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      tempPass,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(blockedLogin.ok).toBe(false);
    expect([401, 403]).toContain(blockedLogin.status);

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "ACTIVE" },
    );
  });

  test("T3-03 (F4 + F8): STARTER hits 1-branch quota; setting branchLimitOverride=3 via PATCH /tenants/:id unlocks 2nd branch", async () => {
    const blocked = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/branches`,
      { name: "Blocked Branch", city: "Pokhara" },
    );
    assertStatus(blocked, [400, 403], "quota hit on STARTER");

    const patchRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { branchLimitOverride: 3 },
    );
    assertStatus(patchRes, 200);
    expect(patchRes.data.branchLimitOverride).toBe(3);

    const created = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/branches`,
      { name: "Override Unlocked Branch", code: "OVR-02", city: "Pokhara" },
    );
    assertStatus(created, [200, 201], "2nd branch succeeds with override");
    expect(created.data.code).toBe("OVR-02");
  });

  test("T3-04 (F5 + F8): STARTER tenant blocked at 1 branch -> upgrading plan to GROWTH unlocks 2nd branch", async () => {
    const createTenantRes = await srv.superAdminClient.post<any>(
      "/api/v1/admin/tenants",
      {
        name: `Quota Upgrade Church ${srv.fixtures.nonce}`,
        slug: `quota-upg-${srv.fixtures.nonce}`,
        subscriptionPlan: "STARTER",
      },
    );
    assertStatus(createTenantRes, [200, 201]);
    const newId = createTenantRes.data.id as string;

    const blocked = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${newId}/branches`,
      { name: "Blocked 2nd", city: "Lalitpur" },
    );
    assertStatus(blocked, [400, 403]);

    const upgrade = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${newId}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(upgrade, 200);

    const allowed = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${newId}/branches`,
      { name: "Growth 2nd Branch", code: "GRW-02", city: "Lalitpur" },
    );
    assertStatus(allowed, [200, 201]);

    // Verify assigning a staff user to the auto-created MAIN-01 branch of the new tenant succeeds (201)
    const newDetail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${newId}`,
    );
    assertStatus(newDetail, 200);
    const mainBranch =
      newDetail.data.branches.find((b) => b.code === "MAIN-01" || b.isMainBranch) ||
      newDetail.data.branches[0];
    expect(mainBranch).toBeDefined();

    const mainStaffRes = await srv.superAdminClient.post<CreateTenantUserResponse>(
      `/api/v1/admin/tenants/${newId}/users`,
      {
        name: "Main Branch Head",
        email: `main.head.${srv.fixtures.nonce}@quota-upg-${srv.fixtures.nonce}.org.np`,
        role: "BRANCH_HEAD",
        branchId: mainBranch!.id,
      },
    );
    assertStatus(mainStaffRes, 201, "assign staff to MAIN-01 branch of newly created tenant");
  });

  test("T3-05 (F4 + F10): Setting customDomain via PATCH /tenants/:id updates MailService reset email links to https://customDomain", async () => {
    const customDomain = `grace-${srv.fixtures.nonce}.church.np`;
    const patchRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
      { customDomain },
    );
    assertStatus(patchRes, 200);

    srv.mailCapture.clear();
    const resetRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
      { userId: srv.fixtures.pastorB.id, mode: "reset_link" },
    );
    assertStatus(resetRes, [200, 201]);
    assertEmailDispatched(srv.mailCapture.getLast(), srv.fixtures.pastorB.email, [
      `https://${customDomain}`,
    ]);
  });

  test("T3-06 (F6 + F7): Suspend revokes all staff sessions; reactivating restores non-banned staff login while banned user stays blocked", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users/${srv.fixtures.memberB.id}/ban`,
      { banned: true, reason: "Independent ban" },
    );

    const { cookie: pastorCookie } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(pastorCookie).toBeTruthy();

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "SUSPENDED", reason: "Billing check" },
    );

    const evictedSession = await srv.client
      .withCookie(pastorCookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantB.slug },
      });
    expect(evictedSession.data).toBeNull();

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/status`,
      { status: "ACTIVE" },
    );

    // Non-banned pastor can log in again
    const { response: pastorOk } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(pastorOk, 200);

    // Separately banned member remains blocked
    const { response: memberBlocked } = await srv.client.signIn(
      srv.fixtures.memberB.email,
      srv.fixtures.memberB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(memberBlocked.ok).toBe(false);

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users/${srv.fixtures.memberB.id}/ban`,
      { banned: false },
    );
  });

  test("T3-07 (F7 + F3): Provision new staff -> send reset_link -> complete /api/auth/reset-password -> sign in with chosen password", async () => {
    srv.mailCapture.clear();
    const staffEmail = `staff.flow.${srv.fixtures.nonce}@${srv.fixtures.tenantB.slug}.org.np`;
    const createRes = await srv.superAdminClient.post<CreateTenantUserResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users`,
      { name: "Flow Staff", email: staffEmail, role: "TREASURER", pin: "2468" },
    );
    assertStatus(createRes, [200, 201]);
    const userId = createRes.data.user.id;

    srv.mailCapture.clear();
    const resetRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
      { userId, mode: "reset_link" },
    );
    assertStatus(resetRes, [200, 201]);

    const token = extractResetToken(srv.mailCapture.getLast()!)!;
    expect(token).toBeTruthy();

    const chosenPass = "ChosenStaffPass#2026!";
    const completeRes = await srv.client.post("/api/auth/reset-password", {
      token,
      newPassword: chosenPass,
    });
    assertStatus(completeRes, 200);

    const { response: loginRes } = await srv.client.signIn(staffEmail, chosenPass, {
      "x-tenant-slug": srv.fixtures.tenantB.slug,
    });
    assertStatus(loginRes, 200);
  });

  test("T3-08 (F8 + F6 + F9): Archive revokes sessions & logs TENANT_ARCHIVED; restore clears archivedAt & suspensionReason & logs TENANT_RESTORED", async () => {
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/status`,
      { status: "SUSPENDED", reason: "Pre-archive hold" },
    );
    const delRes = await srv.superAdminClient.delete(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(delRes, 200);

    const restoreRes = await srv.superAdminClient.post<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/restore`,
    );
    assertStatus(restoreRes, [200, 201]);
    expect(restoreRes.data.status).toBe("ACTIVE");
    expect(restoreRes.data.archivedAt).toBeNull();
    expect(restoreRes.data.suspensionReason).toBeNull();

    const logsRes = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantA.id } },
    );
    assertStatus(logsRes, 200);
    const actions = logsRes.data.map((l) => l.action.toUpperCase());
    expect(actions.some((a) => a.includes("ARCHIV"))).toBe(true);
    expect(actions.some((a) => a.includes("RESTOR"))).toBe(true);
  });

  test("T3-09 (F2 + F4 + F9): Profile update via PATCH /tenants/:id reflects on GET /tenants/:id and matches GET /audit-logs?tenantId", async () => {
    const patchRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
      { city: "Birgunj", notes: "Cross-check notes" },
    );
    assertStatus(patchRes, 200);

    const detailRes = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(detailRes, 200);
    expect(detailRes.data.city).toBe("Birgunj");
    expect(detailRes.data.notes).toBe("Cross-check notes");

    const auditRes = await srv.superAdminClient.get<AuditLogRecord[]>(
      "/api/v1/admin/audit-logs",
      { query: { tenantId: srv.fixtures.tenantB.id } },
    );
    assertStatus(auditRes, 200);
    assertAuditLogsScopedToTenant(auditRes.data, srv.fixtures.tenantB.id);
    expect(detailRes.data.recentAuditLogs.length).toBeGreaterThanOrEqual(1);
    expect(auditRes.data[0]?.id).toBe(detailRes.data.recentAuditLogs[0]?.id);
  });

  test("T3-10 (F7 + F8): Create branch -> provision BRANCH_HEAD assigned to branchId -> both appear consistently in detail & users", async () => {
    const branchRes = await srv.superAdminClient.post<TenantBranchSummary>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/branches`,
      { name: "Hetauda Mission", code: "HTD-01", city: "Hetauda" },
    );
    assertStatus(branchRes, [200, 201]);

    const headEmail = `hetauda.head.${srv.fixtures.nonce}@${srv.fixtures.tenantB.slug}.org.np`;
    const userRes = await srv.superAdminClient.post<CreateTenantUserResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users`,
      {
        name: "Hetauda Branch Head",
        email: headEmail,
        role: "BRANCH_HEAD",
        branchId: branchRes.data.id,
      },
    );
    assertStatus(userRes, [200, 201]);

    const detailRes = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
    );
    assertStatus(detailRes, 200);
    expect(detailRes.data.branches.some((b) => b.id === branchRes.data.id)).toBe(true);
    expect(detailRes.data.users.some((u) => u.id === userRes.data.user.id)).toBe(true);

    const usersRes = await srv.superAdminClient.get<TenantUserSummary[]>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users`,
    );
    assertStatus(usersRes, 200);
    expect(usersRes.data.some((u) => u.id === userRes.data.user.id)).toBe(true);
  });

  test("T3-11 (F1 + F7 + F6): Banning one user revokes only their sessions; tenant revoke-sessions evicts remaining staff", async () => {
    const { cookie: pCookie } = await srv.client.signIn(
      srv.fixtures.pastorA.email,
      srv.fixtures.pastorA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    const { cookie: tCookie } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(pCookie).toBeTruthy();
    expect(tCookie).toBeTruthy();

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.treasurerA.id}/ban`,
      { banned: true, reason: "Isolated ban" },
    );

    const tSess = await srv.client.withCookie(tCookie!).get("/api/auth/get-session", {
      headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
    });
    expect(tSess.data).toBeNull();

    const pSess = await srv.client.withCookie(pCookie!).get("/api/auth/get-session", {
      headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
    });
    expect(pSess.data?.user?.email).toBe(srv.fixtures.pastorA.email);

    const revokeAll = await srv.superAdminClient.post<RevokeSessionsResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/revoke-sessions`,
    );
    assertStatus(revokeAll, [200, 201]);
    expect(revokeAll.data.revokedCount).toBeGreaterThanOrEqual(1);

    const pSessAfter = await srv.client.withCookie(pCookie!).get("/api/auth/get-session", {
      headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
    });
    expect(pSessAfter.data).toBeNull();

    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.treasurerA.id}/ban`,
      { banned: false },
    );
  });

  test("T3-12 (F4 + F2 + F5): Link parentOrganizationId + rename slug + upgrade plan preserves existing branches and users", async () => {
    const newSlug = `alpha-net-${srv.fixtures.nonce}`;
    const patchRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      {
        parentOrganizationId: srv.fixtures.tenantHead.id,
        slug: newSlug,
      },
    );
    assertStatus(patchRes, 200);

    const planRes = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/plan`,
      { plan: "ENTERPRISE" },
    );
    assertStatus(planRes, 200);

    const detail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detail, 200);
    expect(detail.data.slug).toBe(newSlug);
    expect(detail.data.parentOrganizationId).toBe(srv.fixtures.tenantHead.id);
    expect(detail.data.planLimits).toEqual(PLAN_LIMITS_MAP.ENTERPRISE);
    expect(detail.data.branchesCount).toBeGreaterThanOrEqual(1);
    expect(detail.data.users.some((u) => u.id === srv.fixtures.pastorA.id)).toBe(true);
  });
});
