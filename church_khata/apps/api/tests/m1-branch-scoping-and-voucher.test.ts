import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { INestApplication } from "@nestjs/common";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@church-khata/db";
import { bootstrap } from "../src/main";
import { MembersController } from "../src/modules/members/controllers/members.controller";
import { MemberRepository } from "../src/modules/members/repositories/member.repository";
import { FamilyRepository } from "../src/modules/members/repositories/family.repository";
import { RelationshipRepository } from "../src/modules/members/repositories/relationship.repository";
import { RegisterMemberService } from "../src/modules/members/services/register-member.service";
import { GetFamilyTreeService } from "../src/modules/members/services/get-family-tree.service";
import { FinanceController } from "../src/modules/finance/controllers/finance.controller";
import { VoucherRepository } from "../src/modules/finance/repositories/voucher.repository";
import { FundRepository } from "../src/modules/finance/repositories/fund.repository";
import { GivingBatchRepository } from "../src/modules/finance/repositories/giving-batch.repository";
import { RecordOfferingService } from "../src/modules/finance/services/record-offering.service";
import { RecordExpenseService } from "../src/modules/finance/services/record-expense.service";
import { GetFundBalancesService } from "../src/modules/finance/services/get-fund-balances.service";
import { generateVoucherNo } from "../src/modules/finance/utils/voucher-no";
import { BranchesController } from "../src/modules/branches/branches.controller";

describe("M1 Unit & Mock-DB Verification — Members Branch Scoping, Finance VoucherNo & Branches", () => {
  const ORG_A = "11111111-1111-4111-8111-111111111111";
  const ORG_B = "22222222-2222-4222-8222-222222222222";
  const BR_A1 = "aaaa1111-1111-4111-8111-111111111111";
  const BR_A2 = "aaaa2222-2222-4222-8222-222222222222";
  const BR_B1 = "bbbb1111-1111-4111-8111-111111111111";

  function createMemberMockDb(initialMembers: any[] = []) {
    const orgs = [
      { id: ORG_A, slug: "grace", name: "Grace Church" },
      { id: ORG_B, slug: "zion", name: "Zion Church" },
    ];
    const branches = [
      { id: BR_A1, organizationId: ORG_A, name: "Grace Main" },
      { id: BR_A2, organizationId: ORG_A, name: "Grace Chori" },
      { id: BR_B1, organizationId: ORG_B, name: "Zion Main" },
    ];
    const members = [...initialMembers];

    const extractEqMap = (expr: any, map: Record<string, any> = {}) => {
      if (!expr || typeof expr !== "object") return map;
      if (Array.isArray(expr.queryChunks)) {
        const colChunk = expr.queryChunks.find((c: any) => c?.name && c?.table);
        const paramChunk = expr.queryChunks.find(
          (c: any) => c?.encoder && "value" in c,
        );
        if (colChunk && paramChunk && paramChunk.value !== undefined) {
          map[colChunk.name] = paramChunk.value;
        }
        for (const chunk of expr.queryChunks) {
          extractEqMap(chunk, map);
        }
      }
      return map;
    };

    return {
      query: {
        organization: {
          findFirst: async ({ where }: any) => {
            const filters = extractEqMap(where);
            return (
              orgs.find(
                (o) =>
                  (!filters.id || o.id === filters.id) &&
                  (!filters.slug || o.slug === filters.slug),
              ) || null
            );
          },
        },
        branch: {
          findFirst: async ({ where }: any) => {
            const filters = extractEqMap(where);
            return (
              branches.find(
                (b) =>
                  (!filters.id || b.id === filters.id) &&
                  (!filters.organization_id ||
                    b.organizationId === filters.organization_id),
              ) || null
            );
          },
        },
      },
      select: () => ({
        from: (tbl: any) => ({
          where: (expr: any) => {
            const filters = extractEqMap(expr);
            const filterRows = () => {
              if (tbl === schema.family) return [];
              return members.filter(
                (m) =>
                  (!filters.id || m.id === filters.id) &&
                  (!filters.organization_id ||
                    m.organizationId === filters.organization_id) &&
                  (!filters.branch_id || m.branchId === filters.branch_id) &&
                  (!filters.phone || m.phone === filters.phone),
              );
            };
            const promise: any = Promise.resolve(filterRows());
            promise.limit = async (n: number) => filterRows().slice(0, n);
            promise.orderBy = async () => filterRows();
            return promise;
          },
        }),
      }),
      insert: () => ({
        values: (vals: any) => ({
          returning: async () => {
            const row = {
              id: vals.id || crypto.randomUUID(),
              ...vals,
              createdAt: new Date(),
            };
            members.push(row);
            return [row];
          },
        }),
      }),
      update: () => ({
        set: (vals: any) => ({
          where: async (expr: any) => {
            const filters = extractEqMap(expr);
            for (const m of members) {
              if (
                (!filters.id || m.id === filters.id) &&
                (!filters.organization_id ||
                  m.organizationId === filters.organization_id)
              ) {
                Object.assign(m, vals);
              }
            }
          },
        }),
      }),
    } as any;
  }

  test("generateVoucherNo produces zero collisions across 1000 synchronous calls", () => {
    const generated = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      generated.add(generateVoucherNo("VCH", ORG_A));
    }
    expect(generated.size).toBe(1000);
  });

  test("MembersController.getMembers enforces ?branchId > x-branch-id, handles ALL/foreign/non-UUID, and prevents NODE_ENV=test cache leak", async () => {
    const db = createMemberMockDb();
    const memberRepo = new MemberRepository(db);
    const familyRepo = new FamilyRepository(db);
    const relRepo = new RelationshipRepository(db);
    const regService = new RegisterMemberService(memberRepo, familyRepo, relRepo);
    const treeService = new GetFamilyTreeService(memberRepo, relRepo, familyRepo);
    const controller = new MembersController(
      memberRepo,
      familyRepo,
      relRepo,
      regService,
      treeService,
    );

    const m1 = await controller.registerMember(
      { fullName: "Sita Rai", phone: "+977-9800000001", branchId: BR_A1 },
      "grace",
    );
    const m2 = await controller.registerMember(
      { fullName: "Gita Rai", phone: "+977-9800000002", branchId: BR_A2 },
      "grace",
    );

    // 1. ?branchId=BR_A1 filters to m1 only
    const listA1 = await controller.getMembers("grace", undefined, BR_A1);
    expect(listA1.map((m) => m.id)).toEqual([m1.id]);

    // 2. ?branchId=BR_A2 overrides x-branch-id=BR_A1
    const listOverride = await controller.getMembers(
      "grace",
      undefined,
      BR_A2,
      BR_A1,
    );
    expect(listOverride.map((m) => m.id)).toEqual([m2.id]);

    // 3. ?branchId=ALL overrides x-branch-id=BR_A1 and returns all org members
    const listAll = await controller.getMembers(
      "grace",
      undefined,
      "ALL",
      BR_A1,
    );
    expect(listAll.map((m) => m.id).sort()).toEqual([m1.id, m2.id].sort());

    // 4. x-branch-id=BR_A1 filters when ?branchId is omitted
    const listHeader = await controller.getMembers(
      "grace",
      undefined,
      undefined,
      BR_A1,
    );
    expect(listHeader.map((m) => m.id)).toEqual([m1.id]);

    // 5. Foreign ?branchId=BR_B1 returns 200 [] (B4-07, never 404 or in-memory leak)
    const listForeign = await controller.getMembers("grace", undefined, BR_B1);
    expect(listForeign).toEqual([]);

    // 6. Non-UUID ?branchId returns 200 [] (no PG 22P02)
    const listBadUuid = await controller.getMembers(
      "grace",
      undefined,
      "not-a-uuid",
    );
    expect(listBadUuid).toEqual([]);

    // 7. Unknown tenant rethrows NotFoundException instead of falling back to in-memory
    await expect(controller.getMembers("unknown-church-xyz")).rejects.toThrow(
      NotFoundException,
    );

    // 8. default-tenant header does not shadow req.tenantId
    const listReqTenant = await controller.getMembers(
      "default-tenant",
      { tenantId: "grace" },
      BR_A1,
    );
    expect(listReqTenant.map((m) => m.id)).toEqual([m1.id]);
  });

  test("MembersController.registerMember & updateMember reject foreign/non-UUID branchId in DB mode and enforce tenant scoping", async () => {
    const db = createMemberMockDb();
    const memberRepo = new MemberRepository(db);
    const familyRepo = new FamilyRepository(db);
    const relRepo = new RelationshipRepository(db);
    const regService = new RegisterMemberService(memberRepo, familyRepo, relRepo);
    const treeService = new GetFamilyTreeService(memberRepo, relRepo, familyRepo);
    const controller = new MembersController(
      memberRepo,
      familyRepo,
      relRepo,
      regService,
      treeService,
    );

    // Foreign branchId in body rejects with ForbiddenException (never falls back to 201 in-memory)
    await expect(
      controller.registerMember(
        { fullName: "Intruder", phone: "+977-9800000010", branchId: BR_B1 },
        "grace",
      ),
    ).rejects.toThrow(ForbiddenException);

    // Non-UUID branchId in DB mode rejects with ForbiddenException
    await expect(
      controller.registerMember(
        {
          fullName: "Bad Slug Branch",
          phone: "+977-9800000011",
          branchId: "fake-branch-slug",
        },
        "grace",
      ),
    ).rejects.toThrow(ForbiddenException);

    // Valid x-branch-id fallback when body.branchId is omitted
    const created = await controller.registerMember(
      { fullName: "Header Branch Member", phone: "+977-9800000012" },
      "grace",
      undefined,
      BR_A2,
    );
    expect(created.branchId).toBe(BR_A2);
    expect(created.memberCode).toMatch(/^MEM-\d+/);

    // Cross-tenant GET/PATCH member/:id returns 404
    await expect(controller.getMemberById(created.id, "zion")).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      controller.updateMember(created.id, { fullName: "Hacked" }, "zion"),
    ).rejects.toThrow(NotFoundException);

    // Same-tenant PATCH with foreign branchId rejects with ForbiddenException
    await expect(
      controller.updateMember(created.id, { branchId: BR_B1 }, "grace"),
    ).rejects.toThrow(ForbiddenException);
  });

  test("VoucherRepository maps PG 23505 to ConflictException, stores null branchId on ALL, and FinanceController updates fund balance after voucher creation", async () => {
    let insertedValues: any = null;
    const mockDbDup = {
      query: {
        organization: {
          findFirst: async () => ({ id: ORG_A, slug: "grace", name: "Grace" }),
        },
        branch: {
          findFirst: async () => ({
            id: BR_A1,
            organizationId: ORG_A,
            name: "Main",
          }),
        },
      },
      insert: () => ({
        values: (vals: any) => {
          insertedValues = vals;
          return {
            returning: async () => {
              const err: any = new Error("duplicate key");
              err.code = "23505";
              throw err;
            },
          };
        },
      }),
    } as any;

    const voucherRepoDup = new VoucherRepository(mockDbDup);
    await expect(
      voucherRepoDup.createVoucher({
        organizationId: "grace",
        branchId: undefined,
        fundId: "fund-1",
        voucherNo: "DUP-001",
        type: "OFFERING",
        date: "2026-11-26",
        totalAmount: 100,
      }),
    ).rejects.toThrow(ConflictException);
    expect(insertedValues.branchId).toBeNull();

    // Verify FinanceController does NOT mutate fund balance if createVoucher throws 409
    const fundRepo = new FundRepository();
    const fund = {
      id: "fund-test-1",
      organizationId: ORG_A,
      currentBalance: 1000,
    };
    const updateBalanceSpy = mock(async () => ({ id: fund.id, newBalance: 1500 }));
    fundRepo.findById = mock(async () => fund as any);
    fundRepo.updateBalance = updateBalanceSpy;

    const controller = new FinanceController(
      new RecordOfferingService(fundRepo, voucherRepoDup),
      new RecordExpenseService(fundRepo, voucherRepoDup),
      new GetFundBalancesService(fundRepo, voucherRepoDup),
      voucherRepoDup,
      fundRepo,
      mockDbDup,
    );

    await expect(
      controller.recordOffering(
        { fundId: fund.id, amount: 500, voucherNo: "DUP-001" },
        "grace",
        "ALL",
      ),
    ).rejects.toThrow(ConflictException);
    expect(updateBalanceSpy).not.toHaveBeenCalled();
  });

  test("BranchesController.getBranches rethrows HttpException in in-memory fallback", async () => {
    const adminService = {
      getTenantBranches: async () => {
        throw new NotFoundException("Tenant not found");
      },
    } as any;
    const ctrl = new BranchesController(adminService, {} as any);
    await expect(ctrl.getBranches("missing-tenant")).rejects.toThrow(
      NotFoundException,
    );
  });

  test("MemberRepository.update throws InternalServerErrorException when DB UPDATE fails (never returns 200 from inMemoryMembers)", async () => {
    const memberId = crypto.randomUUID();
    const db = createMemberMockDb([
      {
        id: memberId,
        organizationId: ORG_A,
        branchId: BR_A1,
        memberCode: "MEM-OFFLINE-1",
        fullName: "Original Member",
        phone: "+977-9800099999",
        memberStatus: "ACTIVE",
        createdAt: new Date(),
      },
    ]);
    db.update = () => ({
      set: () => ({
        where: async () => {
          throw new Error("DB offline");
        },
      }),
    });

    const memberRepo = new MemberRepository(db);
    await expect(
      memberRepo.update(memberId, { fullName: "Should Fail" }, ORG_A),
    ).rejects.toThrow(InternalServerErrorException);

    const unchanged = await memberRepo.findById(memberId, ORG_A);
    expect(unchanged?.fullName).toBe("Original Member");
  });

  test("Defect B Unit/Mock-DB: MemberRepository.create & FamilyRepository.create reject DB outages (500), RangeError/PG codes (400/409) without in-memory fallback", async () => {
    const baseDb = createMemberMockDb();
    const outageDb = {
      ...baseDb,
      insert: () => ({
        values: () => ({
          returning: async () => {
            throw new Error("ECONNREFUSED");
          },
        }),
      }),
    } as any;

    const memberOutageRepo = new MemberRepository(outageDb);
    await expect(
      memberOutageRepo.create({
        organizationId: ORG_A,
        branchId: BR_A1,
        memberCode: "MEM-ERR-1",
        fullName: "Outage Member",
        phone: "+977-9800088801",
        membershipStatus: "ACTIVE",
      }),
    ).rejects.toThrow(InternalServerErrorException);

    // Invalid Date / RangeError / PG 22007 / 22001 -> BadRequestException
    await expect(
      memberOutageRepo.create({
        organizationId: ORG_A,
        branchId: BR_A1,
        memberCode: "MEM-ERR-2",
        fullName: "Invalid Date Member",
        phone: "+977-9800088802",
        dob: new Date("not-a-date"),
        membershipStatus: "ACTIVE",
      }),
    ).rejects.toThrow(BadRequestException);

    const rangeErrDb = {
      ...baseDb,
      insert: () => ({
        values: () => ({
          returning: async () => {
            throw new RangeError("Invalid time value");
          },
        }),
      }),
    } as any;
    await expect(
      new MemberRepository(rangeErrDb).create({
        organizationId: ORG_A,
        branchId: BR_A1,
        memberCode: "MEM-ERR-3",
        fullName: "RangeError Member",
        phone: "+977-9800088803",
        membershipStatus: "ACTIVE",
      }),
    ).rejects.toThrow(BadRequestException);

    for (const pgCode of ["22007", "22001", "22008"]) {
      const pgErrDb = {
        ...baseDb,
        insert: () => ({
          values: () => ({
            returning: async () => {
              const err: any = new Error(`pg ${pgCode}`);
              err.code = pgCode;
              throw err;
            },
          }),
        }),
      } as any;
      await expect(
        new MemberRepository(pgErrDb).create({
          organizationId: ORG_A,
          branchId: BR_A1,
          memberCode: `MEM-${pgCode}`,
          fullName: "PG Error Member",
          phone: `+977-98000${pgCode}`,
          membershipStatus: "ACTIVE",
        }),
      ).rejects.toThrow(BadRequestException);
    }

    // FamilyRepository.create maps 23505 -> 409, 22P02/23503/23502 -> 400, ECONNREFUSED -> 500
    const famOutageRepo = new FamilyRepository(outageDb);
    await expect(
      famOutageRepo.create({
        id: crypto.randomUUID(),
        organizationId: ORG_A,
        name: "Outage Family",
      }),
    ).rejects.toThrow(InternalServerErrorException);

    const famDupDb = {
      ...baseDb,
      insert: () => ({
        values: () => ({
          returning: async () => {
            const err: any = new Error("duplicate family");
            err.code = "23505";
            throw err;
          },
        }),
      }),
    } as any;
    await expect(
      new FamilyRepository(famDupDb).create({
        id: crypto.randomUUID(),
        organizationId: ORG_A,
        name: "Duplicate Family",
      }),
    ).rejects.toThrow(ConflictException);

    for (const pgCode of ["22P02", "23503", "23502"]) {
      const famBadDb = {
        ...baseDb,
        insert: () => ({
          values: () => ({
            returning: async () => {
              const err: any = new Error(`pg ${pgCode}`);
              err.code = pgCode;
              throw err;
            },
          }),
        }),
      } as any;
      await expect(
        new FamilyRepository(famBadDb).create({
          id: crypto.randomUUID(),
          organizationId: ORG_A,
          name: `Bad Family ${pgCode}`,
        }),
      ).rejects.toThrow(BadRequestException);
    }
  });

  test("Probe 6 Unit/Mock-DB: FundRepository.updateBalance supports mock-DB without .returning(), DB-less mode, and rejects non-finite amounts", async () => {
    // 1. DB-less mode
    const dblessRepo = new FundRepository();
    const res1 = await dblessRepo.updateBalance("fund-gen", 100.25);
    expect(res1.newBalance).toBe(345100.25);
    await expect(dblessRepo.updateBalance("fund-gen", Number.NaN)).rejects.toThrow(
      BadRequestException,
    );

    // 2. Mock-DB without .returning() (plain Promise from .where())
    const fundId = crypto.randomUUID();
    const mockDbNoReturning = {
      query: {
        organization: {
          findFirst: async () => ({ id: ORG_A, slug: "grace", name: "Grace" }),
        },
        branch: {
          findFirst: async () => null,
        },
      },
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [
              {
                id: fundId,
                organizationId: ORG_A,
                name: "Test Fund",
                code: "TF-1",
                type: "UNRESTRICTED",
                currentBalance: "1000.0000",
                budgetAmount: "5000.0000",
                color: "#2563EB",
              },
            ],
          }),
        }),
      }),
      update: () => ({
        set: () => ({
          where: async () => undefined,
        }),
      }),
    } as any;

    const mockRepo = new FundRepository(mockDbNoReturning);
    const res2 = await mockRepo.updateBalance(fundId, 250.5, ORG_A);
    expect(res2.newBalance).toBe(1250.5);
  });
});

describe("M1 Live NestJS + Postgres HTTP Integration — Challenge 2 & Challenge 4", () => {
  let app: INestApplication;
  let baseUrl = "";
  const createdOrgIds: string[] = [];

  const nonce = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const orgASlug = `m1-grace-${nonce}`;
  const orgBSlug = `m1-zion-${nonce}`;
  let orgAId = "";
  let orgBId = "";
  let branchA1Id = "";
  let branchA2Id = "";
  let branchB1Id = "";
  let fundAId = "";
  let fundBId = "";

  beforeAll(async () => {
    const db = getDb();
    orgAId = crypto.randomUUID();
    orgBId = crypto.randomUUID();
    branchA1Id = crypto.randomUUID();
    branchA2Id = crypto.randomUUID();
    branchB1Id = crypto.randomUUID();
    fundAId = crypto.randomUUID();
    fundBId = crypto.randomUUID();

    await db.insert(schema.organization).values([
      { id: orgAId, slug: orgASlug, name: "M1 Grace Test" },
      { id: orgBId, slug: orgBSlug, name: "M1 Zion Test" },
    ]);
    createdOrgIds.push(orgAId, orgBId);

    await db.insert(schema.branch).values([
      {
        id: branchA1Id,
        organizationId: orgAId,
        name: "Grace Main",
        code: `GM-${nonce}`,
        city: "Kathmandu",
        isMainBranch: true,
        isActive: true,
      },
      {
        id: branchA2Id,
        organizationId: orgAId,
        name: "Grace Chori",
        code: `GC-${nonce}`,
        city: "Lalitpur",
        isMainBranch: false,
        parentBranchId: branchA1Id,
        isActive: true,
      },
      {
        id: branchB1Id,
        organizationId: orgBId,
        name: "Zion Main",
        code: `ZM-${nonce}`,
        city: "Pokhara",
        isMainBranch: true,
        isActive: true,
      },
    ]);

    await db.insert(schema.fund).values([
      {
        id: fundAId,
        organizationId: orgAId,
        name: "Grace General Fund",
        code: `GF-${nonce}`,
        type: "UNRESTRICTED",
        currentBalance: "10000.0000",
        budgetAmount: "50000.0000",
      },
      {
        id: fundBId,
        organizationId: orgBId,
        name: "Zion General Fund",
        code: `ZF-${nonce}`,
        type: "UNRESTRICTED",
        currentBalance: "5000.0000",
        budgetAmount: "20000.0000",
      },
    ]);

    app = await bootstrap();
    await app.listen(0);
    const addr = app.getHttpServer().address();
    const port = typeof addr === "string" ? addr : addr.port;
    baseUrl = `http://localhost:${port}`;
  });

  afterAll(async () => {
    const db = getDb();
    for (const orgId of createdOrgIds) {
      await db.delete(schema.organization).where(eq(schema.organization.id, orgId));
    }
    if (app) {
      await app.close();
    }
  });

  test("Live HTTP /api/v1/members enforces branch filtering, precedence, B4-07, and cross-tenant branch/member isolation", async () => {
    // 1. Register members in branchA1, branchA2, branchB1
    const rA1 = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Member A1",
        phone: `+977-9811${nonce.slice(-6)}`,
        branchId: branchA1Id,
      }),
    });
    expect(rA1.status).toBe(201);
    const mA1 = (await rA1.json()) as any;
    expect(mA1.branchId).toBe(branchA1Id);

    const rA2 = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Member A2",
        phone: `+977-9822${nonce.slice(-6)}`,
        branchId: branchA2Id,
      }),
    });
    expect(rA2.status).toBe(201);
    const mA2 = (await rA2.json()) as any;
    expect(mA2.branchId).toBe(branchA2Id);

    const rB1 = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgBSlug,
      },
      body: JSON.stringify({
        fullName: "Member B1",
        phone: `+977-9833${nonce.slice(-6)}`,
        branchId: branchB1Id,
      }),
    });
    expect(rB1.status).toBe(201);
    const mB1 = (await rB1.json()) as any;

    // 2. Rejects foreign & non-UUID branchId on POST /api/v1/members
    const rForeign = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Foreign Branch Attempt",
        phone: `+977-9844${nonce.slice(-6)}`,
        branchId: branchB1Id,
      }),
    });
    expect(rForeign.status).toBe(403);

    const rNonUuid = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Non-UUID Branch Attempt",
        phone: `+977-9855${nonce.slice(-6)}`,
        branchId: "fake-branch-slug",
      }),
    });
    expect(rNonUuid.status).toBe(403);

    // 3. GET ?branchId=branchA2 overrides x-branch-id=branchA1
    const getA2 = await fetch(
      `${baseUrl}/api/v1/members?branchId=${branchA2Id}`,
      {
        headers: {
          "x-tenant-slug": orgASlug,
          "x-branch-id": branchA1Id,
        },
      },
    );
    expect(getA2.status).toBe(200);
    const listA2 = (await getA2.json()) as any[];
    expect(listA2.map((m) => m.id)).toEqual([mA2.id]);

    // 4. GET ?branchId=ALL returns both orgA members
    const getAll = await fetch(`${baseUrl}/api/v1/members?branchId=ALL`, {
      headers: {
        "x-tenant-slug": orgASlug,
        "x-branch-id": branchA1Id,
      },
    });
    expect(getAll.status).toBe(200);
    const listAll = (await getAll.json()) as any[];
    expect(listAll.map((m) => m.id).sort()).toEqual([mA1.id, mA2.id].sort());

    // 5. B4-07: Foreign branchId returns 200 []
    const getForeign = await fetch(
      `${baseUrl}/api/v1/members?branchId=${branchB1Id}`,
      {
        headers: { "x-tenant-slug": orgASlug },
      },
    );
    expect(getForeign.status).toBe(200);
    expect(await getForeign.json()).toEqual([]);

    // 6. Non-UUID ?branchId returns 200 [] (no 500 PG 22P02)
    const getBad = await fetch(`${baseUrl}/api/v1/members?branchId=not-a-uuid`, {
      headers: { "x-tenant-slug": orgASlug },
    });
    expect(getBad.status).toBe(200);
    expect(await getBad.json()).toEqual([]);

    // 7. Cross-tenant GET/PATCH /api/v1/members/:id -> 404; foreign branchId PATCH -> 403
    const crossGet = await fetch(`${baseUrl}/api/v1/members/${mB1.id}`, {
      headers: { "x-tenant-slug": orgASlug },
    });
    expect(crossGet.status).toBe(404);

    const crossPatch = await fetch(`${baseUrl}/api/v1/members/${mB1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({ fullName: "Tampered" }),
    });
    expect(crossPatch.status).toBe(404);

    const badBranchPatch = await fetch(`${baseUrl}/api/v1/members/${mA1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({ branchId: branchB1Id }),
    });
    expect(badBranchPatch.status).toBe(403);
  });

  test("Live HTTP /api/v1/finance handles rapid offerings/expenses without voucherNo collisions, 409 without fund drift, ALL branchId:null, and x-tenant-slug reads", async () => {
    const voucherNos = new Set<string>();
    const createdIds: string[] = [];

    // 1. 12 rapid back-to-back offerings + 12 rapid expenses without voucherNo
    for (let i = 0; i < 12; i++) {
      const offRes = await fetch(`${baseUrl}/api/v1/finance/offering`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-slug": orgASlug,
          "x-branch-id": branchA1Id,
        },
        body: JSON.stringify({
          fundId: fundAId,
          amount: 100,
          description: `Rapid Offering ${i}`,
        }),
      });
      expect(offRes.status).toBe(201);
      const offData = (await offRes.json()) as any;
      expect(offData.organizationId).toBe(orgAId);
      voucherNos.add(offData.voucherNo);
      createdIds.push(offData.id);

      const expRes = await fetch(`${baseUrl}/api/v1/finance/expense`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-slug": orgASlug,
          "x-branch-id": branchA2Id,
        },
        body: JSON.stringify({
          fundId: fundAId,
          amount: 50,
          description: `Rapid Expense ${i}`,
        }),
      });
      expect(expRes.status).toBe(201);
      const expData = (await expRes.json()) as any;
      expect(expData.organizationId).toBe(orgAId);
      voucherNos.add(expData.voucherNo);
      createdIds.push(expData.id);
    }

    expect(voucherNos.size).toBe(24);

    // 2. Consolidated ALL offering stores branchId: null (does not leak into branchA1 query)
    const allOffRes = await fetch(`${baseUrl}/api/v1/finance/offering`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
        "x-branch-id": "ALL",
      },
      body: JSON.stringify({
        fundId: fundAId,
        amount: 250,
        description: "Consolidated ALL offering",
      }),
    });
    expect(allOffRes.status).toBe(201);
    const allOff = (await allOffRes.json()) as any;
    expect(allOff.branchId).toBeNull();

    // 3. Verify all 25 vouchers persisted in Postgres via x-tenant-slug (no x-tenant-id)
    const listAllRes = await fetch(`${baseUrl}/api/v1/finance/vouchers`, {
      headers: { "x-tenant-slug": orgASlug },
    });
    expect(listAllRes.status).toBe(200);
    const allVouchers = (await listAllRes.json()) as any[];
    for (const id of createdIds) {
      expect(allVouchers.some((v) => v.id === id)).toBe(true);
    }
    expect(allVouchers.some((v) => v.id === allOff.id)).toBe(true);

    // Verify branchA1 query has only the 12 branchA1 offerings (NOT branchA2 or ALL consolidated)
    const listBrA1Res = await fetch(
      `${baseUrl}/api/v1/finance/vouchers?branchId=${branchA1Id}`,
      { headers: { "x-tenant-slug": orgASlug } },
    );
    expect(listBrA1Res.status).toBe(200);
    const brA1Vouchers = (await listBrA1Res.json()) as any[];
    expect(brA1Vouchers.length).toBe(12);
    expect(brA1Vouchers.some((v) => v.id === allOff.id)).toBe(false);

    // Verify GET /api/v1/finance/vouchers/:id works with x-tenant-slug
    const singleRes = await fetch(
      `${baseUrl}/api/v1/finance/vouchers/${allOff.id}`,
      { headers: { "x-tenant-slug": orgASlug } },
    );
    expect(singleRes.status).toBe(200);
    const singleVoucher = (await singleRes.json()) as any;
    expect(singleVoucher.id).toBe(allOff.id);
    expect(singleVoucher.branchId).toBeNull();

    // Verify GET /api/v1/finance/vouchers?branchId=<foreignBranch> rejects with 403
    const foreignBranchVouchers = await fetch(
      `${baseUrl}/api/v1/finance/vouchers?branchId=${branchB1Id}`,
      { headers: { "x-tenant-slug": orgASlug } },
    );
    expect(foreignBranchVouchers.status).toBe(403);

    // 4. Duplicate explicit voucherNo -> 409 Conflict WITHOUT mutating fund.currentBalance
    const dupNo = `EXPLICIT-${nonce}`;
    const firstExplicit = await fetch(`${baseUrl}/api/v1/finance/offering`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
        "x-branch-id": branchA1Id,
      },
      body: JSON.stringify({
        fundId: fundAId,
        amount: 300,
        voucherNo: dupNo,
      }),
    });
    expect(firstExplicit.status).toBe(201);

    const db = getDb();
    const [fundBeforeDup] = await db
      .select()
      .from(schema.fund)
      .where(eq(schema.fund.id, fundAId));

    const secondExplicit = await fetch(`${baseUrl}/api/v1/finance/offering`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
        "x-branch-id": branchA1Id,
      },
      body: JSON.stringify({
        fundId: fundAId,
        amount: 999,
        voucherNo: dupNo,
      }),
    });
    expect(secondExplicit.status).toBe(409);

    const [fundAfterDup] = await db
      .select()
      .from(schema.fund)
      .where(eq(schema.fund.id, fundAId));
    expect(Number(fundAfterDup.currentBalance)).toBe(
      Number(fundBeforeDup.currentBalance),
    );
  });

  test("Live HTTP M1 Iteration 2 Regression: PATCH member PG error mapping (400/409), non-UUID default-tenant [] (Defect 3), and zero orphan families", async () => {
    const db = getDb();

    // Create two members in orgA
    const m1Res = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Patch Integrity One",
        phone: `+977-9891${nonce.slice(-6)}`,
        branchId: branchA1Id,
      }),
    });
    expect(m1Res.status).toBe(201);
    const m1 = (await m1Res.json()) as any;

    const m2Res = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Patch Integrity Two",
        phone: `+977-9892${nonce.slice(-6)}`,
        branchId: branchA1Id,
      }),
    });
    expect(m2Res.status).toBe(201);
    const m2 = (await m2Res.json()) as any;

    // Defect 2.1: invalid UUID familyId -> 400 and Postgres row unchanged
    const badUuidPatch = await fetch(`${baseUrl}/api/v1/members/${m1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "No Persist Bad UUID",
        familyId: "not-a-valid-uuid",
      }),
    });
    expect(badUuidPatch.status).toBe(400);

    // Defect 2.2: nonexistent UUID familyId (FK 23503) -> 400 and Postgres row unchanged
    const badFkPatch = await fetch(`${baseUrl}/api/v1/members/${m1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "No Persist Missing FK",
        familyId: crypto.randomUUID(),
      }),
    });
    expect(badFkPatch.status).toBe(400);

    // Defect 2.3: duplicate memberCode (unique 23505) -> 409 and Postgres row unchanged
    const dupCodePatch = await fetch(`${baseUrl}/api/v1/members/${m1.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "No Persist Dup Code",
        memberCode: m2.memberCode,
      }),
    });
    expect(dupCodePatch.status).toBe(409);

    const [dbM1] = await db
      .select()
      .from(schema.member)
      .where(eq(schema.member.id, m1.id));
    expect(dbM1.fullName).toBe("Patch Integrity One");
    expect(dbM1.memberCode).toBe(m1.memberCode);
    expect(dbM1.familyId).toBeNull();

    // Defect 3: GET /api/v1/members?branchId=br-ktm-central with x-tenant-id: default-tenant -> 200 []
    const leakCheckRes = await fetch(
      `${baseUrl}/api/v1/members?branchId=br-ktm-central`,
      {
        headers: { "x-tenant-id": "default-tenant" },
      },
    );
    expect(leakCheckRes.status).toBe(200);
    expect(await leakCheckRes.json()).toEqual([]);

    // Orphan Family Prevention:
    // 1. Foreign branchId (403) leaves 0 rows in schema.family
    const orphanForeignName = `Orphan Foreign ${nonce}`;
    const orphanForeignRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Orphan Foreign Member",
        phone: `+977-9893${nonce.slice(-6)}`,
        householdMode: "new",
        newFamilyName: orphanForeignName,
        branchId: branchB1Id,
      }),
    });
    expect(orphanForeignRes.status).toBe(403);
    const foreignFamRows = await db
      .select()
      .from(schema.family)
      .where(
        and(
          eq(schema.family.organizationId, orgAId),
          eq(schema.family.name, orphanForeignName),
        ),
      );
    expect(foreignFamRows.length).toBe(0);

    // 2. Nonexistent branchId (404) leaves 0 rows in schema.family
    const orphanMissingName = `Orphan Missing ${nonce}`;
    const orphanMissingRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Orphan Missing Branch Member",
        phone: `+977-9894${nonce.slice(-6)}`,
        householdMode: "new",
        newFamilyName: orphanMissingName,
        branchId: crypto.randomUUID(),
      }),
    });
    expect(orphanMissingRes.status).toBe(404);
    const missingFamRows = await db
      .select()
      .from(schema.family)
      .where(
        and(
          eq(schema.family.organizationId, orgAId),
          eq(schema.family.name, orphanMissingName),
        ),
      );
    expect(missingFamRows.length).toBe(0);

    // 3. Non-UUID branchId (403) leaves 0 rows in schema.family
    const orphanSlugName = `Orphan NonUuid ${nonce}`;
    const orphanSlugRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Orphan NonUuid Branch Member",
        phone: `+977-9895${nonce.slice(-6)}`,
        householdMode: "new",
        newFamilyName: orphanSlugName,
        branchId: "invalid-branch-slug",
      }),
    });
    expect(orphanSlugRes.status).toBe(403);
    const slugFamRows = await db
      .select()
      .from(schema.family)
      .where(
        and(
          eq(schema.family.organizationId, orgAId),
          eq(schema.family.name, orphanSlugName),
        ),
      );
    expect(slugFamRows.length).toBe(0);

    // 4. Valid branchId + invalid enum (gender: "INVALID_ENUM" -> 400) triggers compensating delete leaving 0 rows in schema.family
    const orphanEnumName = `Orphan Enum ${nonce}`;
    const orphanEnumRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Orphan Enum Member",
        phone: `+977-9896${nonce.slice(-6)}`,
        gender: "INVALID_ENUM",
        householdMode: "new",
        newFamilyName: orphanEnumName,
        branchId: branchA1Id,
      }),
    });
    expect(orphanEnumRes.status).toBe(400);
    const enumFamRows = await db
      .select()
      .from(schema.family)
      .where(
        and(
          eq(schema.family.organizationId, orgAId),
          eq(schema.family.name, orphanEnumName),
        ),
      );
    expect(enumFamRows.length).toBe(0);
  });

  test("Live HTTP Defect B Regression: invalid dateOfBirth/baptismDate/blank newFamilyName return 400 with 0 orphan families, and 5 concurrent householdMode='new' share 1 family", async () => {
    const db = getDb();

    // 1. Invalid dateOfBirth -> 400 and 0 orphan rows in schema.family & schema.member
    const badDobFamily = `Orphan BadDob ${nonce}`;
    const badDobPhone = `+977-9871${nonce.slice(-6)}`;
    const badDobRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Bad Dob Member",
        phone: badDobPhone,
        dateOfBirth: "not-a-date",
        householdMode: "new",
        newFamilyName: badDobFamily,
        branchId: branchA1Id,
      }),
    });
    expect(badDobRes.status).toBe(400);
    expect(
      (
        await db
          .select()
          .from(schema.family)
          .where(
            and(
              eq(schema.family.organizationId, orgAId),
              eq(schema.family.name, badDobFamily),
            ),
          )
      ).length,
    ).toBe(0);
    expect(
      (
        await db
          .select()
          .from(schema.member)
          .where(
            and(
              eq(schema.member.organizationId, orgAId),
              eq(schema.member.phone, badDobPhone),
            ),
          )
      ).length,
    ).toBe(0);

    // 2. Invalid baptismDate -> 400 and 0 orphan rows in schema.family & schema.member
    const badBapFamily = `Orphan BadBaptism ${nonce}`;
    const badBapPhone = `+977-9872${nonce.slice(-6)}`;
    const badBapRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Bad Baptism Member",
        phone: badBapPhone,
        baptismDate: "not-a-date",
        householdMode: "new",
        newFamilyName: badBapFamily,
        branchId: branchA1Id,
      }),
    });
    expect(badBapRes.status).toBe(400);
    expect(
      (
        await db
          .select()
          .from(schema.family)
          .where(
            and(
              eq(schema.family.organizationId, orgAId),
              eq(schema.family.name, badBapFamily),
            ),
          )
      ).length,
    ).toBe(0);
    expect(
      (
        await db
          .select()
          .from(schema.member)
          .where(
            and(
              eq(schema.member.organizationId, orgAId),
              eq(schema.member.phone, badBapPhone),
            ),
          )
      ).length,
    ).toBe(0);

    // 3. Blank trimmed newFamilyName -> 400
    const blankFamRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-slug": orgASlug,
      },
      body: JSON.stringify({
        fullName: "Blank Fam Member",
        phone: `+977-9873${nonce.slice(-6)}`,
        householdMode: "new",
        newFamilyName: "   ",
        branchId: branchA1Id,
      }),
    });
    expect(blankFamRes.status).toBe(400);

    // 4. 5 concurrent POST /api/v1/members with identical newFamilyName -> 5/5 201 sharing 1 schema.family row
    const concurrentFamName = `Concurrent Family ${nonce}`;
    const concurrentResponses = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        fetch(`${baseUrl}/api/v1/members`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-slug": orgASlug,
          },
          body: JSON.stringify({
            fullName: `Concurrent Member ${idx}`,
            phone: `+977-9874${idx}${nonce.slice(-5)}`,
            householdMode: "new",
            newFamilyName: concurrentFamName,
            branchId: branchA1Id,
          }),
        }),
      ),
    );
    for (const res of concurrentResponses) {
      expect(res.status).toBe(201);
    }
    const concurrentBodies = (await Promise.all(
      concurrentResponses.map((r) => r.json()),
    )) as any[];
    const uniqueFamilyIds = new Set(concurrentBodies.map((b) => b.familyId));
    expect(uniqueFamilyIds.size).toBe(1);

    const dbFamilies = await db
      .select()
      .from(schema.family)
      .where(
        and(
          eq(schema.family.organizationId, orgAId),
          eq(schema.family.name, concurrentFamName),
        ),
      );
    expect(dbFamilies.length).toBe(1);
    expect(concurrentBodies[0].familyId).toBe(dbFamilies[0].id);
  });

  test("Live HTTP Probe 6 Regression: 40 concurrent offerings (+100) and expenses (-40) update fund.currentBalance atomically to exact 2200", async () => {
    const db = getDb();
    const probeFundId = crypto.randomUUID();
    await db.insert(schema.fund).values({
      id: probeFundId,
      organizationId: orgAId,
      name: "Probe 6 Concurrent Fund",
      code: `P6F-${nonce}`,
      type: "UNRESTRICTED",
      currentBalance: "1000.0000",
      budgetAmount: "50000.0000",
    });

    const requests = [
      ...Array.from({ length: 20 }, (_, i) =>
        fetch(`${baseUrl}/api/v1/finance/offering`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-slug": orgASlug,
            "x-branch-id": branchA1Id,
          },
          body: JSON.stringify({
            fundId: probeFundId,
            amount: 100,
            description: `Concurrent Offering ${i}`,
          }),
        }),
      ),
      ...Array.from({ length: 20 }, (_, i) =>
        fetch(`${baseUrl}/api/v1/finance/expense`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-slug": orgASlug,
            "x-branch-id": branchA2Id,
          },
          body: JSON.stringify({
            fundId: probeFundId,
            amount: 40,
            description: `Concurrent Expense ${i}`,
          }),
        }),
      ),
    ];

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(201);
    }
    const payloads = (await Promise.all(responses.map((r) => r.json()))) as any[];
    const voucherNos = new Set(payloads.map((p) => p.voucherNo));
    expect(voucherNos.size).toBe(40);

    const [updatedFund] = await db
      .select()
      .from(schema.fund)
      .where(eq(schema.fund.id, probeFundId));
    expect(Number(updatedFund.currentBalance)).toBe(2200);
  });
});
