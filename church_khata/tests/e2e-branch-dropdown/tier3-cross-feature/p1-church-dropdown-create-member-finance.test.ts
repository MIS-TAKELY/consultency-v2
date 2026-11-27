import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertStatus,
  importRepoModule,
  renderChurchComponentToHtml,
  startBranchTestServer,
  withProductionFetch,
  type BranchRecord,
  type BranchTestServer,
  type FinanceVoucherRecord,
  type MemberRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 3 — P1: Church Dropdown Create → Member → Finance Pairwise Flows", () => {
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

  test("P1-01 (F2+F5+F7): Create छोरी मण्डली via apiClient -> appears ordered in GET /api/v1/branches with updated parent childrenCount", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);

    const created = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () =>
        apiClient.branches.createBranch({
          name: `Kirtipur छोरी मण्डली ${srv.fixtures.nonce}`,
          city: "Kirtipur",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        }),
    );

    const listed = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => apiClient.branches.getBranches(),
    );

    const parent = listed.find((b: BranchRecord) => b.id === srv.fixtures.growthMainBranch.id);
    const child = listed.find((b: BranchRecord) => b.id === created.id);
    expect(child).toBeDefined();
    expect(child.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    expect(child.parentBranchName).toBe(srv.fixtures.growthMainBranch.name);
    expect(parent.childrenCount).toBeGreaterThanOrEqual(2);
  });

  test("P1-02 (F5+F7+F4): Auto-select created branch UUID -> sync x-branch-id -> Finance offering recorded & scoped", async () => {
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
      async () => {
        const created = await apiMod.apiClient.branches.createBranch({
          name: `Banepa Fellowship ${srv.fixtures.nonce}`,
          city: "Banepa",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        });

        setter(created.id);

        const offeringRes = await srv.churchHeadClient
          .withBranch(created.id)
          .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
            fundId: srv.fixtures.growthFund.id,
            amount: 8800,
            description: `Banepa inauguration offering ${srv.fixtures.nonce}`,
          });
        assertStatus(offeringRes, 201);

        const vouchers = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
          "/api/v1/finance/vouchers",
          { query: { branchId: created.id } },
        );
        assertStatus(vouchers, 200);
        expect(vouchers.data.some((v) => v.id === offeringRes.data.id)).toBe(true);
      },
    );
  });

  test("P1-03 (F5+F8+F4): Register member under छोरी मण्डली and confirm branch segregation vs sibling branch", async () => {
    const mRes = await srv.churchHeadClient.post<MemberRecord>("/api/v1/members", {
      fullName: `Sita Tamang ${srv.fixtures.nonce}`,
      phone: "+977-9841223344",
      branchId: srv.fixtures.growthChoriMandaliBranch.id,
    });
    assertStatus(mRes, 201);
    expect(mRes.data.branchId).toBe(srv.fixtures.growthChoriMandaliBranch.id);

    const cmMembers = await srv.churchHeadClient.get<MemberRecord[]>("/api/v1/members", {
      query: { branchId: srv.fixtures.growthChoriMandaliBranch.id },
    });
    assertStatus(cmMembers, 200);
    expect(cmMembers.data.some((m) => m.id === mRes.data.id)).toBe(true);

    const secMembers = await srv.churchHeadClient.get<MemberRecord[]>("/api/v1/members", {
      query: { branchId: srv.fixtures.growthSecondaryBranch.id },
    });
    assertStatus(secMembers, 200);
    expect(secMembers.data.some((m) => m.id === mRes.data.id)).toBe(false);
  });

  test("P1-04 (F6+F8): Live branches passed via BranchProvider appear consistently in BranchSwitcher & AddMemberDialog", async () => {
    const customBranch = {
      ...srv.fixtures.growthChoriMandaliBranch,
      id: crypto.randomUUID(),
      name: `Hetauda छोरी मण्डली ${srv.fixtures.nonce}`,
      city: "Hetauda",
    };

    const switcherHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: customBranch.id,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: customBranch.id,
          initialBranches: [srv.fixtures.growthMainBranch, customBranch],
        },
      },
    );
    expect(switcherHtml).toContain(customBranch.name);

    const dialogHtml = await renderChurchComponentToHtml(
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
          initialBranchId: customBranch.id,
          initialBranches: [srv.fixtures.growthMainBranch, customBranch],
        },
      },
    );
    expect(dialogHtml).toContain(customBranch.name);
  });
});
