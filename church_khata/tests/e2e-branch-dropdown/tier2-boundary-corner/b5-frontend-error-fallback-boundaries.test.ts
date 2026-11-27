/**
 * Tier 2 — B5: Frontend Error Propagation & Component Boundary Guards (26 tests)
 * - F5 (6 tests): B5-01, B5-02, B5-03, B5-04, B5-14, B5-15
 * - F6 (5 tests): B5-09, B5-10, B5-11, B5-12, B5-13
 * - F7 (5 tests): B5-08, B5-16, B5-17, B5-18, B5-19
 * - F8 (5 tests): B5-07, B5-20, B5-21, B5-22, B5-23
 * - F9 (5 tests): B5-05, B5-06, B5-24, B5-25, B5-26
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  getChurchReactCreateElement,
  getChurchRenderToString,
  importRepoModule,
  renderAdminComponentToHtml,
  renderChurchComponentToHtml,
  startBranchTestServer,
  withProductionFetch,
  type BranchContextContractValue,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 2 — B5: Frontend Error Propagation & Component Boundary Guards", () => {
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

  test("B5-01: apiClient.branches.createBranch under production fetch throws clean 403 message for BRANCH_HEAD", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.branchHeadCookie,
          tenantId: srv.fixtures.tenantGrowth.id,
        },
        async () =>
          apiClient.branches.createBranch({
            name: "Blocked Branch",
            city: "Pokhara",
          }),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/Head Church leadership|CHURCH_HEAD/i);
  });

  test("B5-02: apiClient.branches.createBranch under production fetch surfaces 409 duplicate code message", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.churchHeadCookie,
          tenantId: srv.fixtures.tenantGrowth.id,
        },
        async () =>
          apiClient.branches.createBranch({
            name: "Duplicate Code",
            code: srv.fixtures.growthMainBranch.code,
            city: "Kathmandu",
          }),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/already exists/i);
  });

  test("B5-03: apiClient.branches.updateBranch under production fetch throws 400 on 3rd-level hierarchy violation", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    expect(typeof apiClient.branches.updateBranch).toBe("function");

    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.churchHeadCookie,
          tenantId: srv.fixtures.tenantGrowth.id,
        },
        async () =>
          apiClient.branches.updateBranch(srv.fixtures.growthSecondaryBranch.id, {
            parentBranchId: srv.fixtures.growthChoriMandaliBranch.id,
          }),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/sub-branch|hierarchy|1 level|400/i);
  });

  test("B5-04: apiClient.branches.getBranches does NOT return static mockBranches when connected to empty/real tenant", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const branches = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.starterChurchHeadCookie,
        tenantId: srv.fixtures.tenantStarter.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    expect(branches.length).toBe(1);
    expect(branches[0].id).toBe(srv.fixtures.starterMainBranch.id);
    expect(branches.some((b: any) => b.id === "br-ktm-central")).toBe(false);
  });

  test("B5-05: adminApiClient.tenants.createTenantBranch propagates 400 quota exceeded error under production fetch", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.createTenantBranch(srv.fixtures.tenantStarter.id, {
            name: "Quota Exceeded",
            city: "Kathmandu",
          }),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/limit|STARTER|quota|400/i);
  });

  test("B5-06: adminApiClient.tenants.updateTenantBranch propagates 409 conflict error under production fetch", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    expect(typeof adminApiClient.tenants.updateTenantBranch).toBe("function");

    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.updateTenantBranch(
            srv.fixtures.tenantGrowth.id,
            srv.fixtures.growthSecondaryBranch.id,
            { code: srv.fixtures.growthMainBranch.code },
          ),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/already exists|409|code/i);
  });

  test("B5-07: AddMemberDialog locks Branch Congregation select for TREASURER (not only BRANCH_HEAD)", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addMemberDialog,
      "AddMemberDialog",
      {
        isOpen: true,
        onClose: () => {},
        initialTab: "sacraments",
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "TREASURER",
          assignedBranchId: srv.fixtures.growthChoriMandaliBranch.id,
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain("Assigned Branch");
    expect(html).toMatch(/<select[^>]*disabled/);
  });

  test("B5-08: AddBranchModal excludes existing छोरी मण्डली and inactive branches from parent dropdown options", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const inactiveTopLevel = {
      ...srv.fixtures.growthSecondaryBranch,
      id: crypto.randomUUID(),
      name: "Dormant Top-Level Branch",
      isActive: false,
      parentBranchId: null,
    };

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      { isOpen: true, onClose: () => {} },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthChoriMandaliBranch,
            inactiveTopLevel,
          ],
        },
      },
    );

    expect(html).toContain(srv.fixtures.growthMainBranch.name);
    expect(html).not.toContain(srv.fixtures.growthChoriMandaliBranch.name);
    expect(html).not.toContain("Dormant Top-Level Branch");
  });

  test("B5-09 (F6): BranchSwitcher with defaultOpen=true stays locked for both BRANCH_HEAD and TREASURER", async () => {
    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
      const html = await renderChurchComponentToHtml(
        BRANCH_UI_PATHS.branchSwitcher,
        "BranchSwitcher",
        {
          currentRole: role,
          selectedBranchId: srv.fixtures.growthSecondaryBranch.id,
          defaultOpen: true,
        },
        {
          relativePath: BRANCH_UI_PATHS.churchBranchContext,
          exportName: "BranchProvider",
          props: {
            initialRole: role,
            assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
            initialBranches: [
              srv.fixtures.growthMainBranch,
              srv.fixtures.growthSecondaryBranch,
            ],
          },
        },
      );

      expect(html).toContain('aria-label="Assigned branch locked"');
      expect(html).toContain("Assigned Branch");
      expect(html).toContain(srv.fixtures.growthSecondaryBranch.name);
      expect(html).not.toContain('aria-label="Switch branch or oversight scope"');
      expect(html).not.toContain("All Branches");
      expect(html).not.toContain("Add Branch");
    }
  });

  test("B5-10 (F6): BranchSwitcher with empty initialBranches and defaultOpen=true renders cleanly without mock fallback", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: "ALL",
        defaultOpen: true,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [],
        },
      },
    );

    expect(html).toContain("All Branches");
    expect(html).toContain("Add Branch");
    expect(html).not.toContain("Kathmandu Central Hall");
    expect(html).not.toContain("Lalitpur Grace Fellowship");
  });

  test("B5-11 (F6): BranchSwitcher renders multiple छोरी मण्डली under parent plus orphan छोरी मण्डली without dropping orphans", async () => {
    const cm1 = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Alpha छोरी मण्डली ${srv.fixtures.nonce}`,
      parentBranchId: srv.fixtures.growthMainBranch.id,
    };
    const cm2 = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Beta छोरी मण्डली ${srv.fixtures.nonce}`,
      parentBranchId: srv.fixtures.growthMainBranch.id,
    };
    const orphanCm = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Orphan छोरी मण्डली ${srv.fixtures.nonce}`,
      parentBranchId: crypto.randomUUID(),
    };

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: "ALL",
        defaultOpen: true,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [
            srv.fixtures.growthMainBranch,
            cm1,
            cm2,
            orphanCm,
          ],
        },
      },
    );

    expect(html).toContain("↳");
    expect(html).toContain(srv.fixtures.growthMainBranch.name);
    expect(html).toContain(cm1.name);
    expect(html).toContain(cm2.name);
    expect(html).toContain(orphanCm.name);
  });

  test("B5-12 (F6): ChurchDashboardShell on dedicated branch domain locks topbar even for CHURCH_HEAD", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchDashboardShell,
      "ChurchDashboardShell",
      {
        tenantSlug: "lalitpur",
        initialRole: "CHURCH_HEAD",
      },
    );

    expect(html).toContain("Dedicated Branch Portal");
    expect(html).toContain('data-testid="active-branch-name"');
    expect(html).not.toContain('aria-label="Select active branch"');
    expect(html).not.toContain("+ Add");
  });

  test("B5-13 (F6): BranchSwitcher with unknown/stale selectedBranchId falls back gracefully to main branch", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: "stale-nonexistent-branch-id",
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "stale-nonexistent-branch-id",
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthSecondaryBranch,
          ],
        },
      },
    );

    expect(html).toContain(srv.fixtures.growthMainBranch.name);
    expect(html).not.toContain("undefined");
  });

  test("B5-14 (F5): BranchProvider enforces assignedBranchId lock for BRANCH_HEAD and TREASURER and guards setActiveBranchId", async () => {
    const ctxMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchBranchContext);
    const createElement = await getChurchReactCreateElement();
    const renderToString = await getChurchRenderToString();

    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
      let capturedCtx: BranchContextContractValue | null = null;
      function Probe() {
        capturedCtx = ctxMod.useBranchContext();
        return createElement("span", null, capturedCtx!.activeBranchId);
      }

      renderToString(
        createElement(
          ctxMod.BranchProvider,
          {
            initialRole: role,
            initialBranchId: "ALL",
            assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
          },
          createElement(Probe),
        ),
      );

      expect(capturedCtx).not.toBeNull();
      expect(capturedCtx!.activeBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
      expect(capturedCtx!.canSwitchBranches).toBe(false);
      expect(capturedCtx!.isLockedToBranch).toBe(true);
      capturedCtx!.setActiveBranchId(srv.fixtures.growthMainBranch.id);
      expect(capturedCtx!.activeBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
    }
  });

  test("B5-15 (F5): apiClient branch setter clears prior branch UUID from outgoing x-branch-id when reset to ALL or empty", async () => {
    const apiMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const setter =
      apiMod.setApiActiveBranchId ||
      apiMod.apiClient?.setActiveBranchId ||
      apiMod.branchesApi?.setActiveBranchId;
    expect(typeof setter).toBe("function");

    await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async (captured) => {
        setter(srv.fixtures.growthChoriMandaliBranch.id);
        await apiMod.apiClient.finance.getFunds();
        expect(captured[0]!.headers.get("x-branch-id")).toBe(
          srv.fixtures.growthChoriMandaliBranch.id,
        );

        setter("ALL");
        await apiMod.apiClient.finance.getFunds();
        const afterAll = captured[1]!.headers.get("x-branch-id");
        expect(afterAll).not.toBe(srv.fixtures.growthChoriMandaliBranch.id);
        expect(["ALL", "default-branch"]).toContain(afterAll || "default-branch");

        setter("");
        await apiMod.apiClient.finance.getFunds();
        const afterEmpty = captured[2]!.headers.get("x-branch-id");
        expect(afterEmpty).not.toBe(srv.fixtures.growthChoriMandaliBranch.id);
      },
    );
  });

  test("B5-16 (F7): AddBranchModal with empty initialBranches renders Top-level / मुख्य मण्डली and <form without crashing", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      { isOpen: true, onClose: () => {} },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [],
        },
      },
    );

    expect(html).toContain("<form");
    expect(html).toContain("Top-level");
    expect(html).toContain("मुख्य मण्डली");
  });

  test("B5-17 (F7): AddBranchModal enforces required HTML attributes on Name * and City * inputs", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      { isOpen: true, onClose: () => {} },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
        },
      },
    );

    const requiredInputs = html.match(/<input[^>]*\brequired\b[^>]*>/gi) || [];
    expect(requiredInputs.length).toBeGreaterThanOrEqual(2);
  });

  test("B5-18 (F7): AddBranchModal includes multiple active top-level branches and excludes multiple छोरी मण्डली", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const secondChild = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Second Daughter ${srv.fixtures.nonce}`,
      parentBranchId: srv.fixtures.growthSecondaryBranch.id,
    };

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      { isOpen: true, onClose: () => {} },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthSecondaryBranch,
            srv.fixtures.growthChoriMandaliBranch,
            secondChild,
          ],
        },
      },
    );

    expect(html).toContain(srv.fixtures.growthMainBranch.name);
    expect(html).toContain(srv.fixtures.growthSecondaryBranch.name);
    expect(html).not.toContain(srv.fixtures.growthChoriMandaliBranch.name);
    expect(html).not.toContain(secondChild.name);
  });

  test("B5-19 (F7): AddBranchModal preserves long Nepali UTF-8 parent branch names while excluding UTF-8 sub-branches", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const nepaliParent = {
      ...srv.fixtures.growthMainBranch,
      id: crypto.randomUUID(),
      name: `काठमाडौँ केन्द्रीय मुख्य मण्डली सञ्जाल ${srv.fixtures.nonce}`,
      parentBranchId: null,
    };
    const nepaliChild = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `सूर्यविनायक आशिष छोरी मण्डली ${srv.fixtures.nonce}`,
      parentBranchId: nepaliParent.id,
    };

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      { isOpen: true, onClose: () => {} },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [nepaliParent, nepaliChild],
        },
      },
    );

    expect(html).toContain(nepaliParent.name);
    expect(html).not.toContain(nepaliChild.name);
  });

  test("B5-20 (F8): AddMemberDialog with empty initialBranches renders cleanly without static mock fallback options", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addMemberDialog,
      "AddMemberDialog",
      {
        isOpen: true,
        onClose: () => {},
        initialTab: "sacraments",
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [],
        },
      },
    );

    expect(html).not.toContain('value="br-ktm-central"');
    expect(html).not.toContain('value="br-lalitpur"');
    expect(html).not.toContain("Kathmandu Central Hall");
  });

  test("B5-21 (F8): ChurchSidebar resolves custom Nepali UTF-8 छोरी मण्डली branch name for BRANCH_HEAD without mockBranches", async () => {
    const customDaughter = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `पाटन छोरी मण्डली ${srv.fixtures.nonce}`,
    };

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSidebar,
      "ChurchSidebar",
      {
        currentRole: "BRANCH_HEAD",
        selectedBranchId: customDaughter.id,
        tenantName: "Grace Community",
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "BRANCH_HEAD",
          assignedBranchId: customDaughter.id,
          initialBranches: [srv.fixtures.growthMainBranch, customDaughter],
        },
      },
    );

    expect(html).toContain(customDaughter.name);
    expect(html).toContain("Assigned Branch");
    expect(html).not.toContain("Kathmandu Central Hall");
    expect(html).not.toContain("Lalitpur Grace Fellowship");
  });

  test("B5-22 (F8): ChurchSettingsPage BRANCHES tab handles empty initialBranches and excludes छोरी मण्डली from parent <select>", async () => {
    const emptyHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSettingsPage,
      "default",
      { initialTab: "BRANCHES" },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [],
        },
      },
    );

    expect(emptyHtml).toContain("मण्डली व्यवस्थापन");
    expect(emptyHtml).not.toContain("Kathmandu Central Hall");
    expect(emptyHtml).not.toContain("Lalitpur Grace Fellowship");

    const populatedHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSettingsPage,
      "default",
      { initialTab: "BRANCHES" },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(populatedHtml).toContain(`value="${srv.fixtures.growthMainBranch.id}"`);
    expect(populatedHtml).not.toContain(`value="${srv.fixtures.growthChoriMandaliBranch.id}"`);
  });

  test("B5-23 (F8): FinanceRouteGuard resolves live branch name from BranchProvider instead of Local Branch / mockBranches", async () => {
    const createElement = await getChurchReactCreateElement();
    const renderToString = await getChurchRenderToString();
    const ctxMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchBranchContext);
    const guardMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchFinanceRouteGuard);

    const dynamicDaughter = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Dynamic Quarry छोरी मण्डली ${srv.fixtures.nonce}`,
    };

    const html = renderToString(
      createElement(
        ctxMod.BranchProvider,
        {
          initialRole: "CHURCH_HEAD",
          initialBranchId: dynamicDaughter.id,
          initialBranches: [srv.fixtures.growthMainBranch, dynamicDaughter],
        },
        createElement(
          guardMod.FinanceRouteGuard,
          { userRole: "CHURCH_HEAD", branchId: dynamicDaughter.id },
          createElement("div", null, "Protected Finance Content"),
        ),
      ),
    );

    expect(html).toContain(dynamicDaughter.name);
    expect(html).not.toContain("Local Branch");
  });

  test("B5-24 (F9): adminApiClient.tenants.updateTenantBranch propagates 400 on 3rd-level hierarchy violation under production fetch", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    expect(typeof adminApiClient.tenants.updateTenantBranch).toBe("function");

    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.updateTenantBranch(
            srv.fixtures.tenantGrowth.id,
            srv.fixtures.growthSecondaryBranch.id,
            { parentBranchId: srv.fixtures.growthChoriMandaliBranch.id },
          ),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/sub-branch|hierarchy|1 level|400/i);
  });

  test("B5-25 (F9): adminApiClient.tenants.updateTenantBranch propagates 404 for unknown branch UUID and TenantDetailPage handles empty id cleanly", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    expect(typeof adminApiClient.tenants.updateTenantBranch).toBe("function");

    let caughtError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.updateTenantBranch(
            srv.fixtures.tenantGrowth.id,
            crypto.randomUUID(),
            { city: "Birgunj" },
          ),
      );
    } catch (err: any) {
      caughtError = err;
    }

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/not found|404/i);

    const emptyHtml = await renderAdminComponentToHtml(
      BRANCH_UI_PATHS.adminTenantDetailPage,
      "default",
      {
        params: { id: "" },
        initialTab: "branches",
      },
    );
    expect(typeof emptyHtml).toBe("string");
    expect(emptyHtml.length).toBeGreaterThan(0);
  });

  test("B5-26 (F9): adminApiClient.tenants.updateTenantBranch propagates 400 on self-parenting and whitespace-only name under production fetch", async () => {
    const { adminApiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.adminApiClient);
    expect(typeof adminApiClient.tenants.updateTenantBranch).toBe("function");

    let selfParentError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.updateTenantBranch(
            srv.fixtures.tenantGrowth.id,
            srv.fixtures.growthSecondaryBranch.id,
            { parentBranchId: srv.fixtures.growthSecondaryBranch.id },
          ),
      );
    } catch (err: any) {
      selfParentError = err;
    }

    expect(selfParentError).not.toBeNull();
    expect(selfParentError!.message).toMatch(/own parent|400/i);

    let blankNameError: Error | null = null;
    try {
      await withProductionFetch(
        {
          baseUrl: srv.baseUrl,
          cookie: srv.superAdminCookie,
        },
        async () =>
          adminApiClient.tenants.updateTenantBranch(
            srv.fixtures.tenantGrowth.id,
            srv.fixtures.growthSecondaryBranch.id,
            { name: "   " },
          ),
      );
    } catch (err: any) {
      blankNameError = err;
    }

    expect(blankNameError).not.toBeNull();
    expect(blankNameError!.message).toMatch(/cannot be empty|empty|400/i);
  });
});
