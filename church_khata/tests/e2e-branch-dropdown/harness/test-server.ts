import {
  createBranchFixtures,
  createNonce,
  type BranchDropdownFixtures,
} from "./fixtures";
import { BranchE2EHttpClient } from "./http-client";
import { MockBranchHandler } from "./mock-branch-handler";
import type { E2EMode } from "./types";

export interface BranchTestServer {
  mode: E2EMode;
  baseUrl: string;
  fixtures: BranchDropdownFixtures;
  superAdminCookie: string;
  starterChurchHeadCookie: string;
  churchHeadCookie: string;
  pastorCookie: string;
  branchHeadCookie: string;
  treasurerCookie: string;
  memberCookie: string;
  otherPastorCookie: string;
  client: BranchE2EHttpClient;
  superAdminClient: BranchE2EHttpClient;
  starterChurchHeadClient: BranchE2EHttpClient;
  churchHeadClient: BranchE2EHttpClient;
  pastorClient: BranchE2EHttpClient;
  branchHeadClient: BranchE2EHttpClient;
  treasurerClient: BranchE2EHttpClient;
  memberClient: BranchE2EHttpClient;
  otherPastorClient: BranchE2EHttpClient;
  stop: () => Promise<void>;
}

export function getE2EMode(): E2EMode {
  if (process.env.TEST_API_URL) return "external";
  if (process.env.TEST_E2E_MODE === "live") return "live";
  return "mock";
}

export async function startBranchTestServer(): Promise<BranchTestServer> {
  const mode = getE2EMode();
  const fixtures = createBranchFixtures(createNonce("br"));

  if (mode === "external") {
    const baseUrl = process.env.TEST_API_URL!.replace(/\/+$/, "");
    const client = new BranchE2EHttpClient(baseUrl);
    const starterTenantSlug = process.env.TEST_STARTER_TENANT_SLUG || fixtures.tenantStarter.slug;
    const growthTenantSlug = process.env.TEST_TENANT_SLUG || fixtures.tenantGrowth.slug;
    const otherTenantSlug = process.env.TEST_OTHER_TENANT_SLUG || fixtures.tenantOther.slug;

    const starterTenantId = process.env.TEST_TENANT_STARTER_ID || fixtures.tenantStarter.id;
    const growthTenantId = process.env.TEST_TENANT_GROWTH_ID || fixtures.tenantGrowth.id;
    const otherTenantId = process.env.TEST_TENANT_OTHER_ID || fixtures.tenantOther.id;
    const branchHeadBranchId =
      process.env.TEST_BRANCH_HEAD_BRANCH_ID || fixtures.growthSecondaryBranch.id;
    const treasurerBranchId =
      process.env.TEST_TREASURER_BRANCH_ID || fixtures.growthChoriMandaliBranch.id;

    const signInExternal = async (
      roleLabel: string,
      email: string,
      password: string,
      slug?: string,
    ): Promise<string> => {
      const { cookie, response } = await client.signIn(
        email,
        password,
        slug ? { "x-tenant-slug": slug } : undefined,
      );
      if (!response.ok || !cookie) {
        throw new Error(
          `External mode failed to sign in as ${roleLabel} (${email}): status=${response.status} body=${response.rawText}`,
        );
      }
      return cookie;
    };

    const [
      superAdminCookie,
      starterChurchHeadCookie,
      churchHeadCookie,
      pastorCookie,
      branchHeadCookie,
      treasurerCookie,
      memberCookie,
      otherPastorCookie,
    ] = await Promise.all([
      signInExternal(
        "SUPER_ADMIN",
        process.env.TEST_SUPER_ADMIN_EMAIL || fixtures.superAdmin.email,
        process.env.TEST_SUPER_ADMIN_PASSWORD || fixtures.superAdmin.password,
      ),
      signInExternal(
        "STARTER_CHURCH_HEAD",
        process.env.TEST_STARTER_CHURCH_HEAD_EMAIL || fixtures.starterChurchHead.email,
        process.env.TEST_STARTER_CHURCH_HEAD_PASSWORD || fixtures.starterChurchHead.password,
        starterTenantSlug,
      ),
      signInExternal(
        "CHURCH_HEAD",
        process.env.TEST_CHURCH_HEAD_EMAIL || fixtures.churchHead.email,
        process.env.TEST_CHURCH_HEAD_PASSWORD || fixtures.churchHead.password,
        growthTenantSlug,
      ),
      signInExternal(
        "PASTOR",
        process.env.TEST_PASTOR_EMAIL || fixtures.pastor.email,
        process.env.TEST_PASTOR_PASSWORD || fixtures.pastor.password,
        growthTenantSlug,
      ),
      signInExternal(
        "BRANCH_HEAD",
        process.env.TEST_BRANCH_HEAD_EMAIL || fixtures.branchHead.email,
        process.env.TEST_BRANCH_HEAD_PASSWORD || fixtures.branchHead.password,
        growthTenantSlug,
      ),
      signInExternal(
        "TREASURER",
        process.env.TEST_TREASURER_EMAIL || fixtures.treasurer.email,
        process.env.TEST_TREASURER_PASSWORD || fixtures.treasurer.password,
        growthTenantSlug,
      ),
      signInExternal(
        "MEMBER",
        process.env.TEST_MEMBER_EMAIL || fixtures.member.email,
        process.env.TEST_MEMBER_PASSWORD || fixtures.member.password,
        growthTenantSlug,
      ),
      signInExternal(
        "OTHER_PASTOR",
        process.env.TEST_OTHER_PASTOR_EMAIL || fixtures.otherPastor.email,
        process.env.TEST_OTHER_PASTOR_PASSWORD || fixtures.otherPastor.password,
        otherTenantSlug,
      ),
    ]);

    return {
      mode,
      baseUrl,
      fixtures,
      superAdminCookie,
      starterChurchHeadCookie,
      churchHeadCookie,
      pastorCookie,
      branchHeadCookie,
      treasurerCookie,
      memberCookie,
      otherPastorCookie,
      client,
      superAdminClient: client.withCookie(superAdminCookie),
      starterChurchHeadClient: client
        .withCookie(starterChurchHeadCookie)
        .withTenant(starterTenantId),
      churchHeadClient: client
        .withCookie(churchHeadCookie)
        .withTenant(growthTenantId),
      pastorClient: client.withCookie(pastorCookie).withTenant(growthTenantId),
      branchHeadClient: client
        .withCookie(branchHeadCookie)
        .withTenant(growthTenantId)
        .withBranch(branchHeadBranchId),
      treasurerClient: client
        .withCookie(treasurerCookie)
        .withTenant(growthTenantId)
        .withBranch(treasurerBranchId),
      memberClient: client.withCookie(memberCookie).withTenant(growthTenantId),
      otherPastorClient: client
        .withCookie(otherPastorCookie)
        .withTenant(otherTenantId),
      stop: async () => {},
    };
  }

  if (mode === "live") {
    // STRICT LIVE MODE: zero silent fallback to mock!
    const { bootstrap } = await import("../../../apps/api/src/main");
    const { getDb, schema } = await import("../../../packages/db/src/index");
    const { hashPassword } = await import("better-auth/crypto");
    const { ilike, inArray } = await import(
      "../../../apps/api/node_modules/drizzle-orm/index.js"
    );

    const app = await bootstrap();
    const db = getDb();
    const createdOrgIds = [
      fixtures.tenantStarter.id,
      fixtures.tenantGrowth.id,
      fixtures.tenantOther.id,
    ];
    const actors = [
      fixtures.superAdmin,
      fixtures.starterChurchHead,
      fixtures.churchHead,
      fixtures.pastor,
      fixtures.branchHead,
      fixtures.treasurer,
      fixtures.member,
      fixtures.otherPastor,
    ];
    const createdUserIds = actors.map((a) => a.id);

    const cleanupLiveResources = async () => {
      const nonceOrgs = await db
        .select({ id: schema.organization.id })
        .from(schema.organization)
        .where(ilike(schema.organization.slug, `%${fixtures.nonce}%`))
        .catch(() => [] as Array<{ id: string }>);
      const allOrgIds = Array.from(
        new Set([...createdOrgIds, ...nonceOrgs.map((o: { id: string }) => o.id)]),
      );

      if (allOrgIds.length > 0) {
        await db
          .delete(schema.session)
          .where(inArray(schema.session.activeOrganizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.voucherEntry)
          .where(inArray(schema.voucherEntry.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.voucher)
          .where(inArray(schema.voucher.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.fund)
          .where(inArray(schema.fund.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.member)
          .where(inArray(schema.member.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.family)
          .where(inArray(schema.family.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.churchMember)
          .where(inArray(schema.churchMember.organizationId, allOrgIds))
          .catch(() => {});
        await db
          .delete(schema.branch)
          .where(inArray(schema.branch.organizationId, allOrgIds))
          .catch(() => {});
      }
      if (createdUserIds.length > 0) {
        await db
          .delete(schema.session)
          .where(inArray(schema.session.userId, createdUserIds))
          .catch(() => {});
        await db
          .delete(schema.account)
          .where(inArray(schema.account.userId, createdUserIds))
          .catch(() => {});
        await db
          .delete(schema.user)
          .where(inArray(schema.user.id, createdUserIds))
          .catch(() => {});
      }
      if (allOrgIds.length > 0) {
        await db
          .delete(schema.organization)
          .where(inArray(schema.organization.id, allOrgIds))
          .catch(() => {});
      }
    };

    try {
      await app.listen(0);
      const httpServer = app.getHttpServer();
      const address = httpServer.address();
      if (!address || typeof address === "string") {
        throw new Error(`Unexpected live HTTP server address: ${String(address)}`);
      }
      const baseUrl = `http://localhost:${address.port}`;

      const hashedPassword = await hashPassword(fixtures.superAdmin.password);
      const hashedPin = await hashPassword("1234");

      await db.insert(schema.organization).values(
        [fixtures.tenantStarter, fixtures.tenantGrowth, fixtures.tenantOther].map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          denomination: t.denomination,
          subscriptionPlan: t.subscriptionPlan,
          isActive: true,
          isNetworkHead: false,
          metadata: {
            contactEmail: t.contactEmail,
            contactPhone: t.contactPhone,
            city: t.city,
            country: t.country,
            notes: t.notes,
          },
        })),
      );

      // Insert parent branches before child छोरी मण्डली to satisfy self-FK
      const allBranches = [
        ...fixtures.tenantStarter.branches,
        ...fixtures.tenantGrowth.branches,
        ...fixtures.tenantOther.branches,
      ];
      const topLevelBranches = allBranches.filter((b) => !b.parentBranchId);
      const childBranches = allBranches.filter((b) => Boolean(b.parentBranchId));

      if (topLevelBranches.length > 0) {
        await db.insert(schema.branch).values(topLevelBranches);
      }
      if (childBranches.length > 0) {
        await db.insert(schema.branch).values(childBranches);
      }

      await db.insert(schema.fund).values(
        [fixtures.starterFund, fixtures.growthFund, fixtures.otherFund].map((f) => ({
          id: f.id,
          organizationId: f.organizationId,
          name: f.name,
          code: f.code,
          currentBalance: f.balance.toFixed(4),
        })),
      );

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

      const client = new BranchE2EHttpClient(baseUrl);
      const signInActor = async (email: string, password: string, slug?: string) => {
        const { cookie, response } = await client.signIn(
          email,
          password,
          slug ? { "x-tenant-slug": slug } : undefined,
        );
        if (!response.ok || !cookie) {
          throw new Error(
            `Live actor sign-in failed for ${email}: status=${response.status} body=${response.rawText}`,
          );
        }
        return cookie;
      };

      const [
        superAdminCookie,
        starterChurchHeadCookie,
        churchHeadCookie,
        pastorCookie,
        branchHeadCookie,
        treasurerCookie,
        memberCookie,
        otherPastorCookie,
      ] = await Promise.all([
        signInActor(fixtures.superAdmin.email, fixtures.superAdmin.password),
        signInActor(
          fixtures.starterChurchHead.email,
          fixtures.starterChurchHead.password,
          fixtures.tenantStarter.slug,
        ),
        signInActor(
          fixtures.churchHead.email,
          fixtures.churchHead.password,
          fixtures.tenantGrowth.slug,
        ),
        signInActor(fixtures.pastor.email, fixtures.pastor.password, fixtures.tenantGrowth.slug),
        signInActor(
          fixtures.branchHead.email,
          fixtures.branchHead.password,
          fixtures.tenantGrowth.slug,
        ),
        signInActor(
          fixtures.treasurer.email,
          fixtures.treasurer.password,
          fixtures.tenantGrowth.slug,
        ),
        signInActor(fixtures.member.email, fixtures.member.password, fixtures.tenantGrowth.slug),
        signInActor(
          fixtures.otherPastor.email,
          fixtures.otherPastor.password,
          fixtures.tenantOther.slug,
        ),
      ]);

      let stopped = false;

      return {
        mode,
        baseUrl,
        fixtures,
        superAdminCookie,
        starterChurchHeadCookie,
        churchHeadCookie,
        pastorCookie,
        branchHeadCookie,
        treasurerCookie,
        memberCookie,
        otherPastorCookie,
        client,
        superAdminClient: client.withCookie(superAdminCookie),
        starterChurchHeadClient: client
          .withCookie(starterChurchHeadCookie)
          .withTenant(fixtures.tenantStarter.id),
        churchHeadClient: client
          .withCookie(churchHeadCookie)
          .withTenant(fixtures.tenantGrowth.id),
        pastorClient: client.withCookie(pastorCookie).withTenant(fixtures.tenantGrowth.id),
        branchHeadClient: client
          .withCookie(branchHeadCookie)
          .withTenant(fixtures.tenantGrowth.id)
          .withBranch(fixtures.growthSecondaryBranch.id),
        treasurerClient: client
          .withCookie(treasurerCookie)
          .withTenant(fixtures.tenantGrowth.id)
          .withBranch(fixtures.growthChoriMandaliBranch.id),
        memberClient: client.withCookie(memberCookie).withTenant(fixtures.tenantGrowth.id),
        otherPastorClient: client
          .withCookie(otherPastorCookie)
          .withTenant(fixtures.tenantOther.id),
        stop: async () => {
          if (stopped) return;
          stopped = true;
          try {
            await cleanupLiveResources();
          } finally {
            await app.close().catch(() => {});
          }
        },
      };
    } catch (setupErr) {
      await cleanupLiveResources();
      await app.close().catch(() => {});
      throw setupErr;
    }
  }

  // Default: Mock Mode (Bun.serve on port 0)
  const handler = new MockBranchHandler(fixtures);
  const bunServer = Bun.serve({
    port: 0,
    fetch(req) {
      return handler.handle(req);
    },
  });

  const baseUrl = `http://localhost:${bunServer.port}`;
  const client = new BranchE2EHttpClient(baseUrl);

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
    starterChurchHeadCookie,
    churchHeadCookie,
    pastorCookie,
    branchHeadCookie,
    treasurerCookie,
    memberCookie,
    otherPastorCookie,
  ] = await Promise.all([
    signInMock(fixtures.superAdmin.email, fixtures.superAdmin.password),
    signInMock(
      fixtures.starterChurchHead.email,
      fixtures.starterChurchHead.password,
      fixtures.tenantStarter.slug,
    ),
    signInMock(
      fixtures.churchHead.email,
      fixtures.churchHead.password,
      fixtures.tenantGrowth.slug,
    ),
    signInMock(fixtures.pastor.email, fixtures.pastor.password, fixtures.tenantGrowth.slug),
    signInMock(
      fixtures.branchHead.email,
      fixtures.branchHead.password,
      fixtures.tenantGrowth.slug,
    ),
    signInMock(
      fixtures.treasurer.email,
      fixtures.treasurer.password,
      fixtures.tenantGrowth.slug,
    ),
    signInMock(fixtures.member.email, fixtures.member.password, fixtures.tenantGrowth.slug),
    signInMock(
      fixtures.otherPastor.email,
      fixtures.otherPastor.password,
      fixtures.tenantOther.slug,
    ),
  ]);

  return {
    mode,
    baseUrl,
    fixtures,
    superAdminCookie,
    starterChurchHeadCookie,
    churchHeadCookie,
    pastorCookie,
    branchHeadCookie,
    treasurerCookie,
    memberCookie,
    otherPastorCookie,
    client,
    superAdminClient: client.withCookie(superAdminCookie),
    starterChurchHeadClient: client
      .withCookie(starterChurchHeadCookie)
      .withTenant(fixtures.tenantStarter.id),
    churchHeadClient: client
      .withCookie(churchHeadCookie)
      .withTenant(fixtures.tenantGrowth.id),
    pastorClient: client.withCookie(pastorCookie).withTenant(fixtures.tenantGrowth.id),
    branchHeadClient: client
      .withCookie(branchHeadCookie)
      .withTenant(fixtures.tenantGrowth.id)
      .withBranch(fixtures.growthSecondaryBranch.id),
    treasurerClient: client
      .withCookie(treasurerCookie)
      .withTenant(fixtures.tenantGrowth.id)
      .withBranch(fixtures.growthChoriMandaliBranch.id),
    memberClient: client.withCookie(memberCookie).withTenant(fixtures.tenantGrowth.id),
    otherPastorClient: client
      .withCookie(otherPastorCookie)
      .withTenant(fixtures.tenantOther.id),
    stop: async () => {
      bunServer.stop(true);
    },
  };
}
