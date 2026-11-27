import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertEmailDispatched,
  assertNoSensitiveFields,
  assertStatus,
  extractPin,
  startAdminTestServer,
  type AdminTestServer,
  type CreateTenantUserResponse,
  type ResetPinResponse,
  type RevokeSessionsResponse,
  type TenantUserSummary,
} from "../harness";

describe("Tier 1 — F07: Tenant User Access, Provisioning, PIN Reset & Session Management", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F07-01: GET /tenants/:id/users returns scoped TenantUserSummary[] with session & ban metadata", async () => {
    const res = await srv.superAdminClient.get<TenantUserSummary[]>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
    );
    assertStatus(res, 200, "T1-F07-01");
    assertNoSensitiveFields(res.data);

    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.some((u) => u.id === srv.fixtures.pastorA.id)).toBe(true);
    expect(res.data.some((u) => u.id === srv.fixtures.pastorB.id)).toBe(false);

    const pastor = res.data.find((u) => u.id === srv.fixtures.pastorA.id)!;
    expect(typeof pastor.needsPasswordChange).toBe("boolean");
    expect(typeof pastor.banned).toBe("boolean");
    expect(typeof pastor.activeSessionsCount).toBe("number");
  });

  test("T1-F07-02: POST /tenants/:id/users provisions staff user, sets needsPasswordChange=true, and dispatches staff credentials email", async () => {
    srv.mailCapture.clear();
    const staffEmail = `staff.new.${srv.fixtures.nonce}@${srv.fixtures.tenantA.slug}.org.np`;
    const res = await srv.superAdminClient.post<CreateTenantUserResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "New Branch Head",
        email: staffEmail,
        role: "BRANCH_HEAD",
        branchId: srv.fixtures.tenantA.branches[0]!.id,
        pin: "4321",
      },
    );
    assertStatus(res, [200, 201], "T1-F07-02");
    expect(res.data.emailSent).toBe(true);
    expect(res.data.user.email.toLowerCase()).toBe(staffEmail.toLowerCase());
    expect(res.data.user.role).toBe("BRANCH_HEAD");
    expect(res.data.user.needsPasswordChange).toBe(true);
    assertNoSensitiveFields(res.data);

    assertEmailDispatched(srv.mailCapture.getLast(), staffEmail, [
      "BRANCH_HEAD",
      "4321",
    ]);
  });

  test("T1-F07-03: PATCH /tenants/:id/users/:userId/ban with banned=true stores banReason/banExpires and revokes user sessions", async () => {
    const { cookie } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(cookie).toBeTruthy();

    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const banRes = await srv.superAdminClient.patch<any>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.treasurerA.id}/ban`,
      {
        banned: true,
        reason: "Policy violation",
        expiresAt,
      },
    );
    assertStatus(banRes, 200, "ban user");
    expect(banRes.data.banned).toBe(true);
    expect(banRes.data.banReason).toBe("Policy violation");

    // Existing session should be invalidated
    const sessionCheck = await srv.client
      .withCookie(cookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
      });
    expect(sessionCheck.data).toBeNull();
  });

  test("T1-F07-04: PATCH /tenants/:id/users/:userId/ban with banned=false unbans user and clears ban metadata", async () => {
    const unbanRes = await srv.superAdminClient.patch<any>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.treasurerA.id}/ban`,
      { banned: false },
    );
    assertStatus(unbanRes, 200, "unban user");
    expect(unbanRes.data.banned).toBe(false);
    expect(unbanRes.data.banReason).toBeNull();

    const { response: loginRes } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(loginRes, 200, "login after unban");
  });

  test("T1-F07-05: POST /tenants/:id/users/:userId/reset-pin hashes new 4-digit PIN and dispatches MailService email", async () => {
    srv.mailCapture.clear();
    const beforePinHash = await srv.getStoredPinHash(srv.fixtures.pastorA.id);

    const res = await srv.superAdminClient.post<ResetPinResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorA.id}/reset-pin`,
    );
    assertStatus(res, [200, 201], "T1-F07-05");
    expect(res.data.success).toBe(true);
    expect(res.data.emailSent).toBe(true);
    expect(res.data.recipientEmail.toLowerCase()).toBe(
      srv.fixtures.pastorA.email.toLowerCase(),
    );

    const captured = srv.mailCapture.getLast()!;
    expect(captured).toBeDefined();
    const newPin = extractPin(captured);
    expect(newPin).toMatch(/^\d{4}$/);

    const afterPinHash = await srv.getStoredPinHash(srv.fixtures.pastorA.id);
    if (afterPinHash) {
      expect(afterPinHash).not.toBe(newPin);
      if (beforePinHash) {
        expect(afterPinHash).not.toBe(beforePinHash);
      }
    }
  });

  test("T1-F07-06: User-level and tenant-level revoke-sessions return { success: true, revokedCount }", async () => {
    const { cookie: userCookie } = await srv.client.signIn(
      srv.fixtures.churchHeadB.email,
      srv.fixtures.churchHeadB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(userCookie).toBeTruthy();

    const revokeUserRes = await srv.superAdminClient.post<RevokeSessionsResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users/${srv.fixtures.churchHeadB.id}/revoke-sessions`,
    );
    assertStatus(revokeUserRes, [200, 201], "revoke user sessions");
    expect(revokeUserRes.data.success).toBe(true);
    expect(revokeUserRes.data.revokedCount).toBeGreaterThanOrEqual(1);

    const { cookie: pastorCookie } = await srv.client.signIn(
      srv.fixtures.pastorB.email,
      srv.fixtures.pastorB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(pastorCookie).toBeTruthy();

    const revokeAllRes = await srv.superAdminClient.post<RevokeSessionsResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/revoke-sessions`,
    );
    assertStatus(revokeAllRes, [200, 201], "revoke tenant sessions");
    expect(revokeAllRes.data.success).toBe(true);
    expect(revokeAllRes.data.revokedCount).toBeGreaterThanOrEqual(1);
  });
});
