import { describe, expect, mock, test } from "bun:test";
import { AdminService } from "../src/modules/admin/services/admin.service";
import { AdminRepository } from "../src/modules/admin/repositories/admin.repository";
import { MailService } from "../src/modules/admin/services/mail.service";

function buildService(options: { emailSucceeds?: boolean } = {}) {
  const captured: { branch?: any; user?: any; mail?: any } = {};

  const mockMailService = {
    sendStaffCredentials: mock(async (opts: any) => {
      captured.mail = opts;
      return options.emailSucceeds === false
        ? { success: false, error: "SMTP connection refused" }
        : { success: true, messageId: "<branch-pastor@church-khata.org>" };
    }),
  } as unknown as MailService;

  const mockRepo = {
    createTenantBranch: mock(async (_tenantId: string, input: any) => {
      captured.branch = input;
      return {
        id: "br-new",
        name: input.name,
        code: input.code || "BR-02",
        city: input.city,
        isMainBranch: false,
        isActive: true,
        parentBranchId: input.parentBranchId ?? null,
        parentBranchName: null,
        childrenCount: 0,
      };
    }),
    createTenantUser: mock(async (tenantId: string, input: any) => {
      captured.user = input;
      return {
        tenant: {
          id: tenantId,
          name: "Grace Community",
          slug: "grace",
          customDomain: null,
        },
        user: {
          id: "user-pastor",
          name: input.name,
          email: input.email,
          role: input.role,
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
      };
    }),
    addAuditLog: mock(() => {}),
  } as unknown as AdminRepository;

  return { service: new AdminService(mockRepo, mockMailService), captured };
}

describe("Branch creation with branch-pastor login", () => {
  test("creates a BRANCH_HEAD login for the new branch and emails credentials", async () => {
    const { service, captured } = buildService();

    const result: any = await service.createTenantBranch("ten-1", {
      name: "Pokhara Campus",
      city: "Pokhara",
      pastorName: "Ps. Bikash Gurung",
      pastorEmail: "pastor@pokhara.org.np",
      parentBranchId: null,
    } as any);

    expect(captured.branch?.name).toBe("Pokhara Campus");
    expect(captured.user?.role).toBe("PASTOR");
    expect(captured.user?.branchId).toBe("br-new");
    expect(captured.user?.email).toBe("pastor@pokhara.org.np");
    expect(captured.user?.hashedPassword.length).toBeGreaterThan(10);
    expect(captured.user?.hashedPin.length).toBeGreaterThan(10);

    expect(captured.mail?.to).toBe("pastor@pokhara.org.np");
    expect(captured.mail?.role).toBe("PASTOR");
    expect(/^CK@/.test(captured.mail?.password || "")).toBe(true);
    expect(/^\d{4}$/.test(captured.mail?.pin || "")).toBe(true);

    expect(result.emailSent).toBe(true);
    expect(result.emailRecipient).toBe("pastor@pokhara.org.np");
    expect(result.pastor?.email).toBe("pastor@pokhara.org.np");
  });

  test("reports email failure without losing the created login", async () => {
    const { service } = buildService({ emailSucceeds: false });

    const result: any = await service.createTenantBranch("ten-1", {
      name: "Bhaktapur Fellowship",
      city: "Bhaktapur",
      pastorEmail: "pastor@bhaktapur.org.np",
    } as any);

    expect(result.emailSent).toBe(false);
    expect(result.error).toBe("SMTP connection refused");
    expect(result.pastor?.email).toBe("pastor@bhaktapur.org.np");
  });

  test("does not create a login when no pastor email is supplied", async () => {
    const { service, captured } = buildService();

    const result: any = await service.createTenantBranch("ten-1", {
      name: "Lalitpur Outreach",
      city: "Lalitpur",
    } as any);

    expect(captured.user).toBeUndefined();
    expect(captured.mail).toBeUndefined();
    expect(result.emailSent).toBeUndefined();
    expect(result.name).toBe("Lalitpur Outreach");
  });

  test("rejects an invalid pastor email before creating anything", async () => {
    const { service, captured } = buildService();

    await expect(
      service.createTenantBranch("ten-1", {
        name: "Broken Branch",
        city: "Kaski",
        pastorEmail: "not-an-email",
      } as any),
    ).rejects.toThrow();

    expect(captured.branch).toBeUndefined();
  });
});
