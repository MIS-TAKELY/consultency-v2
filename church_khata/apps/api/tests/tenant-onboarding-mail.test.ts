import { describe, test, expect, mock } from "bun:test";
import { AdminService } from "../src/modules/admin/services/admin.service";
import { AdminRepository } from "../src/modules/admin/repositories/admin.repository";
import {
  MailService,
  buildPasswordResetUrl,
  buildTenantPortalUrl,
  getTenantPortalUrl,
  resolveTenantBaseUrl,
} from "../src/modules/admin/services/mail.service";

describe("Tenant Onboarding & Automated SMTP Credentials Delivery", () => {
  test("generates credentials and dispatches email via SMTP upon church registration", async () => {
    let capturedMailOptions: any = null;

    const mockMailService = {
      sendTenantCredentials: mock(async (opts: any) => {
        capturedMailOptions = opts;
        return { success: true, messageId: "<test-msg-123@church-khata.org>" };
      }),
    } as unknown as MailService;

    let capturedRepoInput: any = null;
    const mockRepo = {
      createTenant: mock(async (input: any) => {
        capturedRepoInput = input;
        return {
          id: "ten-test-999",
          name: input.name,
          slug: input.slug,
          subscriptionPlan: input.subscriptionPlan || "STARTER",
          contactEmail: input.userEmail,
          status: "ACTIVE",
          createdAt: new Date().toISOString().split("T")[0],
        };
      }),
      findAllTenants: mock(async () => []),
    } as unknown as AdminRepository;

    const adminService = new AdminService(mockRepo, mockMailService);

    const result = await adminService.createTenant({
      name: "Bethany Gospel Assembly",
      denomination: "Pentecostal",
      contactEmail: "pastor@bethanygospel.org.np",
      contactPhone: "+977-9800000000",
      subscriptionPlan: "GROWTH",
    });

    // 1. Verify Tenant creation in repository
    expect(result.name).toBe("Bethany Gospel Assembly");
    expect(result.slug).toBe("bethany-gospel-assembly");
    expect(result.emailSent).toBe(true);
    expect(result.emailRecipient).toBe("pastor@bethanygospel.org.np");
    expect(result.messageId).toBe("<test-msg-123@church-khata.org>");

    // 2. Verify hashed password & hashed PIN were supplied to repository alongside 4-digit PIN
    expect(capturedRepoInput).not.toBeNull();
    expect(capturedRepoInput.hashedPassword).toBeDefined();
    expect(capturedRepoInput.hashedPassword.length).toBeGreaterThan(10);
    expect(capturedRepoInput.pin).toBeDefined();
    expect(/^\d{4}$/.test(capturedRepoInput.pin)).toBe(true);
    expect(capturedRepoInput.hashedPin).toBeDefined();
    expect(capturedRepoInput.hashedPin).not.toBe(capturedRepoInput.pin);
    expect(capturedRepoInput.hashedPin.length).toBeGreaterThan(10);

    // 3. Verify MailService received plain password & correct login details
    expect(capturedMailOptions).not.toBeNull();
    expect(capturedMailOptions.to).toBe("pastor@bethanygospel.org.np");
    expect(capturedMailOptions.tenantName).toBe("Bethany Gospel Assembly");
    expect(capturedMailOptions.slug).toBe("bethany-gospel-assembly");
    expect(capturedMailOptions.userId).toBe("pastor@bethanygospel.org.np");
    expect(capturedMailOptions.password).toMatch(/^CK@[A-Za-z0-9]{8}!$/);
    expect(capturedMailOptions.pin).toBe(capturedRepoInput.pin);
  });

  test("auto-generates slug and contact email when not explicitly provided", async () => {
    let capturedMailOptions: any = null;

    const mockMailService = {
      sendTenantCredentials: mock(async (opts: any) => {
        capturedMailOptions = opts;
        return { success: true, messageId: "<auto-slug-test@church-khata.org>" };
      }),
    } as unknown as MailService;

    const mockRepo = {
      createTenant: mock(async (input: any) => ({
        id: "ten-auto-1",
        name: input.name,
        slug: input.slug,
        contactEmail: input.userEmail,
      })),
      findAllTenants: mock(async () => []),
    } as unknown as AdminRepository;

    const adminService = new AdminService(mockRepo, mockMailService);

    const result = await adminService.createTenant({
      name: "Living Stone Church Pokhara",
    });

    expect(result.slug).toBe("living-stone-church-pokhara");
    expect(capturedMailOptions.userId).toBe("pastor@living-stone-church-pokhara.org.np");
    expect(capturedMailOptions.password).toBeDefined();
    expect(capturedMailOptions.pin).toBeDefined();
  });

  test("MailService formats and attempts delivery using configured SMTP settings", async () => {
    const mailService = new MailService();

    // Mock sendMail directly on the underlying transporter
    const fakeSendMail = mock(async (mailOptions: any) => {
      expect(mailOptions.to).toBe("mailitttome@gmail.com");
      expect(mailOptions.subject).toContain("Pokhara City Fellowship");
      expect(mailOptions.text).toContain("CK@Secret123!");
      expect(mailOptions.text).toContain("7890");
      expect(mailOptions.html).toContain("Pokhara City Fellowship");
      expect(mailOptions.html).toContain("pokhara-city");
      return { messageId: "<nodemailer-live-id@google.com>" };
    });

    (mailService as any).transporter = {
      sendMail: fakeSendMail,
    };

    const res = await mailService.sendTenantCredentials({
      to: "mailitttome@gmail.com",
      tenantName: "Pokhara City Fellowship",
      slug: "pokhara-city",
      userId: "pastor@pokhara.org.np",
      password: "CK@Secret123!",
      pin: "7890",
    });

    expect(res.success).toBe(true);
    expect(res.messageId).toBe("<nodemailer-live-id@google.com>");
    expect(fakeSendMail).toHaveBeenCalled();
  });

  test("rejects blank organization name and never dispatches SMTP email", async () => {
    const sendMock = mock(async () => ({ success: true }));
    const mockMailService = {
      sendTenantCredentials: sendMock,
    } as unknown as MailService;
    const mockRepo = {
      createTenant: mock(async () => ({ id: "should-not-run" })),
    } as unknown as AdminRepository;

    const adminService = new AdminService(mockRepo, mockMailService);

    await expect(
      adminService.createTenant({ name: "   " })
    ).rejects.toThrow("Organization name is required.");
    expect(sendMock).not.toHaveBeenCalled();
  });

  test("does not dispatch SMTP credentials when repository throws on duplicate or failed DB write", async () => {
    const sendMock = mock(async () => ({ success: true }));
    const mockMailService = {
      sendTenantCredentials: sendMock,
    } as unknown as MailService;
    const mockRepo = {
      createTenant: mock(async () => {
        throw new Error('A church organization with slug "sachin" already exists.');
      }),
    } as unknown as AdminRepository;

    const adminService = new AdminService(mockRepo, mockMailService);

    await expect(
      adminService.createTenant({
        name: "Sachin Community Church",
        contactEmail: "pastor@sachin.org.np",
      })
    ).rejects.toThrow('A church organization with slug "sachin" already exists.');
    expect(sendMock).not.toHaveBeenCalled();
  });

  test("AdminRepository.createTenant throws ConflictException instead of falling back to in-memory on duplicate slug", async () => {
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: "existing-org-id" }],
          }),
        }),
      }),
      transaction: async () => {
        throw new Error("transaction should not run for duplicate slug");
      },
    } as any;

    const repo = new AdminRepository(fakeDb);
    await expect(
      repo.createTenant({
        name: "Sachin Community Church",
        slug: "sachin",
        userEmail: "pastor@sachin.org.np",
      })
    ).rejects.toThrow('A church organization with slug "sachin" already exists.');
  });

  test("env-aware portal URL helpers resolve customDomain, NEXT_PUBLIC_CHURCH_URL, ROOT_DOMAIN, and default localhost", () => {
    const origChurchUrl = process.env.NEXT_PUBLIC_CHURCH_URL;
    const origFrontendBase = process.env.FRONTEND_BASE_URL;
    const origRootDomain = process.env.ROOT_DOMAIN;

    try {
      delete process.env.NEXT_PUBLIC_CHURCH_URL;
      delete process.env.FRONTEND_BASE_URL;
      delete process.env.ROOT_DOMAIN;

      expect(resolveTenantBaseUrl("grace")).toBe("http://grace.localhost:3002");
      expect(getTenantPortalUrl("grace")).toBe("http://grace.localhost:3002/login");
      expect(buildTenantPortalUrl("grace", "/reset-password")).toBe(
        "http://grace.localhost:3002/reset-password",
      );
      expect(resolveTenantBaseUrl("grace", "portal.grace.org.np")).toBe(
        "https://portal.grace.org.np",
      );
      expect(resolveTenantBaseUrl("grace", "grace-local.localhost:3005")).toBe(
        "http://grace-local.localhost:3005",
      );

      process.env.ROOT_DOMAIN = "churchkhata.org.np";
      expect(resolveTenantBaseUrl("grace")).toBe("https://grace.churchkhata.org.np");
      expect(buildPasswordResetUrl("grace", "tok-123")).toBe(
        "https://grace.churchkhata.org.np/reset-password?token=tok-123",
      );

      process.env.NEXT_PUBLIC_CHURCH_URL = "https://app.churchkhata.com";
      expect(resolveTenantBaseUrl("grace")).toBe("https://grace.app.churchkhata.com");
      expect(buildPasswordResetUrl("grace", "tok-456", "/auth/reset")).toBe(
        "https://grace.app.churchkhata.com/auth/reset?token=tok-456",
      );
    } finally {
      if (origChurchUrl === undefined) delete process.env.NEXT_PUBLIC_CHURCH_URL;
      else process.env.NEXT_PUBLIC_CHURCH_URL = origChurchUrl;
      if (origFrontendBase === undefined) delete process.env.FRONTEND_BASE_URL;
      else process.env.FRONTEND_BASE_URL = origFrontendBase;
      if (origRootDomain === undefined) delete process.env.ROOT_DOMAIN;
      else process.env.ROOT_DOMAIN = origRootDomain;
    }
  });
});
