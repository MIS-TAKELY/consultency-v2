import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertStatus,
  renderChurchComponentToHtml,
  startBranchTestServer,
  type BranchTestServer,
  type FinanceVoucherRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 3 — P3: Role Switching, ALL Consolidated vs Single-Branch Isolation", () => {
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

  test("P3-01 (F1+F4): TREASURER assigned to छोरी मण्डली records offering under own branch UUID, blocked from branch admin ops & foreign tenant", async () => {
    const okOffering = await srv.treasurerClient.post<FinanceVoucherRecord>(
      "/api/v1/finance/offering",
      {
        fundId: srv.fixtures.growthFund.id,
        amount: 2500,
        description: `Treasurer CM Offering ${srv.fixtures.nonce}`,
      },
    );
    assertStatus(okOffering, 201);

    const blockedCreate = await srv.treasurerClient.post("/api/v1/branches", {
      name: "Treasurer Attempt",
      city: "Lalitpur",
    });
    assertStatus(blockedCreate, 403);

    const blockedForeign = await srv.treasurerClient
      .withBranch(srv.fixtures.otherMainBranch.id)
      .post("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 100,
      });
    assertStatus(blockedForeign, 403);
  });

  test("P3-02 (F1+F6+F8): BRANCH_HEAD renders locked UI consistently across BranchSwitcher, DashboardShell, AddMemberDialog, and Settings", async () => {
    const switcherHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "BRANCH_HEAD",
        selectedBranchId: srv.fixtures.growthSecondaryBranch.id,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "BRANCH_HEAD",
          assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthSecondaryBranch,
          ],
        },
      },
    );
    expect(switcherHtml).toContain("Assigned Branch");
    expect(switcherHtml).not.toContain("Switch branch or oversight scope");
    expect(switcherHtml).not.toContain("Add Branch");

    const shellHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchDashboardShell,
      "ChurchDashboardShell",
      {
        initialRole: "BRANCH_HEAD",
        initialBranchId: srv.fixtures.growthSecondaryBranch.id,
      },
    );
    expect(shellHtml).toContain('data-testid="active-branch-name"');
    expect(shellHtml).not.toContain('aria-label="Select active branch"');
    expect(shellHtml).not.toContain("+ Add");

    const dialogHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addMemberDialog,
      "AddMemberDialog",
      { isOpen: true, onClose: () => {}, initialTab: "sacraments" },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "BRANCH_HEAD",
          assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
          initialBranches: [
            srv.fixtures.growthMainBranch,
            srv.fixtures.growthSecondaryBranch,
          ],
        },
      },
    );
    expect(dialogHtml).toMatch(/<select[^>]*disabled/);

    const settingsHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSettingsPage,
      "default",
      { initialTab: "BRANCHES" },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "BRANCH_HEAD",
          assignedBranchId: srv.fixtures.growthSecondaryBranch.id,
        },
      },
    );
    expect(settingsHtml).toContain('role="alert"');
  });

  test("P3-03 (F4+F6): Consolidated ALL query aggregates offerings across mainBranch and छोरी मण्डली while single branchId filters strictly", async () => {
    const v1 = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthMainBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 7000,
        description: `P3 Main ${srv.fixtures.nonce}`,
      });
    assertStatus(v1, 201);

    const v2 = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthChoriMandaliBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 3000,
        description: `P3 CM ${srv.fixtures.nonce}`,
      });
    assertStatus(v2, 201);

    const allVouchers = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: "ALL" } },
    );
    assertStatus(allVouchers, 200);
    expect(allVouchers.data.some((v) => v.id === v1.data.id)).toBe(true);
    expect(allVouchers.data.some((v) => v.id === v2.data.id)).toBe(true);

    const cmOnly = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: srv.fixtures.growthChoriMandaliBranch.id } },
    );
    assertStatus(cmOnly, 200);
    expect(cmOnly.data.some((v) => v.id === v2.data.id)).toBe(true);
    expect(cmOnly.data.some((v) => v.id === v1.data.id)).toBe(false);
  });

  test("P3-04 (F2+F3+F4): Historical finance vouchers remain linked to branchId after branch rename and re-parenting", async () => {
    const offering = await srv.churchHeadClient
      .withBranch(srv.fixtures.growthChoriMandaliBranch.id)
      .post<FinanceVoucherRecord>("/api/v1/finance/offering", {
        fundId: srv.fixtures.growthFund.id,
        amount: 1900,
        description: `Pre-Rename Voucher ${srv.fixtures.nonce}`,
      });
    assertStatus(offering, 201);

    const renamed = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      {
        name: `Lalitpur Renamed ${srv.fixtures.nonce}`,
        parentBranchId: srv.fixtures.growthSecondaryBranch.id,
      },
    );
    assertStatus(renamed, 200);

    const vouchersAfter = await srv.churchHeadClient.get<FinanceVoucherRecord[]>(
      "/api/v1/finance/vouchers",
      { query: { branchId: srv.fixtures.growthChoriMandaliBranch.id } },
    );
    assertStatus(vouchersAfter, 200);
    expect(vouchersAfter.data.some((v) => v.id === offering.data.id)).toBe(true);
  });
});
