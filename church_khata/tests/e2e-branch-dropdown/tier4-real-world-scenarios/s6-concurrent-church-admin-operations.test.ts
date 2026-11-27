import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertBranchHierarchyOrdering,
  importRepoModule,
  startBranchTestServer,
  withProductionFetch,
  type BranchRecord,
  type BranchTestServer,
  type TenantDetailRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 4 — Scenario 6: Coordinated Church Head & Super Admin Operations & Hierarchy Guardrails", () => {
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

  test("S6: Super Admin and Church Head operate across admin & church apps while preserving 1-level hierarchy invariants", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);

    // 1. Church Head creates a new top-level hub
    const newHub: BranchRecord = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () =>
        apiClient.branches.createBranch({
          name: `Chitwan Regional Hub ${srv.fixtures.nonce}`,
          city: "Bharatpur",
        }),
    );

    // 2. Super Admin attaches existing छोरी मण्डली under the new hub
    const reparented: BranchRecord = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () =>
        adminApiClient.tenants.updateTenantBranch(
          srv.fixtures.tenantGrowth.id,
          srv.fixtures.growthChoriMandaliBranch.id,
          { parentBranchId: newHub.id },
        ),
    );
    expect(reparented.parentBranchId).toBe(newHub.id);

    // 3. Guardrail: Church Head cannot demote newHub while it now owns a छोरी मण्डली
    let demoteErr: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.churchHeadCookie,
          tenantId: srv.fixtures.tenantGrowth.id,
        },
        async () =>
          apiClient.branches.updateBranch(newHub.id, {
            parentBranchId: srv.fixtures.growthMainBranch.id,
          }),
      );
    } catch (err: any) {
      demoteErr = err;
    }
    expect(demoteErr).not.toBeNull();
    expect(demoteErr!.message).toMatch(/sub-branch|already has|400/i);

    // 4. Both apps converge on identical branch hierarchy and count
    const churchBranches: BranchRecord[] = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => apiClient.branches.getBranches(),
    );
    assertBranchHierarchyOrdering(churchBranches);

    const adminDetail: TenantDetailRecord = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () => adminApiClient.tenants.getTenant(srv.fixtures.tenantGrowth.id),
    );

    expect(adminDetail.branches.length).toBe(churchBranches.length);
    const adminHub = adminDetail.branches.find((b) => b.id === newHub.id);
    expect(adminHub?.childrenCount).toBe(1);
  });
});
