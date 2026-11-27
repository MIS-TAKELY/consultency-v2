import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertBranchHierarchyOrdering,
  assertStatus,
  startBranchTestServer,
  type BranchRecord,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 2 — B2: 1-Level Hierarchy Depth & Cycle Boundaries", () => {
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

  test("B2-01: POST /api/v1/branches rejects 3rd-level nesting (छोरी मण्डली under another छोरी मण्डली) with 400", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Grandchild Branch ${srv.fixtures.nonce}`,
      city: "Patan",
      parentBranchId: srv.fixtures.growthChoriMandaliBranch.id,
    });
    assertStatus(res, 400, "3rd level nesting via church endpoint");
  });

  test("B2-02: POST /api/v1/admin/tenants/:id/branches rejects 3rd-level nesting with 400", async () => {
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}/branches`,
      {
        name: `Admin Grandchild ${srv.fixtures.nonce}`,
        city: "Patan",
        parentBranchId: srv.fixtures.growthChoriMandaliBranch.id,
      },
    );
    assertStatus(res, 400, "3rd level nesting via admin endpoint");
  });

  test("B2-03: POST /api/v1/branches rejects sub-branch marked isMainBranch: true (400)", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Main Subbranch ${srv.fixtures.nonce}`,
      city: "Lalitpur",
      parentBranchId: srv.fixtures.growthMainBranch.id,
      isMainBranch: true,
    });
    assertStatus(res, 400, "sub-branch cannot be main");
  });

  test("B2-04: PATCH /api/v1/branches/:branchId rejects self-parenting (parentBranchId === branchId) with 400", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { parentBranchId: srv.fixtures.growthSecondaryBranch.id },
    );
    assertStatus(res, 400, "self-parent rejected");
  });

  test("B2-05: PATCH /api/v1/branches/:branchId rejects re-parenting under an existing छोरी मण्डली (400)", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { parentBranchId: srv.fixtures.growthChoriMandaliBranch.id },
    );
    assertStatus(res, 400, "reparent under sub-branch rejected");
  });

  test("B2-06: PATCH /api/v1/branches/:branchId rejects demoting a branch that already has child छोरी मण्डली (400)", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthMainBranch.id}`,
      { parentBranchId: srv.fixtures.growthSecondaryBranch.id },
    );
    assertStatus(res, 400, "branch with children cannot become sub-branch");
  });

  test("B2-07: PATCH /api/v1/branches/:branchId rejects setting isMainBranch: true on an existing छोरी मण्डली (400)", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { isMainBranch: true },
    );
    assertStatus(res, 400, "existing sub-branch cannot become main without promoting");
  });

  test("B2-08: PATCH /api/v1/branches/:branchId rejects setting parentBranchId and isMainBranch: true together (400)", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      {
        parentBranchId: srv.fixtures.growthMainBranch.id,
        isMainBranch: true,
      },
    );
    assertStatus(res, 400, "simultaneous parentBranchId + isMainBranch rejected");
  });

  test("B2-09: POST /api/v1/branches rejects parentBranchId belonging to a different tenant (404/400)", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Cross-Tenant Parent ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      parentBranchId: srv.fixtures.otherMainBranch.id,
    });
    assertStatus(res, [400, 404], "cross-tenant parentBranchId on POST");
  });

  test("B2-10: PATCH /api/v1/branches/:branchId rejects parentBranchId belonging to a different tenant (404/400)", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { parentBranchId: srv.fixtures.otherMainBranch.id },
    );
    assertStatus(res, [400, 404], "cross-tenant parentBranchId on PATCH");
  });

  test("B2-11 (F2): GET /api/v1/branches resolves tenant via x-tenant-slug when x-tenant-id is omitted and returns ordered branches", async () => {
    const slugOnlyClient = srv.churchHeadClient
      .withoutHeaders(["x-tenant-id", "x-tenant-slug"])
      .withHeaders({ "x-tenant-slug": srv.fixtures.tenantGrowth.slug });

    const res = await slugOnlyClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(res, 200, "GET /api/v1/branches via x-tenant-slug");
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.length).toBeGreaterThanOrEqual(3);
    assertBranchHierarchyOrdering(res.data);
    expect(res.data.some((b) => b.id === srv.fixtures.growthMainBranch.id)).toBe(true);
    expect(res.data.some((b) => b.id === srv.fixtures.growthChoriMandaliBranch.id)).toBe(true);
  });

  test("B2-12 (F2): GET /api/v1/branches preserves inactive (isActive: false) branches and accurate parent childrenCount", async () => {
    const created = await srv.churchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: `Dormant Daughter ${srv.fixtures.nonce}`,
      city: "Lalitpur",
      parentBranchId: srv.fixtures.growthMainBranch.id,
    });
    assertStatus(created, 201, "create daughter before deactivation");

    const deactivated = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${created.data.id}`,
      { isActive: false },
    );
    assertStatus(deactivated, 200, "deactivate daughter");
    expect(deactivated.data.isActive).toBe(false);

    const listRes = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(listRes, 200, "GET /api/v1/branches after deactivation");
    const foundInactive = listRes.data.find((b) => b.id === created.data.id);
    expect(foundInactive).toBeDefined();
    expect(foundInactive!.isActive).toBe(false);

    const mainRow = listRes.data.find((b) => b.id === srv.fixtures.growthMainBranch.id);
    expect(mainRow).toBeDefined();
    expect(mainRow!.childrenCount).toBe(2);
  });

  test("B2-13 (F2): GET /api/v1/branches tie-breaks Nepali UTF-8 छोरी मण्डली siblings deterministically (name ASC)", async () => {
    const secondAlpha = await srv.otherPastorClient.post<BranchRecord>("/api/v1/branches", {
      name: `भक्तपुर छोरी मण्डली ${srv.fixtures.nonce}`,
      city: "Bhaktapur",
      parentBranchId: srv.fixtures.otherMainBranch.id,
    });
    assertStatus(secondAlpha, 201, "create second-alpha Nepali sibling");

    const firstAlpha = await srv.otherPastorClient.post<BranchRecord>("/api/v1/branches", {
      name: `आशिष छोरी मण्डली ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      parentBranchId: srv.fixtures.otherMainBranch.id,
    });
    assertStatus(firstAlpha, 201, "create first-alpha Nepali sibling");

    const listRes = await srv.otherPastorClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(listRes, 200, "GET /api/v1/branches for Nepali siblings");
    assertBranchHierarchyOrdering(listRes.data);

    const mainIdx = listRes.data.findIndex((b) => b.id === srv.fixtures.otherMainBranch.id);
    const aashishIdx = listRes.data.findIndex((b) => b.id === firstAlpha.data.id);
    const bhaktapurIdx = listRes.data.findIndex((b) => b.id === secondAlpha.data.id);
    expect(mainIdx).toBe(0);
    expect(listRes.data[mainIdx]!.childrenCount).toBe(2);
    expect(aashishIdx).toBeGreaterThan(mainIdx);
    expect(bhaktapurIdx).toBeGreaterThan(aashishIdx);
  });

  test("B2-14 (F2): GET /api/v1/branches for single-branch STARTER tenant returns [starterMainBranch] with childrenCount 0", async () => {
    const res = await srv.starterChurchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(res, 200, "GET /api/v1/branches for STARTER tenant");
    expect(res.data.length).toBe(1);
    expect(res.data[0]!.id).toBe(srv.fixtures.starterMainBranch.id);
    expect(res.data[0]!.isMainBranch).toBe(true);
    expect(res.data[0]!.parentBranchId).toBeNull();
    expect(res.data[0]!.childrenCount).toBe(0);
  });

  test("B2-15 (F2): GET /api/v1/branches allows read-only listing for BRANCH_HEAD/TREASURER/MEMBER, returns 404 for unknown tenant, and POST unauthenticated returns 401", async () => {
    for (const [label, client] of [
      ["BRANCH_HEAD", srv.branchHeadClient],
      ["TREASURER", srv.treasurerClient],
      ["MEMBER", srv.memberClient],
    ] as const) {
      const res = await client.get<BranchRecord[]>("/api/v1/branches");
      assertStatus(res, 200, `${label} read-only GET /api/v1/branches`);
      expect(res.data.some((b) => b.id === srv.fixtures.growthMainBranch.id)).toBe(true);
    }

    const unknownTenantRes = await srv.client
      .withTenant(`unknown-tenant-${srv.fixtures.nonce}`)
      .get("/api/v1/branches");
    assertStatus(unknownTenantRes, 404, "unknown tenant GET /api/v1/branches");

    const unauthPostRes = await srv.client
      .withTenant(srv.fixtures.tenantGrowth.id)
      .post("/api/v1/branches", {
        name: `Unauth ${srv.fixtures.nonce}`,
        city: "Kathmandu",
      });
    assertStatus(unauthPostRes, 401, "unauthenticated POST /api/v1/branches");
  });
});
