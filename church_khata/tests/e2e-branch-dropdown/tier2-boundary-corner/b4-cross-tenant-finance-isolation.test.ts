import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchTestServer,
  type FinanceVoucherRecord,
  type MemberRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 2 — B4: Cross-Tenant Finance & Member Branch Isolation", () => {
  let srvHandle: BranchTestServer | undefined;
  let srv!: BranchTestServer;

  beforeAll(async () => {
    srvHandle = await startBranchTestServer();
    srv = srvHandle;
  }, 30_000);

  afterAll(async () => {
    if (srvHandle) {
      await srvHandle.stop();
      srvHandle = undefined;
    }
  }, 30_000);

  test("B4-01: POST /api/v1/finance/offering rejects foreign tenant branch UUID in x-branch-id with 403", async () => {
    const res = await srv.churchHeadClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 2000,
        description: "Cross-tenant branch attack",
      });
    assertStatus(res, 403, "cross-tenant offering branchId rejected");
  });

  test("B4-02: POST /api/v1/finance/expense rejects foreign tenant branch UUID in x-branch-id with 403", async () => {
    const res = await srv.churchHeadClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post("/api/v1/finance/expense", {
        fundId: srv.fixtures.growthFund.id,
        amount: 500,
        description: "Cross-tenant expense attack",
      });
    assertStatus(res, 403, "cross-tenant expense branchId rejected");
  });

  test("B4-03: POST /api/v1/finance/offering rejects unknown random UUID in x-branch-id with 403", async () => {
    const res = await srv.churchHeadClient
      .withBranch(crypto.randomUUID())
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1000,
      });
    assertStatus(res, 403, "unknown branch UUID rejected");
  });

  test("B4-04: POST /api/v1/finance/offering rejects arbitrary non-UUID string (other than ALL/default-branch) in x-branch-id", async () => {
    const res = await srv.churchHeadClient
      .withBranch("fake-branch-slug")
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1000,
      });
    assertStatus(res, [400, 403], "bogus x-branch-id rejected");
  });

  test("B4-05: GET /api/v1/finance/vouchers ignores or returns empty when query organizationId mismatches tenant", async () => {
    await srv.otherPastorClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.otherFund.id,
        amount: 9999,
        description: "Zion private offering",
      });

    const res = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { organizationId: srv.fixtures.tenantOther.id } },
    );
    assertStatus(res, [200, 403]);
    if (res.status === 200) {
      expect(res.data).toEqual([]);
    }
  });

  test("B4-06: POST /api/v1/members rejects foreign tenant branchId", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/members", {
      fullName: `Cross Tenant Member ${srv.fixtures.nonce}`,
      phone: "+977-9841000999",
      branchId: srv.fixtures.otherMainBranch.id,
    });
    assertStatus(res, [400, 403, 404], "cross-tenant member branchId rejected");
  });

  test("B4-07: GET /api/v1/members never returns members from tenantOther when queried by tenantGrowth", async () => {
    const otherMem = await srv.otherPastorClient.post<MemberRecord>("/api/v1/members", {
      fullName: `Zion Private Member ${srv.fixtures.nonce}`,
      phone: "+977-9841000888",
      branchId: srv.fixtures.otherMainBranch.id,
    });
    assertStatus(otherMem, 201);

    const growthList = await srv.churchHeadClient.get<MemberRecord[]>("/api/v1/members", {
      query: { branchId: srv.fixtures.otherMainBranch.id },
    });
    assertStatus(growthList, 200);
    expect(growthList.data.some((m) => m.id === otherMem.data.id)).toBe(false);
  });

  test("B4-08: Finance vouchers recorded under mainBranch vs छोरी मण्डली remain segregated when filtered by branchId", async () => {
    const mainRes = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthMainBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 4100,
        description: `Segregated Main ${srv.fixtures.nonce}`,
      });
    assertStatus(mainRes, 201);

    const childRes = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthChoriMandaliBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 2100,
        description: `Segregated Child ${srv.fixtures.nonce}`,
      });
    assertStatus(childRes, 201);

    const childOnly = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: srv.fixtures.growthChoriMandaliBranch.id } },
    );
    assertStatus(childOnly, 200);
    expect(childOnly.data.some((v) => v.id === childRes.data.id)).toBe(true);
    expect(childOnly.data.some((v) => v.id === mainRes.data.id)).toBe(false);
  });
});
