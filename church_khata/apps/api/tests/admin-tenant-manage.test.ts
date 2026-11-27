import { describe, test, expect, mock } from "bun:test";
import { ExecutionContext } from "@nestjs/common";
import { AdminService } from "../src/modules/admin/services/admin.service";
import { AdminRepository } from "../src/modules/admin/repositories/admin.repository";
import { AdminController } from "../src/modules/admin/controllers/admin.controller";
import {
  MailService,
  buildPasswordResetUrl,
} from "../src/modules/admin/services/mail.service";
import { SuperAdminGuard } from "../src/common/guards/super-admin.guard";

describe("SuperAdminGuard authorization", () => {
  function makeHttpContext(headers: Record<string, string> = {}): ExecutionContext {
    const req: any = { headers };
    return {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;
  }

  test("rejects unauthenticated requests with UnauthorizedException (401)", async () => {
    const guard = new SuperAdminGuard({
      api: { getSession: mock(async () => null) },
    });

    await expect(guard.canActivate(makeHttpContext())).rejects.toMatchObject({
      status: 401,
    });
  });

  test("rejects authenticated non-super-admin users with ForbiddenException (403)", async () => {
    const guard = new SuperAdminGuard({
      api: {
        getSession: mock(async () => ({
          user: { id: "u1", email: "pastor@sachin.org.np", role: "PASTOR", banned: false },
          session: { id: "s1" },
        })),
      },
    });

    await expect(guard.canActivate(makeHttpContext())).rejects.toMatchObject({
      status: 403,
    });
  });

  test("rejects banned super admin accounts with ForbiddenException (403)", async () => {
    const guard = new SuperAdminGuard({
      api: {
        getSession: mock(async () => ({
          user: { id: "u1", email: "super@churchkhata.org.np", role: "SUPER_ADMIN", banned: true },
          session: { id: "s1" },
        })),
      },
    });

    await expect(guard.canActivate(makeHttpContext())).rejects.toMatchObject({
      status: 403,
    });
  });

  test("allows SUPER_ADMIN, super_admin, superadmin, and comma-separated super admin roles and attaches user/session", async () => {
    for (const role of ["SUPER_ADMIN", "super_admin", "superadmin", "user, super_admin"]) {
      const req: any = { headers: { cookie: "better-auth.session_token=abc" } };
      const ctx = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;
      const sessionPayload = {
        user: { id: "sa-1", email: "superadmin@churchkhata.org.np", role, banned: false },
        session: { id: "sess-1" },
      };
      const guard = new SuperAdminGuard({
        api: { getSession: mock(async () => sessionPayload) },
      });

      const allowed = await guard.canActivate(ctx);
      expect(allowed).toBe(true);
      expect(req.user).toEqual(sessionPayload.user);
      expect(req.session).toEqual(sessionPayload.session);
    }
  });
});

describe("Super Admin Tenant Management Service (Contracts #1–#13)", () => {
  const tenantContext = {
    tenant: {
      id: "ten-1",
      name: "Grace Fellowship",
      slug: "grace-fellowship",
      customDomain: null,
      contactEmail: "pastor@grace.org.np",
    },
    user: {
      id: "usr-1",
      name: "Pastor Rajesh",
      email: "pastor@grace.org.np",
      role: "PASTOR",
      organizationRole: "owner",
      banned: false,
    },
  };

  function createService(overrides: Record<string, any> = {}) {
    const repo = {
      getTenantDetail: mock(async () => ({ id: "ten-1", name: "Grace Fellowship" })),
      getTenantUserContext: mock(async () => tenantContext),
      resolvePasswordResetTarget: mock(async () => tenantContext),
      createPasswordResetToken: mock(async () => undefined),
      updateTenant: mock(async (_id: string, input: any) => ({ id: "ten-1", ...input })),
      updateUserPassword: mock(async () => ({ id: "usr-1" })),
      updateUserPin: mock(async () => ({ id: "usr-1" })),
      getTenantUsers: mock(async () => [tenantContext.user]),
      banTenantUser: mock(async (_id: string, userId: string, input: any) => ({
        id: userId,
        banned: input.banned,
        banReason: input.reason || null,
      })),
      revokeUserSessions: mock(async () => ({
        success: true,
        revokedCount: 2,
        revoked: 2,
        userId: "usr-1",
      })),
      revokeTenantSessions: mock(async () => ({
        success: true,
        revokedCount: 5,
        revoked: 5,
      })),
      createTenantUser: mock(async (_id: string, input: any) => ({
        tenant: tenantContext.tenant,
        user: {
          id: "usr-new",
          name: input.name,
          email: input.email,
          role: input.role || "TREASURER",
          organizationRole: "member",
          emailVerified: true,
          needsPasswordChange: true,
          banned: false,
          banReason: null,
          banExpires: null,
          activeSessionsCount: 0,
          sessionsCount: 0,
          lastSessionAt: null,
          pinConfigured: true,
          createdAt: new Date().toISOString(),
        },
      })),
      createTenantBranch: mock(async (_id: string, input: any) => ({
        id: "branch-new",
        ...input,
        isMainBranch: false,
        isActive: true,
      })),
      updateTenantStatus: mock(async (id: string, status: string, reason?: string) => ({
        id,
        status,
        isActive: status === "ACTIVE",
        suspensionReason: status === "SUSPENDED" ? reason || null : null,
      })),
      updateTenantPlan: mock(async (id: string, plan: string) => ({
        id,
        subscriptionPlan: plan,
      })),
      deleteTenant: mock(async (id: string) => ({ success: true, id, status: "ARCHIVED" })),
      restoreTenant: mock(async (id: string) => ({ id, status: "ACTIVE", isActive: true })),
      addAuditLog: mock((entry: any) => entry),
      getAuditLogs: mock(async () => []),
      ...overrides,
    };

    const mail = {
      sendTenantCredentials: mock(async () => ({ success: true })),
      sendPasswordResetEmail: mock(async () => ({ success: true, messageId: "<pw-reset@test>" })),
      sendPinResetEmail: mock(async () => ({ success: true, messageId: "<pin-reset@test>" })),
      sendStaffCredentials: mock(async () => ({ success: true, messageId: "<staff@test>" })),
    };

    return {
      service: new AdminService(repo as unknown as AdminRepository, mail as unknown as MailService),
      repo,
      mail,
    };
  }

  test("loads a tenant administration detail payload", async () => {
    const { service, repo } = createService();
    const detail = await service.getTenantDetail("ten-1");
    expect(detail.name).toBe("Grace Fellowship");
    expect(repo.getTenantDetail).toHaveBeenCalledWith("ten-1");
  });

  test("validates tenant updates (Contract #2) before persisting", async () => {
    const { service, repo } = createService();

    await expect(
      service.updateTenant("ten-1", { name: "   " }),
    ).rejects.toThrow("Church name cannot be empty.");

    await expect(
      service.updateTenant("ten-1", { contactEmail: "not-an-email" }),
    ).rejects.toThrow("must be a valid email address");

    await expect(
      service.updateTenant("ten-1", { parentOrganizationId: "ten-1" }),
    ).rejects.toThrow("cannot be its own parent");

    await expect(
      service.updateTenant("ten-1", { memberLimitOverride: -5 }),
    ).rejects.toThrow("non-negative integer");

    await expect(
      service.updateTenant("ten-1", { trialEndsAt: "not-a-date" }),
    ).rejects.toThrow("valid ISO date");

    expect(repo.updateTenant).not.toHaveBeenCalled();

    const updated = await service.updateTenant("ten-1", {
      name: "Grace Fellowship Kathmandu",
      contactEmail: "office@grace.org.np",
      customDomain: "grace.churchkhata.org",
      city: "Kathmandu",
      memberLimitOverride: 500,
    });

    expect(updated.name).toBe("Grace Fellowship Kathmandu");
    expect(repo.updateTenant).toHaveBeenCalledWith("ten-1", {
      name: "Grace Fellowship Kathmandu",
      contactEmail: "office@grace.org.np",
      customDomain: "grace.churchkhata.org",
      city: "Kathmandu",
      memberLimitOverride: 500,
    });
  });

  test("dispatches password reset link by default (Contract #3 reset_link mode) without plaintext password", async () => {
    const { service, repo, mail } = createService();

    const result = await service.sendPasswordReset("ten-1", { mode: "reset_link" });

    expect(result.success).toBe(true);
    expect(result.emailSent).toBe(true);
    expect(result.mode).toBe("reset_link");
    expect(result.recipientEmail).toBe("pastor@grace.org.np");
    expect(result.targetUserId).toBe("usr-1");
    expect(result.targetUserName).toBe("Pastor Rajesh");
    expect(result.expiresAt).toBeDefined();

    expect(repo.createPasswordResetToken).toHaveBeenCalled();
    const [, userId, token, expiresAt] = repo.createPasswordResetToken.mock.calls[0];
    expect(userId).toBe("usr-1");
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(expiresAt instanceof Date).toBe(true);

    const mailOptions = mail.sendPasswordResetEmail.mock.calls[0][0];
    expect(mailOptions.mode).toBe("reset_link");
    expect(mailOptions.resetUrl).toContain(`/reset-password?token=${token}`);
    expect(mailOptions.temporaryPassword).toBeUndefined();
  });

  test("supports temp_password mode (Contract #3) hashing password, revoking sessions, and emailing temporary password", async () => {
    const { service, repo, mail } = createService();

    const result = await service.sendPasswordReset("ten-1", {
      userId: "usr-1",
      mode: "temp_password",
    });

    expect(result.success).toBe(true);
    expect(result.mode).toBe("temp_password");
    expect(result.recipientEmail).toBe("pastor@grace.org.np");
    expect(result.sessionsRevoked).toBe(true);
    expect(result.emailSent).toBe(true);

    const [, , hashedPassword] = repo.updateUserPassword.mock.calls[0];
    expect(typeof hashedPassword).toBe("string");
    expect(hashedPassword.length).toBeGreaterThan(10);
    expect(hashedPassword).not.toMatch(/^CK@/);

    const mailOptions = mail.sendPasswordResetEmail.mock.calls[0][0];
    expect(mailOptions.mode).toBe("temp_password");
    expect(mailOptions.to).toBe("pastor@grace.org.np");
    expect(mailOptions.tenantName).toBe("Grace Fellowship");
    expect(mailOptions.temporaryPassword).toMatch(/^CK@[A-Za-z0-9]{8}!$/);
  });

  test("rejects invalid password reset mode, blank email, or unsafe redirectTo", async () => {
    const { service, mail } = createService();

    await expect(
      service.sendPasswordReset("ten-1", { mode: "magic_link" as any }),
    ).rejects.toThrow("Invalid password reset mode");

    await expect(
      service.sendPasswordReset("ten-1", { email: "   " }),
    ).rejects.toThrow("Email cannot be blank");

    await expect(
      service.sendPasswordReset("ten-1", { redirectTo: "javascript:alert(1)" }),
    ).rejects.toThrow("relative path or an http(s) URL");

    expect(mail.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  test("resets a Counter 2 PIN, stores hashed PIN, and emails the plaintext 4-digit PIN (Contract #12)", async () => {
    const { service, repo, mail } = createService();

    const result = await service.resetUserPin("ten-1", "usr-1");

    expect(result.success).toBe(true);
    expect(result.emailSent).toBe(true);
    expect(result.recipientEmail).toBe("pastor@grace.org.np");

    const [, , hashedPin] = repo.updateUserPin.mock.calls[0];
    expect(hashedPin).not.toMatch(/^\d{4}$/);
    expect(hashedPin.length).toBeGreaterThan(10);

    const mailOptions = mail.sendPinResetEmail.mock.calls[0][0];
    expect(mailOptions.to).toBe("pastor@grace.org.np");
    expect(mailOptions.pin).toMatch(/^\d{4}$/);
  });

  test("revokes individual and church-wide sessions returning revokedCount (Contract #6)", async () => {
    const { service, repo } = createService();

    await expect(service.revokeUserSessions("ten-1", "usr-1")).resolves.toMatchObject({
      success: true,
      revokedCount: 2,
      userId: "usr-1",
    });
    await expect(service.revokeTenantSessions("ten-1")).resolves.toMatchObject({
      success: true,
      revokedCount: 5,
    });

    expect(repo.revokeUserSessions).toHaveBeenCalledWith("ten-1", "usr-1");
    expect(repo.revokeTenantSessions).toHaveBeenCalledWith("ten-1");
  });

  test("creates a staff account with hashed password & hashed PIN and returns { user, emailSent } (Contract #11)", async () => {
    const { service, repo, mail } = createService();

    const result = await service.createTenantUser("ten-1", {
      name: "  Anisha Gurung ",
      email: " Treasurer@Grace.org.np ",
      role: "TREASURER",
    });

    expect(result.user.id).toBe("usr-new");
    expect(result.user.email).toBe("treasurer@grace.org.np");
    expect(result.emailSent).toBe(true);

    const repoInput = repo.createTenantUser.mock.calls[0][1];
    expect(repoInput.name).toBe("Anisha Gurung");
    expect(repoInput.email).toBe("treasurer@grace.org.np");
    expect(repoInput.hashedPassword).toBeDefined();
    expect(repoInput.pin).toMatch(/^\d{4}$/);
    expect(repoInput.hashedPin).toBeDefined();
    expect(repoInput.hashedPin).not.toBe(repoInput.pin);

    const mailOptions = mail.sendStaffCredentials.mock.calls[0][0];
    expect(mailOptions.to).toBe("treasurer@grace.org.np");
    expect(mailOptions.role).toBe("TREASURER");
    expect(mailOptions.password).toMatch(/^CK@[A-Za-z0-9]{8}!$/);
    expect(mailOptions.pin).toBe(repoInput.pin);
  });

  test("rejects staff creation with invalid email, invalid role, or invalid PIN", async () => {
    const { service, repo, mail } = createService();

    await expect(
      service.createTenantUser("ten-1", { name: "No Email", email: "bad" }),
    ).rejects.toThrow("Staff email must be a valid email address.");

    await expect(
      service.createTenantUser("ten-1", {
        name: "Bad Role",
        email: "badrole@grace.org.np",
        role: "SUPER_ADMIN",
      }),
    ).rejects.toThrow("Invalid staff role");

    await expect(
      service.createTenantUser("ten-1", {
        name: "Bad PIN",
        email: "badpin@grace.org.np",
        pin: "12ab",
      }),
    ).rejects.toThrow("4-digit code");

    expect(repo.createTenantUser).not.toHaveBeenCalled();
    expect(mail.sendStaffCredentials).not.toHaveBeenCalled();
  });

  test("validates status, plan, and ban inputs (Contracts #5, #7, #8)", async () => {
    const { service } = createService();

    await expect(
      service.updateTenantStatus("ten-1", "DELETED" as any),
    ).rejects.toThrow("Status must be 'ACTIVE' or 'SUSPENDED'");

    await expect(
      service.updateTenantPlan("ten-1", "FREE" as any),
    ).rejects.toThrow("Subscription plan must be 'STARTER', 'GROWTH', or 'ENTERPRISE'");

    await expect(
      service.banTenantUser("ten-1", "usr-1", { banned: "yes" as any }),
    ).rejects.toThrow("banned must be a boolean");

    const suspended = await service.updateTenantStatus(
      "ten-1",
      "SUSPENDED",
      "Non-payment",
    );
    expect(suspended.status).toBe("SUSPENDED");
    expect(suspended.suspensionReason).toBe("Non-payment");
  });

  test("creates a branch through the repository (Contract #13)", async () => {
    const { service, repo } = createService();
    const branch = await service.createTenantBranch("ten-1", {
      name: "Pokhara Campus",
      city: "Pokhara",
    });
    expect(branch.id).toBe("branch-new");
    expect(repo.createTenantBranch).toHaveBeenCalledWith("ten-1", {
      name: "Pokhara Campus",
      city: "Pokhara",
    });
  });
});

describe("AdminRepository in-memory tenant administration parity (Contracts #1–#13)", () => {
  test("returns rich TenantDetailRecord including planLimits, users, branches, and recentAuditLogs", async () => {
    const repo = new AdminRepository();
    const detail = await repo.getTenantDetail("ten-01");

    expect(detail.name).toBe("Grace Community Fellowship Nepal");
    expect(detail.isActive).toBe(true);
    expect(detail.planLimits).toEqual({
      maxMembers: 1000,
      maxBranches: 5,
      monthlyPriceNpr: 8500,
    });
    expect(detail.branches.length).toBeGreaterThan(0);
    expect(detail.branches[0].isMainBranch).toBe(true);
    expect(detail.users.length).toBeGreaterThan(0);
    expect(detail.users[0].email).toBe(detail.contactEmail);
    expect(detail.users[0].organizationRole).toBe("owner");
    expect(detail.activeSessionsCount).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(detail.recentAuditLogs)).toBe(true);
  });

  test("enforces cross-tenant IDOR protection on password-reset, ban, and reset-pin", async () => {
    const repo = new AdminRepository();

    await expect(
      repo.resolvePasswordResetTarget("ten-01", { userId: "usr-ten-02-pastor" }),
    ).rejects.toThrow("not found in tenant");

    await expect(
      repo.resolvePasswordResetTarget("ten-01", { email: "info@himalayanag.org.np" }),
    ).rejects.toThrow("not found in tenant");

    await expect(
      repo.banTenantUser("ten-01", "usr-ten-02-pastor", { banned: true }),
    ).rejects.toThrow("not found for this church");
  });

  test("updates profile/overrides, enforces parent cycle check, bans/unbans, creates staff/branches with quota, and filters audit logs", async () => {
    const repo = new AdminRepository();
    const detail = await repo.getTenantDetail("ten-01");

    const updated = await repo.updateTenant("ten-01", {
      name: "Grace Community Fellowship Lalitpur",
      contactEmail: "office@grace.org.np",
      customDomain: "grace.churchkhata.org",
      city: "Lalitpur",
      notes: "Priority support",
      memberLimitOverride: 1500,
      branchLimitOverride: 2,
    });
    expect(updated.name).toBe("Grace Community Fellowship Lalitpur");
    expect(updated.customDomain).toBe("grace.churchkhata.org");
    expect(updated.city).toBe("Lalitpur");
    expect(updated.memberLimitOverride).toBe(1500);

    // Cycle check: make ten-02 parent of ten-01, then reject making ten-01 parent of ten-02
    await repo.updateTenant("ten-01", { parentOrganizationId: "ten-02" });
    await expect(
      repo.updateTenant("ten-02", { parentOrganizationId: "ten-01" }),
    ).rejects.toThrow("network hierarchy cycle");

    await repo.updateUserPassword("ten-01", detail.users[0].id, "hashed-password");
    await repo.updateUserPin("ten-01", detail.users[0].id, "4321");

    const mockMail = {
      sendTenantCredentials: mock(async () => ({ success: true, messageId: "<t>" })),
      sendPasswordResetEmail: mock(async () => ({ success: true, messageId: "<p>" })),
      sendPinResetEmail: mock(async () => ({ success: true, messageId: "<pin>" })),
      sendStaffCredentials: mock(async () => ({ success: true, messageId: "<s>" })),
    } as unknown as MailService;
    const serviceWithRepo = new AdminService(repo, mockMail);
    await serviceWithRepo.sendPasswordReset("ten-01", {
      userId: detail.users[0].id,
      mode: "temp_password",
    });

    const bannedUser = await repo.banTenantUser("ten-01", detail.users[0].id, {
      banned: true,
      reason: "Policy violation",
    });
    expect(bannedUser.banned).toBe(true);
    expect(bannedUser.banReason).toBe("Policy violation");

    const unbannedUser = await repo.banTenantUser("ten-01", detail.users[0].id, {
      banned: false,
    });
    expect(unbannedUser.banned).toBe(false);
    expect(unbannedUser.banReason).toBeNull();

    const createdUser = await repo.createTenantUser("ten-01", {
      name: "Treasurer",
      email: "treasurer@grace.org.np",
      role: "TREASURER",
      hashedPassword: "hashed",
      pin: "1234",
    });
    expect(createdUser.user.email).toBe("treasurer@grace.org.np");

    // Branch quota: branchLimitOverride is 2, currently 1 branch -> 1 more succeeds, 3rd fails
    const branch = await repo.createTenantBranch("ten-01", {
      name: "Pokhara Campus",
    });
    expect(branch.name).toBe("Pokhara Campus");
    expect(branch.city).toBe("Lalitpur");

    await expect(
      repo.createTenantBranch("ten-01", { name: "Third Branch" }),
    ).rejects.toThrow("Branch limit (2) reached");

    const scopedLogs = await repo.getAuditLogs("ten-01");
    expect(scopedLogs.length).toBeGreaterThan(0);
    expect(scopedLogs.every((l) => l.tenantId === "ten-01")).toBe(true);
    // Regression check: password/pin reset logs must record tenantName, NOT user name
    expect(
      scopedLogs.some(
        (l) =>
          l.action === "STAFF_PASSWORD_RESET" &&
          l.tenantName === "Grace Community Fellowship Lalitpur" &&
          l.status === "SUCCESS",
      ),
    ).toBe(true);
  });

  test("enforces sub-branch hierarchy (sub-branch cannot have its own sub-branch)", async () => {
    const repo = new AdminRepository();
    // Upgrade branch quota for ten-02 to allow testing multiple branches
    await repo.updateTenant("ten-02", { branchLimitOverride: 10 });
    const detail = await repo.getTenantDetail("ten-02");
    const mainBranchId = detail.branches[0].id;

    // 1. Creating a sub-branch under main branch succeeds
    const subBranch1 = await repo.createTenantBranch("ten-02", {
      name: "Baluwatar Fellowship Cell",
      parentBranchId: mainBranchId,
    });
    expect(subBranch1.parentBranchId).toBe(mainBranchId);
    expect(subBranch1.parentBranchName).toBe(detail.branches[0].name);

    // 2. Attempting to create a sub-branch under subBranch1 fails because sub-branches cannot have sub-branches
    await expect(
      repo.createTenantBranch("ten-02", {
        name: "Nested Outreach Center",
        parentBranchId: subBranch1.id,
      }),
    ).rejects.toThrow("A sub-branch cannot have its own sub-branches");

    // 3. Attempting to create a sub-branch as main branch fails
    await expect(
      repo.createTenantBranch("ten-02", {
        name: "Invalid Main Sub Branch",
        parentBranchId: mainBranchId,
        isMainBranch: true,
      }),
    ).rejects.toThrow("A sub-branch cannot be designated as the main branch");
  });

  test("suspends with reason, archives, and restores tenant cleanly", async () => {
    const repo = new AdminRepository();

    const suspended = await repo.updateTenantStatus(
      "ten-02",
      "SUSPENDED",
      "Billing overdue",
    );
    expect(suspended.status).toBe("SUSPENDED");
    expect(suspended.suspensionReason).toBe("Billing overdue");

    const archived = await repo.deleteTenant("ten-02");
    expect(archived).toEqual({ success: true, id: "ten-02", status: "ARCHIVED" });

    const detail = await repo.getTenantDetail("ten-02");
    expect(detail.status).toBe("ARCHIVED");
    expect(detail.isActive).toBe(false);
    expect(detail.users.length).toBeGreaterThan(0);
    expect(detail.activeSessionsCount).toBe(0);

    const restored = await repo.restoreTenant("ten-02");
    expect(restored.status).toBe("ACTIVE");
    expect(restored.isActive).toBe(true);
    expect(restored.archivedAt).toBeNull();
    expect(restored.suspensionReason).toBeNull();
  });
});

describe("MailService credential reset templates", () => {
  test("sends a password reset email in reset_link mode with clickable link and NO plaintext password", async () => {
    const mailService = new MailService();
    let captured: any = null;
    (mailService as any).transporter = {
      sendMail: mock(async (options: any) => {
        captured = options;
        return { messageId: "<reset-link@test>" };
      }),
    };

    const result = await mailService.sendPasswordResetEmail({
      to: "pastor@grace.org.np",
      tenantName: "Grace Fellowship",
      slug: "grace-fellowship",
      userName: "Pastor Rajesh",
      mode: "reset_link",
      resetUrl: "http://grace-fellowship.localhost:3002/reset-password?token=tok-xyz",
      expiresAt: "2026-11-26T14:00:00.000Z",
    });

    expect(result.success).toBe(true);
    expect(captured.subject).toContain("Password Reset Link");
    expect(captured.text).toContain("http://grace-fellowship.localhost:3002/reset-password?token=tok-xyz");
    expect(captured.text).not.toContain("Temporary Password");
    expect(captured.html).toContain("Reset Password");
    expect(captured.html).toContain("tok-xyz");
  });

  test("sends a password reset email in temp_password mode with temporary password and portal link", async () => {
    const mailService = new MailService();
    let captured: any = null;
    (mailService as any).transporter = {
      sendMail: mock(async (options: any) => {
        captured = options;
        return { messageId: "<password-reset@test>" };
      }),
    };

    const result = await mailService.sendPasswordResetEmail({
      to: "pastor@grace.org.np",
      tenantName: "Grace Fellowship",
      slug: "grace-fellowship",
      userName: "Pastor Rajesh",
      mode: "temp_password",
      temporaryPassword: "CK@Temp1234!",
    });

    expect(result.success).toBe(true);
    expect(captured.subject).toContain("Password Reset");
    expect(captured.text).toContain("CK@Temp1234!");
    expect(captured.text).toContain("grace-fellowship.localhost:3002/login");
    expect(captured.html).toContain("Grace Fellowship");
    expect(captured.html).toContain("Pastor Rajesh");
  });

  test("sends a PIN reset email with the new verifier PIN", async () => {
    const mailService = new MailService();
    let captured: any = null;
    (mailService as any).transporter = {
      sendMail: mock(async (options: any) => {
        captured = options;
        return { messageId: "<pin-reset@test>" };
      }),
    };

    const result = await mailService.sendPinResetEmail({
      to: "treasurer@grace.org.np",
      tenantName: "Grace Fellowship",
      slug: "grace-fellowship",
      userName: "Anisha Gurung",
      pin: "8642",
    });

    expect(result.success).toBe(true);
    expect(captured.subject).toContain("Counter 2 PIN Reset");
    expect(captured.text).toContain("8642");
    expect(captured.html).toContain("8642");
    expect(captured.html).toContain("dual-control");
  });

  test("sends staff credentials with role, temporary password, and PIN", async () => {
    const mailService = new MailService();
    let captured: any = null;
    (mailService as any).transporter = {
      sendMail: mock(async (options: any) => {
        captured = options;
        return { messageId: "<staff@test>" };
      }),
    };

    const result = await mailService.sendStaffCredentials({
      to: "treasurer@grace.org.np",
      tenantName: "Grace Fellowship",
      slug: "grace-fellowship",
      userName: "Anisha Gurung",
      role: "TREASURER",
      password: "CK@Staff123!",
      pin: "2468",
    });

    expect(result.success).toBe(true);
    expect(captured.text).toContain("TREASURER");
    expect(captured.text).toContain("CK@Staff123!");
    expect(captured.text).toContain("2468");
  });
});

describe("Iteration 2 Security, Type-Guard, Drizzle 23505 & Post-Mail Audit Logging", () => {
  const tenantContext = {
    tenant: {
      id: "ten-1",
      name: "Grace Fellowship",
      slug: "grace-fellowship",
      customDomain: "portal.grace.org.np",
      contactEmail: "pastor@grace.org.np",
    },
    user: {
      id: "usr-1",
      name: "Pastor Rajesh",
      email: "pastor@grace.org.np",
      role: "PASTOR",
      organizationRole: "owner",
      banned: false,
    },
  };

  function createIsolatedService(options: { emailSuccess?: boolean; emailError?: string } = {}) {
    const repo = new AdminRepository();
    const mail = {
      sendTenantCredentials: mock(async () => ({
        success: options.emailSuccess ?? true,
        messageId: options.emailSuccess === false ? undefined : "<onboard@test>",
        error: options.emailError,
      })),
      sendPasswordResetEmail: mock(async () => ({
        success: options.emailSuccess ?? true,
        messageId: options.emailSuccess === false ? undefined : "<pw@test>",
        error: options.emailError,
      })),
      sendPinResetEmail: mock(async () => ({
        success: options.emailSuccess ?? true,
        messageId: options.emailSuccess === false ? undefined : "<pin@test>",
        error: options.emailError,
      })),
      sendStaffCredentials: mock(async () => ({
        success: options.emailSuccess ?? true,
        messageId: options.emailSuccess === false ? undefined : "<staff@test>",
        error: options.emailError,
      })),
    } as unknown as MailService;

    return {
      repo,
      mail,
      service: new AdminService(repo, mail),
    };
  }

  test("rejects open redirect URLs, backslash paths (/\\), and external domains in sendPasswordReset and buildPasswordResetUrl", async () => {
    const mail = {
      sendPasswordResetEmail: mock(async () => ({ success: true, messageId: "<ok>" })),
    } as unknown as MailService;
    const repo = {
      resolvePasswordResetTarget: mock(async () => tenantContext),
      createPasswordResetToken: mock(async () => undefined),
      addAuditLog: mock((e: any) => e),
    } as unknown as AdminRepository;

    const service = new AdminService(repo, mail);

    const maliciousRedirects = [
      "https://evil.com/steal-token",
      "http://attacker.example/reset",
      "/\\evil.com/steal",
      "//evil.com/steal",
      "/reset\\path",
      "/reset password",
      "https://grace-fellowship.localhost:3002@evil.com/reset",
      "javascript:alert(1)",
    ];

    for (const badRedirect of maliciousRedirects) {
      await expect(
        service.sendPasswordReset("ten-1", {
          mode: "reset_link",
          redirectTo: badRedirect,
        }),
      ).rejects.toMatchObject({ status: 400 });

      const safeFallback = buildPasswordResetUrl(
        "grace-fellowship",
        "tok-abc",
        badRedirect,
        "portal.grace.org.np",
      );
      expect(safeFallback).toBe("https://portal.grace.org.np/reset-password?token=tok-abc");
    }

    // Valid relative path, tenant origin, customDomain, and ROOT_DOMAIN subdomain succeed
    const okRel = await service.sendPasswordReset("ten-1", {
      mode: "reset_link",
      redirectTo: "/reset-password",
    });
    expect(okRel.success).toBe(true);

    const okCustomDomain = await service.sendPasswordReset("ten-1", {
      mode: "reset_link",
      redirectTo: "https://portal.grace.org.np/auth/reset",
    });
    expect(okCustomDomain.success).toBe(true);

    const prevRoot = process.env.ROOT_DOMAIN;
    try {
      process.env.ROOT_DOMAIN = "churchkhata.org.np";
      const okRootSub = await service.sendPasswordReset("ten-1", {
        mode: "reset_link",
        redirectTo: "https://grace-fellowship.churchkhata.org.np/reset-password",
      });
      expect(okRootSub.success).toBe(true);
    } finally {
      if (prevRoot === undefined) delete process.env.ROOT_DOMAIN;
      else process.env.ROOT_DOMAIN = prevRoot;
    }
  });

  test("rejects wrong-type scalar/non-object DTO inputs with 400 BadRequestException instead of TypeError", async () => {
    const { service } = createIsolatedService();

    await expect(service.createTenant({ name: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.createTenant({ name: "Valid", slug: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.createTenant([] as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.updateTenant("ten-01", { name: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenant("ten-01", { slug: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenant("ten-01", { isNetworkHead: "true" } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenant("ten-01", [] as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.sendPasswordReset("ten-01", { redirectTo: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.sendPasswordReset("ten-01", { email: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.sendPasswordReset("ten-01", "bad" as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.updateTenantStatus("ten-01", 12345 as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantStatus("ten-01", "SUSPENDED", 12345 as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantPlan("ten-01", 12345 as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.banTenantUser("ten-01", "usr-ten-01-pastor", { banned: true, reason: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.banTenantUser("ten-01", "usr-ten-01-pastor", [] as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.createTenantUser("ten-01", { name: 12345, email: "a@b.com" } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.createTenantUser("ten-01", { name: "Staff", email: 12345 } as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.createTenantBranch("ten-01", { name: 12345 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.createTenantBranch("ten-01", { name: "Branch", code: 12345 } as any)).rejects.toMatchObject({ status: 400 });

    expect(() => service.updateSettings({ maintenanceMode: "yes" } as any)).toThrow("maintenanceMode must be a boolean.");
    expect(() => service.updateSettings({ announcement: 12345 } as any)).toThrow("announcement must be a string.");
  });

  test("handles Drizzle err.cause.code 23505 as 409 ConflictException and runs createTenantUser in a DB transaction", async () => {
    const drizzleDupErr = Object.assign(new Error("Failed query"), {
      cause: { code: "23505" },
    });

    // 1. createTenantBranch pre-check & 23505 cause handling (including auto-generated code message)
    const branchInsertMockDb = {
      select: () => ({
        from: () => ({
          where: () => {
            const arr: any = [{ id: "b1", code: "MAIN-01" }];
            arr.limit = async () => [{ id: "org-1", name: "Org", subscriptionPlan: "GROWTH", metadata: {} }];
            return arr;
          },
        }),
      }),
      insert: () => ({
        values: () => ({
          returning: async () => {
            throw drizzleDupErr;
          },
        }),
      }),
    } as any;

    const repoBranch = new AdminRepository(branchInsertMockDb);
    await expect(
      repoBranch.createTenantBranch("org-1", { name: "Auto Code Collision" }),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining("BR-02"),
    });

    // 2. createTenantUser uses db.transaction and maps cause.code 23505 to 409
    let transactionCalled = false;
    const txMockDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: "org-1", name: "Org", slug: "org-1" }],
          }),
        }),
      }),
      transaction: async (fn: any) => {
        transactionCalled = true;
        return fn({
          select: () => ({
            from: () => ({
              where: () => ({
                limit: async () => [],
              }),
            }),
          }),
          insert: () => ({
            values: () => ({
              returning: async () => {
                throw drizzleDupErr;
              },
            }),
          }),
        });
      },
    } as any;

    const repoUser = new AdminRepository(txMockDb);
    await expect(
      repoUser.createTenantUser("org-1", {
        name: "Staff",
        email: "dup@org.np",
        role: "TREASURER",
        hashedPassword: "hash",
        pin: "1234",
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(transactionCalled).toBe(true);
  });

  test("records post-mail audit logs with SUCCESS when emailSent=true and WARNING (never SUCCESS) when emailSent=false", async () => {
    // Failure path: SMTP returns { success: false, error: "SMTP unavailable" }
    const failCtx = createIsolatedService({
      emailSuccess: false,
      emailError: "SMTP unavailable",
    });

    const createdFail = await failCtx.service.createTenant({
      name: "Warning Church",
      slug: "warning-church",
      contactEmail: "pastor@warning.org.np",
    });
    expect(createdFail.emailSent).toBe(false);

    const resetLinkFail = await failCtx.service.sendPasswordReset("ten-01", {
      mode: "reset_link",
    });
    expect(resetLinkFail.emailSent).toBe(false);

    const tempPwFail = await failCtx.service.sendPasswordReset("ten-01", {
      mode: "temp_password",
    });
    expect(tempPwFail.emailSent).toBe(false);

    const staffFail = await failCtx.service.createTenantUser("ten-01", {
      name: "Warn Staff",
      email: "warn.staff@grace.org.np",
      role: "TREASURER",
    });
    expect(staffFail.emailSent).toBe(false);

    const pinFail = await failCtx.service.resetUserPin("ten-01", staffFail.user.id);
    expect(pinFail.emailSent).toBe(false);

    const failLogs = await failCtx.repo.getAuditLogs();
    const expectedActions = [
      "TENANT_ONBOARDED_AND_CREDENTIALS_DISPATCHED",
      "PASSWORD_RESET_LINK_SENT",
      "STAFF_PASSWORD_RESET",
      "STAFF_ACCOUNT_CREATED",
      "STAFF_COUNTER_PIN_RESET",
    ];

    for (const action of expectedActions) {
      const matching = failLogs.filter((l) => l.action === action);
      expect(matching.length).toBe(1);
      expect(matching[0].status).toBe("WARNING");
      expect(matching[0].details?.emailSent).toBe(false);
      expect(matching[0].details?.error).toBe("SMTP unavailable");
    }

    // Success path: SMTP returns { success: true }
    const okCtx = createIsolatedService({ emailSuccess: true });
    await okCtx.service.createTenant({
      name: "Success Church",
      slug: "success-church",
      contactEmail: "pastor@success.org.np",
    });
    await okCtx.service.sendPasswordReset("ten-01", { mode: "reset_link" });
    await okCtx.service.sendPasswordReset("ten-01", { mode: "temp_password" });
    const staffOk = await okCtx.service.createTenantUser("ten-01", {
      name: "Ok Staff",
      email: "ok.staff@grace.org.np",
      role: "TREASURER",
    });
    await okCtx.service.resetUserPin("ten-01", staffOk.user.id);

    const okLogs = await okCtx.repo.getAuditLogs();
    for (const action of expectedActions) {
      const matching = okLogs.filter((l) => l.action === action);
      expect(matching.length).toBe(1);
      expect(matching[0].status).toBe("SUCCESS");
      expect(matching[0].details?.emailSent).toBe(true);
    }
  }, 15000);
});

describe("Branch / छोरी मण्डली Update, Re-parenting & Hierarchical Listing (F2 & F3)", () => {
  function createServiceWithRepo() {
    const repo = new AdminRepository();
    const mail = {
      sendTenantCredentials: mock(async () => ({ success: true, messageId: "<t>" })),
      sendPasswordResetEmail: mock(async () => ({ success: true, messageId: "<p>" })),
      sendPinResetEmail: mock(async () => ({ success: true, messageId: "<pin>" })),
      sendStaffCredentials: mock(async () => ({ success: true, messageId: "<s>" })),
    } as unknown as MailService;
    return {
      repo,
      service: new AdminService(repo, mail),
    };
  }

  test("AdminService.updateTenantBranch validates scalar types, blank fields, email format, and self-parenting", async () => {
    const { service } = createServiceWithRepo();

    await expect(service.updateTenantBranch("ten-01", "b1", [] as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", null as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { name: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { code: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { city: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { address: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { phone: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { email: 123 } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { isMainBranch: "true" } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { isActive: "yes" } as any)).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { parentBranchId: 123 } as any)).rejects.toMatchObject({ status: 400 });

    await expect(service.updateTenantBranch("ten-01", "b1", { name: "   " })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { city: "" })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { code: "  " })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { email: "bad-email" })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateTenantBranch("ten-01", "b1", { parentBranchId: " b1 " })).rejects.toMatchObject({ status: 400 });
  });

  test("AdminRepository.updateTenantBranch enforces hierarchy, uniqueness, null clearing, ordering, and audit logs", async () => {
    const { repo, service } = createServiceWithRepo();
    await repo.updateTenant("ten-02", { branchLimitOverride: 10 });

    const initial = await service.getTenantBranches("ten-02");
    const mainBranch = initial[0];
    expect(mainBranch.organizationId).toBe("ten-02");
    expect(mainBranch.childrenCount).toBe(0);
    expect(mainBranch.createdAt).toBeTruthy();
    expect(mainBranch.updatedAt).toBeTruthy();

    // Create top-level campus and two छोरी मण्डली
    const pokhara = await service.createTenantBranch("ten-02", {
      name: "Pokhara Campus",
      code: "PKR-01",
      city: "Pokhara",
      email: "pkr@himalayanag.org.np",
      phone: "+977-61-500001",
    });
    const kirtipur = await service.createTenantBranch("ten-02", {
      name: "Kirtipur Fellowship",
      code: "KTP-01",
      city: "Kathmandu",
      parentBranchId: ` ${mainBranch.id} `,
      email: "ktp@himalayanag.org.np",
      phone: "+977-1-500002",
    });
    const patan = await service.createTenantBranch("ten-02", {
      name: "Patan House Church",
      code: "PTN-01",
      city: "Lalitpur",
      parentBranchId: mainBranch.id,
    });

    expect(kirtipur.parentBranchId).toBe(mainBranch.id);
    expect(kirtipur.parentBranchName).toBe(mainBranch.name);

    // F2 ordering: main branch first, then top-level (Pokhara), then children sorted by name
    const listed = await service.getTenantBranches("ten-02");
    expect(listed.map((b) => b.name)).toEqual([
      "Main Sanctuary",
      "Pokhara Campus",
      "Kirtipur Fellowship",
      "Patan House Church",
    ]);
    expect(listed[0].childrenCount).toBe(2);
    expect(listed[1].childrenCount).toBe(0);

    // 404 on unknown tenant or cross-tenant branchId or unknown parentBranchId
    await expect(service.updateTenantBranch("ten-missing", mainBranch.id, { name: "X" })).rejects.toMatchObject({ status: 404 });
    await expect(service.updateTenantBranch("ten-01", pokhara.id, { name: "IDOR" })).rejects.toMatchObject({ status: 404 });
    await expect(service.updateTenantBranch("ten-02", pokhara.id, { parentBranchId: "non-existent-branch" })).rejects.toMatchObject({ status: 404 });

    // 400: cannot assign a sub-branch as parent (max 1 level)
    await expect(service.updateTenantBranch("ten-02", pokhara.id, { parentBranchId: kirtipur.id })).rejects.toMatchObject({ status: 400 });

    // 400: cannot assign a parent to a branch that already has child छोरी मण्डली
    await expect(service.updateTenantBranch("ten-02", mainBranch.id, { parentBranchId: pokhara.id, isMainBranch: false })).rejects.toMatchObject({ status: 400 });

    // 400: sub-branch cannot become main branch, and main branch cannot become sub-branch without clearing isMainBranch
    await expect(service.updateTenantBranch("ten-02", kirtipur.id, { isMainBranch: true })).rejects.toMatchObject({ status: 400 });

    // 409: duplicate code/email/phone against sibling
    await expect(service.updateTenantBranch("ten-02", patan.id, { code: "pkr-01" })).rejects.toMatchObject({ status: 409 });
    await expect(service.updateTenantBranch("ten-02", patan.id, { email: "PKR@himalayanag.org.np" })).rejects.toMatchObject({ status: 409 });
    await expect(service.updateTenantBranch("ten-02", patan.id, { phone: "+977-61-500001" })).rejects.toMatchObject({ status: 409 });

    // Saving own unchanged code/email/phone succeeds
    const selfSave = await service.updateTenantBranch("ten-02", pokhara.id, {
      code: "pkr-01",
      email: "PKR@himalayanag.org.np",
      phone: "+977-61-500001",
    });
    expect(selfSave.code).toBe("PKR-01");

    // Re-parent Kirtipur under Pokhara Campus, toggle inactive, and rename Pokhara
    const reparented = await service.updateTenantBranch("ten-02", kirtipur.id, {
      parentBranchId: pokhara.id,
      isActive: false,
      email: null,
      phone: "",
      address: null,
    });
    expect(reparented.parentBranchId).toBe(pokhara.id);
    expect(reparented.parentBranchName).toBe("Pokhara Campus");
    expect(reparented.isActive).toBe(false);
    expect(reparented.email).toBe("");
    expect(reparented.phone).toBe("");

    // Clearing email/phone on a second branch also works (no false empty-string collision)
    const patanCleared = await service.updateTenantBranch("ten-02", patan.id, {
      email: "",
      phone: null,
    });
    expect(patanCleared.email).toBe("");
    expect(patanCleared.phone).toBe("");

    // Rename Pokhara -> child's parentBranchName updates dynamically
    await service.updateTenantBranch("ten-02", pokhara.id, {
      name: "Gandaki Regional Campus",
    });
    const afterRename = await service.getTenantBranches("ten-02");
    const updatedKirtipur = afterRename.find((b) => b.id === kirtipur.id)!;
    expect(updatedKirtipur.parentBranchName).toBe("Gandaki Regional Campus");

    // Promote Patan to top-level by clearing parentBranchId: null
    const promoted = await service.updateTenantBranch("ten-02", patan.id, {
      parentBranchId: null,
    });
    expect(promoted.parentBranchId).toBeNull();
    expect(promoted.parentBranchName).toBeNull();

    // Audit log emitted
    const logs = await repo.getAuditLogs("ten-02");
    expect(logs.some((l) => l.action === "TENANT_BRANCH_UPDATED" && l.details?.branchId === patan.id)).toBe(true);
  });

  test("AdminRepository.updateTenantBranch maps Drizzle 23505 -> 409, 22P02 -> 404, and delegates via AdminController", async () => {
    const dupErr = Object.assign(new Error("duplicate key"), {
      cause: { code: "23505", detail: "Key (organization_id, email)=(...) already exists." },
    });
    const invalidUuidErr = Object.assign(new Error("invalid input syntax for type uuid"), {
      cause: { code: "22P02" },
    });

    const mockBranchRows = [
      {
        id: "b-1",
        organizationId: "org-1",
        name: "Main",
        code: "MAIN-01",
        city: "Kathmandu",
        address: null,
        phone: null,
        email: null,
        isMainBranch: true,
        isActive: true,
        parentBranchId: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      },
    ];

    const dupDb = {
      select: () => ({
        from: () => ({
          where: () => {
            const res: any = mockBranchRows;
            res.limit = async () => [{ id: "org-1", name: "Org 1", subscriptionPlan: "GROWTH", metadata: {} }];
            return res;
          },
        }),
      }),
      update: () => ({
        set: () => ({
          where: () => ({
            returning: async () => {
              throw dupErr;
            },
          }),
        }),
      }),
    } as any;

    const dupRepo = new AdminRepository(dupDb);
    await expect(
      dupRepo.updateTenantBranch("org-1", "b-1", { email: "dup@org.np" }),
    ).rejects.toMatchObject({ status: 409 });

    const uuidDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => {
              throw invalidUuidErr;
            },
          }),
        }),
      }),
    } as any;
    const uuidRepo = new AdminRepository(uuidDb);
    await expect(
      uuidRepo.updateTenantBranch("not-a-uuid", "b-1", { name: "New" }),
    ).rejects.toMatchObject({ status: 404 });

    // AdminController delegation check
    const mockSvc = {
      updateTenantBranch: mock(async (id: string, branchId: string, body: any) => ({
        id: branchId,
        organizationId: id,
        ...body,
      })),
    } as unknown as AdminService;
    const controller = new AdminController(mockSvc);
    const res = await controller.updateTenantBranch("ten-01", "b-1", { name: "Updated Branch" });
    expect(res).toEqual({ id: "b-1", organizationId: "ten-01", name: "Updated Branch" });
  });
});
