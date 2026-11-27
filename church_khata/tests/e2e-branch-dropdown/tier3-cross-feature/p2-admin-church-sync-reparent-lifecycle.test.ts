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

describe("Tier 3 — P2: Admin Console ↔ Church App Sync & Re-parent Lifecycle", () => {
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

  test("P2-01 (F9+F2+F5): Branch created in apps/admin appears immediately in apps/church apiClient.branches.getBranches()", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);

    const created = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () =>
        adminApiClient.tenants.createTenantBranch(srv.fixtures.tenantGrowth.id, {
          name: `Admin Synced CM ${srv.fixtures.nonce}`,
          city: "Damak",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        }),
    );

    const churchList = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    const synced = churchList.find((b: BranchRecord) => b.id === created.id);
    expect(synced).toBeDefined();
    expect(synced.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
  });

  test("P2-02 (F3+F9+F5): Branch re-parented via adminApiClient.tenants.updateTenantBranch reflects live in church GET /api/v1/branches", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);

    await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () =>
        adminApiClient.tenants.updateTenantBranch(
          srv.fixtures.tenantGrowth.id,
          srv.fixtures.growthChoriMandaliBranch.id,
          { parentBranchId: srv.fixtures.growthSecondaryBranch.id },
        ),
    );

    const churchList = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    const moved = churchList.find(
      (b: BranchRecord) => b.id === srv.fixtures.growthChoriMandaliBranch.id,
    );
    expect(moved?.parentBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
    expect(moved?.parentBranchName).toBe(srv.fixtures.growthSecondaryBranch.name);
  });

  test("P2-03 (F3+F5+F9): Branch promoted via church apiClient.branches.updateBranch reflects in admin GET /tenants/:id & audit log", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);

    await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () =>
        apiClient.branches.updateBranch(srv.fixtures.growthChoriMandaliBranch.id, {
          parentBranchId: null,
          name: `Promoted Lalitpur ${srv.fixtures.nonce}`,
        }),
    );

    const detail: TenantDetailRecord = await withProductionFetch(
      { baseUrl: srv.baseUrl, cookie: srv.superAdminCookie },
      async () => adminApiClient.tenants.getTenant(srv.fixtures.tenantGrowth.id),
    );

    const promoted = detail.branches.find(
      (b) => b.id === srv.fixtures.growthChoriMandaliBranch.id,
    );
    expect(promoted?.parentBranchId).toBeNull();
    expect(promoted?.name).toBe(`Promoted Lalitpur ${srv.fixtures.nonce}`);
    expect(detail.recentAuditLogs.some((l) => l.action === "TENANT_BRANCH_UPDATED")).toBe(true);
  });

  test("P2-04 (F9+F1): Super Admin upgrading STARTER -> GROWTH unlocks Church Head छोरी मण्डली creation", async () => {
    const blocked = await srv.starterChurchHeadClient.post("/api/v1/branches", {
      name: "Blocked Pre-Upgrade",
      city: "Kathmandu",
    });
    assertStatus(blocked, 400);

    const upgrade = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantStarter.id}/plan`,
      { plan: "GROWTH" },
    );
    assertStatus(upgrade, 200);

    const unlocked = await srv.starterChurchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: `Post-Upgrade CM ${srv.fixtures.nonce}`,
      city: "Lalitpur",
      parentBranchId: srv.fixtures.starterMainBranch.id,
    });
    assertStatus(unlocked, 201);
    expect(unlocked.data.parentBranchId).toBe(srv.fixtures.starterMainBranch.id);
  });
});
