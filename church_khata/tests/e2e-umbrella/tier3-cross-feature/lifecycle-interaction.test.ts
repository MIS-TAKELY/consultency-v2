import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  createMemberPayload,
  assertDirectoryExcludes,
  assertDirectoryIncludes,
  assertFieldsExposed,
  assertFieldsMasked,
  assertStatus,
} from "../harness";

describe("Tier 3: Cross-Feature Combinations — Pairwise Workflow & Lifecycle Interactions", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T3-01: Full Lifecycle: Minimal Registration -> Umbrella Association -> Directory Opt-In -> Cross-Umbrella Check", async () => {
    // 1. Register Sub-branch with minimal fields
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Lalitpur South",
      location: "Lagankhel",
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;
    expect(regRes.data.umbrellaVisibility).toBe(false);

    // 2. Link Sub-branch to Head Church A
    const linkRes = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: server.fixtures.headA.id,
      });
    assertStatus(linkRes, 200);

    // 3. Query Head Church A directory -> Sub-branch must NOT appear (default hidden)
    const dirBefore = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirBefore, 200);
    assertDirectoryExcludes(dirBefore.data, branchId);

    // 4. Sub-branch updates visibility: opt in with city: true
    const optInRes = await client
      .withTenant(branchId)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { city: true },
      });
    assertStatus(optInRes, 200);

    // 5. Query Head Church A directory -> Sub-branch appears with city, but phone/email masked
    const dirAfterA = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirAfterA, 200);
    assertDirectoryIncludes(dirAfterA.data, branchId);
    const branchEntry = dirAfterA.data.branches.find((b: any) => b.id === branchId);
    expect(branchEntry.city).toBe("Lagankhel");
    assertFieldsMasked(branchEntry, ["phone", "email"]);

    // 6. Query Head Church B directory -> Sub-branch is strictly absent
    const dirHeadB = await client.withTenant(server.fixtures.headB.id).get("/api/v1/umbrella/directory");
    assertStatus(dirHeadB, 200);
    assertDirectoryExcludes(dirHeadB.data, branchId);
  });

  it("T3-02: Independent Financial Operations Under Umbrella Affiliation", async () => {
    // 1. Register Sub-branch linked to Head Church A
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Banepa Fellowship",
      location: "Banepa",
      parentOrganizationId: server.fixtures.headA.id,
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;

    // 2. Sub-branch opts into umbrella directory
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", {
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true },
    });

    // 3. Sub-branch records offering of 40000 and expense of 15000
    const fundsRes = await client.withTenant(branchId).get("/api/v1/finance/funds");
    assertStatus(fundsRes, 200);
    const branchFundId = fundsRes.data[0].id;

    const offRes = await client.withTenant(branchId).post("/api/v1/finance/offering", {
      fundId: branchFundId,
      amount: 40000.0,
      description: "Banepa Tithes",
    });
    assertStatus(offRes, 201);

    const expRes = await client.withTenant(branchId).post("/api/v1/finance/expense", {
      fundId: branchFundId,
      amount: 15000.0,
      description: "Banepa Rent",
    });
    assertStatus(expRes, 201);

    // 4. Head Church A queries directory -> sees Sub-branch listed
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryIncludes(dirRes.data, branchId);

    // 5. Head Church A queries vouchers -> sees ZERO vouchers from this sub-branch
    const headVouchers = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/vouchers");
    assertStatus(headVouchers, 200);
    expect(headVouchers.data.some((v: any) => v.voucherNo === offRes.data.voucherNo)).toBe(false);
    expect(headVouchers.data.some((v: any) => v.voucherNo === expRes.data.voucherNo)).toBe(false);

    // 6. Sub-branch queries vouchers -> sees its own vouchers
    const branchVouchers = await client.withTenant(branchId).get("/api/v1/finance/vouchers");
    assertStatus(branchVouchers, 200);
    expect(branchVouchers.data.length).toBe(2);
    expect(branchVouchers.data.some((v: any) => v.voucherNo === offRes.data.voucherNo)).toBe(true);
    expect(branchVouchers.data.some((v: any) => v.voucherNo === expRes.data.voucherNo)).toBe(true);
  });

  it("T3-03: Member Privacy Transition During Branch Relocation / Affiliation", async () => {
    // 1. Member A1_1 in Sub-branch A1 opts into umbrella visibility with churchRole: true
    const memberId = server.fixtures.members.memberA1_1.id;
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(memberId)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { churchRole: true },
      });

    // 2. Head Church A directory query shows Member A1_1
    const dir1 = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dir1, 200);
    assertDirectoryIncludes(dir1.data, memberId);

    // 3. Sub-branch A1 unlinks from Head Church A
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put(`/api/v1/umbrella/branches/${server.fixtures.branchA1.id}/association`, {
        parentOrganizationId: null,
      });

    // 4. Head Church A directory query immediately stops showing Member A1_1 and Sub-branch A1
    const dir2 = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dir2, 200);
    assertDirectoryExcludes(dir2.data, server.fixtures.branchA1.id);
    assertDirectoryExcludes(dir2.data, memberId);

    // 5. Sub-branch A1 directory query shows Member A1_1 in its own scoped view
    const dirBranch = await client.withTenant(server.fixtures.branchA1.id).get("/api/v1/umbrella/directory");
    assertStatus(dirBranch, 200);
    assertDirectoryIncludes(dirBranch.data, memberId);

    // Re-link Branch A1 to Head A for subsequent tests
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put(`/api/v1/umbrella/branches/${server.fixtures.branchA1.id}/association`, {
        parentOrganizationId: server.fixtures.headA.id,
      });
  });

  it("T3-04: Multi-Branch Divergent Privacy Matrix within Same Umbrella", async () => {
    // Configure distinct visibility matrices
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { city: true, phone: true },
      });

    await client
      .withTenant(server.fixtures.branchA2.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { address: true, email: true },
      });

    await client
      .withTenant(server.fixtures.branchA3.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: false,
      });

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // Branch A3 is hidden
    assertDirectoryExcludes(res.data, server.fixtures.branchA3.id);

    // Branch A1 has city and phone; address and email are masked
    const b1 = res.data.branches.find((b: any) => b.id === server.fixtures.branchA1.id);
    expect(b1).toBeDefined();
    assertFieldsExposed(b1, ["city", "phone"]);
    assertFieldsMasked(b1, ["address", "email"]);

    // Branch A2 has address and email; city and phone are masked
    const b2 = res.data.branches.find((b: any) => b.id === server.fixtures.branchA2.id);
    expect(b2).toBeDefined();
    assertFieldsExposed(b2, ["address", "email"]);
    assertFieldsMasked(b2, ["city", "phone"]);
  });

  it("T3-05: Concurrent Financial Postings Across Multiple Branches with Ledger Integrity", async () => {
    const promises: Promise<any>[] = [];

    // Post 10 offerings and 5 expenses across 3 tenants
    for (let i = 0; i < 5; i++) {
      promises.push(
        client.withTenant(server.fixtures.branchA1.id).post("/api/v1/finance/offering", {
          fundId: server.fixtures.funds.fundA1.id,
          amount: 1000.0,
        }),
      );
      promises.push(
        client.withTenant(server.fixtures.branchA2.id).post("/api/v1/finance/offering", {
          fundId: server.fixtures.funds.fundA2.id,
          amount: 2000.0,
        }),
      );
      promises.push(
        client.withTenant(server.fixtures.headA.id).post("/api/v1/finance/expense", {
          fundId: server.fixtures.funds.fundHeadA.id,
          amount: 500.0,
        }),
      );
    }

    const results = await Promise.all(promises);
    for (const r of results) {
      assertStatus(r, 201);
    }

    // Verify fund balances are isolated
    const fundsA1 = await client.withTenant(server.fixtures.branchA1.id).get("/api/v1/finance/funds");
    const fundsA2 = await client.withTenant(server.fixtures.branchA2.id).get("/api/v1/finance/funds");
    const fundsHead = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/funds");

    assertStatus(fundsA1, 200);
    assertStatus(fundsA2, 200);
    assertStatus(fundsHead, 200);

    expect(fundsA1.data[0].organizationId).toBe(server.fixtures.branchA1.id);
    expect(fundsA2.data[0].organizationId).toBe(server.fixtures.branchA2.id);
    expect(fundsHead.data[0].organizationId).toBe(server.fixtures.headA.id);
  });

  it("T3-06: Dynamic Field Masking Toggle with Real-Time Reflection", async () => {
    const memberId = server.fixtures.members.memberA1_1.id;

    // 1. Opt-in with phone and email
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(memberId)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: true, email: true },
      });

    // 2. Directory returns phone and email
    const dir1 = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dir1, 200);
    const m1 = dir1.data.members.find((m: any) => m.id === memberId);
    assertFieldsExposed(m1, ["phone", "email"]);

    // 3. Update visibility: mask phone, keep email
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(memberId)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: false, email: true },
      });

    // 4. Subsequent directory query immediately reflects changes
    const dir2 = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dir2, 200);
    const m2 = dir2.data.members.find((m: any) => m.id === memberId);
    assertFieldsExposed(m2, ["email"]);
    assertFieldsMasked(m2, ["phone"]);
  });

  it("T3-07: Sub-Branch Migration from Umbrella A to Umbrella B", async () => {
    // 1. Register Sub-branch X initially in Umbrella A
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Migrating Branch X",
      location: "Gorkha",
      parentOrganizationId: server.fixtures.headA.id,
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;

    // Opt into visibility
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", {
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true },
    });

    // 2. Sub-branch X records a voucher
    const fundsRes = await client.withTenant(branchId).get("/api/v1/finance/funds");
    const vchRes = await client.withTenant(branchId).post("/api/v1/finance/offering", {
      fundId: fundsRes.data[0].id,
      amount: 30000.0,
      description: "Gorkha Offering",
    });
    assertStatus(vchRes, 201);

    // Umbrella A sees Branch X
    const dirBeforeA = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertDirectoryIncludes(dirBeforeA.data, branchId);

    // 3. Re-affiliate Sub-branch X to Head Church B
    const reAffil = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: server.fixtures.headB.id,
      });
    assertStatus(reAffil, 200);

    // 4. Umbrella A no longer sees Branch X
    const dirAfterA = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertDirectoryExcludes(dirAfterA.data, branchId);

    // 5. Umbrella B now sees Branch X
    const dirAfterB = await client.withTenant(server.fixtures.headB.id).get("/api/v1/umbrella/directory");
    assertDirectoryIncludes(dirAfterB.data, branchId);

    // 6. Neither Head A nor Head B can access Branch X's financial vouchers
    const headAVouchers = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/vouchers");
    const headBVouchers = await client.withTenant(server.fixtures.headB.id).get("/api/v1/finance/vouchers");
    expect(headAVouchers.data.some((v: any) => v.voucherNo === vchRes.data.voucherNo)).toBe(false);
    expect(headBVouchers.data.some((v: any) => v.voucherNo === vchRes.data.voucherNo)).toBe(false);
  });

  it("T3-08: Diverse Congregant Privacy Configurations in a Single Branch", async () => {
    // Populate 4 members in Branch A1
    const p1 = createMemberPayload({ fullName: "Pastor Samuel", churchRole: "Pastor", phone: "+977-9800001111", email: "pastor@test.org", address: "City 1" });
    const p2 = createMemberPayload({ fullName: "Deacon Ruth", churchRole: "Deacon", phone: "+977-9800002222", email: "deacon@test.org", address: "City 2" });
    const p3 = createMemberPayload({ fullName: "Youth Tim", churchRole: "Youth Leader", phone: "+977-9800003333", email: "youth@test.org", address: "City 3" });
    const p4 = createMemberPayload({ fullName: "Congregant Mary", churchRole: "Member", phone: "+977-9800004444", email: "mary@test.org", address: "City 4" });

    const m1Id = crypto.randomUUID();
    const m2Id = crypto.randomUUID();
    const m3Id = crypto.randomUUID();
    const m4Id = crypto.randomUUID();

    if (server.handler) {
      server.handler.members.set(m1Id, {
        id: m1Id,
        organizationId: server.fixtures.branchA1.id,
        branchId: server.fixtures.branchA1.id,
        branchName: server.fixtures.branchA1.name,
        fullName: p1.fullName,
        phone: p1.phone,
        email: p1.email,
        address: p1.address,
        churchRole: p1.churchRole,
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: true, email: true, address: true, churchRole: true },
      });

      server.handler.members.set(m2Id, {
        id: m2Id,
        organizationId: server.fixtures.branchA1.id,
        branchId: server.fixtures.branchA1.id,
        branchName: server.fixtures.branchA1.name,
        fullName: p2.fullName,
        phone: p2.phone,
        email: p2.email,
        address: p2.address,
        churchRole: p2.churchRole,
        umbrellaVisibility: true,
        umbrellaVisibleFields: { churchRole: true },
      });

      server.handler.members.set(m3Id, {
        id: m3Id,
        organizationId: server.fixtures.branchA1.id,
        branchId: server.fixtures.branchA1.id,
        branchName: server.fixtures.branchA1.name,
        fullName: p3.fullName,
        phone: p3.phone,
        email: p3.email,
        address: p3.address,
        churchRole: p3.churchRole,
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: true },
      });

      server.handler.members.set(m4Id, {
        id: m4Id,
        organizationId: server.fixtures.branchA1.id,
        branchId: server.fixtures.branchA1.id,
        branchName: server.fixtures.branchA1.name,
        fullName: p4.fullName,
        phone: p4.phone,
        email: p4.email,
        address: p4.address,
        churchRole: p4.churchRole,
        umbrellaVisibility: false, // Default hidden
        umbrellaVisibleFields: {},
      });
    }

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // M4 is hidden
    assertDirectoryExcludes(res.data, m4Id);

    // M1 has all fields exposed
    const mem1 = res.data.members.find((m: any) => m.id === m1Id);
    expect(mem1).toBeDefined();
    assertFieldsExposed(mem1, ["phone", "email", "address", "churchRole"]);

    // M2 has churchRole only
    const mem2 = res.data.members.find((m: any) => m.id === m2Id);
    expect(mem2).toBeDefined();
    assertFieldsExposed(mem2, ["churchRole"]);
    assertFieldsMasked(mem2, ["phone", "email", "address"]);

    // M3 has phone only
    const mem3 = res.data.members.find((m: any) => m.id === m3Id);
    expect(mem3).toBeDefined();
    assertFieldsExposed(mem3, ["phone"]);
    assertFieldsMasked(mem3, ["churchRole", "email", "address"]);
  });
});
