import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchTestServer,
  type FinanceVoucherRecord,
  type MemberRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 4 — Scenario 4: Multi-Branch Finance & Member Audit with Cross-Tenant Rejection", () => {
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

  test("S4: Consolidated ALL vs per-branch UUID finance audit & cross-tenant isolation across Grace & Zion churches", async () => {
    // 1. Record offerings & expenses across all 3 Grace branches
    const vMain = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthMainBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 15000,
        description: `Grace Main Tithe ${srv.fixtures.nonce}`,
      });
    assertStatus(vMain, 201);

    const vPkr = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthSecondaryBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/expense", {
        fundId: srv.fixtures.growthFund.id,
        amount: 2200,
        description: `Pokhara Sound System ${srv.fixtures.nonce}`,
      });
    assertStatus(vPkr, 201);

    const vCm = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthChoriMandaliBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 4800,
        description: `Lalitpur CM Offering ${srv.fixtures.nonce}`,
      });
    assertStatus(vCm, 201);

    // 2. Zion Church records its own offering
    const vZion = await srv.otherPastorClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.otherFund.id,
        amount: 9000,
        description: `Zion Main Offering ${srv.fixtures.nonce}`,
      });
    assertStatus(vZion, 201);

    // 3. Cross-tenant finance attempt from Grace to Zion's branch UUID MUST fail 403
    const attack = await srv.churchHeadClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 500,
      });
    assertStatus(attack, 403);

    // 4. Consolidated ALL for Grace sees all 3 Grace vouchers and ZERO Zion vouchers
    const graceAll = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: "ALL" } },
    );
    assertStatus(graceAll, 200);
    const graceIds = new Set(graceAll.data.map((v) => v.id));
    expect(graceIds.has(vMain.data.id)).toBe(true);
    expect(graceIds.has(vPkr.data.id)).toBe(true);
    expect(graceIds.has(vCm.data.id)).toBe(true);
    expect(graceIds.has(vZion.data.id)).toBe(false);

    // 5. Branch-scoped member directory check
    const mCm = await srv.churchHeadClient.post<MemberRecord>("/api/v1/members", {
      fullName: `Ramesh Rai ${srv.fixtures.nonce}`,
      phone: "+977-9841777666",
      branchId: srv.fixtures.growthChoriMandaliBranch.id,
    });
    assertStatus(mCm, 201);

    const cmMembers = await srv.churchHeadClient.get<MemberRecord[]>("/api/v1/members", {
      query: { branchId: srv.fixtures.growthChoriMandaliBranch.id },
    });
    assertStatus(cmMembers, 200);
    expect(cmMembers.data.some((m) => m.id === mCm.data.id)).toBe(true);
  });
});
