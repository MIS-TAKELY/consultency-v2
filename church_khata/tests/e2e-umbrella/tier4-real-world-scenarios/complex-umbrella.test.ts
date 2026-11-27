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

describe("Tier 4: Real-World Application Scenarios — Enterprise Topologies & Adversarial Stress", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T4-01: Full Multi-Umbrella Topology Verification (Alpha Network vs Beta Network vs Standalone)", async () => {
    // 1. Query directory as Head Church Alpha
    const dirAlpha = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirAlpha, 200);

    // Alpha-1 and Alpha-2 are visible
    assertDirectoryIncludes(dirAlpha.data, server.fixtures.branchA1.id);
    assertDirectoryIncludes(dirAlpha.data, server.fixtures.branchA2.id);

    // Alpha-3 is hidden
    assertDirectoryExcludes(dirAlpha.data, server.fixtures.branchA3.id);

    // Foreign Umbrella Beta and Standalone Gamma are strictly absent
    assertDirectoryExcludes(dirAlpha.data, server.fixtures.headB.id);
    assertDirectoryExcludes(dirAlpha.data, server.fixtures.branchB1.id);
    assertDirectoryExcludes(dirAlpha.data, server.fixtures.standaloneGamma.id);

    // Members from Beta must never appear in Alpha directory
    assertDirectoryExcludes(dirAlpha.data, server.fixtures.members.memberB1_1.id);

    // 2. Query directory as Branch Beta-1
    const dirBeta = await client.withTenant(server.fixtures.branchB1.id).get("/api/v1/umbrella/directory");
    assertStatus(dirBeta, 200);

    assertDirectoryIncludes(dirBeta.data, server.fixtures.headB.id);
    assertDirectoryIncludes(dirBeta.data, server.fixtures.branchB1.id);
    assertDirectoryExcludes(dirBeta.data, server.fixtures.branchA1.id);
    assertDirectoryExcludes(dirBeta.data, server.fixtures.standaloneGamma.id);

    // 3. Query directory as Standalone Church Gamma
    const dirGamma = await client
      .withTenant(server.fixtures.standaloneGamma.id)
      .get("/api/v1/umbrella/directory");
    assertStatus(dirGamma, 200);

    expect(dirGamma.data.umbrella).toBeNull();
    expect(dirGamma.data.branches.length).toBe(1);
    expect(dirGamma.data.branches[0].id).toBe(server.fixtures.standaloneGamma.id);
    assertDirectoryExcludes(dirGamma.data, server.fixtures.branchA1.id);
    assertDirectoryExcludes(dirGamma.data, server.fixtures.branchB1.id);
  });

  it("T4-02: Adversarial Penetration & Cross-Umbrella Exfiltration Simulation", async () => {
    // Attack Vector 1: Attacker authenticated under Umbrella Beta spoofs x-tenant-id for Head Alpha
    const spoofedRes = await client
      .withTenant(server.fixtures.headA.id)
      .withHeaders({ "x-user-tenant": server.fixtures.headB.id })
      .get("/api/v1/umbrella/directory");
    expect([401, 403]).toContain(spoofedRes.status);

    // Attack Vector 2: Attacker from Beta attempts to query vouchers of Alpha-1 via organizationId parameter
    const voucherExfilRes = await client
      .withTenant(server.fixtures.branchB1.id)
      .get("/api/v1/finance/vouchers", {
        query: { organizationId: server.fixtures.branchA1.id },
      });
    assertStatus(voucherExfilRes, 200);
    // Must return empty or only Beta's vouchers, never Alpha vouchers
    for (const v of voucherExfilRes.data) {
      expect(v.organizationId).not.toBe(server.fixtures.branchA1.id);
    }

    // Attack Vector 3: Attacker attempts to mutate visibility of Alpha-1 while authenticated as Beta
    const mutateRes = await client
      .withTenant(server.fixtures.branchB1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        branchId: server.fixtures.branchA1.id,
        umbrellaVisibility: true,
      });
    expect([401, 403]).toContain(mutateRes.status);

    // Attack Vector 4: Attempt to associate to a non-existent foreign head parent
    const invalidAssoc = await client
      .withTenant(server.fixtures.branchB1.id)
      .put(`/api/v1/umbrella/branches/${server.fixtures.branchB1.id}/association`, {
        parentOrganizationId: "00000000-dead-beef-0000-000000000000",
      });
    expect([400, 404, 422]).toContain(invalidAssoc.status);
  });

  it("T4-03: Independent Sub-Branch Greenfield Lifecycle: Registration -> Independence -> Later Affiliation", async () => {
    // 1. Greenfield registration in Mustang
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Mustang Community Fellowship",
      location: "Jomsom, Mustang",
    });
    assertStatus(regRes, 201);
    const mustangId = regRes.data.id;
    expect(regRes.data.parentOrganizationId).toBeNull();

    // 2. Autonomous financial operations
    const fundsRes = await client.withTenant(mustangId).get("/api/v1/finance/funds");
    assertStatus(fundsRes, 200);
    const fundId = fundsRes.data[0].id;

    const vch1 = await client.withTenant(mustangId).post("/api/v1/finance/offering", {
      fundId,
      amount: 45000.0,
      description: "Local Jomsom Tithes",
    });
    assertStatus(vch1, 201);

    const vch2 = await client.withTenant(mustangId).post("/api/v1/finance/expense", {
      fundId,
      amount: 12000.0,
      description: "Winter Heating Fuel",
    });
    assertStatus(vch2, 201);

    // 3. Later affiliation with Umbrella Alpha
    const assocRes = await client
      .withTenant(mustangId)
      .put(`/api/v1/umbrella/branches/${mustangId}/association`, {
        parentOrganizationId: server.fixtures.headA.id,
      });
    assertStatus(assocRes, 200);

    // 4. Opt into umbrella directory
    await client.withTenant(mustangId).put("/api/v1/umbrella/visibility/branch", {
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true, email: true },
    });

    // 5. Head Church Alpha discovers Mustang branch in directory
    const headDir = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(headDir, 200);
    assertDirectoryIncludes(headDir.data, mustangId);

    // 6. Head Church Alpha still has ZERO access to Mustang vouchers
    const headVouchers = await client.withTenant(server.fixtures.headA.id).get("/api/v1/finance/vouchers");
    assertStatus(headVouchers, 200);
    expect(headVouchers.data.some((v: any) => v.voucherNo === vch1.data.voucherNo)).toBe(false);
    expect(headVouchers.data.some((v: any) => v.voucherNo === vch2.data.voucherNo)).toBe(false);
  });

  it("T4-04: High-Density Member Privacy Permutations (20 Congregants Across 5 Privacy Tiers)", async () => {
    const branchId = server.fixtures.branchA1.id;
    const tierAMemberIds: string[] = [];
    const tierBMemberIds: string[] = [];
    const tierCMemberIds: string[] = [];
    const tierDMemberIds: string[] = [];
    const tierEMemberIds: string[] = [];

    if (server.handler) {
      // Tier A (Members 1-4): Default-hidden
      for (let i = 1; i <= 4; i++) {
        const id = crypto.randomUUID();
        tierAMemberIds.push(id);
        server.handler.members.set(id, {
          id,
          organizationId: branchId,
          branchId,
          branchName: "Grace Kathmandu",
          fullName: `TierA Member ${i}`,
          phone: `+977-981111110${i}`,
          email: `tiera${i}@grace.org`,
          address: `Kathmandu Zone ${i}`,
          churchRole: "Congregant",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        });
      }

      // Tier B (Members 5-8): Full visibility
      for (let i = 5; i <= 8; i++) {
        const id = crypto.randomUUID();
        tierBMemberIds.push(id);
        server.handler.members.set(id, {
          id,
          organizationId: branchId,
          branchId,
          branchName: "Grace Kathmandu",
          fullName: `TierB Member ${i}`,
          phone: `+977-982222220${i}`,
          email: `tierb${i}@grace.org`,
          address: `Kathmandu Zone ${i}`,
          churchRole: "Deacon",
          umbrellaVisibility: true,
          umbrellaVisibleFields: { phone: true, email: true, address: true, churchRole: true },
        });
      }

      // Tier C (Members 9-12): Role only
      for (let i = 9; i <= 12; i++) {
        const id = crypto.randomUUID();
        tierCMemberIds.push(id);
        server.handler.members.set(id, {
          id,
          organizationId: branchId,
          branchId,
          branchName: "Grace Kathmandu",
          fullName: `TierC Member ${i}`,
          phone: `+977-983333330${i}`,
          email: `tierc${i}@grace.org`,
          address: `Kathmandu Zone ${i}`,
          churchRole: "Choir Leader",
          umbrellaVisibility: true,
          umbrellaVisibleFields: { churchRole: true },
        });
      }

      // Tier D (Members 13-16): Phone only
      for (let i = 13; i <= 16; i++) {
        const id = crypto.randomUUID();
        tierDMemberIds.push(id);
        server.handler.members.set(id, {
          id,
          organizationId: branchId,
          branchId,
          branchName: "Grace Kathmandu",
          fullName: `TierD Member ${i}`,
          phone: `+977-98444444${i}`,
          email: `tierd${i}@grace.org`,
          address: `Kathmandu Zone ${i}`,
          churchRole: "Youth Leader",
          umbrellaVisibility: true,
          umbrellaVisibleFields: { phone: true },
        });
      }

      // Tier E (Members 17-20): Email only
      for (let i = 17; i <= 20; i++) {
        const id = crypto.randomUUID();
        tierEMemberIds.push(id);
        server.handler.members.set(id, {
          id,
          organizationId: branchId,
          branchId,
          branchName: "Grace Kathmandu",
          fullName: `TierE Member ${i}`,
          phone: `+977-98555555${i}`,
          email: `tiere${i}@grace.org`,
          address: `Kathmandu Zone ${i}`,
          churchRole: "Usher",
          umbrellaVisibility: true,
          umbrellaVisibleFields: { email: true },
        });
      }
    }

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);

    // Tier A members are hidden
    for (const id of tierAMemberIds) {
      assertDirectoryExcludes(dirRes.data, id);
    }

    // Tier B members have all fields
    for (const id of tierBMemberIds) {
      const m = dirRes.data.members.find((mem: any) => mem.id === id);
      expect(m).toBeDefined();
      assertFieldsExposed(m, ["phone", "email", "address", "churchRole"]);
    }

    // Tier C members have role only
    for (const id of tierCMemberIds) {
      const m = dirRes.data.members.find((mem: any) => mem.id === id);
      expect(m).toBeDefined();
      assertFieldsExposed(m, ["churchRole"]);
      assertFieldsMasked(m, ["phone", "email", "address"]);
    }

    // Tier D members have phone only
    for (const id of tierDMemberIds) {
      const m = dirRes.data.members.find((mem: any) => mem.id === id);
      expect(m).toBeDefined();
      assertFieldsExposed(m, ["phone"]);
      assertFieldsMasked(m, ["churchRole", "email", "address"]);
    }

    // Tier E members have email only
    for (const id of tierEMemberIds) {
      const m = dirRes.data.members.find((mem: any) => mem.id === id);
      expect(m).toBeDefined();
      assertFieldsExposed(m, ["email"]);
      assertFieldsMasked(m, ["churchRole", "phone", "address"]);
    }
  });

  it("T4-05: Umbrella Dissolution & Sub-Branch Autonomous Survival", async () => {
    // 1. Head Church dissolves network oversight: unlinks all branches
    const branchIds = [
      server.fixtures.branchA1.id,
      server.fixtures.branchA2.id,
      server.fixtures.branchA3.id,
    ];

    for (const bId of branchIds) {
      const unlink = await client
        .withTenant(bId)
        .put(`/api/v1/umbrella/branches/${bId}/association`, {
          parentOrganizationId: null,
        });
      assertStatus(unlink, 200);
      expect(unlink.data.parentOrganizationId).toBeNull();
    }

    // 2. Head Church directory no longer lists any formerly linked branches
    const headDir = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(headDir, 200);
    for (const bId of branchIds) {
      assertDirectoryExcludes(headDir.data, bId);
    }

    // 3. Each branch operates seamlessly as an independent tenant
    for (const bId of branchIds) {
      const funds = await client.withTenant(bId).get("/api/v1/finance/funds");
      assertStatus(funds, 200);
      expect(funds.data.length).toBeGreaterThanOrEqual(1);

      const branchDir = await client.withTenant(bId).get("/api/v1/umbrella/directory");
      assertStatus(branchDir, 200);
      expect(branchDir.data.umbrella).toBeNull();
    }
  });

  it("T4-06: Concurrent Multi-Role Stress Operations", async () => {
    const tasks: Promise<any>[] = [];

    // 10 Member directory lookups
    for (let i = 0; i < 10; i++) {
      tasks.push(client.withTenant(server.fixtures.branchB1.id).get("/api/v1/umbrella/directory"));
    }

    // 5 Offering records
    for (let i = 0; i < 5; i++) {
      tasks.push(
        client.withTenant(server.fixtures.branchB1.id).post("/api/v1/finance/offering", {
          fundId: server.fixtures.funds.fundB1.id,
          amount: 500.0 * (i + 1),
        }),
      );
    }

    // 3 Branch visibility settings updates
    for (let i = 0; i < 3; i++) {
      tasks.push(
        client.withTenant(server.fixtures.branchB1.id).put("/api/v1/umbrella/visibility/branch", {
          umbrellaVisibility: true,
          umbrellaVisibleFields: { city: true, phone: i % 2 === 0 },
        }),
      );
    }

    // 2 Head church directory inspections
    tasks.push(client.withTenant(server.fixtures.headB.id).get("/api/v1/umbrella/directory"));
    tasks.push(client.withTenant(server.fixtures.headB.id).get("/api/v1/umbrella/directory"));

    const responses = await Promise.all(tasks);

    for (const r of responses) {
      expect([200, 201]).toContain(r.status);
    }
  });
});
