import { describe, test, expect, beforeAll, afterAll, mock } from "bun:test";
import { INestApplication } from "@nestjs/common";
import { eq, like } from "drizzle-orm";
import { getDb, schema } from "@church-khata/db";
import { hashPassword } from "better-auth/crypto";
import { bootstrap } from "../src/main";
import { MailService, getSharedMailService } from "../src/modules/admin/services/mail.service";

function extractCookiePair(res: Response): string {
  const getSetCookie = (res.headers as any).getSetCookie;
  const rawList: string[] =
    typeof getSetCookie === "function"
      ? getSetCookie.call(res.headers)
      : [res.headers.get("set-cookie") || ""].filter(Boolean);

  return rawList
    .map((entry) => entry.split(";")[0].trim())
    .filter(Boolean)
    .join("; ");
}

describe("Admin HTTP API & Better Auth Hooks (Live NestJS + Postgres)", () => {
  let app: INestApplication;
  let baseUrl = "";
  let superAdminCookie = "";
  let pastorCookie = "";
  const createdOrgIds: string[] = [];
  const createdVerificationIdentifiers: string[] = [];
  const sentEmails: any[] = [];
  let originalTransporter: any = null;
  let originalSharedTransporter: any = null;
  let diMailService: MailService;

  const uniqueTag = `m1-${Date.now()}`;
  const testSlug = `test-church-${uniqueTag}`;
  const testContactEmail = `pastor-${uniqueTag}@testchurch.org.np`;
  const staffEmail = `treasurer-${uniqueTag}@testchurch.org.np`;

  beforeAll(async () => {
    app = await bootstrap();
    await app.listen(0);
    const address = app.getHttpServer().address();
    const port = typeof address === "string" ? address : address.port;
    baseUrl = `http://localhost:${port}`;

    diMailService = app.get(MailService);
    const sharedMail = getSharedMailService();

    const captureSendMail = mock(async (mailOptions: any) => {
      sentEmails.push(mailOptions);
      return { messageId: `<test-${sentEmails.length}@churchkhata.test>` };
    });

    originalTransporter = (diMailService as any).transporter;
    originalSharedTransporter = (sharedMail as any).transporter;
    (diMailService as any).transporter = { sendMail: captureSendMail };
    (sharedMail as any).transporter = { sendMail: captureSendMail };

    // Sign in as seeded Super Admin
    const saRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@churchkhata.org.np",
        password: process.env.SUPER_ADMIN_PASSWORD || "Sachin@2026!",
      }),
    });
    expect(saRes.status).toBe(200);
    superAdminCookie = extractCookiePair(saRes);
    expect(superAdminCookie).toContain("better-auth.session_token=");

    // Sign in as seeded tenant pastor (non-super-admin)
    const pastorRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": "sachin",
      },
      body: JSON.stringify({
        email: "pastor@sachin.org.np",
        password: "Sachin@2026!",
      }),
    });
    expect(pastorRes.status).toBe(200);
    pastorCookie = extractCookiePair(pastorRes);
    expect(pastorCookie).toContain("better-auth.session_token=");
  });

  afterAll(async () => {
    const db = getDb();
    for (const orgId of createdOrgIds) {
      await db.delete(schema.organization).where(eq(schema.organization.id, orgId));
    }
    for (const identifier of createdVerificationIdentifiers) {
      await db
        .delete(schema.verification)
        .where(eq(schema.verification.identifier, identifier));
    }
    await db
      .delete(schema.verification)
      .where(like(schema.verification.identifier, "reset-password:%"));

    if (diMailService && originalTransporter) {
      (diMailService as any).transporter = originalTransporter;
    }
    if (originalSharedTransporter) {
      (getSharedMailService() as any).transporter = originalSharedTransporter;
    }
    if (app) {
      await app.close();
    }
  });

  test("enforces SuperAdminGuard: 401 unauthenticated, 403 non-super-admin, 200 Super Admin", async () => {
    const unauthRes = await fetch(`${baseUrl}/api/v1/admin/tenants`);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      headers: { cookie: pastorCookie },
    });
    expect(forbiddenRes.status).toBe(403);

    const okRes = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      headers: { cookie: superAdminCookie },
    });
    expect(okRes.status).toBe(200);
    const tenants = await okRes.json();
    expect(Array.isArray(tenants)).toBe(true);
    expect(tenants.length).toBeGreaterThan(0);
  });

  test("handles non-UUID tenant IDs with 404 instead of 500", async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/tenants/not-a-uuid`, {
      headers: { cookie: superAdminCookie },
    });
    expect(res.status).toBe(404);
  });

  test("executes full tenant management Contracts #1-#13, IDOR checks, reset_link redemption, and suspension enforcement", async () => {
    const db = getDb();

    // 1. Create tenant
    const createRes = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({
        name: `Test Church ${uniqueTag}`,
        slug: testSlug,
        denomination: "Evangelical",
        subscriptionPlan: "STARTER",
        contactEmail: testContactEmail,
        contactPhone: "+977-9800000123",
      }),
    });
    expect(createRes.status).toBe(201);
    const createdTenant = await createRes.json();
    const tenantId = createdTenant.id as string;
    createdOrgIds.push(tenantId);
    expect(createdTenant.slug).toBe(testSlug);
    expect(createdTenant.emailSent).toBe(true);

    // Verify pinHash in Postgres is hashed (never plaintext 4-digit PIN)
    const [createdPastorRow] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.email, testContactEmail))
      .limit(1);
    expect(createdPastorRow).toBeDefined();
    expect(createdPastorRow.pinHash).toBeDefined();
    expect(createdPastorRow.pinHash).not.toMatch(/^\d{4}$/);

    // 2. Contract #1: GET /api/v1/admin/tenants/:id
    const detailRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      headers: { cookie: superAdminCookie },
    });
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.id).toBe(tenantId);
    expect(detail.isActive).toBe(true);
    expect(detail.planLimits).toEqual({
      maxMembers: 200,
      maxBranches: 1,
      monthlyPriceNpr: 3500,
    });
    expect(Array.isArray(detail.branches)).toBe(true);
    expect(Array.isArray(detail.users)).toBe(true);
    expect(Array.isArray(detail.recentAuditLogs)).toBe(true);
    expect(detail.users[0].organizationRole).toBe("owner");

    // 3. Contract #2: PATCH /api/v1/admin/tenants/:id (valid + error cases)
    const selfParentRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ parentOrganizationId: tenantId }),
    });
    expect(selfParentRes.status).toBe(400);

    const dupSlugRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ slug: "sachin" }),
    });
    expect(dupSlugRes.status).toBe(409);

    const updateRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({
        city: "Lalitpur",
        country: "Nepal",
        notes: "Verified church profile",
        memberLimitOverride: 350,
      }),
    });
    expect(updateRes.status).toBe(200);
    const updatedDetail = await updateRes.json();
    expect(updatedDetail.city).toBe("Lalitpur");
    expect(updatedDetail.notes).toBe("Verified church profile");
    expect(updatedDetail.memberLimitOverride).toBe(350);

    // 4. Contract #3: POST /api/v1/admin/tenants/:id/password-reset (reset_link + IDOR + redemption)
    const idorResetRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ email: "pastor@sachin.org.np", mode: "reset_link" }),
      },
    );
    expect(idorResetRes.status).toBe(404);

    const emailCountBeforeReset = sentEmails.length;
    const resetLinkRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ mode: "reset_link" }),
      },
    );
    expect(resetLinkRes.status).toBe(201);
    const resetLinkPayload = await resetLinkRes.json();
    expect(resetLinkPayload.success).toBe(true);
    expect(resetLinkPayload.mode).toBe("reset_link");
    expect(resetLinkPayload.recipientEmail).toBe(testContactEmail);
    expect(resetLinkPayload.emailSent).toBe(true);

    const resetEmailSent = sentEmails[emailCountBeforeReset];
    expect(resetEmailSent.to).toBe(testContactEmail);
    expect(resetEmailSent.text).toContain("/reset-password?token=");
    expect(resetEmailSent.text).not.toContain("Temporary Password");

    // Extract token and verify Better Auth /api/auth/reset-password works and clears needsPasswordChange
    const tokenMatch = resetEmailSent.text.match(/reset-password\?token=([a-f0-9]+)/i);
    expect(tokenMatch).not.toBeNull();
    const resetToken = tokenMatch![1];
    createdVerificationIdentifiers.push(`reset-password:${resetToken}`);

    const baResetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: resetToken,
        newPassword: "NewSecurePassword@2026!",
      }),
    });
    expect(baResetRes.status).toBe(200);

    const [afterBaResetUser] = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, createdPastorRow.id))
      .limit(1);
    expect(afterBaResetUser.needsPasswordChange).toBe(false);

    // Also test temp_password mode
    const tempPwRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({
          userId: createdPastorRow.id,
          mode: "temp_password",
        }),
      },
    );
    expect(tempPwRes.status).toBe(201);
    const tempPwPayload = await tempPwRes.json();
    expect(tempPwPayload.mode).toBe("temp_password");
    expect(tempPwPayload.emailSent).toBe(true);

    // 5. Contract #11 & #4: POST & GET /api/v1/admin/tenants/:id/users
    const createStaffRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/users`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({
          name: "Staff Treasurer",
          email: staffEmail,
          role: "TREASURER",
        }),
      },
    );
    expect(createStaffRes.status).toBe(201);
    const createdStaff = await createStaffRes.json();
    expect(createdStaff.user.email).toBe(staffEmail);
    expect(createdStaff.emailSent).toBe(true);

    const listUsersRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/users`,
      { headers: { cookie: superAdminCookie } },
    );
    expect(listUsersRes.status).toBe(200);
    const usersList = await listUsersRes.json();
    expect(usersList.length).toBe(2);

    // 6. Contract #5 & #12 & #6: ban, reset-pin, revoke-sessions
    const banRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/users/${createdStaff.user.id}/ban`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ banned: true, reason: "Temporary hold" }),
      },
    );
    expect(banRes.status).toBe(200);
    const bannedStaff = await banRes.json();
    expect(bannedStaff.banned).toBe(true);
    expect(bannedStaff.banReason).toBe("Temporary hold");

    const resetPinRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/users/${createdStaff.user.id}/reset-pin`,
      {
        method: "POST",
        headers: { cookie: superAdminCookie },
      },
    );
    expect(resetPinRes.status).toBe(201);
    const resetPinPayload = await resetPinRes.json();
    expect(resetPinPayload.success).toBe(true);
    expect(resetPinPayload.recipientEmail).toBe(staffEmail);

    const revokeTenantRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/revoke-sessions`,
      {
        method: "POST",
        headers: { cookie: superAdminCookie },
      },
    );
    expect(revokeTenantRes.status).toBe(201);
    const revokeTenantPayload = await revokeTenantRes.json();
    expect(revokeTenantPayload.success).toBe(true);
    expect(typeof revokeTenantPayload.revokedCount).toBe("number");

    // 7. Contract #13 & #8: branch quota on STARTER -> upgrade plan to GROWTH -> branch creation succeeds
    const quotaFailBranchRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ name: "Overflow Branch" }),
      },
    );
    expect(quotaFailBranchRes.status).toBe(400);

    const badPlanRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/plan`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ plan: "INVALID_TIER" }),
      },
    );
    expect(badPlanRes.status).toBe(400);

    const upgradePlanRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/plan`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ plan: "GROWTH" }),
      },
    );
    expect(upgradePlanRes.status).toBe(200);

    const createBranchRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ name: "Pokhara Campus" }),
      },
    );
    expect(createBranchRes.status).toBe(201);
    const createdBranch = await createBranchRes.json();
    expect(createdBranch.name).toBe("Pokhara Campus");

    // 8. Contract #7 & #9 & Auth isActive Enforcement:
    // First sign in as the new tenant's pastor to obtain a live tenant session cookie
    // Reset pastor password via Better Auth /reset-password or use known password by updating via Better Auth flow
    const tempEmailPayload = sentEmails.find(
      (m) => m.to === testContactEmail && m.text.includes("Temporary Password:"),
    );
    const tempPwMatch = tempEmailPayload.text.match(/Temporary Password:\s*(\S+)/);
    const pastorTempPassword = tempPwMatch![1];

    const tenantLoginRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": testSlug,
      },
      body: JSON.stringify({
        email: testContactEmail,
        password: pastorTempPassword,
      }),
    });
    expect(tenantLoginRes.status).toBe(200);
    const tenantUserCookie = extractCookiePair(tenantLoginRes);

    // Suspend the tenant -> must revoke active sessions and block future logins + existing cookies
    const suspendRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ status: "SUSPENDED", reason: "Compliance audit" }),
      },
    );
    expect(suspendRes.status).toBe(200);
    const suspendedPayload = await suspendRes.json();
    expect(suspendedPayload.status).toBe("SUSPENDED");
    expect(suspendedPayload.suspensionReason).toBe("Compliance audit");

    // Verify existing tenant session cookie is rejected on tenant portal routes
    const blockedSessionRes = await fetch(`${baseUrl}/api/v1/finance/funds`, {
      headers: {
        cookie: tenantUserCookie,
        "x-tenant-slug": testSlug,
      },
    });
    expect(blockedSessionRes.status).toBe(403);

    // Verify suspended tenant user cannot sign in (both with x-tenant-slug and without x-tenant-slug)
    const suspendedLoginWithSlug = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": testSlug,
      },
      body: JSON.stringify({
        email: testContactEmail,
        password: pastorTempPassword,
      }),
    });
    expect(suspendedLoginWithSlug.status).toBe(401);

    const suspendedLoginWithoutSlug = await fetch(
      `${baseUrl}/api/auth/sign-in/email`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testContactEmail,
          password: pastorTempPassword,
        }),
      },
    );
    expect(suspendedLoginWithoutSlug.status).toBe(401);

    // Verify Super Admin CAN still restore the suspended/archived tenant
    const archiveRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      method: "DELETE",
      headers: { cookie: superAdminCookie },
    });
    expect(archiveRes.status).toBe(200);

    const restoreRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/restore`,
      {
        method: "POST",
        headers: {
          cookie: superAdminCookie,
          "x-tenant-id": tenantId,
        },
      },
    );
    expect(restoreRes.status).toBe(201);
    const restoredDetail = await restoreRes.json();
    expect(restoredDetail.isActive).toBe(true);
    expect(restoredDetail.status).toBe("ACTIVE");

    // 9. Contract #10: GET /api/v1/admin/audit-logs?tenantId=...
    const auditRes = await fetch(
      `${baseUrl}/api/v1/admin/audit-logs?tenantId=${tenantId}`,
      { headers: { cookie: superAdminCookie } },
    );
    expect(auditRes.status).toBe(200);
    const logs = await auditRes.json();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.every((l: any) => l.tenantId === tenantId)).toBe(true);
  }, 15000);

  test("Better Auth /api/auth/request-password-reset invokes sendResetPassword hook via MailService", async () => {
    const beforeCount = sentEmails.length;
    const res = await fetch(`${baseUrl}/api/auth/request-password-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "pastor@sachin.org.np",
        redirectTo: "http://sachin.localhost:3002/reset-password",
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe(true);

    expect(sentEmails.length).toBe(beforeCount + 1);
    const mail = sentEmails[beforeCount];
    expect(mail.to).toBe("pastor@sachin.org.np");
    expect(mail.subject).toContain("Password Reset Link");
    expect(mail.text).toContain("sachin.localhost:3002/reset-password?token=");
  });

  test("shares the exact same MailService singleton between NestJS DI and Better Auth", () => {
    expect(diMailService).toBe(getSharedMailService());
  });

  test("Iteration 2 HTTP fixes: SA session survival on suspend/restore, 409 duplicate branch code, redirectTo open-redirect block, DTO type guards, churchMember-only suspension block, and post-mail WARNING audit logs", async () => {
    const db = getDb();
    const iterTag = `it2-${Date.now()}`;
    const iterSlug = `iter2-${iterTag}`;
    const iterEmail = `pastor-${iterTag}@iter2.org.np`;

    // Create a GROWTH tenant for live Iteration 2 checks
    const createRes = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({
        name: `Iter2 Church ${iterTag}`,
        slug: iterSlug,
        subscriptionPlan: "GROWTH",
        contactEmail: iterEmail,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const tenantId = created.id as string;
    createdOrgIds.push(tenantId);

    // Bug #1: Super Admin inspects tenant with x-tenant-slug, suspends it, then immediately restores with SAME cookie
    const saInspectRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}`, {
      headers: {
        cookie: superAdminCookie,
        "x-tenant-slug": iterSlug,
      },
    });
    expect(saInspectRes.status).toBe(200);

    const saSuspendRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ status: "SUSPENDED", reason: "SA survival check" }),
    });
    expect(saSuspendRes.status).toBe(200);

    const saRestoreRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/restore`, {
      method: "POST",
      headers: {
        cookie: superAdminCookie,
        "x-tenant-id": tenantId,
      },
    });
    expect(saRestoreRes.status).toBe(201);

    // Also verify repository-level SA exclusion when SA session explicitly has activeOrganizationId = tenantId
    const saLoginWithSlugRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": iterSlug,
      },
      body: JSON.stringify({
        email: "superadmin@churchkhata.org.np",
        password: process.env.SUPER_ADMIN_PASSWORD || "Sachin@2026!",
      }),
    });
    expect(saLoginWithSlugRes.status).toBe(200);
    const saSlugCookie = extractCookiePair(saLoginWithSlugRes);

    const saRevokeTenantRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/revoke-sessions`,
      { method: "POST", headers: { cookie: saSlugCookie } },
    );
    expect(saRevokeTenantRes.status).toBe(201);

    const saSuspendWithSlugCookie = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: saSlugCookie },
        body: JSON.stringify({ status: "SUSPENDED", reason: "SA activeOrgId exclusion" }),
      },
    );
    expect(saSuspendWithSlugCookie.status).toBe(200);

    const saRestoreWithSlugCookie = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${tenantId}/restore`,
      {
        method: "POST",
        headers: { cookie: saSlugCookie, "x-tenant-id": tenantId },
      },
    );
    expect(saRestoreWithSlugCookie.status).toBe(201);

    // Bug #2: Duplicate branch code returns 409 (not 500)
    const dupMainRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ name: "Duplicate Main", code: "MAIN-01" }),
    });
    expect(dupMainRes.status).toBe(409);

    // Auto-generated BR-XX collision also returns 409 with effective code (not undefined / 500)
    const explicitBr02Res = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ name: "Explicit BR-02", code: "BR-02" }),
    });
    expect(explicitBr02Res.status).toBe(201);

    // Now there are 2 branches (MAIN-01, BR-02) -> wait, next auto code is BR-03; create BR-03 explicitly then omit code to collide on BR-04?
    // Actually: create explicit BR-03 first when 2 branches exist (MAIN-01, BR-02) -> creates BR-03 (3 branches -> next auto is BR-04).
    // Even simpler: create explicit BR-03? Wait: if 2 branches exist (MAIN-01, BR-02), omit code -> BR-03 succeeds (now 3 branches).
    // If we create explicit BR-03 BEFORE creating BR-02: wait, right now we have MAIN-01 and BR-02 (length=2). Next omit code -> BR-03.
    // Let's create explicit BR-04 right now (length=2 -> becomes length=3: MAIN-01, BR-02, BR-04), then omit code -> auto generates BR-04 -> collides!
    const explicitBr04Res = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ name: "Explicit BR-04", code: "BR-04" }),
    });
    expect(explicitBr04Res.status).toBe(201);

    const autoCollideRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({ name: "Auto Collide BR-04" }),
    });
    expect(autoCollideRes.status).toBe(409);
    const autoCollideBody = await autoCollideRes.json();
    expect(autoCollideBody.message).toContain("BR-04");
    expect(autoCollideBody.message).not.toContain("undefined");

    // Bug #3: Open redirect & backslash redirectTo blocked with 400
    for (const badRedirect of [
      "https://evil.com/steal-token",
      "http://attacker.example/reset",
      "/\\evil.com/steal",
      "//evil.com/steal",
    ]) {
      const badRedirRes = await fetch(
        `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: superAdminCookie,
          },
          body: JSON.stringify({ mode: "reset_link", redirectTo: badRedirect }),
        },
      );
      expect(badRedirRes.status).toBe(400);
    }

    // Bug #5: Wrong-type JSON DTO inputs return 400 (not 500)
    const badTypeRequests: Array<[string, string, unknown]> = [
      ["PATCH", `/api/v1/admin/tenants/${tenantId}`, { name: 12345 }],
      ["PATCH", `/api/v1/admin/tenants/${tenantId}`, { slug: 12345 }],
      ["POST", `/api/v1/admin/tenants/${tenantId}/password-reset`, { redirectTo: 12345 }],
      ["POST", `/api/v1/admin/tenants/${tenantId}/users`, { name: 12345, email: "x@y.com", role: "TREASURER" }],
      ["POST", `/api/v1/admin/tenants/${tenantId}/branches`, { name: 12345 }],
    ];
    for (const [method, path, payload] of badTypeRequests) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify(payload),
      });
      expect(res.status).toBe(400);
    }

    // Bug #4: churchMember-only (user.organizationId = null) blocked when tenant is suspended and tenantSlug is null
    const memberOnlyId = crypto.randomUUID();
    const memberOnlyEmail = `member-only-${iterTag}@iter2.org.np`;
    const memberOnlyPwHash = await hashPassword("MemberPass@2026!");
    await db.insert(schema.user).values({
      id: memberOnlyId,
      name: "Member Only User",
      email: memberOnlyEmail,
      emailVerified: true,
      role: "TREASURER",
      organizationId: null,
    });
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      userId: memberOnlyId,
      providerId: "credential",
      accountId: memberOnlyId,
      password: memberOnlyPwHash,
    });
    await db.insert(schema.churchMember).values({
      id: crypto.randomUUID(),
      userId: memberOnlyId,
      organizationId: tenantId,
      role: "member",
      createdAt: new Date(),
    });

    try {
      // Active tenant -> sign-in without x-tenant-slug succeeds
      const activeLogin = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: memberOnlyEmail, password: "MemberPass@2026!" }),
      });
      expect(activeLogin.status).toBe(200);
      const memberCookie = extractCookiePair(activeLogin);

      // Suspend tenant
      const suspendMemberOrg = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ status: "SUSPENDED", reason: "Member-only check" }),
      });
      expect(suspendMemberOrg.status).toBe(200);

      // Existing session without x-tenant-slug returns null (and new sign-in without slug returns 401)
      const staleSessionRes = await fetch(`${baseUrl}/api/auth/get-session`, {
        headers: { cookie: memberCookie },
      });
      expect(staleSessionRes.status).toBe(200);
      expect(await staleSessionRes.json()).toBeNull();

      const blockedNoSlugLogin = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: memberOnlyEmail, password: "MemberPass@2026!" }),
      });
      expect(blockedNoSlugLogin.status).toBe(401);

      // Restore tenant for remaining checks
      const restoreAgain = await fetch(`${baseUrl}/api/v1/admin/tenants/${tenantId}/restore`, {
        method: "POST",
        headers: { cookie: superAdminCookie },
      });
      expect(restoreAgain.status).toBe(201);
    } finally {
      await db.delete(schema.user).where(eq(schema.user.id, memberOnlyId));
    }

    // Fix #6: Post-mail WARNING audit log when SMTP delivery fails (reset_link, temp_password, createTenantUser, resetUserPin)
    const activeCaptureTransporter = (diMailService as any).transporter;
    (diMailService as any).transporter = {
      sendMail: mock(async () => {
        throw new Error("SMTP connection refused");
      }),
    };

    try {
      const failResetLink = await fetch(
        `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: superAdminCookie },
          body: JSON.stringify({ mode: "reset_link" }),
        },
      );
      expect(failResetLink.status).toBe(201);
      expect((await failResetLink.json()).emailSent).toBe(false);

      const failTempPw = await fetch(
        `${baseUrl}/api/v1/admin/tenants/${tenantId}/password-reset`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: superAdminCookie },
          body: JSON.stringify({ mode: "temp_password" }),
        },
      );
      expect(failTempPw.status).toBe(201);
      expect((await failTempPw.json()).emailSent).toBe(false);

      const failStaffRes = await fetch(
        `${baseUrl}/api/v1/admin/tenants/${tenantId}/users`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", cookie: superAdminCookie },
          body: JSON.stringify({
            name: "SMTP Fail Staff",
            email: `smtp-fail-${iterTag}@iter2.org.np`,
            role: "TREASURER",
          }),
        },
      );
      expect(failStaffRes.status).toBe(201);
      const failStaffBody = await failStaffRes.json();
      expect(failStaffBody.emailSent).toBe(false);

      const failPinRes = await fetch(
        `${baseUrl}/api/v1/admin/tenants/${tenantId}/users/${failStaffBody.user.id}/reset-pin`,
        {
          method: "POST",
          headers: { cookie: superAdminCookie },
        },
      );
      expect(failPinRes.status).toBe(201);
      expect((await failPinRes.json()).emailSent).toBe(false);

      const auditRes = await fetch(
        `${baseUrl}/api/v1/admin/audit-logs?tenantId=${tenantId}`,
        { headers: { cookie: superAdminCookie } },
      );
      expect(auditRes.status).toBe(200);
      const logs = (await auditRes.json()) as any[];

      for (const action of [
        "PASSWORD_RESET_LINK_SENT",
        "STAFF_PASSWORD_RESET",
        "STAFF_ACCOUNT_CREATED",
        "STAFF_COUNTER_PIN_RESET",
      ]) {
        const entry = logs.find((l) => l.action === action);
        expect(entry).toBeDefined();
        expect(entry.status).toBe("WARNING");
        expect(entry.details?.emailSent).toBe(false);
        expect(entry.details?.error).toBe("SMTP connection refused");
        // No misleading SUCCESS entry for the same failed dispatch
        expect(
          logs.some(
            (l) =>
              l.action === action &&
              l.status === "SUCCESS" &&
              l.details?.emailSent === false,
          ),
        ).toBe(false);
      }
    } finally {
      (diMailService as any).transporter = activeCaptureTransporter;
    }
  }, 15000);

  test("M1 HTTP E2E: /api/v1/branches session/role hardening, hierarchical listing, PATCH re-parenting, and Finance branch UUID acceptance", async () => {
    const db = getDb();
    const m1Tag = `m1branch-${Date.now()}`;
    const createRes = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: superAdminCookie,
      },
      body: JSON.stringify({
        name: `M1 Branch Church ${m1Tag}`,
        slug: m1Tag,
        contactEmail: `pastor-${m1Tag}@m1branch.org.np`,
        subscriptionPlan: "ENTERPRISE",
      }),
    });
    expect(createRes.status).toBe(201);
    const createdPayload = await createRes.json();
    const orgId = createdPayload.id as string;
    createdOrgIds.push(orgId);

    // Get pastor temp password from captured email & sign in
    const pastorMail = sentEmails.find(
      (m) => m.to === `pastor-${m1Tag}@m1branch.org.np`,
    );
    const pwMatch = pastorMail.text.match(/Temporary Password:\s*(\S+)/i);
    const pastorLoginRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": m1Tag,
      },
      body: JSON.stringify({
        email: `pastor-${m1Tag}@m1branch.org.np`,
        password: pwMatch![1],
      }),
    });
    expect(pastorLoginRes.status).toBe(200);
    const orgPastorCookie = extractCookiePair(pastorLoginRes);

    // Create a TREASURER user and sign in
    const treasurerEmail = `treasurer-${m1Tag}@m1branch.org.np`;
    const staffCreateRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${orgId}/users`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({
          name: "M1 Treasurer",
          email: treasurerEmail,
          role: "TREASURER",
        }),
      },
    );
    expect(staffCreateRes.status).toBe(201);
    const staffMail = sentEmails.find((m) => m.to === treasurerEmail);
    const staffPwMatch = staffMail.text.match(/Temporary Password:\s*(\S+)/);
    const treasurerLoginRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": m1Tag,
      },
      body: JSON.stringify({
        email: treasurerEmail,
        password: staffPwMatch![1],
      }),
    });
    expect(treasurerLoginRes.status).toBe(200);
    const treasurerCookie = extractCookiePair(treasurerLoginRes);

    // 1. Unauthenticated POST /api/v1/branches -> 401 (even with spoofed x-user-role)
    const unauthPost = await fetch(`${baseUrl}/api/v1/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": m1Tag,
        "x-user-role": "CHURCH_HEAD",
      },
      body: JSON.stringify({ name: "Unauthorized Branch", city: "Kathmandu" }),
    });
    expect(unauthPost.status).toBe(401);

    // 2. TREASURER session with spoofed x-user-role: CHURCH_HEAD -> 403
    const treasurerPost = await fetch(`${baseUrl}/api/v1/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: treasurerCookie,
        "x-tenant-slug": m1Tag,
        "x-user-role": "CHURCH_HEAD",
      },
      body: JSON.stringify({ name: "Treasurer Blocked", city: "Kathmandu" }),
    });
    expect(treasurerPost.status).toBe(403);

    // 3. Pastor creates top-level branch and छोरी मण्डली via POST /api/v1/branches
    const campusRes = await fetch(`${baseUrl}/api/v1/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: orgPastorCookie,
        "x-tenant-slug": m1Tag,
      },
      body: JSON.stringify({
        name: "Pokhara Campus",
        code: "PKR-01",
        city: "Pokhara",
      }),
    });
    expect(campusRes.status).toBe(201);
    const campus = await campusRes.json();

    const listInitRes = await fetch(`${baseUrl}/api/v1/branches`, {
      headers: { cookie: orgPastorCookie, "x-tenant-slug": m1Tag },
    });
    expect(listInitRes.status).toBe(200);
    const initialBranches = (await listInitRes.json()) as any[];
    const mainBranch = initialBranches.find((b) => b.isMainBranch);
    expect(mainBranch).toBeDefined();

    const choriRes = await fetch(`${baseUrl}/api/v1/branches`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: orgPastorCookie,
        "x-tenant-slug": m1Tag,
      },
      body: JSON.stringify({
        name: "Lalitpur Chori Mandali",
        code: "LTP-01",
        city: "Lalitpur",
        parentBranchId: mainBranch.id,
      }),
    });
    expect(choriRes.status).toBe(201);
    const chori = await choriRes.json();
    expect(chori.parentBranchId).toBe(mainBranch.id);
    expect(chori.parentBranchName).toBe(mainBranch.name);

    // 4. GET /api/v1/branches returns hierarchical order & enriched fields; unknown tenant -> 404
    const listRes = await fetch(`${baseUrl}/api/v1/branches`, {
      headers: { cookie: orgPastorCookie, "x-tenant-slug": m1Tag },
    });
    expect(listRes.status).toBe(200);
    const branches = (await listRes.json()) as any[];
    expect(branches.map((b) => b.name)).toEqual([
      mainBranch.name,
      "Pokhara Campus",
      "Lalitpur Chori Mandali",
    ]);
    expect(branches[0].childrenCount).toBe(1);
    expect(branches[0].createdAt).toBeTruthy();
    expect(branches[0].updatedAt).toBeTruthy();

    const missingListRes = await fetch(`${baseUrl}/api/v1/branches`, {
      headers: { "x-tenant-id": "non-existent-tenant-m1" },
    });
    expect(missingListRes.status).toBe(404);

    // 5. PATCH /api/v1/branches/:branchId (re-parent under Pokhara Campus) & PATCH /api/v1/admin/tenants/:id/branches/:branchId (promote to top-level)
    const patchBranchRes = await fetch(`${baseUrl}/api/v1/branches/${chori.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        cookie: orgPastorCookie,
        "x-tenant-slug": m1Tag,
      },
      body: JSON.stringify({
        parentBranchId: campus.id,
        name: "Lalitpur Chori Updated",
      }),
    });
    expect(patchBranchRes.status).toBe(200);
    const patchedBranch = await patchBranchRes.json();
    expect(patchedBranch.parentBranchId).toBe(campus.id);
    expect(patchedBranch.parentBranchName).toBe("Pokhara Campus");

    // 409 on duplicate code via admin PATCH
    const dupCodePatch = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${orgId}/branches/${chori.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ code: "PKR-01" }),
      },
    );
    expect(dupCodePatch.status).toBe(409);

    // Promote to top-level via admin PATCH
    const promoteRes = await fetch(
      `${baseUrl}/api/v1/admin/tenants/${orgId}/branches/${chori.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: superAdminCookie,
        },
        body: JSON.stringify({ parentBranchId: null }),
      },
    );
    expect(promoteRes.status).toBe(200);
    const promoted = await promoteRes.json();
    expect(promoted.parentBranchId).toBeNull();
    expect(promoted.parentBranchName).toBeNull();

    // 6. FinanceController accepts real branch.id UUID in x-branch-id and rejects cross-tenant branch UUID
    const fundId = crypto.randomUUID();
    await db.insert(schema.fund).values({
      id: fundId,
      organizationId: orgId,
      name: "M1 Branch Fund",
      code: `M1F-${Date.now()}`,
      type: "UNRESTRICTED",
      currentBalance: "0.0000",
    });

    const financeOkRes = await fetch(`${baseUrl}/api/v1/finance/offering`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: orgPastorCookie,
        "x-tenant-slug": m1Tag,
        "x-branch-id": chori.id,
      },
      body: JSON.stringify({
        fundId,
        amount: 1500,
        description: "M1 branch UUID offering",
      }),
    });
    expect(financeOkRes.status).toBe(201);

    const [foreignBranch] = await db
      .select({ id: schema.branch.id })
      .from(schema.branch)
      .where(eq(schema.branch.organizationId, createdOrgIds[0]))
      .limit(1);
    if (foreignBranch) {
      const financeForbiddenRes = await fetch(`${baseUrl}/api/v1/finance/offering`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: orgPastorCookie,
          "x-tenant-slug": m1Tag,
          "x-branch-id": foreignBranch.id,
        },
        body: JSON.stringify({
          fundId,
          amount: 100,
        }),
      });
      expect(financeForbiddenRes.status).toBe(403);
    }
  }, 20000);

  test("M1 HTTP Regression (Defect 1): blocks multi-org CHURCH_HEAD in Org A from mutating Org B when churchMember.role in Org B is TREASURER or MEMBER, allows when owner", async () => {
    const db = getDb();
    const tag = `m1multi-${Date.now()}`;
    const orgASlug = `multi-a-${tag}`;
    const orgBSlug = `multi-b-${tag}`;

    const createOrgA = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: superAdminCookie },
      body: JSON.stringify({
        name: `Multi Org A ${tag}`,
        slug: orgASlug,
        contactEmail: `head-a-${tag}@multi.org.np`,
        subscriptionPlan: "GROWTH",
      }),
    });
    expect(createOrgA.status).toBe(201);
    const orgA = await createOrgA.json();
    createdOrgIds.push(orgA.id);

    const createOrgB = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: superAdminCookie },
      body: JSON.stringify({
        name: `Multi Org B ${tag}`,
        slug: orgBSlug,
        contactEmail: `head-b-${tag}@multi.org.np`,
        subscriptionPlan: "GROWTH",
      }),
    });
    expect(createOrgB.status).toBe(201);
    const orgB = await createOrgB.json();
    createdOrgIds.push(orgB.id);

    const multiUserId = crypto.randomUUID();
    const multiEmail = `multi-user-${tag}@multi.org.np`;
    const multiPw = "MultiOrg@2026!";
    const multiPwHash = await hashPassword(multiPw);
    const membershipBId = crypto.randomUUID();

    await db.insert(schema.user).values({
      id: multiUserId,
      name: "Multi Org User",
      email: multiEmail,
      emailVerified: true,
      role: "CHURCH_HEAD",
      organizationId: orgA.id,
    });
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      userId: multiUserId,
      providerId: "credential",
      accountId: multiUserId,
      password: multiPwHash,
    });
    await db.insert(schema.churchMember).values([
      {
        id: crypto.randomUUID(),
        userId: multiUserId,
        organizationId: orgA.id,
        role: "owner",
        createdAt: new Date(),
      },
      {
        id: membershipBId,
        userId: multiUserId,
        organizationId: orgB.id,
        role: "TREASURER",
        createdAt: new Date(),
      },
    ]);

    try {
      const loginB = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-slug": orgBSlug,
        },
        body: JSON.stringify({ email: multiEmail, password: multiPw }),
      });
      expect(loginB.status).toBe(200);
      const cookieB = extractCookiePair(loginB);

      const orgBBranchesRes = await fetch(`${baseUrl}/api/v1/branches`, {
        headers: { cookie: cookieB, "x-tenant-slug": orgBSlug },
      });
      expect(orgBBranchesRes.status).toBe(200);
      const orgBBranches = (await orgBBranchesRes.json()) as any[];
      const orgBMain = orgBBranches[0];
      expect(orgBMain).toBeDefined();
      const originalName = orgBMain.name;

      // 1. TREASURER in Org B must get 403 on POST and PATCH even with user.role="CHURCH_HEAD" in Org A
      const postAsTreasurer = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: cookieB,
          "x-tenant-slug": orgBSlug,
        },
        body: JSON.stringify({ name: "Hijacked New Branch", city: "Lalitpur" }),
      });
      expect(postAsTreasurer.status).toBe(403);

      const patchAsTreasurer = await fetch(
        `${baseUrl}/api/v1/branches/${orgBMain.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: cookieB,
            "x-tenant-slug": orgBSlug,
          },
          body: JSON.stringify({ name: "Hijacked By Org B Treasurer" }),
        },
      );
      expect(patchAsTreasurer.status).toBe(403);

      // 2. MEMBER in Org B must also get 403 on POST and PATCH
      await db
        .update(schema.churchMember)
        .set({ role: "MEMBER" })
        .where(eq(schema.churchMember.id, membershipBId));

      const postAsMember = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: cookieB,
          "x-tenant-slug": orgBSlug,
        },
        body: JSON.stringify({ name: "Hijacked Member Branch", city: "Lalitpur" }),
      });
      expect(postAsMember.status).toBe(403);

      const patchAsMember = await fetch(
        `${baseUrl}/api/v1/branches/${orgBMain.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: cookieB,
            "x-tenant-slug": orgBSlug,
          },
          body: JSON.stringify({ name: "Hijacked By Org B Member" }),
        },
      );
      expect(patchAsMember.status).toBe(403);

      // Confirm DB branch row in Org B remains completely untouched
      const [dbBranchAfterBlocked] = await db
        .select()
        .from(schema.branch)
        .where(eq(schema.branch.id, orgBMain.id));
      expect(dbBranchAfterBlocked.name).toBe(originalName);

      // 3. Legitimate multi-org leadership ("owner" in Org B) succeeds with 201 / 200
      await db
        .update(schema.churchMember)
        .set({ role: "owner" })
        .where(eq(schema.churchMember.id, membershipBId));

      const postAsOwner = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: cookieB,
          "x-tenant-slug": orgBSlug,
        },
        body: JSON.stringify({ name: "Legit Multi Org B Branch", city: "Bhaktapur" }),
      });
      expect(postAsOwner.status).toBe(201);
      const createdBranch = await postAsOwner.json();

      const patchAsOwner = await fetch(
        `${baseUrl}/api/v1/branches/${createdBranch.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: cookieB,
            "x-tenant-slug": orgBSlug,
          },
          body: JSON.stringify({ name: "Legit Multi Org B Updated" }),
        },
      );
      expect(patchAsOwner.status).toBe(200);
    } finally {
      await db.delete(schema.user).where(eq(schema.user.id, multiUserId));
    }
  }, 20000);

  test("M1 HTTP Regression (Defect A & [A5]): live Better Auth omits user.organizationId — enforces single-org, parent-org, no-membership CHURCH_HEAD, and comma-separated memberRoles", async () => {
    const db = getDb();
    const tag = `m1defa-${Date.now()}`;
    const orgASlug = `defa-a-${tag}`;
    const orgPSlug = `defa-p-${tag}`;
    const orgChSlug = `defa-ch-${tag}`;
    const orgBSlug = `defa-b-${tag}`;

    const createTenant = async (name: string, slug: string, email: string) => {
      const res = await fetch(`${baseUrl}/api/v1/admin/tenants`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: superAdminCookie },
        body: JSON.stringify({
          name,
          slug,
          contactEmail: email,
          subscriptionPlan: "GROWTH",
        }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      createdOrgIds.push(data.id);
      return data as { id: string; slug: string };
    };

    const orgA = await createTenant(`DefA Org A ${tag}`, orgASlug, `heada-${tag}@defa.org.np`);
    const orgP = await createTenant(`DefA Parent P ${tag}`, orgPSlug, `headp-${tag}@defa.org.np`);
    const orgCh = await createTenant(`DefA Child Ch ${tag}`, orgChSlug, `headch-${tag}@defa.org.np`);
    const orgB = await createTenant(`DefA Org B ${tag}`, orgBSlug, `headb-${tag}@defa.org.np`);

    const linkParentRes = await fetch(`${baseUrl}/api/v1/admin/tenants/${orgCh.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: superAdminCookie },
      body: JSON.stringify({ parentOrganizationId: orgP.id }),
    });
    expect(linkParentRes.status).toBe(200);

    const [orgAMain] = await db
      .select()
      .from(schema.branch)
      .where(eq(schema.branch.organizationId, orgA.id));
    const [orgChMain] = await db
      .select()
      .from(schema.branch)
      .where(eq(schema.branch.organizationId, orgCh.id));
    const [orgBMain] = await db
      .select()
      .from(schema.branch)
      .where(eq(schema.branch.organizationId, orgB.id));
    expect(orgAMain).toBeDefined();
    expect(orgChMain).toBeDefined();
    expect(orgBMain).toBeDefined();

    const createdUserIds: string[] = [];
    const pw = "DefARegress@2026!";
    const pwHash = await hashPassword(pw);

    const seedUser = async (
      email: string,
      role: string,
      organizationId: string,
      memberships: Array<{ id?: string; organizationId: string; role: string }>,
    ) => {
      const userId = crypto.randomUUID();
      createdUserIds.push(userId);
      await db.insert(schema.user).values({
        id: userId,
        name: email,
        email,
        emailVerified: true,
        role,
        organizationId,
      });
      await db.insert(schema.account).values({
        id: crypto.randomUUID(),
        userId,
        providerId: "credential",
        accountId: userId,
        password: pwHash,
      });
      if (memberships.length > 0) {
        await db.insert(schema.churchMember).values(
          memberships.map((m) => ({
            id: m.id || crypto.randomUUID(),
            userId,
            organizationId: m.organizationId,
            role: m.role,
            createdAt: new Date(),
          })),
        );
      }
      return userId;
    };

    const signIn = async (email: string, slug: string) => {
      const res = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-tenant-slug": slug },
        body: JSON.stringify({ email, password: pw }),
      });
      expect(res.status).toBe(200);
      return extractCookiePair(res);
    };

    try {
      // Case 1: Single-org BRANCH_HEAD + stale churchMember(orgA, "owner") -> 403
      const e1 = `c1-bh-${tag}@defa.org.np`;
      await seedUser(e1, "BRANCH_HEAD", orgA.id, [{ organizationId: orgA.id, role: "owner" }]);
      const c1 = await signIn(e1, orgASlug);
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches`, {
            method: "POST",
            headers: { "Content-Type": "application/json", cookie: c1, "x-tenant-slug": orgASlug },
            body: JSON.stringify({ name: "C1 Bypass", city: "Kathmandu" }),
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches/${orgAMain.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", cookie: c1, "x-tenant-slug": orgASlug },
            body: JSON.stringify({ name: "C1 Bypass Patch" }),
          })
        ).status,
      ).toBe(403);

      // Case 2: Legitimate single-org CHURCH_HEAD with zero churchMember rows -> 201 & 200
      const e2 = `c2-head-${tag}@defa.org.np`;
      await seedUser(e2, "CHURCH_HEAD", orgA.id, []);
      const c2 = await signIn(e2, orgASlug);
      const post2 = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: c2, "x-tenant-slug": orgASlug },
        body: JSON.stringify({ name: "C2 Legit Single", city: "Lalitpur" }),
      });
      expect(post2.status).toBe(201);
      const created2 = await post2.json();
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches/${created2.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", cookie: c2, "x-tenant-slug": orgASlug },
            body: JSON.stringify({ name: "C2 Legit Single Updated" }),
          })
        ).status,
      ).toBe(200);

      // Case 3: Parent-org BRANCH_HEAD + stale churchMember(orgP, "owner") targeting child orgCh -> 403
      const e3 = `c3-pbh-${tag}@defa.org.np`;
      await seedUser(e3, "BRANCH_HEAD", orgP.id, [{ organizationId: orgP.id, role: "owner" }]);
      const c3 = await signIn(e3, orgChSlug);
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches`, {
            method: "POST",
            headers: { "Content-Type": "application/json", cookie: c3, "x-tenant-slug": orgChSlug },
            body: JSON.stringify({ name: "C3 Parent Bypass", city: "Pokhara" }),
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches/${orgChMain.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", cookie: c3, "x-tenant-slug": orgChSlug },
            body: JSON.stringify({ name: "C3 Parent Bypass Patch" }),
          })
        ).status,
      ).toBe(403);

      // Case 4: Legitimate parent-org CHURCH_HEAD with zero churchMember rows targeting child orgCh -> 201 & 200
      const e4 = `c4-phead-${tag}@defa.org.np`;
      await seedUser(e4, "CHURCH_HEAD", orgP.id, []);
      const c4 = await signIn(e4, orgChSlug);
      const post4 = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: c4, "x-tenant-slug": orgChSlug },
        body: JSON.stringify({ name: "C4 Legit Parent", city: "Bhaktapur" }),
      });
      expect(post4.status).toBe(201);
      const created4 = await post4.json();
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches/${created4.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", cookie: c4, "x-tenant-slug": orgChSlug },
            body: JSON.stringify({ name: "C4 Legit Parent Updated" }),
          })
        ).status,
      ).toBe(200);

      // Case 5 + [A5]: Multi-org CHURCH_HEAD in Org A with restricted or comma-separated Org B membership -> 403
      const e5 = `c5-multi-${tag}@defa.org.np`;
      const memBId = crypto.randomUUID();
      await seedUser(e5, "CHURCH_HEAD", orgA.id, [
        { organizationId: orgA.id, role: "owner" },
        { id: memBId, organizationId: orgB.id, role: "MEMBER" },
      ]);
      const c5 = await signIn(e5, orgBSlug);
      for (const role of ["MEMBER", "TREASURER", "BRANCH_HEAD", "owner,TREASURER"]) {
        await db
          .update(schema.churchMember)
          .set({ role })
          .where(eq(schema.churchMember.id, memBId));

        expect(
          (
            await fetch(`${baseUrl}/api/v1/branches`, {
              method: "POST",
              headers: { "Content-Type": "application/json", cookie: c5, "x-tenant-slug": orgBSlug },
              body: JSON.stringify({ name: `C5 Blocked ${role}`, city: "Biratnagar" }),
            })
          ).status,
        ).toBe(403);
        expect(
          (
            await fetch(`${baseUrl}/api/v1/branches/${orgBMain.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", cookie: c5, "x-tenant-slug": orgBSlug },
              body: JSON.stringify({ name: `C5 Blocked Patch ${role}` }),
            })
          ).status,
        ).toBe(403);
      }

      // Case 6: Multi-org CHURCH_HEAD in Org A with clean "owner" in Org B -> 201 & 200
      await db
        .update(schema.churchMember)
        .set({ role: "owner" })
        .where(eq(schema.churchMember.id, memBId));

      const post6 = await fetch(`${baseUrl}/api/v1/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: c5, "x-tenant-slug": orgBSlug },
        body: JSON.stringify({ name: "C6 Multi Owner", city: "Dharan" }),
      });
      expect(post6.status).toBe(201);
      const created6 = await post6.json();
      expect(
        (
          await fetch(`${baseUrl}/api/v1/branches/${created6.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", cookie: c5, "x-tenant-slug": orgBSlug },
            body: JSON.stringify({ name: "C6 Multi Owner Updated" }),
          })
        ).status,
      ).toBe(200);
    } finally {
      for (const uid of createdUserIds) {
        await db.delete(schema.user).where(eq(schema.user.id, uid));
      }
    }
  }, 30000);
});
