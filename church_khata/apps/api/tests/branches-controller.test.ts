import { describe, test, expect, mock } from "bun:test";
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { BranchesController } from "../src/modules/branches/branches.controller";
import { AdminService } from "../src/modules/admin/services/admin.service";
import { AdminRepository } from "../src/modules/admin/repositories/admin.repository";
import { MailService } from "../src/modules/admin/services/mail.service";
import { FinanceController } from "../src/modules/finance/controllers/finance.controller";
import { FundRepository } from "../src/modules/finance/repositories/fund.repository";
import { VoucherRepository } from "../src/modules/finance/repositories/voucher.repository";
import { GivingBatchRepository } from "../src/modules/finance/repositories/giving-batch.repository";
import { RecordOfferingService } from "../src/modules/finance/services/record-offering.service";
import { RecordExpenseService } from "../src/modules/finance/services/record-expense.service";
import { GetFundBalancesService } from "../src/modules/finance/services/get-fund-balances.service";

const ORG_SACHIN_ID = "11111111-1111-4111-8111-111111111111";
const ORG_GRACE_ID = "22222222-2222-4222-8222-222222222222";
const ORG_UMBRELLA_ID = "33333333-3333-4333-8333-333333333333";

const BRANCH_MAIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BRANCH_CAMPUS_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const BRANCH_CHORI_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const BRANCH_GRACE_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function createAdminDeps(db?: any) {
  const repo = new AdminRepository(db);
  const mail = {
    sendTenantCredentials: mock(async () => ({ success: true, messageId: "<t>" })),
    sendPasswordResetEmail: mock(async () => ({ success: true, messageId: "<p>" })),
    sendPinResetEmail: mock(async () => ({ success: true, messageId: "<pin>" })),
    sendStaffCredentials: mock(async () => ({ success: true, messageId: "<s>" })),
  } as unknown as MailService;
  const service = new AdminService(repo, mail);
  return { repo, service };
}

function createMockDb(options?: {
  orgs?: Array<{ id: string; slug: string; name: string; parentOrganizationId?: string | null; subscriptionPlan?: string; metadata?: any }>;
  branches?: any[];
  churchMembers?: Array<{ userId: string; organizationId: string; role: string }>;
  users?: Array<{ id: string; organizationId: string | null; role: string; banned?: boolean }>;
}) {
  const orgs = options?.orgs ?? [
    { id: ORG_SACHIN_ID, slug: "sachin", name: "Sachin Church", parentOrganizationId: ORG_UMBRELLA_ID, subscriptionPlan: "GROWTH", metadata: {} },
    { id: ORG_GRACE_ID, slug: "grace", name: "Grace Church", parentOrganizationId: null, subscriptionPlan: "GROWTH", metadata: {} },
    { id: ORG_UMBRELLA_ID, slug: "umbrella", name: "Umbrella Network", parentOrganizationId: null, subscriptionPlan: "ENTERPRISE", metadata: {} },
  ];
  const branches = options?.branches ?? [
    {
      id: BRANCH_CHORI_ID,
      organizationId: ORG_SACHIN_ID,
      name: "Zebra Chori Mandali",
      code: "CHORI-01",
      city: "Lalitpur",
      address: "",
      phone: null,
      email: null,
      isMainBranch: false,
      isActive: true,
      parentBranchId: BRANCH_MAIN_ID,
      createdAt: new Date("2026-01-03T00:00:00.000Z"),
      updatedAt: new Date("2026-01-03T00:00:00.000Z"),
    },
    {
      id: BRANCH_CAMPUS_ID,
      organizationId: ORG_SACHIN_ID,
      name: "Alpha Campus",
      code: "ALP-01",
      city: "Pokhara",
      address: "Lakeside",
      phone: "+977-61-100001",
      email: "alpha@sachin.org.np",
      isMainBranch: false,
      isActive: true,
      parentBranchId: null,
      createdAt: new Date("2026-01-02T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    },
    {
      id: BRANCH_MAIN_ID,
      organizationId: ORG_SACHIN_ID,
      name: "Main Sanctuary",
      code: "MAIN-01",
      city: "Kathmandu",
      address: "Patan",
      phone: "+977-1-100001",
      email: "main@sachin.org.np",
      isMainBranch: true,
      isActive: true,
      parentBranchId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    {
      id: BRANCH_GRACE_ID,
      organizationId: ORG_GRACE_ID,
      name: "Grace Main",
      code: "MAIN-01",
      city: "Bhaktapur",
      address: "",
      phone: null,
      email: null,
      isMainBranch: true,
      isActive: true,
      parentBranchId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  ];
  const churchMembers = options?.churchMembers ?? [];

  let orderByCalled = false;

  const extractEqValues = (expr: any, map: Record<string, string> = {}) => {
    if (!expr || typeof expr !== "object") return map;
    if (Array.isArray(expr.queryChunks)) {
      const colChunk = expr.queryChunks.find((c: any) => c?.name && c?.table);
      const paramChunk = expr.queryChunks.find((c: any) => c?.encoder && "value" in c);
      if (colChunk && paramChunk && paramChunk.value !== undefined) {
        map[colChunk.name] = String(paramChunk.value);
      }
      for (const chunk of expr.queryChunks) {
        extractEqValues(chunk, map);
      }
    }
    return map;
  };

  const db: any = {
    get orderByCalled() {
      return orderByCalled;
    },
    query: {
      organization: {
        findFirst: async ({ where }: any) => {
          const vals = extractEqValues(where);
          if (vals.id) return orgs.find((o) => o.id === vals.id) ?? null;
          if (vals.slug) return orgs.find((o) => o.slug === vals.slug) ?? null;
          return null;
        },
      },
      branch: {
        findFirst: async ({ where }: any) => {
          const vals = extractEqValues(where);
          return (
            branches.find((b) => {
              if (vals.id && b.id !== vals.id) return false;
              if (vals.organization_id && b.organizationId !== vals.organization_id) return false;
              return true;
            }) ?? null
          );
        },
      },
      churchMember: {
        findFirst: async ({ where }: any) => {
          const vals = extractEqValues(where);
          return (
            churchMembers.find(
              (m) =>
                (!vals.user_id || m.userId === vals.user_id) &&
                (!vals.organization_id || m.organizationId === vals.organization_id),
            ) ?? null
          );
        },
      },
      ...(options?.users !== undefined
        ? {
            user: {
              findFirst: async ({ where }: any) => {
                const vals = extractEqValues(where);
                return options.users!.find((u) => !vals.id || u.id === vals.id);
              },
            },
          }
        : {}),
    },
    select: () => ({
      from: (table: any) => ({
        where: (whereExpr: any) => {
          const vals = extractEqValues(whereExpr);
          const isOrgTable = Boolean(table?.[Symbol.for("drizzle:Name")] === "organization" || table?.slug);
          const resultRows = isOrgTable
            ? orgs.filter((o) => !vals.id || o.id === vals.id)
            : branches.filter((b) => !vals.organization_id || b.organizationId === vals.organization_id);

          const arr: any = [...resultRows];
          arr.orderBy = (..._args: any[]) => {
            orderByCalled = true;
            return Promise.resolve(resultRows);
          };
          arr.limit = async (n: number) => resultRows.slice(0, n);
          return arr;
        },
      }),
    }),
  };

  return db;
}

describe("BranchesController Session & Role Hardening (F1)", () => {
  test("rejects unauthenticated requests with 401 when authInstance is configured (ignores spoofed x-user-role)", async () => {
    const { repo, service } = createAdminDeps();
    const mockAuth = { api: { getSession: mock(async () => null) } };
    const controller = new BranchesController(service, repo, undefined, mockAuth);

    await expect(
      controller.createBranch(
        { name: "Spoofed Branch", city: "Kathmandu" },
        "ten-01",
        "CHURCH_HEAD",
        { headers: {} },
      ),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      controller.updateBranch(
        "branch-ten-01-main",
        { name: "Spoofed Update" },
        "ten-01",
        "CHURCH_HEAD",
        { headers: {} },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  test("rejects banned accounts and non-leadership roles (BRANCH_HEAD, TREASURER, MEMBER) even with spoofed x-user-role", async () => {
    const db = createMockDb({
      churchMembers: [
        // Stale owner role in churchMember, while user.role is restricted BRANCH_HEAD
        { userId: "u-bh", organizationId: ORG_SACHIN_ID, role: "owner" },
      ],
    });
    const { repo, service } = createAdminDeps();

    const bannedAuth = {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-ban", role: "CHURCH_HEAD", organizationId: ORG_SACHIN_ID, banned: true },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    };
    const bannedCtrl = new BranchesController(service, repo, db, bannedAuth);
    await expect(
      bannedCtrl.createBranch({ name: "X" }, ORG_SACHIN_ID, "CHURCH_HEAD", { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    for (const restrictedRole of ["BRANCH_HEAD", "TREASURER", "MEMBER", "user"]) {
      const restrictedAuth = {
        api: {
          getSession: mock(async () => ({
            user: {
              id: restrictedRole === "BRANCH_HEAD" ? "u-bh" : "u-staff",
              role: restrictedRole,
              organizationId: ORG_SACHIN_ID,
              banned: false,
            },
            session: { activeOrganizationId: ORG_SACHIN_ID },
          })),
        },
      };
      const ctrl = new BranchesController(service, repo, db, restrictedAuth);

      await expect(
        ctrl.createBranch({ name: "Forbidden Branch" }, "sachin", "CHURCH_HEAD", { headers: {} }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ctrl.updateBranch(BRANCH_CAMPUS_ID, { name: "Forbidden Edit" }, "sachin", "CHURCH_HEAD", { headers: {} }),
      ).rejects.toThrow(ForbiddenException);
    }
  });

  test("blocks cross-tenant IDOR with 403 and propagates 404 for unknown tenant (no silent catch)", async () => {
    const db = createMockDb();
    const { repo, service } = createAdminDeps();
    const gracePastorAuth = {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-grace", role: "CHURCH_HEAD", organizationId: ORG_GRACE_ID, banned: false },
          session: { activeOrganizationId: ORG_GRACE_ID },
        })),
      },
    };
    const ctrl = new BranchesController(service, repo, db, gracePastorAuth);

    // Grace pastor trying to create/update branch in Sachin -> 403
    await expect(
      ctrl.createBranch({ name: "IDOR Branch" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      ctrl.updateBranch(BRANCH_CAMPUS_ID, { name: "IDOR Update" }, ORG_SACHIN_ID, undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // Unknown tenant -> 404 NotFoundException (NOT silently swallowed)
    await expect(
      ctrl.createBranch({ name: "Ghost" }, "nonexistent-slug", undefined, { headers: {} }),
    ).rejects.toThrow(NotFoundException);
  });

  test("allows CHURCH_HEAD, PASTOR, churchMember OWNER/ADMIN, SUPER_ADMIN, and parent-org oversight", async () => {
    const db = createMockDb({
      churchMembers: [
        { userId: "u-owner", organizationId: ORG_SACHIN_ID, role: "owner" },
        { userId: "u-admin", organizationId: ORG_SACHIN_ID, role: "admin" },
        { userId: "u-parent", organizationId: ORG_UMBRELLA_ID, role: "owner" },
      ],
    });

    const cases = [
      { id: "u-head", role: "CHURCH_HEAD", organizationId: ORG_SACHIN_ID },
      { id: "u-pastor", role: "PASTOR", organizationId: ORG_SACHIN_ID },
      { id: "u-owner", role: "user", organizationId: null },
      { id: "u-admin", role: "user", organizationId: ORG_SACHIN_ID },
      { id: "u-super", role: "SUPER_ADMIN", organizationId: null },
      { id: "u-parent", role: "PASTOR", organizationId: ORG_UMBRELLA_ID },
    ];

    for (const userCase of cases) {
      const mockService = {
        createTenantBranch: mock(async (orgId: string, body: any) => ({ id: "b-new", organizationId: orgId, ...body })),
        updateTenantBranch: mock(async (orgId: string, branchId: string, body: any) => ({ id: branchId, organizationId: orgId, ...body })),
      } as unknown as AdminService;
      const repo = new AdminRepository();
      const mockAuth = {
        api: {
          getSession: mock(async () => ({
            user: { ...userCase, banned: false },
            session: { activeOrganizationId: userCase.organizationId || ORG_SACHIN_ID },
          })),
        },
      };

      const ctrl = new BranchesController(mockService, repo, db, mockAuth);
      const created = await ctrl.createBranch(
        { name: "Valid Branch", city: "Kathmandu" },
        userCase.id === "u-super" || userCase.id === "u-parent"
          ? "sachin"
          : "default-tenant",
        undefined,
        { headers: {} },
      );
      expect(created.organizationId).toBe(ORG_SACHIN_ID);

      const updated = await ctrl.updateBranch(
        BRANCH_CAMPUS_ID,
        { name: "Valid Update" },
        "sachin",
        undefined,
        { headers: {} },
      );
      expect(updated.organizationId).toBe(ORG_SACHIN_ID);
    }
  });

  test("offline fallback (authInstance undefined): rejects session cookie/auth header with 401, rejects production with 401, enforces x-user-role", async () => {
    const db = createMockDb();
    const mockService = {
      createTenantBranch: mock(async (orgId: string, body: any) => ({ id: "b-off", organizationId: orgId, ...body })),
      updateTenantBranch: mock(async (orgId: string, branchId: string, body: any) => ({ id: branchId, organizationId: orgId, ...body })),
    } as unknown as AdminService;
    const repo = new AdminRepository();
    const ctrl = new BranchesController(mockService, repo, db);

    // Cookie or Authorization header present without authInstance -> 401 (never trust x-user-role)
    await expect(
      ctrl.createBranch({ name: "X" }, "sachin", "CHURCH_HEAD", {
        headers: { cookie: "better-auth.session_token=spoofed" },
      }),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      ctrl.createBranch({ name: "X" }, "sachin", "CHURCH_HEAD", {
        headers: { authorization: "Bearer token" },
      }),
    ).rejects.toThrow(UnauthorizedException);

    // Production without authInstance -> 401
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      await expect(
        ctrl.createBranch({ name: "X" }, "sachin", "CHURCH_HEAD", { headers: {} }),
      ).rejects.toThrow(UnauthorizedException);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }

    // Offline unit-test mode: restricted roles -> 403, invalid tenant -> 404, CHURCH_HEAD -> 201/200
    for (const badRole of ["BRANCH_HEAD", "TREASURER", "MEMBER", "GUEST", ""]) {
      await expect(
        ctrl.createBranch({ name: "X" }, "sachin", badRole, { headers: {} }),
      ).rejects.toThrow(ForbiddenException);
    }

    await expect(
      ctrl.createBranch({ name: "X" }, "unknown-tenant", "CHURCH_HEAD", { headers: {} }),
    ).rejects.toThrow(NotFoundException);

    const ok = await ctrl.createBranch({ name: "Offline OK" }, "sachin", "CHURCH_HEAD", { headers: {} });
    expect(ok.organizationId).toBe(ORG_SACHIN_ID);
  });

  test("blocks multi-org privilege escalation when CHURCH_HEAD in Org A has restricted churchMember role in Org B", async () => {
    for (const orgBRole of ["MEMBER", "TREASURER", "BRANCH_HEAD", "member"]) {
      const db = createMockDb({
        churchMembers: [
          { userId: "u-multi", organizationId: ORG_GRACE_ID, role: "owner" },
          { userId: "u-multi", organizationId: ORG_SACHIN_ID, role: orgBRole },
        ],
      });
      const mockService = {
        createTenantBranch: mock(async () => ({ id: "should-not-run" })),
        updateTenantBranch: mock(async () => ({ id: "should-not-run" })),
      } as unknown as AdminService;
      const repo = new AdminRepository();

      for (const primaryOrg of [ORG_GRACE_ID, null]) {
        const mockAuth = {
          api: {
            getSession: mock(async () => ({
              user: {
                id: "u-multi",
                role: "CHURCH_HEAD",
                organizationId: primaryOrg,
                banned: false,
              },
              session: { activeOrganizationId: ORG_SACHIN_ID },
            })),
          },
        };
        const ctrl = new BranchesController(mockService, repo, db, mockAuth);

        await expect(
          ctrl.createBranch({ name: "Escalated Branch" }, "sachin", undefined, { headers: {} }),
        ).rejects.toThrow(ForbiddenException);

        await expect(
          ctrl.updateBranch(BRANCH_CAMPUS_ID, { name: "Escalated Edit" }, "sachin", undefined, { headers: {} }),
        ).rejects.toThrow(ForbiddenException);
      }
    }
  });

  test("allows multi-org user when churchMember.role in target Org B is leadership (owner/admin/CHURCH_HEAD)", async () => {
    for (const userGlobalRole of ["CHURCH_HEAD", "TREASURER"]) {
      for (const orgBRole of ["owner", "admin", "CHURCH_HEAD"]) {
        const db = createMockDb({
          churchMembers: [
            { userId: "u-multi-lead", organizationId: ORG_GRACE_ID, role: "owner" },
            { userId: "u-multi-lead", organizationId: ORG_SACHIN_ID, role: orgBRole },
          ],
        });
        const mockService = {
          createTenantBranch: mock(async (orgId: string, body: any) => ({ id: "b-ok", organizationId: orgId, ...body })),
          updateTenantBranch: mock(async (orgId: string, branchId: string, body: any) => ({ id: branchId, organizationId: orgId, ...body })),
        } as unknown as AdminService;
        const repo = new AdminRepository();
        const mockAuth = {
          api: {
            getSession: mock(async () => ({
              user: {
                id: "u-multi-lead",
                role: userGlobalRole,
                organizationId: ORG_GRACE_ID,
                banned: false,
              },
              session: { activeOrganizationId: ORG_SACHIN_ID },
            })),
          },
        };
        const ctrl = new BranchesController(mockService, repo, db, mockAuth);

        const created = await ctrl.createBranch(
          { name: "Legit Multi-Org Branch", city: "Kathmandu" },
          "sachin",
          undefined,
          { headers: {} },
        );
        expect(created.organizationId).toBe(ORG_SACHIN_ID);

        const updated = await ctrl.updateBranch(
          BRANCH_CAMPUS_ID,
          { name: "Legit Multi-Org Update" },
          "sachin",
          undefined,
          { headers: {} },
        );
        expect(updated.organizationId).toBe(ORG_SACHIN_ID);
      }
    }
  });

  test("blocks parent-org escalation and restricted roles on parent or child churchMember", async () => {
    const mockService = {
      createTenantBranch: mock(async () => ({ id: "should-not-run" })),
      updateTenantBranch: mock(async () => ({ id: "should-not-run" })),
    } as unknown as AdminService;
    const repo = new AdminRepository();

    // Case A: CHURCH_HEAD in ORG_GRACE_ID who is MEMBER of ORG_UMBRELLA_ID targeting child "sachin"
    const dbCaseA = createMockDb({
      churchMembers: [
        { userId: "u-a", organizationId: ORG_UMBRELLA_ID, role: "MEMBER" },
      ],
    });
    const ctrlA = new BranchesController(mockService, repo, dbCaseA, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-a", role: "CHURCH_HEAD", organizationId: ORG_GRACE_ID, banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrlA.createBranch({ name: "Parent Escalation A" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // Case B: BRANCH_HEAD in ORG_UMBRELLA_ID with stale churchMember(ORG_UMBRELLA_ID).role="owner" targeting child "sachin"
    const dbCaseB = createMockDb({
      churchMembers: [
        { userId: "u-b", organizationId: ORG_UMBRELLA_ID, role: "owner" },
      ],
    });
    const ctrlB = new BranchesController(mockService, repo, dbCaseB, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-b", role: "BRANCH_HEAD", organizationId: ORG_UMBRELLA_ID, banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrlB.createBranch({ name: "Parent Escalation B" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // Case C: CHURCH_HEAD in ORG_UMBRELLA_ID (owner) with explicit churchMember(ORG_SACHIN_ID).role="TREASURER" targeting "sachin"
    const dbCaseC = createMockDb({
      churchMembers: [
        { userId: "u-c", organizationId: ORG_UMBRELLA_ID, role: "owner" },
        { userId: "u-c", organizationId: ORG_SACHIN_ID, role: "TREASURER" },
      ],
    });
    const ctrlC = new BranchesController(mockService, repo, dbCaseC, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-c", role: "CHURCH_HEAD", organizationId: ORG_UMBRELLA_ID, banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrlC.createBranch({ name: "Child Override C" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
  });

  test("Defect A & [A5]: resolves user organizationId/role from DB when getSession() omits user.organizationId and enforces RESTRICTED_ROLES on memberRoles", async () => {
    const createTrackingService = () =>
      ({
        createTenantBranch: mock(async (orgId: string, body: any) => ({
          id: "b-new",
          organizationId: orgId,
          ...body,
        })),
        updateTenantBranch: mock(async (orgId: string, branchId: string, body: any) => ({
          id: branchId,
          organizationId: orgId,
          ...body,
        })),
      }) as unknown as AdminService;

    // 1. Single-org BRANCH_HEAD + stale churchMember(owner) when getSession omits organizationId -> 403
    const db1 = createMockDb({
      users: [{ id: "u-bh", organizationId: ORG_SACHIN_ID, role: "BRANCH_HEAD", banned: false }],
      churchMembers: [{ userId: "u-bh", organizationId: ORG_SACHIN_ID, role: "owner" }],
    });
    const ctrl1 = new BranchesController(createTrackingService(), new AdminRepository(), db1, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-bh", role: "BRANCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrl1.createBranch({ name: "Bypass 1" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      ctrl1.updateBranch(BRANCH_CAMPUS_ID, { name: "Bypass 1 Edit" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // 2. Single-org CHURCH_HEAD with zero churchMember rows when getSession omits organizationId -> 201/200 + getBranches resolves org
    const db2 = createMockDb({
      users: [{ id: "u-head", organizationId: ORG_SACHIN_ID, role: "CHURCH_HEAD", banned: false }],
      churchMembers: [],
    });
    const ctrl2 = new BranchesController(createTrackingService(), new AdminRepository(), db2, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-head", role: "CHURCH_HEAD", banned: false },
          session: {},
        })),
      },
    });
    const created2 = await ctrl2.createBranch({ name: "Legit Single" }, "default-tenant", undefined, { headers: {} });
    expect(created2.organizationId).toBe(ORG_SACHIN_ID);
    const updated2 = await ctrl2.updateBranch(BRANCH_CAMPUS_ID, { name: "Legit Single Edit" }, "default-tenant", undefined, { headers: {} });
    expect(updated2.organizationId).toBe(ORG_SACHIN_ID);
    const listed2 = await ctrl2.getBranches("default-tenant", { headers: {} });
    expect(listed2.every((b: any) => b.organizationId === ORG_SACHIN_ID)).toBe(true);

    // 3. Parent-org BRANCH_HEAD + stale churchMember(owner) targeting child "sachin" -> 403
    const db3 = createMockDb({
      users: [{ id: "u-pbh", organizationId: ORG_UMBRELLA_ID, role: "BRANCH_HEAD", banned: false }],
      churchMembers: [{ userId: "u-pbh", organizationId: ORG_UMBRELLA_ID, role: "owner" }],
    });
    const ctrl3 = new BranchesController(createTrackingService(), new AdminRepository(), db3, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-pbh", role: "BRANCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrl3.createBranch({ name: "Parent Bypass" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      ctrl3.updateBranch(BRANCH_CAMPUS_ID, { name: "Parent Bypass Edit" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // 4. Parent-org CHURCH_HEAD with zero churchMember rows targeting child "sachin" -> 201/200
    const db4 = createMockDb({
      users: [{ id: "u-phead", organizationId: ORG_UMBRELLA_ID, role: "CHURCH_HEAD", banned: false }],
      churchMembers: [],
    });
    const ctrl4 = new BranchesController(createTrackingService(), new AdminRepository(), db4, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-phead", role: "CHURCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    const created4 = await ctrl4.createBranch({ name: "Legit Parent" }, "sachin", undefined, { headers: {} });
    expect(created4.organizationId).toBe(ORG_SACHIN_ID);
    const updated4 = await ctrl4.updateBranch(BRANCH_CAMPUS_ID, { name: "Legit Parent Edit" }, "sachin", undefined, { headers: {} });
    expect(updated4.organizationId).toBe(ORG_SACHIN_ID);

    // 5. [A5] Comma-separated churchMember role ("owner,TREASURER") on direct and parent membership -> 403
    const db5Direct = createMockDb({
      users: [{ id: "u-a5d", organizationId: ORG_GRACE_ID, role: "CHURCH_HEAD", banned: false }],
      churchMembers: [{ userId: "u-a5d", organizationId: ORG_SACHIN_ID, role: "owner,TREASURER" }],
    });
    const ctrl5Direct = new BranchesController(createTrackingService(), new AdminRepository(), db5Direct, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-a5d", role: "CHURCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrl5Direct.createBranch({ name: "A5 Direct" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      ctrl5Direct.updateBranch(BRANCH_CAMPUS_ID, { name: "A5 Direct Edit" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    const db5Parent = createMockDb({
      users: [{ id: "u-a5p", organizationId: ORG_GRACE_ID, role: "CHURCH_HEAD", banned: false }],
      churchMembers: [{ userId: "u-a5p", organizationId: ORG_UMBRELLA_ID, role: "owner,TREASURER" }],
    });
    const ctrl5Parent = new BranchesController(createTrackingService(), new AdminRepository(), db5Parent, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-a5p", role: "CHURCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrl5Parent.createBranch({ name: "A5 Parent" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      ctrl5Parent.updateBranch(BRANCH_CAMPUS_ID, { name: "A5 Parent Edit" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);

    // 6. Deleted user (query.user.findFirst returns undefined) -> 401; DB-banned user -> 403
    const dbDeleted = createMockDb({ users: [] });
    const ctrlDeleted = new BranchesController(createTrackingService(), new AdminRepository(), dbDeleted, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-deleted", role: "CHURCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrlDeleted.createBranch({ name: "Deleted User" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(UnauthorizedException);

    const dbBanned = createMockDb({
      users: [{ id: "u-db-ban", organizationId: ORG_SACHIN_ID, role: "CHURCH_HEAD", banned: true }],
    });
    const ctrlBanned = new BranchesController(createTrackingService(), new AdminRepository(), dbBanned, {
      api: {
        getSession: mock(async () => ({
          user: { id: "u-db-ban", role: "CHURCH_HEAD", banned: false },
          session: { activeOrganizationId: ORG_SACHIN_ID },
        })),
      },
    });
    await expect(
      ctrlBanned.createBranch({ name: "Banned DB User" }, "sachin", undefined, { headers: {} }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe("BranchesController Hierarchical Listing & Update (F2 & F3)", () => {
  test("GET /api/v1/branches returns ordered, enriched branches in DB-mock mode and rethrows 404", async () => {
    const db = createMockDb();
    const { repo, service } = createAdminDeps();
    const ctrl = new BranchesController(service, repo, db);

    const list = await ctrl.getBranches("sachin");
    expect(db.orderByCalled).toBe(true);
    expect(list.map((b: any) => b.name)).toEqual([
      "Main Sanctuary",
      "Alpha Campus",
      "Zebra Chori Mandali",
    ]);
    expect(list[0]).toMatchObject({
      id: BRANCH_MAIN_ID,
      organizationId: ORG_SACHIN_ID,
      isMainBranch: true,
      parentBranchId: null,
      parentBranchName: null,
      childrenCount: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(list[2]).toMatchObject({
      id: BRANCH_CHORI_ID,
      parentBranchId: BRANCH_MAIN_ID,
      parentBranchName: "Main Sanctuary",
      childrenCount: 0,
    });

    // Must rethrow 404 instead of returning []
    await expect(ctrl.getBranches("missing-tenant")).rejects.toThrow(NotFoundException);
  });

  test("GET /api/v1/branches & PATCH /api/v1/branches/:branchId share identical ordering/fields in in-memory mode", async () => {
    const { repo, service } = createAdminDeps();
    await repo.updateTenant("ten-01", { branchLimitOverride: 10 });
    const ctrl = new BranchesController(service, repo);

    const initial = await ctrl.getBranches("ten-01");
    expect(initial.length).toBe(1);
    const mainId = initial[0].id;

    const chori = await ctrl.createBranch(
      { name: "Bhaktapur Chori", city: "Bhaktapur", parentBranchId: mainId },
      "ten-01",
      "CHURCH_HEAD",
    );
    await ctrl.createBranch(
      { name: "Anamnagar Campus", city: "Kathmandu" },
      "ten-01",
      "CHURCH_HEAD",
    );

    const listed = await ctrl.getBranches("ten-01");
    expect(listed.map((b: any) => b.name)).toEqual([
      "Main Sanctuary",
      "Anamnagar Campus",
      "Bhaktapur Chori",
    ]);
    expect(listed[0].childrenCount).toBe(1);
    expect(listed[2].parentBranchName).toBe("Main Sanctuary");

    const updated = await ctrl.updateBranch(
      chori.id,
      { name: "Bhaktapur Chori Updated", isActive: false, parentBranchId: null },
      "ten-01",
      "CHURCH_HEAD",
    );
    expect(updated.name).toBe("Bhaktapur Chori Updated");
    expect(updated.isActive).toBe(false);
    expect(updated.parentBranchId).toBeNull();
    expect(updated.parentBranchName).toBeNull();
  });

  test("GET /api/v1/branches maps DB outage to 500, PG 22P02 to 404, and preserves DB-less in-memory mode", async () => {
    const { repo, service } = createAdminDeps();

    // 1. DB connectivity outage must throw InternalServerErrorException (never fall back to inMemoryBranches for "ten-01")
    const outageDb: any = {
      query: {
        organization: {
          findFirst: async () => ({ id: ORG_SACHIN_ID, slug: "ten-01", name: "Ten 01" }),
        },
      },
      select: () => ({
        from: () => ({
          where: () => ({
            orderBy: async () => {
              throw new Error("ECONNREFUSED");
            },
            limit: async () => {
              throw new Error("ECONNREFUSED");
            },
          }),
        }),
      }),
    };
    const outageCtrl = new BranchesController(service, repo, outageDb);
    await expect(outageCtrl.getBranches("ten-01")).rejects.toThrow(
      InternalServerErrorException,
    );

    // 2. PG 22P02 invalid UUID syntax must map to NotFoundException (404)
    const uuidErrDb: any = {
      query: {
        organization: {
          findFirst: async () => {
            const err: any = new Error("invalid input syntax for type uuid: \"bad-id\"");
            err.code = "22P02";
            throw err;
          },
        },
      },
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => {
              const err: any = new Error("invalid input syntax for type uuid: \"bad-id\"");
              err.code = "22P02";
              throw err;
            },
          }),
        }),
      }),
    };
    const uuidErrCtrl = new BranchesController(service, repo, uuidErrDb);
    await expect(uuidErrCtrl.getBranches("bad-id")).rejects.toThrow(
      NotFoundException,
    );

    // 3. DB-less mode (this.db === undefined) still returns in-memory branches and throws 404 on missing tenant
    const dblessCtrl = new BranchesController(service, repo);
    const inMemList = await dblessCtrl.getBranches("ten-01");
    expect(inMemList.length).toBeGreaterThan(0);
    await expect(dblessCtrl.getBranches("missing-tenant")).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe("FinanceController Real Branch UUID Acceptance (F4)", () => {
  test("accepts valid tenant branch.id UUID in DB mode while rejecting cross-tenant branch UUID with 403", async () => {
    const db = createMockDb();
    const fundRepo = new FundRepository();
    const voucherRepo = new VoucherRepository();
    const batchRepo = new GivingBatchRepository();

    // Stub fundRepository + voucherRepository to isolate FinanceController branch validation
    const mockFund = { id: "fund-sachin-1", organizationId: ORG_SACHIN_ID, currentBalance: 10000 };
    fundRepo.findById = mock(async () => mockFund as any);
    fundRepo.updateBalance = mock(async () => mockFund as any);
    const createdVouchers: any[] = [];
    voucherRepo.createVoucher = mock(async (input: any) => {
      createdVouchers.push(input);
      return { id: "vch-1", ...input };
    });

    const offeringSvc = new RecordOfferingService(fundRepo, voucherRepo, batchRepo);
    const expenseSvc = new RecordExpenseService(fundRepo, voucherRepo);
    const balancesSvc = new GetFundBalancesService(fundRepo, voucherRepo);

    const controller = new FinanceController(
      offeringSvc,
      expenseSvc,
      balancesSvc,
      voucherRepo,
      fundRepo,
      db,
    );

    // 1. Valid branch.id UUID belonging to Sachin -> accepted and passed to createVoucher
    const offeringRes = await controller.recordOffering(
      { fundId: "fund-sachin-1", amount: 2500, description: "Chori offering" },
      "sachin",
      BRANCH_CHORI_ID,
    );
    expect(offeringRes.amount).toBe(2500);
    expect(createdVouchers[0].branchId).toBe(BRANCH_CHORI_ID);

    const expenseRes = await controller.recordExpense(
      { fundId: "fund-sachin-1", amount: 500, description: "Campus utility" },
      ORG_SACHIN_ID,
      BRANCH_CAMPUS_ID,
    );
    expect(expenseRes.amount).toBe(500);
    expect(createdVouchers[1].branchId).toBe(BRANCH_CAMPUS_ID);

    // 2. "ALL" / "default-branch" / orgId -> accepted with branchId: undefined
    await controller.recordOffering(
      { fundId: "fund-sachin-1", amount: 100 },
      "sachin",
      "ALL",
    );
    expect(createdVouchers[2].branchId).toBeUndefined();

    // 3. Cross-tenant branch UUID (Grace branch on Sachin tenant) -> 403 ForbiddenException
    await expect(
      controller.recordOffering(
        { fundId: "fund-sachin-1", amount: 500 },
        "sachin",
        BRANCH_GRACE_ID,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      controller.recordExpense(
        { fundId: "fund-sachin-1", amount: 500 },
        "sachin",
        BRANCH_GRACE_ID,
      ),
    ).rejects.toThrow(ForbiddenException);

    // 4. Non-existent UUID or non-UUID string -> 403 ForbiddenException
    await expect(
      controller.recordOffering(
        { fundId: "fund-sachin-1", amount: 500 },
        "sachin",
        "99999999-9999-4999-8999-999999999999",
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      controller.recordExpense(
        { fundId: "fund-sachin-1", amount: 500 },
        "sachin",
        "not-a-uuid",
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
