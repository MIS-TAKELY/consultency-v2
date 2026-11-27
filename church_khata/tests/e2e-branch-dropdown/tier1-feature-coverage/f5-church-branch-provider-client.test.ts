import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  getChurchReactCreateElement,
  getChurchRenderToString,
  importRepoModule,
  startBranchTestServer,
  withProductionFetch,
  type BranchContextContractValue,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F5: Live BranchProvider & apiClient Sync (apps/church)", () => {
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

  test("F5-01: apiClient.branches.getBranches fetches live GET /api/v1/branches under production fetch", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const list = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    expect(Array.isArray(list)).toBe(true);
    expect(list.some((b: any) => b.id === srv.fixtures.growthMainBranch.id)).toBe(true);
    const child = list.find((b: any) => b.id === srv.fixtures.growthChoriMandaliBranch.id);
    expect(child).toBeDefined();
    expect(child.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    expect(child.parentBranchName).toBe(srv.fixtures.growthMainBranch.name);
    expect(typeof child.childrenCount).toBe("number");
  });

  test("F5-02: apiClient.branches.createBranch persists a छोरी मण्डली via POST /api/v1/branches", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const created = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () =>
        apiClient.branches.createBranch({
          name: `Client Created CM ${srv.fixtures.nonce}`,
          city: "Bhaktapur",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        }),
    );

    expect(created.id).toBeDefined();
    expect(created.name).toBe(`Client Created CM ${srv.fixtures.nonce}`);
    expect(created.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
  });

  test("F5-03: apiClient.branches.updateBranch exists and calls PATCH /api/v1/branches/:branchId", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    expect(typeof apiClient.branches.updateBranch).toBe("function");

    const updated = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async (captured) => {
        const res = await apiClient.branches.updateBranch(
          srv.fixtures.growthChoriMandaliBranch.id,
          { city: "Patan Durbar" },
        );
        expect(
          captured.some(
            (r) =>
              r.method === "PATCH" &&
              r.url.includes(`/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`),
          ),
        ).toBe(true);
        return res;
      },
    );

    expect(updated.city).toBe("Patan Durbar");
  });

  test("F5-04: apiClient syncs active x-branch-id header on outgoing apiFetch calls when active branch is changed", async () => {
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
        const req = captured.find((r) => r.url.includes("/finance/funds"));
        expect(req).toBeDefined();
        expect(req!.headers.get("x-branch-id")).toBe(
          srv.fixtures.growthChoriMandaliBranch.id,
        );
      },
    );
  });

  test("F5-05: BranchProvider context exposes branches, loading/error state, refreshBranches, and capability flags", async () => {
    const ctxMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchBranchContext);
    const createElement = await getChurchReactCreateElement();
    const renderToString = await getChurchRenderToString();

    let capturedCtx: BranchContextContractValue | null = null;
    function Probe() {
      capturedCtx = ctxMod.useBranchContext();
      return createElement("div", { "data-testid": "probe" }, "ok");
    }

    renderToString(
      createElement(
        ctxMod.BranchProvider,
        {
          initialRole: "CHURCH_HEAD",
          initialBranchId: "ALL",
          initialBranches: [srv.fixtures.growthMainBranch],
        },
        createElement(Probe),
      ),
    );

    expect(capturedCtx).not.toBeNull();
    expect(Array.isArray(capturedCtx!.branches)).toBe(true);
    expect(capturedCtx!.branches!.length).toBe(1);
    expect(capturedCtx!.branches![0]!.id).toBe(srv.fixtures.growthMainBranch.id);
    expect(typeof capturedCtx!.isLoadingBranches).toBe("boolean");
    expect("branchesError" in capturedCtx!).toBe(true);
    expect(typeof capturedCtx!.refreshBranches).toBe("function");
    expect(capturedCtx!.isLockedToBranch).toBe(false);
    expect(capturedCtx!.userRole).toBe("CHURCH_HEAD");
    expect(capturedCtx!.canSwitchBranches).toBe(true);
    expect(capturedCtx!.canManageBranches).toBe(true);
  });

  test("F5-06: BranchProvider strictly locks BRANCH_HEAD and TREASURER (canSwitchBranches=false, canManageBranches=false)", async () => {
    const ctxMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchBranchContext);
    const createElement = await getChurchReactCreateElement();
    const renderToString = await getChurchRenderToString();

    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
      let capturedCtx: BranchContextContractValue | null = null;
      function Probe() {
        capturedCtx = ctxMod.useBranchContext();
        return createElement("span", null, role);
      }

      renderToString(
        createElement(
          ctxMod.BranchProvider,
          {
            initialRole: role,
            initialBranchId: srv.fixtures.growthMainBranch.id,
            assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
          },
          createElement(Probe),
        ),
      );

      expect(capturedCtx!.isLocked).toBe(true);
      expect(capturedCtx!.isLockedToBranch).toBe(true);
      expect(capturedCtx!.activeBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
      expect(capturedCtx!.canSwitchBranches).toBe(false);
      expect(capturedCtx!.canManageBranches).toBe(false);
    }
  });
});
