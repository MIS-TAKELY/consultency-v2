import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  extractResetToken,
  startAdminTestServer,
  type AdminTestServer,
  type SendPasswordResetResponse,
} from "../harness";

describe("Tier 2 — B03: Password Reset IDOR, Token & SMTP Failure Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F03-01: Cross-Tenant IDOR (userId): resetting Tenant B user via Tenant A endpoint returns 404/403 and sends no email", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorB.id },
    );
    assertStatus(res, [403, 404], "cross-tenant userId IDOR");
    expect(srv.mailCapture.count()).toBe(0);
  });

  test("T2-F03-02: Cross-Tenant IDOR (email): resetting Tenant B email via Tenant A endpoint returns 404/403 and sends no email", async () => {
    srv.mailCapture.clear();
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { email: srv.fixtures.pastorB.email },
    );
    assertStatus(res, [403, 404], "cross-tenant email IDOR");
    expect(srv.mailCapture.count()).toBe(0);
  });

  test("T2-F03-03: Invalid mode or malformed email returns 400 Bad Request", async () => {
    const badModeRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "magic_sms" },
    );
    assertStatus(badModeRes, 400, "invalid mode");

    const badEmailRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { email: "not-a-valid-email" },
    );
    assertStatus(badEmailRes, 400, "invalid email");
  });

  test("T2-F03-04: Expired, tampered, or already-consumed reset token on /api/auth/reset-password is rejected", async () => {
    // 1. Tampered/unknown token
    const badTokenRes = await srv.client.post("/api/auth/reset-password", {
      token: "non-existent-reset-token-999",
      newPassword: "ValidPassword#2026!",
    });
    expect(badTokenRes.ok).toBe(false);
    expect([400, 401, 404]).toContain(badTokenRes.status);

    // 2. Expired token
    srv.mailCapture.clear();
    const issueRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.treasurerA.id, mode: "reset_link" },
    );
    assertStatus(issueRes, [200, 201]);
    const token = extractResetToken(srv.mailCapture.getLast()!)!;
    expect(token).toBeTruthy();

    await srv.expireVerificationToken(token);
    const expiredRes = await srv.client.post("/api/auth/reset-password", {
      token,
      newPassword: "NewValidPassword#2026!",
    });
    expect(expiredRes.ok).toBe(false);
    expect([400, 401]).toContain(expiredRes.status);

    // Original password still works
    const { response: origLogin } = await srv.client.signIn(
      srv.fixtures.treasurerA.email,
      srv.fixtures.treasurerA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    assertStatus(origLogin, 200);

    // 3. Already-consumed token HTTP replay is rejected
    srv.mailCapture.clear();
    const issueReplayRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.memberA.id, mode: "reset_link" },
    );
    assertStatus(issueReplayRes, [200, 201]);
    const replayToken = extractResetToken(srv.mailCapture.getLast()!)!;
    expect(replayToken).toBeTruthy();

    const firstResetPass = `FirstReset#${srv.fixtures.nonce}!`;
    const firstCompleteRes = await srv.client.post("/api/auth/reset-password", {
      token: replayToken,
      newPassword: firstResetPass,
    });
    assertStatus(firstCompleteRes, 200);

    const replayResetPass = `ReplayReset#${srv.fixtures.nonce}!`;
    const replayRes = await srv.client.post("/api/auth/reset-password", {
      token: replayToken,
      newPassword: replayResetPass,
    });
    expect(replayRes.ok).toBe(false);
    expect([400, 401]).toContain(replayRes.status);

    // Confirm replayed password did NOT overwrite first reset password
    const { response: replayLogin } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      replayResetPass,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(replayLogin.ok).toBe(false);
  });

  test("T2-F03-05: SMTP transport failure returns structured { emailSent: false, error } without 500 crash", async () => {
    srv.mailCapture.setSimulateFailure("SMTP connection refused (simulated)");
    try {
      const res = await srv.superAdminClient.post<SendPasswordResetResponse>(
        `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
        { userId: srv.fixtures.pastorA.id, mode: "reset_link" },
      );
      expect(res.status).toBeLessThan(500);
      expect(res.data.emailSent).toBe(false);
      expect(res.data.error).toBeTruthy();
    } finally {
      srv.mailCapture.setSimulateFailure(null);
    }
  });

  test("T2-F03-06: Too-short newPassword (<8 chars) or missing token on /api/auth/reset-password is rejected (400)", async () => {
    srv.mailCapture.clear();
    const issueRes = await srv.superAdminClient.post<SendPasswordResetResponse>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/password-reset`,
      { userId: srv.fixtures.pastorB.id, mode: "reset_link" },
    );
    assertStatus(issueRes, [200, 201]);
    const token = extractResetToken(srv.mailCapture.getLast()!)!;
    expect(token).toBeTruthy();

    const shortPassRes = await srv.client.post("/api/auth/reset-password", {
      token,
      newPassword: "123",
    });
    expect(shortPassRes.ok).toBe(false);
    expect([400, 422]).toContain(shortPassRes.status);

    const missingTokenRes = await srv.client.post("/api/auth/reset-password", {
      newPassword: "ValidStrongPass#2026!",
    });
    expect(missingTokenRes.ok).toBe(false);
    expect([400, 401]).toContain(missingTokenRes.status);
  });
});
