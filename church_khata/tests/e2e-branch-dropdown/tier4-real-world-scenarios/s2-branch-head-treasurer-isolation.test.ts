import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  assertStatus,
  renderChurchComponentToHtml,
  startBranchTestServer,
  type BranchTestServer,
  type FinanceVoucherRecord,
  type MemberRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 4 — Scenario 2: BRANCH_HEAD & TREASURER Daily Operations Under Strict Lockdown", () => {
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

  test("S2: BRANCH_HEAD and TREASURER perform scoped finance & member work while locked out of branch creation/switching", async () => {
    // 1. BRANCH_HEAD assigned to Pokhara cannot create/edit branches even with spoofed header
    const bhCreate = await srv.branchHeadClient
      .withRole("CHURCH_HEAD")
      .post("/api/v1/branches", {
        name: "Unauthorized Satellite",
        city: "Mustang",
      });
    assertStatus(bhCreate, 403);

    const bhPatch = await srv.branchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { name: "Renamed By Branch Head" },
    );
    assertStatus(bhPatch, 403);

    // 2. BRANCH_HEAD registers a local member in their assigned branch
    const memRes = await srv.branchHeadClient.post<MemberRecord>("/api/v1/members", {
      fullName: `Pokhara Member ${srv.fixtures.nonce}`,
      phone: "+977-9806100100",
      branchId: srv.fixtures.growthSecondaryBranch.id,
    });
    assertStatus(memRes, 201);
    expect(memRes.data.branchId).toBe(srv.fixtures.growthSecondaryBranch.id);

    // 3. TREASURER assigned to Lalitpur छोरी मण्डली records offering & expense under assigned UUID
    const treasOffering = await srv.treasurerClient.post<FinanceVoucherRecord>(
      "/api/v1/finance/offering",
      {
        fundId: srv.fixtures.growthFund.id,
        amount: 6400,
        description: `Lalitpur Sunday Tithe ${srv.fixtures.nonce}`,
      },
    );
    assertStatus(treasOffering, 201);

    const treasExpense = await srv.treasurerClient.post<FinanceVoucherRecord>(
      "/api/v1/finance/expense",
      {
        fundId: srv.fixtures.growthFund.id,
        amount: 900,
        description: `Lalitpur Tea & Hospitality ${srv.fixtures.nonce}`,
      },
    );
    assertStatus(treasExpense, 201);

    // 4. TREASURER blocked from branch mutations
    const treasCreate = await srv.treasurerClient.post("/api/v1/branches", {
      name: "Treasurer Unauthorized",
      city: "Lalitpur",
    });
    assertStatus(treasCreate, 403);

    // 5. SSR verification of locked UI across components for TREASURER
    const dialogHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addMemberDialog,
      "AddMemberDialog",
      { isOpen: true, onClose: () => {}, initialTab: "sacraments" },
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
    expect(dialogHtml).toContain("Assigned Branch");
    expect(dialogHtml).toMatch(/<select[^>]*disabled/);

    const settingsHtml = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSettingsPage,
      "default",
      { initialTab: "BRANCHES" },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "TREASURER",
          assignedBranchId: srv.fixtures.growthChoriMandaliBranch.id,
        },
      },
    );
    expect(settingsHtml).toContain('role="alert"');
  });
});
