import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchTestServer,
  type FinanceVoucherRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F4: Real Branch UUID Acceptance in FinanceController", () => {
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

  test("F4-01: POST /api/v1/finance/offering accepts real mainBranch UUID in x-branch-id", async () => {
    const res = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthMainBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 5500,
        description: `Main sanctuary offering ${srv.fixtures.nonce}`,
      });
    assertStatus(res, 201, "offering with real mainBranch UUID");
    expect(res.data.organizationId).toBe(srv.fixtures.tenantGrowth.id);
    expect(res.data.type).toBe("OFFERING");
  });

  test("F4-02: POST /api/v1/finance/offering accepts real छोरी मण्डली UUID in x-branch-id", async () => {
    const res = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthChoriMandaliBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 3200,
        description: `Lalitpur Chori Mandali offering ${srv.fixtures.nonce}`,
      });
    assertStatus(res, 201, "offering with छोरी मण्डली UUID");
    expect(res.data.organizationId).toBe(srv.fixtures.tenantGrowth.id);
  });

  test("F4-03: POST /api/v1/finance/expense accepts real branch UUID in x-branch-id", async () => {
    const res = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthSecondaryBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/expense", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1200,
        description: `Pokhara utility bill ${srv.fixtures.nonce}`,
      });
    assertStatus(res, 201, "expense with branch UUID");
    expect(res.data.type).toBe("EXPENSE");
  });

  test("F4-04: GET /api/v1/finance/vouchers?branchId=<uuid> scopes vouchers to that specific branch", async () => {
    const vouchersRes = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: srv.fixtures.growthChoriMandaliBranch.id } },
    );
    assertStatus(vouchersRes, 200, "branch-scoped vouchers");
    expect(Array.isArray(vouchersRes.data)).toBe(true);
    expect(vouchersRes.data.length).toBeGreaterThanOrEqual(1);
    for (const v of vouchersRes.data) {
      expect(v.branchId).toBe(srv.fixtures.growthChoriMandaliBranch.id);
    }
  });

  test("F4-05: GET /api/v1/finance/vouchers?branchId=ALL returns consolidated tenant vouchers across branches", async () => {
    const allRes = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: "ALL" } },
    );
    assertStatus(allRes, 200, "consolidated ALL vouchers");
    const branchIds = new Set(allRes.data.map((v) => v.branchId));
    expect(branchIds.has(srv.fixtures.growthMainBranch.id)).toBe(true);
    expect(branchIds.has(srv.fixtures.growthChoriMandaliBranch.id)).toBe(true);
    expect(branchIds.has(srv.fixtures.growthSecondaryBranch.id)).toBe(true);
  });

  test("F4-06: POST /api/v1/finance/offering accepts default-branch and ALL headers for consolidated entries", async () => {
    const resDefault = await srv.churchHeadClient
      .withBranch("default-branch")
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1000,
        description: `Consolidated default-branch ${srv.fixtures.nonce}`,
      });
    assertStatus(resDefault, 201, "default-branch offering");

    const resAll = await srv.churchHeadClient
      .withBranch("ALL")
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1500,
        description: `Consolidated ALL ${srv.fixtures.nonce}`,
      });
    assertStatus(resAll, 201, "ALL offering");
  });
});
