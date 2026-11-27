import { describe, expect, test } from "bun:test";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { BranchReportsService } from "../src/modules/branches/branch-reports.service";
import { BranchesController } from "../src/modules/branches/branches.controller";

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const HEAD = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SOURCE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SELECTED = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const FOREIGN = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

class ReportStore {
  branches = [
    { id: HEAD, organizationId: ORG_A, isMainBranch: true, isActive: true },
    { id: SOURCE, organizationId: ORG_A, isMainBranch: false, isActive: true },
    { id: SELECTED, organizationId: ORG_A, isMainBranch: false, isActive: true },
    { id: OTHER, organizationId: ORG_A, isMainBranch: false, isActive: true },
    { id: FOREIGN, organizationId: ORG_B, isMainBranch: true, isActive: true },
  ];
  grants: any[] = [];
  totals = {
    [SOURCE]: { receipts: 1250, payments: 350, memberCount: 18, activeMemberCount: 15 },
  };
}

function reports(store = new ReportStore()) {
  return new BranchReportsService(store as any);
}

/** Extracts equality column/value pairs out of a drizzle `and(eq(), eq())` expression. */
function extractEqValues(expr: any, map: Record<string, string> = {}) {
  if (!expr || typeof expr !== "object") return map;
  if (Array.isArray(expr.queryChunks)) {
    const colChunk = expr.queryChunks.find((c: any) => c?.name && c?.table);
    const paramChunk = expr.queryChunks.find((c: any) => c?.encoder && "value" in c);
    if (colChunk && paramChunk && paramChunk.value !== undefined) {
      map[colChunk.name] = String(paramChunk.value);
    }
    for (const chunk of expr.queryChunks) extractEqValues(chunk, map);
  }
  return map;
}

type BranchRow = {
  id: string;
  organizationId: string;
  isMainBranch: boolean;
  isActive: boolean;
};

/**
 * Auth-side database double. It only knows what the server should trust:
 * the session user, that user's church membership record, and the branches.
 */
function createAuthDb(options: {
  organizationId?: string;
  actorOrganizationId?: string | null;
  actorRole?: string;
  membershipRole?: string | null;
  membershipBranchId?: string | null;
  branches?: BranchRow[];
}) {
  const organizationId = options.organizationId ?? ORG_A;
  const branches =
    options.branches ??
    new ReportStore().branches.filter((b) => b.organizationId === organizationId);
  const membershipRole =
    options.membershipRole === undefined ? options.actorRole ?? "CHURCH_HEAD" : options.membershipRole;

  return {
    query: {
      organization: {
        findFirst: async ({ where }: any) => {
          const values = extractEqValues(where);
          if (values.id && values.id !== organizationId) return null;
          return { id: organizationId, slug: "org-a", name: "Org A" };
        },
      },
      user: {
        findFirst: async () => ({
          id: "actor",
          organizationId: options.actorOrganizationId ?? organizationId,
          role: options.actorRole ?? "CHURCH_HEAD",
          banned: false,
        }),
      },
      churchMember: {
        findFirst: async () =>
          membershipRole === null
            ? null
            : {
                userId: "actor",
                organizationId,
                role: membershipRole,
                branchId: options.membershipBranchId ?? null,
              },
      },
      branch: {
        findFirst: async ({ where }: any) => {
          const values = extractEqValues(where);
          return (
            branches.find(
              (branch) =>
                (!values.id || branch.id === values.id) &&
                (!values.organization_id ||
                  branch.organizationId === values.organization_id) &&
                (values.is_main_branch === undefined ||
                  String(branch.isMainBranch) === values.is_main_branch),
            ) ?? null
          );
        },
      },
    },
  };
}

function fakeAuth() {
  return {
    api: {
      getSession: async () => ({
        user: { id: "actor", banned: false },
        session: { activeOrganizationId: ORG_A },
      }),
    },
  };
}

function controller(
  service: BranchReportsService,
  db: any,
  options: { auth?: boolean } = {},
) {
  return new BranchesController(
    {} as any,
    {} as any,
    db,
    options.auth === false ? undefined : fakeAuth(),
    service,
  );
}

describe("branch-scoped report grants", () => {
  test("keeps reports private until a source branch explicitly grants access", async () => {
    const service = reports();

    await expect(service.getGrantConfiguration(ORG_A, SOURCE)).resolves.toEqual({
      sourceBranchId: SOURCE,
      enabled: false,
      recipientScope: "HEAD",
      recipientBranchIds: [],
      allowedFieldKeys: [],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, HEAD)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("shares only selected aggregate fields with the head branch", async () => {
    const service = reports();
    await service.configureGrant(ORG_A, SOURCE, {
      enabled: true,
      recipientScope: "HEAD",
      allowedFieldKeys: ["finance.receipts", "members.activeCount"],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, HEAD)).resolves.toEqual({
      sourceBranchId: SOURCE,
      fields: { "finance.receipts": 1250, "members.activeCount": 15 },
    });
    await expect(service.getSharedReport(ORG_A, SOURCE, OTHER)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("allows only explicitly selected active branches for SELECTED grants", async () => {
    const service = reports();
    await service.configureGrant(ORG_A, SOURCE, {
      enabled: true,
      recipientScope: "SELECTED",
      recipientBranchIds: [SELECTED],
      allowedFieldKeys: ["finance.netBalance"],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, SELECTED)).resolves.toEqual({
      sourceBranchId: SOURCE,
      fields: { "finance.netBalance": 900 },
    });
    await expect(service.getSharedReport(ORG_A, SOURCE, OTHER)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("allows all sibling branches only when ALL is selected", async () => {
    const service = reports();
    await service.configureGrant(ORG_A, SOURCE, {
      enabled: true,
      recipientScope: "ALL",
      allowedFieldKeys: ["members.count"],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, HEAD)).resolves.toEqual({
      sourceBranchId: SOURCE,
      fields: { "members.count": 18 },
    });
    await expect(service.getSharedReport(ORG_A, SOURCE, OTHER)).resolves.toEqual({
      sourceBranchId: SOURCE,
      fields: { "members.count": 18 },
    });
  });

  test("rejects HEAD grants when legacy data has more than one main branch", async () => {
    const store = new ReportStore();
    store.branches.push({
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      organizationId: ORG_A,
      isMainBranch: true,
      isActive: true,
    });
    const service = reports(store);
    await service.configureGrant(ORG_A, SOURCE, {
      enabled: true,
      recipientScope: "HEAD",
      allowedFieldKeys: ["finance.receipts"],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, HEAD)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("rejects cross-organization recipient IDs and revocation immediately blocks access", async () => {
    const service = reports();
    await expect(
      service.configureGrant(ORG_A, SOURCE, {
        enabled: true,
        recipientScope: "SELECTED",
        recipientBranchIds: [FOREIGN],
        allowedFieldKeys: ["finance.receipts"],
      }),
    ).rejects.toThrow(ForbiddenException);

    await service.configureGrant(ORG_A, SOURCE, {
      enabled: true,
      recipientScope: "SELECTED",
      recipientBranchIds: [SELECTED],
      allowedFieldKeys: ["finance.receipts"],
    });
    await service.configureGrant(ORG_A, SOURCE, {
      enabled: false,
      recipientScope: "SELECTED",
      recipientBranchIds: [SELECTED],
      allowedFieldKeys: ["finance.receipts"],
    });

    await expect(service.getSharedReport(ORG_A, SOURCE, SELECTED)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("lets a branch head configure its own unit and the head church read that report", async () => {
    const service = reports();
    const sourceController = controller(
      service,
      createAuthDb({
        actorRole: "BRANCH_HEAD",
        membershipRole: "BRANCH_HEAD",
        membershipBranchId: SOURCE,
      }),
    );

    await sourceController.configureReportGrant(
      SOURCE,
      {
        enabled: true,
        recipientScope: "HEAD",
        allowedFieldKeys: ["finance.receipts"],
      },
      ORG_A,
      undefined,
      SOURCE,
      { branchId: SOURCE, headers: {} },
    );

    const headController = controller(
      service,
      createAuthDb({ actorRole: "CHURCH_HEAD", membershipBranchId: HEAD }),
    );

    await expect(
      headController.getSharedReport(SOURCE, ORG_A, undefined, HEAD, {
        branchId: HEAD,
        headers: {},
      }),
    ).resolves.toEqual({
      sourceBranchId: SOURCE,
      fields: { "finance.receipts": 1250 },
    });
  });

  test("denies a central leader configuring or reading another unit's report scope", async () => {
    const service = reports();
    const sourceController = controller(
      service,
      createAuthDb({ actorRole: "BRANCH_HEAD", membershipBranchId: SOURCE }),
    );
    await sourceController.configureReportGrant(
      SOURCE,
      {
        enabled: true,
        recipientScope: "HEAD",
        allowedFieldKeys: ["finance.receipts"],
      },
      ORG_A,
      undefined,
      SOURCE,
      { branchId: SOURCE, headers: {} },
    );

    const centralController = controller(
      service,
      createAuthDb({ actorRole: "CHURCH_HEAD", membershipBranchId: HEAD }),
    );

    // Spoofing the source branch in the header cannot rewrite another unit's grant.
    await expect(
      centralController.configureReportGrant(
        SOURCE,
        {
          enabled: false,
          recipientScope: "HEAD",
          allowedFieldKeys: ["finance.receipts"],
        },
        ORG_A,
        undefined,
        SOURCE,
        { branchId: SOURCE, headers: {} },
      ),
    ).rejects.toThrow(ForbiddenException);

    // Nor can it read the report while pretending to be the source unit.
    const stillShared = await controller(
      service,
      createAuthDb({ actorRole: "CHURCH_HEAD", membershipBranchId: HEAD }),
    ).getSharedReport(SOURCE, ORG_A, undefined, HEAD, {
      branchId: HEAD,
      headers: {},
    });
    expect(stillShared.fields).toEqual({ "finance.receipts": 1250 });
  });

  test("denies staff without a leadership role on the unit", async () => {
    const service = reports();
    const memberController = controller(
      service,
      createAuthDb({
        actorRole: "MEMBER",
        membershipRole: "MEMBER",
        membershipBranchId: SOURCE,
      }),
    );

    await expect(
      memberController.getReportGrantConfiguration(
        SOURCE,
        ORG_A,
        undefined,
        SOURCE,
        { branchId: SOURCE, headers: {} },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  test("denies non-members and unauthenticated sessions", async () => {
    const service = reports();
    const outsider = controller(
      service,
      createAuthDb({
        actorRole: "CHURCH_HEAD",
        actorOrganizationId: ORG_B,
        membershipRole: null,
      }),
    );
    await expect(
      outsider.getReportGrantConfiguration(SOURCE, ORG_A, undefined, SOURCE, {
        branchId: SOURCE,
        headers: {},
      }),
    ).rejects.toThrow(ForbiddenException);

    const signedOut = new BranchesController({} as any, {} as any, createAuthDb({}), {
      api: { getSession: async () => null },
    } as any, service);
    await expect(
      signedOut.getSharedReport(SOURCE, ORG_A, undefined, HEAD, {
        branchId: HEAD,
        headers: {},
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  test("denies a recipient branch that was not granted the report", async () => {
    const service = reports();
    const sourceController = controller(
      service,
      createAuthDb({ actorRole: "BRANCH_HEAD", membershipBranchId: SOURCE }),
    );
    await sourceController.configureReportGrant(
      SOURCE,
      {
        enabled: true,
        recipientScope: "SELECTED",
        recipientBranchIds: [SELECTED],
        allowedFieldKeys: ["finance.receipts"],
      },
      ORG_A,
      undefined,
      SOURCE,
      { branchId: SOURCE, headers: {} },
    );

    const otherController = controller(
      service,
      createAuthDb({ actorRole: "BRANCH_HEAD", membershipBranchId: OTHER }),
    );
    await expect(
      otherController.getSharedReport(SOURCE, ORG_A, undefined, OTHER, {
        branchId: OTHER,
        headers: {},
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
