import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertBranchHierarchyOrdering,
  assertNoBranchCrossTenantLeak,
  assertStatus,
  assertValidBranchRecord,
  startBranchTestServer,
  type BranchRecord,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F2: Ordered Hierarchical Branch Listing (GET /api/v1/branches)", () => {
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

  test("F2-01: GET /api/v1/branches returns enriched hierarchy fields (parentBranchId, parentBranchName, childrenCount, isMainBranch, isActive)", async () => {
    const res = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(res, 200, "list branches");
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.length).toBeGreaterThanOrEqual(3);

    for (const branch of res.data) {
      assertValidBranchRecord(branch);
      expect(typeof branch.childrenCount).toBe("number");
    }
  });

  test("F2-02: GET /api/v1/branches orders results deterministically (isMainBranch DESC, parentBranchId NULLS FIRST, name ASC)", async () => {
    await srv.churchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: "Aanandabasti Outreach",
      city: "Chitwan",
    });
    await srv.churchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: "Bhaktapur छोरी मण्डली",
      city: "Bhaktapur",
      parentBranchId: srv.fixtures.growthMainBranch.id,
    });

    const res = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(res, 200, "ordered branches");
    assertBranchHierarchyOrdering(res.data);

    // First item must be main branch
    expect(res.data[0]?.id).toBe(srv.fixtures.growthMainBranch.id);
    expect(res.data[0]?.isMainBranch).toBe(true);
  });

  test("F2-03: childrenCount accurately counts छोरी मण्डली on parent and returns 0 on child branches", async () => {
    const res = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(res, 200, "childrenCount check");

    const main = res.data.find((b) => b.id === srv.fixtures.growthMainBranch.id);
    const secondary = res.data.find((b) => b.id === srv.fixtures.growthSecondaryBranch.id);
    const child = res.data.find((b) => b.id === srv.fixtures.growthChoriMandaliBranch.id);

    expect(main).toBeDefined();
    expect(main!.childrenCount).toBeGreaterThanOrEqual(1);
    expect(secondary!.childrenCount).toBe(0);
    expect(child!.childrenCount).toBe(0);
  });

  test("F2-04: parentBranchName resolves to the parent branch name and updates after parent rename", async () => {
    const renamedMain = `Kathmandu Central HQ ${srv.fixtures.nonce}`;
    const patchRes = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthMainBranch.id}`,
      { name: renamedMain },
    );
    assertStatus(patchRes, 200, "rename parent branch");

    const listRes = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(listRes, 200, "list after rename");
    const child = listRes.data.find((b) => b.id === srv.fixtures.growthChoriMandaliBranch.id);
    expect(child?.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    expect(child?.parentBranchName).toBe(renamedMain);
  });

  test("F2-05: GET /api/v1/branches strictly isolates tenants (no cross-tenant leakage)", async () => {
    const growthRes = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(growthRes, 200);
    assertNoBranchCrossTenantLeak(growthRes.data, srv.fixtures.tenantGrowth.id, [
      srv.fixtures.tenantOther.id,
      srv.fixtures.tenantStarter.id,
    ]);
    expect(growthRes.data.some((b) => b.id === srv.fixtures.otherMainBranch.id)).toBe(false);

    const otherRes = await srv.otherPastorClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(otherRes, 200);
    assertNoBranchCrossTenantLeak(otherRes.data, srv.fixtures.tenantOther.id, [
      srv.fixtures.tenantGrowth.id,
    ]);
  });

  test("F2-06: GET /api/v1/branches fails cleanly (404) for unknown tenant instead of silent fallback", async () => {
    const res = await srv.client
      .withTenant(`nonexistent-${srv.fixtures.nonce}`)
      .get("/api/v1/branches");
    assertStatus(res, [401, 404], "unknown tenant rejected cleanly");
  });
});
