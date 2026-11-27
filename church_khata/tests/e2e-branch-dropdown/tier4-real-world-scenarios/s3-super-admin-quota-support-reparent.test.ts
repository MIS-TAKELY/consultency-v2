import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertStatus,
  importRepoModule,
  startBranchTestServer,
  withProductionFetch,
  type BranchRecord,
  type BranchTestServer,
  type TenantDetailRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 4 — Scenario 3: Super Admin Quota Upgrade, Planting & Re-parenting Reflected Live in Church App", () => {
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

  test("S3: Starter church hits quota -> Super Admin upgrades plan, plants & re-parents branches -> Church Head sees live hierarchy", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);

    // 1. Starter church head hits STARTER limit (maxBranches=1)
    let quotaErr: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.starterChurchHeadCookie,
          tenantId: srv.fixtures.tenantStarter.id,
        },
        async () =>
          apiClient.branches.createBranch({
            name: `Starter Second Branch ${srv.fixtures.nonce}`,
            city: "Lalitpur",
          }),
      );
    } catch (err: any) {
      quotaErr = err;
    }
    expect(quotaErr).not.toBeNull();
    expect(quotaErr!.message).toMatch(/Branch limit|STARTER/i);

    // 2. Super Admin upgrades plan to GROWTH and creates a top-level hub + a छोरी मण्डली
    const upgradeRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantStarter.id}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(upgradeRes, 200);

    const { hub, daughter } = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () => {
        const hubBranch = await adminApiClient.tenants.createTenantBranch(
          srv.fixtures.tenantStarter.id,
          {
            name: `Patan Hub ${srv.fixtures.nonce}`,
            city: "Lalitpur",
          },
        );
        const daughterBranch = await adminApiClient.tenants.createTenantBranch(
          srv.fixtures.tenantStarter.id,
          {
            name: `Godawari छोरी मण्डली ${srv.fixtures.nonce}`,
            city: "Lalitpur",
            parentBranchId: srv.fixtures.starterMainBranch.id,
          },
        );
        // Re-parent Godawari from Main Sanctuary to Patan Hub
        await adminApiClient.tenants.updateTenantBranch(
          srv.fixtures.tenantStarter.id,
          daughterBranch.id,
          { parentBranchId: hubBranch.id },
        );
        return { hub: hubBranch, daughter: daughterBranch };
      },
    );

    // 3. Church Head refreshes branches via apiClient and sees live updated hierarchy
    const churchBranches: BranchRecord[] = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.starterChurchHeadCookie,
        tenantId: srv.fixtures.tenantStarter.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    const liveDaughter = churchBranches.find((b) => b.id === daughter.id);
    const liveHub = churchBranches.find((b) => b.id === hub.id);
    expect(liveDaughter?.parentBranchId).toBe(hub.id);
    expect(liveDaughter?.parentBranchName).toBe(hub.name);
    expect(liveHub?.childrenCount).toBe(1);

    // 4. Verify Admin detail reflects audit trail
    const adminDetail: TenantDetailRecord = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () => adminApiClient.tenants.getTenant(srv.fixtures.tenantStarter.id),
    );
    expect(adminDetail.branchesCount).toBe(3);
    expect(
      adminDetail.recentAuditLogs.some((l) => l.action === "TENANT_BRANCH_UPDATED"),
    ).toBe(true);
  });
});
