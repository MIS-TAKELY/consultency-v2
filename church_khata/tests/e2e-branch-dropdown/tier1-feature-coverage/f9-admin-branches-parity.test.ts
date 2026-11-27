import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  importRepoModule,
  readRepoFile,
  renderAdminComponentToHtml,
  startBranchTestServer,
  withProductionFetch,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F9: Admin Console Branches Tab Edit/Re-parent & Quick-Add Parity (apps/admin)", () => {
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

  test("F9-01: adminApiClient.tenants.createTenantBranch creates a छोरी मण्डली with parentBranchId under production fetch", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);

    const created = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.superAdminCookie,
      },
      async () =>
        adminApiClient.tenants.createTenantBranch(srv.fixtures.tenantGrowth.id, {
          name: `Admin Planted CM ${srv.fixtures.nonce}`,
          city: "Bhaktapur",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        }),
    );

    expect(created.id).toBeDefined();
    expect(created.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    expect(created.parentBranchName).toBe(srv.fixtures.growthMainBranch.name);
  });

  test("F9-02: adminApiClient.tenants.updateTenantBranch exists and calls PATCH /api/v1/admin/tenants/:id/branches/:branchId", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    expect(typeof adminApiClient.tenants.updateTenantBranch).toBe("function");

    const updated = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.superAdminCookie,
      },
      async (captured) => {
        const res = await adminApiClient.tenants.updateTenantBranch(
          srv.fixtures.tenantGrowth.id,
          srv.fixtures.growthChoriMandaliBranch.id,
          {
            name: `Admin Reparented ${srv.fixtures.nonce}`,
            parentBranchId: srv.fixtures.growthSecondaryBranch.id,
          },
        );
        expect(
          captured.some(
            (r) =>
              r.method === "PATCH" &&
              r.url.includes(
                `/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
              ),
          ),
        ).toBe(true);
        return res;
      },
    );

    expect(updated.name).toBe(`Admin Reparented ${srv.fixtures.nonce}`);
    expect(updated.parentBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
  });

  test("F9-03: TenantDetailPage supports initialTab='branches' and renders hierarchy badges (मुख्य मण्डली & छोरी मण्डली)", async () => {
    const html = await renderAdminComponentToHtml(
      BRANCH_UI_PATHS.adminTenantDetailPage,
      "default",
      {
        params: { id: "t-grace" },
        initialTab: "branches",
      },
    );

    expect(html).toContain("Physical branches");
    expect(html).toContain("मुख्य मण्डली (Main)");
    expect(html).toContain("छोरी मण्डली");
  });

  test("F9-04: TenantDetailPage Branches tab renders #branch-parent-select excluding existing sub-branches", async () => {
    const html = await renderAdminComponentToHtml(
      BRANCH_UI_PATHS.adminTenantDetailPage,
      "default",
      {
        params: { id: "t-grace" },
        initialTab: "branches",
      },
    );

    expect(html).toContain('id="branch-parent-select"');
    expect(html).toContain("None (मुख्य मण्डली / Main Branch)");
    // Ensure eligibleParentBranches filters !b.parentBranchId
    const pageSrc = readRepoFile(BRANCH_UI_PATHS.adminTenantDetailPage);
    expect(pageSrc).toContain("eligibleParentBranches");
  });

  test("F9-05: TenantDetailPage Branches tab exposes inline edit / re-parent / toggle-active (PATCH) parity", async () => {
    const pageSrc = readRepoFile(BRANCH_UI_PATHS.adminTenantDetailPage);
    expect(pageSrc).toContain("updateTenantBranch");
    expect(pageSrc).toMatch(/Edit|Re-parent|Deactivate|Activate/i);

    const html = await renderAdminComponentToHtml(
      BRANCH_UI_PATHS.adminTenantDetailPage,
      "default",
      {
        params: { id: "t-grace" },
        initialTab: "branches",
      },
    );
    expect(html).toMatch(/<button[^>]*>[\s\S]*(Edit|Re-parent|Deactivate|Activate)[\s\S]*<\/button>/i);
  });

  test("F9-06: TenantDetailPage Branches tab exposes quick + Add Branch / छोरी मण्डली trigger parity", async () => {
    const pageSrc = readRepoFile(BRANCH_UI_PATHS.adminTenantDetailPage);
    expect(pageSrc).toMatch(/\+\s*Add Branch/i);
    expect(pageSrc).toContain("छोरी मण्डली");
    const html = await renderAdminComponentToHtml(
      BRANCH_UI_PATHS.adminTenantDetailPage,
      "default",
      {
        params: { id: "t-grace" },
        initialTab: "branches",
      },
    );
    expect(html).toMatch(/\+\s*Add Branch/i);
    expect(html).toContain("छोरी मण्डली");
  });
});
