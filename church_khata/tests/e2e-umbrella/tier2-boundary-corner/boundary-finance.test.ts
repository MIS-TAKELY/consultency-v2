import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertStatus,
} from "../harness";

describe("Tier 2: Boundary & Corner Cases — Feature 3: Boundaries for Financial Isolation", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T2-F3-01: Zero Amount Voucher / Offering Rejection", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/offering", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: 0,
    });
    expect([400, 422]).toContain(res.status);
  });

  it("T2-F3-02: Negative Amount Expense Voucher Rejection", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/expense", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: -500.0,
    });
    expect([400, 422]).toContain(res.status);
  });

  it("T2-F3-03: Decimal Precision Verification (4 Decimal Places)", async () => {
    const precisionAmount = 1050.1255;
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/expense", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: precisionAmount,
      date: "2026-11-24",
      description: "Precision accounting entry",
    });
    assertStatus(res, 201);
    expect(res.data.amount).toBe(precisionAmount);
  });

  it("T2-F3-04: Concurrent Identical Voucher Numbers across Different Tenants", async () => {
    const sharedVoucherNo = "VCH-2081-001";

    // Branch A1 posts with VCH-2081-001
    const p1 = client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/offering", {
      fundId: server.fixtures.funds.fundA1.id,
      amount: 1000.0,
      voucherNo: sharedVoucherNo,
    });

    // Branch A2 posts with same VCH-2081-001
    const p2 = client.withTenant(server.fixtures.branchA2.id).post("/api/v1/finance/offering", {
      fundId: server.fixtures.funds.fundA2.id,
      amount: 2000.0,
      voucherNo: sharedVoucherNo,
    });

    const [res1, res2] = await Promise.all([p1, p2]);

    assertStatus(res1, 201);
    assertStatus(res2, 201);
    expect(res1.data.voucherNo).toBe(sharedVoucherNo);
    expect(res2.data.voucherNo).toBe(sharedVoucherNo);
    expect(res1.data.organizationId).toBe(server.fixtures.branchA1.id);
    expect(res2.data.organizationId).toBe(server.fixtures.branchA2.id);
  });

  it("T2-F3-05: Non-Existent Fund ID in Expense Request", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/expense", {
      fundId: "99999999-9999-9999-9999-999999999999",
      amount: 1000.0,
    });
    expect([400, 404, 422]).toContain(res.status);
  });

  it("T2-F3-06: Cross-Tenant Fund Usage Rejection", async () => {
    // Branch A1 attempts to use fund belonging to Umbrella B
    const res = await client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/expense", {
      fundId: server.fixtures.funds.fundB1.id,
      amount: 1000.0,
    });
    expect([400, 403, 404]).toContain(res.status);
  });
});
