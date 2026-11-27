import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertBranchHierarchyOrdering,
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

describe("Tier 4 — Scenario 1: Grace Church Planting छोरी मण्डली, Auto-Select, Members & Finance", () => {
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

  test("S1: Church Head plants Bhaktapur छोरी मण्डली via AddBranchModal flow, auto-selects it, onboards members, and records Sunday offering", async () => {
    const apiMod = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const modalExport = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    // 1. Render AddBranchModal for Church Head with live parent choices
    const modalHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      modalExport,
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
          ],
        },
      },
    );
    expect(modalHtml).toContain('role="dialog"');
    expect(modalHtml).toContain(srv.fixtures.growthMainBranch.name);
    expect(modalHtml).not.toContain(srv.fixtures.growthChoriMandaliBranch.name);

    // 2. Submit new छोरी मण्डली via apiClient and sync active branch UUID
    const setter =
      apiMod.setApiActiveBranchId ||
      apiMod.apiClient?.setActiveBranchId ||
      apiMod.branchesApi?.setActiveBranchId;
    expect(typeof setter).toBe("function");

    const { created, list } = await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => {
        const createdBranch = await apiMod.apiClient.branches.createBranch({
          name: `Bhaktapur छोरी मण्डली ${srv.fixtures.nonce}`,
          city: "Bhaktapur",
          address: "Suryabinayak Chowk",
          parentBranchId: srv.fixtures.growthMainBranch.id,
        });
        setter(createdBranch.id);
        const allBranches = await apiMod.apiClient.branches.getBranches();
        return { created: createdBranch, list: allBranches };
      },
    );

    expect(created.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    assertBranchHierarchyOrdering(list);

    // 3. Render Switcher & AddMemberDialog reflecting the newly planted छोरी मण्डली
    const switcherHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: created.id,
        defaultOpen: true,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "CHURCH_HEAD",
          initialBranchId: created.id,
          initialBranches: list,
        },
      },
    );
    expect(switcherHtml).toContain(created.name);
    expect(switcherHtml).toContain("↳");

    // 4. Onboard first congregant & record inauguration offering under the new छोरी मण्डली UUID
    const memberRes = await srv.churchHeadClient.post<MemberRecord>("/api/v1/members", {
      fullName: `Bikash Shrestha ${srv.fixtures.nonce}`,
      phone: "+977-9851001122",
      branchId: created.id,
    });
    assertStatus(memberRes, 201);
    expect(memberRes.data.branchId).toBe(created.id);

    const offeringRes = await srv.churchHeadClient
      .withBranch(created.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 12500,
        description: `Bhaktapur first Sunday offering ${srv.fixtures.nonce}`,
      });
    assertStatus(offeringRes, 201);

    const branchVouchers = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: created.id } },
    );
    assertStatus(branchVouchers, 200);
    expect(branchVouchers.data.some((v) => v.id === offeringRes.data.id)).toBe(true);
  });
});
