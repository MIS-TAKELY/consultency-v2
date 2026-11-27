import { createAdminFixtures, createNonce, type AdminManageFixtures } from "./fixtures";
import { AdminE2EHttpClient } from "./http-client";
import { MailCapture } from "./mail-capture";
import { MockAdminHandler } from "./mock-admin-handler";
import type { E2EMode } from "./types";

export interface AdminTestServer {
  mode: E2EMode;
  baseUrl: string;
  fixtures: AdminManageFixtures;
  mailCapture: MailCapture;
  superAdminCookie: string;
  superAdminLowerCookie: string;
  pastorACookie: string;
  treasurerACookie: string;
  memberACookie: string;
  pastorBCookie: string;
  client: AdminE2EHttpClient;
  superAdminClient: AdminE2EHttpClient;
  superAdminLowerClient: AdminE2EHttpClient;
  pastorAClient: AdminE2EHttpClient;
  treasurerAClient: AdminE2EHttpClient;
  memberAClient: AdminE2EHttpClient;
  pastorBClient: AdminE2EHttpClient;
  hasVerificationToken: (token: string) => Promise<boolean>;
  expireVerificationToken: (token: string) => Promise<void>;
  seedVerificationToken: (token: string, userId: string, expiresInMs?: number) => Promise<void>;
  getStoredPinHash: (userId: string) => Promise<string | null>;
  getStoredPasswordHash: (userId: string) => Promise<string | null>;
  stop: () => Promise<void>;
}

export function getE2EMode(): E2EMode {
  if (process.env.TEST_API_URL) return "external";
  if (process.env.TEST_E2E_MODE === "live") return "live";
  return "mock";
}

export async function startAdminTestServer(): Promise<AdminTestServer> {
  const mode = getE2EMode();
  const fixtures = createAdminFixtures(createNonce("adm"));
  const mailCapture = new MailCapture();

  if (mode === "external") {
    const baseUrl = process.env.TEST_API_URL!.replace(/\/+$/, "");
    const client = new AdminE2EHttpClient(baseUrl);
    const { cookie: superAdminCookie } = await client.signIn(
      process.env.TEST_SUPER_ADMIN_EMAIL || fixtures.superAdmin.email,
      process.env.TEST_SUPER_ADMIN_PASSWORD || fixtures.superAdmin.password,
    );
    if (!superAdminCookie) {
      throw new Error("External mode failed to sign in as Super Admin");
    }
    return {
      mode,
      baseUrl,
      fixtures,
      mailCapture,
      superAdminCookie,
      superAdminLowerCookie: superAdminCookie,
      pastorACookie: "",
      treasurerACookie: "",
      memberACookie: "",
      pastorBCookie: "",
      client,
      superAdminClient: client.withCookie(superAdminCookie),
      superAdminLowerClient: client.withCookie(superAdminCookie),
      pastorAClient: client,
      treasurerAClient: client,
      memberAClient: client,
      pastorBClient: client,
      hasVerificationToken: async () => false,
      expireVerificationToken: async () => {},
      seedVerificationToken: async () => {},
      getStoredPinHash: async () => null,
      getStoredPasswordHash: async () => null,
      stop: async () => {},
    };
  }

  if (mode === "live") {
    // STRICT LIVE MODE: zero silent fallback to mock!
    const { bootstrap } = await import("../../../apps/api/src/main");
    const { MailService, getSharedMailService } = await import(
      "../../../apps/api/src/modules/admin/services/mail.service"
    );
    const { getDb, schema } = await import("../../../packages/db/src/index");
    const { hashPassword } = await import("better-auth/crypto");
    const { eq, ilike, inArray } = await import(
      "../../../apps/api/node_modules/drizzle-orm/index.js"
    );

    const app = await bootstrap();
    await app.listen(0);
    const httpServer = app.getHttpServer();
    const address = httpServer.address();
    if (!address || typeof address === "string") {
      await app.close();
      throw new Error(`Unexpected live HTTP server address: ${String(address)}`);
    }
    const baseUrl = `http://localhost:${address.port}`;

    // Intercept both NestJS DI MailService and getSharedMailService() singleton
    // (used by Better Auth sendResetPassword hook) so real SMTP is never invoked.
    const spyTransporter = {
      sendMail: async (opts: {
        from?: string;
        to: string;
        subject: string;
        text?: string;
        html?: string;
      }) => {
        const recorded = mailCapture.record({
          from: opts.from || "Church Khata Operations <noreply@churchkhata.test>",
          to: opts.to,
          subject: opts.subject,
          text: opts.text || "",
          html: opts.html || "",
        });
        return { messageId: recorded.messageId };
      },
    };
    const mailService = app.get(MailService);
    const prevDiTransporter = (mailService as any).transporter;
    (mailService as any).transporter = spyTransporter;

    const sharedMailService =
      typeof getSharedMailService === "function" ? getSharedMailService() : null;
    const prevSharedTransporter = sharedMailService
      ? (sharedMailService as any).transporter
      : undefined;
    if (sharedMailService) {
      (sharedMailService as any).transporter = spyTransporter;
    }

    const restoreMailTransporters = () => {
      (mailService as any).transporter = prevDiTransporter;
      if (sharedMailService) {
        (sharedMailService as any).transporter = prevSharedTransporter;
      }
    };

    const db = getDb();
    const hashedPassword = await hashPassword(fixtures.superAdmin.password);
    const hashedPin = await hashPassword("1234");
    const createdOrgIds = [
      fixtures.tenantA.id,
      fixtures.tenantB.id,
      fixtures.tenantHead.id,
    ];
    const actors = [
      fixtures.superAdmin,
      fixtures.superAdminLower,
      fixtures.pastorA,
      fixtures.treasurerA,
      fixtures.memberA,
      fixtures.pastorB,
      fixtures.churchHeadB,
      fixtures.memberB,
      fixtures.pastorHead,
    ];
    const createdUserIds = actors.map((a) => a.id);

    try {
      await db.insert(schema.organization).values([
        {
          id: fixtures.tenantA.id,
          name: fixtures.tenantA.name,
          slug: fixtures.tenantA.slug,
          denomination: fixtures.tenantA.denomination,
          subscriptionPlan: fixtures.tenantA.subscriptionPlan,
          isActive: true,
          isNetworkHead: false,
          metadata: {
            contactEmail: fixtures.tenantA.contactEmail,
            contactPhone: fixtures.tenantA.contactPhone,
            city: fixtures.tenantA.city,
            country: fixtures.tenantA.country,
            notes: fixtures.tenantA.notes,
          },
        },
        {
          id: fixtures.tenantB.id,
          name: fixtures.tenantB.name,
          slug: fixtures.tenantB.slug,
          denomination: fixtures.tenantB.denomination,
          subscriptionPlan: fixtures.tenantB.subscriptionPlan,
          isActive: true,
          isNetworkHead: false,
          metadata: {
            contactEmail: fixtures.tenantB.contactEmail,
            contactPhone: fixtures.tenantB.contactPhone,
            city: fixtures.tenantB.city,
            country: fixtures.tenantB.country,
            notes: fixtures.tenantB.notes,
          },
        },
        {
          id: fixtures.tenantHead.id,
          name: fixtures.tenantHead.name,
          slug: fixtures.tenantHead.slug,
          denomination: fixtures.tenantHead.denomination,
          subscriptionPlan: fixtures.tenantHead.subscriptionPlan,
          isActive: true,
          isNetworkHead: true,
          metadata: {
            contactEmail: fixtures.tenantHead.contactEmail,
            contactPhone: fixtures.tenantHead.contactPhone,
            city: fixtures.tenantHead.city,
            country: fixtures.tenantHead.country,
            notes: fixtures.tenantHead.notes,
          },
        },
      ]);

      await db.insert(schema.branch).values([
        ...fixtures.tenantA.branches,
        ...fixtures.tenantB.branches,
        ...fixtures.tenantHead.branches,
      ]);

      await db.insert(schema.user).values(
        actors.map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          emailVerified: true,
          organizationId: a.organizationId,
          role: a.role,
          pinHash: hashedPin,
          banned: false,
          needsPasswordChange: false,
        })),
      );

      await db.insert(schema.account).values(
        actors.map((a) => ({
          id: crypto.randomUUID(),
          userId: a.id,
          providerId: "credential",
          accountId: a.id,
          password: hashedPassword,
        })),
      );

      await db.insert(schema.churchMember).values(
        actors
          .filter((a) => a.organizationId !== null)
          .map((a) => ({
            id: crypto.randomUUID(),
            organizationId: a.organizationId!,
            userId: a.id,
            role: a.organizationRole,
          })),
      );

      const client = new AdminE2EHttpClient(baseUrl);
      const signInActor = async (email: string, password: string, slug?: string) => {
        const { cookie, response } = await client.signIn(
          email,
          password,
          slug ? { "x-tenant-slug": slug } : undefined,
        );
        if (!response.ok || !cookie) {
          throw new Error(
            `Live test actor sign-in failed for ${email}: status=${response.status} body=${response.rawText}`,
          );
        }
        return cookie;
      };

      const [
        superAdminCookie,
        superAdminLowerCookie,
        pastorACookie,
        treasurerACookie,
        memberACookie,
        pastorBCookie,
      ] = await Promise.all([
        signInActor(fixtures.superAdmin.email, fixtures.superAdmin.password),
        signInActor(fixtures.superAdminLower.email, fixtures.superAdminLower.password),
        signInActor(fixtures.pastorA.email, fixtures.pastorA.password, fixtures.tenantA.slug),
        signInActor(
          fixtures.treasurerA.email,
          fixtures.treasurerA.password,
          fixtures.tenantA.slug,
        ),
        signInActor(fixtures.memberA.email, fixtures.memberA.password, fixtures.tenantA.slug),
        signInActor(fixtures.pastorB.email, fixtures.pastorB.password, fixtures.tenantB.slug),
      ]);

      return {
        mode,
        baseUrl,
        fixtures,
        mailCapture,
        superAdminCookie,
        superAdminLowerCookie,
        pastorACookie,
        treasurerACookie,
        memberACookie,
        pastorBCookie,
        client,
        superAdminClient: client.withCookie(superAdminCookie),
        superAdminLowerClient: client.withCookie(superAdminLowerCookie),
        pastorAClient: client.withCookie(pastorACookie),
        treasurerAClient: client.withCookie(treasurerACookie),
        memberAClient: client.withCookie(memberACookie),
        pastorBClient: client.withCookie(pastorBCookie),
        hasVerificationToken: async (token: string) => {
          const rows = await db
            .select()
            .from(schema.verification)
            .where(eq(schema.verification.identifier, `reset-password:${token}`));
          return Boolean(rows[0] && rows[0].expiresAt.getTime() > Date.now());
        },
        expireVerificationToken: async (token: string) => {
          await db
            .update(schema.verification)
            .set({ expiresAt: new Date(Date.now() - 10_000) })
            .where(eq(schema.verification.identifier, `reset-password:${token}`));
        },
        seedVerificationToken: async (token: string, userId: string, expiresInMs = 3_600_000) => {
          await db.insert(schema.verification).values({
            id: crypto.randomUUID(),
            identifier: `reset-password:${token}`,
            value: userId,
            expiresAt: new Date(Date.now() + expiresInMs),
          });
        },
        getStoredPinHash: async (userId: string) => {
          const rows = await db.select().from(schema.user).where(eq(schema.user.id, userId));
          return rows[0]?.pinHash ?? null;
        },
        getStoredPasswordHash: async (userId: string) => {
          const rows = await db
            .select()
            .from(schema.account)
            .where(eq(schema.account.userId, userId));
          return rows[0]?.password ?? null;
        },
        stop: async () => {
          try {
            // Include dynamically provisioned tenants/users matching this run's nonce (e.g. T3-04, T4-03)
            const nonceOrgs = await db
              .select({ id: schema.organization.id })
              .from(schema.organization)
              .where(ilike(schema.organization.slug, `%${fixtures.nonce}%`));
            const allOrgIds = Array.from(
              new Set([
                ...createdOrgIds,
                ...nonceOrgs.map((o: { id: string }) => o.id),
              ]),
            );

            const orgUsers =
              allOrgIds.length > 0
                ? await db
                    .select({ id: schema.user.id })
                    .from(schema.user)
                    .where(inArray(schema.user.organizationId, allOrgIds))
                : [];
            const orgMembers =
              allOrgIds.length > 0
                ? await db
                    .select({ userId: schema.churchMember.userId })
                    .from(schema.churchMember)
                    .where(inArray(schema.churchMember.organizationId, allOrgIds))
                : [];
            const nonceUsers = await db
              .select({ id: schema.user.id })
              .from(schema.user)
              .where(ilike(schema.user.email, `%${fixtures.nonce}%`));

            const allUserIds = Array.from(
              new Set([
                ...createdUserIds,
                ...orgUsers.map((u: { id: string }) => u.id),
                ...orgMembers.map((m: { userId: string }) => m.userId),
                ...nonceUsers.map((u: { id: string }) => u.id),
              ]),
            );

            // Delete in dependency-safe order (handling ON DELETE RESTRICT foreign keys)
            if (allUserIds.length > 0) {
              await db
                .delete(schema.verification)
                .where(inArray(schema.verification.value, allUserIds));
              await db
                .delete(schema.session)
                .where(inArray(schema.session.userId, allUserIds));
            }
            if (allOrgIds.length > 0) {
              await db
                .delete(schema.session)
                .where(inArray(schema.session.activeOrganizationId, allOrgIds));
              await db
                .delete(schema.givingContribution)
                .where(inArray(schema.givingContribution.organizationId, allOrgIds));
              await db
                .delete(schema.givingBatch)
                .where(inArray(schema.givingBatch.organizationId, allOrgIds));
              await db
                .delete(schema.givingFund)
                .where(inArray(schema.givingFund.organizationId, allOrgIds));
              await db
                .delete(schema.voucherEntry)
                .where(inArray(schema.voucherEntry.organizationId, allOrgIds));
              await db
                .delete(schema.voucher)
                .where(inArray(schema.voucher.organizationId, allOrgIds));
              await db
                .delete(schema.ledger)
                .where(inArray(schema.ledger.organizationId, allOrgIds));
              await db
                .delete(schema.group)
                .where(inArray(schema.group.organizationId, allOrgIds));
              await db
                .delete(schema.fund)
                .where(inArray(schema.fund.organizationId, allOrgIds));
              await db
                .delete(schema.voucherSequence)
                .where(inArray(schema.voucherSequence.organizationId, allOrgIds));
              await db
                .delete(schema.givingBatchSequence)
                .where(inArray(schema.givingBatchSequence.organizationId, allOrgIds));
              await db
                .delete(schema.givingReceiptSequence)
                .where(inArray(schema.givingReceiptSequence.organizationId, allOrgIds));
              await db
                .delete(schema.churchMember)
                .where(inArray(schema.churchMember.organizationId, allOrgIds));
              await db
                .delete(schema.invitation)
                .where(inArray(schema.invitation.organizationId, allOrgIds));
              await db
                .delete(schema.branch)
                .where(inArray(schema.branch.organizationId, allOrgIds));
            }
            if (allUserIds.length > 0) {
              await db
                .delete(schema.churchMember)
                .where(inArray(schema.churchMember.userId, allUserIds));
              await db
                .delete(schema.account)
                .where(inArray(schema.account.userId, allUserIds));
              await db
                .delete(schema.user)
                .where(inArray(schema.user.id, allUserIds));
            }
            if (allOrgIds.length > 0) {
              await db
                .delete(schema.organization)
                .where(inArray(schema.organization.id, allOrgIds));
            }
          } finally {
            restoreMailTransporters();
            await app.close();
          }
        },
      };
    } catch (setupErr) {
      await db
        .delete(schema.verification)
        .where(inArray(schema.verification.value, createdUserIds))
        .catch(() => {});
      await db
        .delete(schema.churchMember)
        .where(inArray(schema.churchMember.organizationId, createdOrgIds))
        .catch(() => {});
      await db
        .delete(schema.branch)
        .where(inArray(schema.branch.organizationId, createdOrgIds))
        .catch(() => {});
      await db
        .delete(schema.user)
        .where(inArray(schema.user.id, createdUserIds))
        .catch(() => {});
      await db
        .delete(schema.organization)
        .where(inArray(schema.organization.id, createdOrgIds))
        .catch(() => {});
      restoreMailTransporters();
      await app.close();
      throw setupErr;
    }
  }

  // Default: Mock Mode (Bun.serve on port 0)
  const handler = new MockAdminHandler(fixtures, mailCapture);
  const bunServer = Bun.serve({
    port: 0,
    fetch(req) {
      return handler.handle(req);
    },
  });

  const baseUrl = `http://localhost:${bunServer.port}`;
  const client = new AdminE2EHttpClient(baseUrl);

  const signInMock = async (email: string, password: string, slug?: string) => {
    const { cookie, response } = await client.signIn(
      email,
      password,
      slug ? { "x-tenant-slug": slug } : undefined,
    );
    if (!response.ok || !cookie) {
      throw new Error(`Mock sign-in failed for ${email}: ${response.rawText}`);
    }
    return cookie;
  };

  const [
    superAdminCookie,
    superAdminLowerCookie,
    pastorACookie,
    treasurerACookie,
    memberACookie,
    pastorBCookie,
  ] = await Promise.all([
    signInMock(fixtures.superAdmin.email, fixtures.superAdmin.password),
    signInMock(fixtures.superAdminLower.email, fixtures.superAdminLower.password),
    signInMock(fixtures.pastorA.email, fixtures.pastorA.password, fixtures.tenantA.slug),
    signInMock(fixtures.treasurerA.email, fixtures.treasurerA.password, fixtures.tenantA.slug),
    signInMock(fixtures.memberA.email, fixtures.memberA.password, fixtures.tenantA.slug),
    signInMock(fixtures.pastorB.email, fixtures.pastorB.password, fixtures.tenantB.slug),
  ]);

  return {
    mode,
    baseUrl,
    fixtures,
    mailCapture,
    superAdminCookie,
    superAdminLowerCookie,
    pastorACookie,
    treasurerACookie,
    memberACookie,
    pastorBCookie,
    client,
    superAdminClient: client.withCookie(superAdminCookie),
    superAdminLowerClient: client.withCookie(superAdminLowerCookie),
    pastorAClient: client.withCookie(pastorACookie),
    treasurerAClient: client.withCookie(treasurerACookie),
    memberAClient: client.withCookie(memberACookie),
    pastorBClient: client.withCookie(pastorBCookie),
    hasVerificationToken: async (token: string) => handler.hasVerificationToken(token),
    expireVerificationToken: async (token: string) => {
      handler.expireVerificationToken(token);
    },
    seedVerificationToken: async (token: string, userId: string, expiresInMs?: number) => {
      handler.seedVerificationToken(token, userId, expiresInMs);
    },
    getStoredPinHash: async (userId: string) => handler.getStoredPinHash(userId),
    getStoredPasswordHash: async (userId: string) => handler.getStoredPasswordHash(userId),
    stop: async () => {
      bunServer.stop(true);
    },
  };
}
