import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertStatus,
} from "../harness";

describe("Tier 1: Feature Coverage — Feature 3: Isolated Branch Financial Operations", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T1-F3-01: Head Church Cannot View Sub-Branch Vouchers via Financial API", async () => {
    // Query vouchers as Head Church A
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/vouchers");
    assertStatus(res, 200);
    expect(Array.isArray(res.data)).toBe(true);

    // Verify sub-branch voucher VCH-A1-100 is NOT visible to head church
    const hasBranchVoucher = res.data.some(
      (v: any) => v.voucherNo === server.fixtures.vouchers.voucherA1_1.voucherNo,
    );
    expect(hasBranchVoucher).toBe(false);

    // All returned vouchers must strictly belong to Head Church A
    for (const vch of res.data) {
      expect(vch.organizationId).toBe(server.fixtures.headA.id);
    }
  });

  it("T1-F3-02: Sister Branch Cannot View Another Sister Branch's Vouchers", async () => {
    // Query vouchers as Sister Branch A2
    const res = await client.withTenant(server.fixtures.branchA2.id).get("/api/v1/finance/vouchers");
    assertStatus(res, 200);

    const hasBranchA1Voucher = res.data.some(
      (v: any) => v.voucherNo === server.fixtures.vouchers.voucherA1_1.voucherNo,
    );
    expect(hasBranchA1Voucher).toBe(false);

    for (const vch of res.data) {
      expect(vch.organizationId).toBe(server.fixtures.branchA2.id);
    }
  });

  it("T1-F3-03: Sub-Branch Fund Balances Completely Partitioned from Head Church", async () => {
    // 1. Check initial balance of Head Church fund
    const initialHeadRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/funds");
    assertStatus(initialHeadRes, 200);
    const initialHeadFund = initialHeadRes.data.find(
      (f: any) => f.id === server.fixtures.funds.fundHeadA.id,
    );
    const initialHeadBalance = initialHeadFund.currentBalance;

    // 2. Sub-branch A1 records offering into its fund
    const offeringRes = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/offering", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: 75000.0,
      description: "Sub-branch A1 Special Offering",
    });
    assertStatus(offeringRes, 201);

    // 3. Verify Head Church fund balance remains completely unchanged
    const afterHeadRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/funds");
    assertStatus(afterHeadRes, 200);
    const afterHeadFund = afterHeadRes.data.find(
      (f: any) => f.id === server.fixtures.funds.fundHeadA.id,
    );
    expect(afterHeadFund.currentBalance).toBe(initialHeadBalance);
  });

  it("T1-F3-04: Sub-Branch Records Independent Expense Voucher", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/expense", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: 12500.0,
      date: "2026-11-24",
      description: "Local electricity bill",
    });
    assertStatus(res, 201);

    expect(res.data.voucherNo).toBeDefined();
    expect(res.data.organizationId).toBe(server.fixtures.branchA1.id);
    expect(res.data.amount).toBe(12500.0);
  });

  it("T1-F3-05: Head Church User Cannot Record Financial Transactions for a Sub-Branch", async () => {
    const res = await client
      .withTenant(server.fixtures.headA.id)
      .withBranch(server.fixtures.branchA1.id)
      .post("/api/v1/finance/offering", {
        fundId: server.fixtures.funds.fundA1.id,
        amount: 5000.0,
      });

    // Cross-tenant branch mismatch must be rejected
    expect([400, 403]).toContain(res.status);
  });

  it("T1-F3-06: Direct Voucher Lookup Blocks Cross-Tenant Access by ID", async () => {
    // Branch A2 attempts to fetch confidential voucher belonging to Branch A1
    const res = await client
      .withTenant(server.fixtures.branchA2.id)
      .get(`/api/v1/finance/vouchers/${server.fixtures.vouchers.voucherSecret.id}`);

    expect([403, 404]).toContain(res.status);
    expect(res.data?.voucherNo).toBeUndefined();
  });
});
