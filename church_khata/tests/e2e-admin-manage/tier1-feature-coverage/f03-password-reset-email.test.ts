import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertEmailDispatched,
  assertStatus,
  extractResetToken,
  extractTempPassword,
  M2_ARTIFACT_PATHS,
  renderRepoPageToHtml,
  repoFileExists,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  type AdminTestServer,
  type SendPasswordResetResponse,
} from "../harness";

describe("Tier 1 — F03: Password Reset Email Flow", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F03-01: POST /tenants/:id/password-reset with userId defaults to reset_link and returns Contract #3 payload", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.treasurerA.id },
    );
    assertStatus(res, [200, 201], "T1-F03-01");
    expect(res.data.success).toBe(true);
    expect(res.data.emailSent).toBe(true);
    expect(res.data.mode).toBe("reset_link");
    expect(res.data.recipientEmail).toBe(srv.fixtures.treasurerA.email);
    expect(res.data.targetUserId).toBe(srv.fixtures.treasurerA.id);
    expect(res.data.targetUserName).toBe(srv.fixtures.treasurerA.name);
    expect(res.data.expiresAt).toBeDefined();
    expect(res.data.messageId).toBeDefined();
  });

  test("T1-F03-02: reset_link creates verification token in store and MailCapture captures /reset-password?token=... email", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "reset_link" },
    );
    assertStatus(res, [200, 201]);

    const captured = assertEmailDispatched(
      srv.mailCapture.getLast(),
      srv.fixtures.pastorA.email,
      ["/reset-password?token="],
    );

    const token = extractResetToken(captured);
    expect(token).toBeTruthy();
    expect(await srv.hasVerificationToken(token!)).toBe(true);
  });

  test("T1-F03-03: Empty body {} auto-selects primary PASTOR / contactEmail user in tenant", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      {},
    );
    assertStatus(res, [200, 201]);
    expect(res.data.success).toBe(true);
    expect(res.data.emailSent).toBe(true);
    expect(res.data.recipientEmail.toLowerCase()).toBe(
      srv.fixtures.pastorA.email.toLowerCase(),
    );
    assertEmailDispatched(srv.mailCapture.getLast(), srv.fixtures.pastorA.email, [
      "/reset-password?token=",
    ]);
  });

  test("T1-F03-04: Body with { email } targets matching tenant user and dispatches reset email", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
      { email: srv.fixtures.churchHeadB.email },
    );
    assertStatus(res, [200, 201]);
    expect(res.data.targetUserId).toBe(srv.fixtures.churchHeadB.id);
    expect(res.data.recipientEmail.toLowerCase()).toBe(
      srv.fixtures.churchHeadB.email.toLowerCase(),
    );
    assertEmailDispatched(srv.mailCapture.getLast(), srv.fixtures.churchHeadB.email, [
      "/reset-password",
    ]);
  });

  test("T1-F03-05: mode='temp_password' rotates password hash, sets needsPasswordChange=true, revokes sessions, and emails temp password", async () => {
    const beforeHash = await srv.getStoredPasswordHash(srv.fixtures.memberA.id);
    const { cookie: memberCookie } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      srv.fixtures.memberA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(memberCookie).toBeTruthy();

    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.memberA.id, mode: "temp_password" },
    );
    assertStatus(res, [200, 201]);
    expect(res.data.mode).toBe("temp_password");
    expect(res.data.emailSent).toBe(true);

    const captured = srv.mailCapture.getLast();
    expect(captured).toBeDefined();
    const tempPassword = extractTempPassword(captured!);
    expect(tempPassword).toBeTruthy();

    const afterHash = await srv.getStoredPasswordHash(srv.fixtures.memberA.id);
    if (beforeHash && afterHash) {
      expect(afterHash).not.toBe(beforeHash);
    }

    const usersRes = await srv.superAdminClient.get<any[]>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
    );
    assertStatus(usersRes, 200);
    const updatedMember = usersRes.data.find((u) => u.id === srv.fixtures.memberA.id);
    expect(updatedMember?.needsPasswordChange).toBe(true);

    const sessionRes = await srv.client
      .withCookie(memberCookie!)
      .get("/api/auth/get-session", {
        headers: { "x-tenant-slug": srv.fixtures.tenantA.slug },
      });
    expect(sessionRes.data).toBeNull();

    const { response: tempLoginRes } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      tempPassword!,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(tempLoginRes, 200, "login with temp password");
  });

  test("T1-F03-06: Completing /api/auth/reset-password consumes token, enables newPassword login, and /reset-password UI renders when M2 is built", async () => {
    srv.mailCapture.clear();
    const resetReq = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
      { userId: srv.fixtures.memberB.id, mode: "reset_link" },
    );
    assertStatus(resetReq, [200, 201]);

    const email = srv.mailCapture.getLast()!;
    const token = extractResetToken(email)!;
    expect(token).toBeTruthy();

    const newPassword = "NewBlessedPass#2026!";
    const completeRes = await srv.client.post("/api/auth/reset-password", {
      token,
      newPassword,
    });
    assertStatus(completeRes, 200, "complete reset-password");
    expect(await srv.hasVerificationToken(token)).toBe(false);

    const { response: oldLogin } = await srv.client.signIn(
      srv.fixtures.memberB.email,
      srv.fixtures.memberB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(oldLogin.ok).toBe(false);

    const { response: newLogin } = await srv.client.signIn(
      srv.fixtures.memberB.email,
      newPassword,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    assertStatus(newLogin, 200, "login with new password");

    if (!shouldSkipM2UiCheck()) {
      expect(repoFileExists(M2_ARTIFACT_PATHS.churchResetPasswordPage)).toBe(true);
      const html = await renderRepoPageToHtml(
        M2_ARTIFACT_PATHS.churchResetPasswordPage,
        { searchParams: { token: "sample-token-123" } },
      );
      expect(html.toLowerCase()).toContain("password");
    }
  });
});
