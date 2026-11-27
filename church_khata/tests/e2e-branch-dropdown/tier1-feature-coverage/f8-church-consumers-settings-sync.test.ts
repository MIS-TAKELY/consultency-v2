import { describe, expect, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  createBranchFixtures,
  readRepoFile,
  renderChurchComponentToHtml,
} from "../harness";

describe("Tier 1 — F8: Consumer Sync (AddMemberDialog, ChurchSidebar, Settings, Pages)", () => {
  const fixtures = createBranchFixtures("f8");

  test("F8-01: AddMemberDialog renders dynamic live branches from BranchProvider instead of hardcoded br-ktm-central options", async () => {
    const dialogSrc = readRepoFile(BRANCH_UI_PATHS.addMemberDialog);
    expect(dialogSrc).not.toContain('value="br-ktm-central"');
    expect(dialogSrc).not.toContain('value="br-lalitpur"');

    const liveMain = {
      ...fixtures.growthMainBranch,
      name: `Central Sanctuary ${fixtures.nonce}`,
    };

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
          initialBranchId: fixtures.growthChoriMandaliBranch.id,
          initialBranches: [
            liveMain,
            fixtures.growthSecondaryBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain(liveMain.name);
    expect(html).toContain(`value="${liveMain.id}"`);
    expect(html).toContain(fixtures.growthSecondaryBranch.name);
    expect(html).toContain(`value="${fixtures.growthSecondaryBranch.id}"`);
    expect(html).toContain(fixtures.growthChoriMandaliBranch.name);
    expect(html).toContain(`value="${fixtures.growthChoriMandaliBranch.id}"`);
    expect(html).not.toContain('value="br-ktm-central"');
    expect(html).not.toContain('value="br-lalitpur"');
    expect(html).not.toContain("Kathmandu Central Hall");
    expect(html).not.toContain("Lalitpur Grace Fellowship");
    expect(html).not.toContain("Bhaktapur Outreach Center");
  });

  test("F8-02: AddMemberDialog locks Branch Congregation select for BRANCH_HEAD and TREASURER", async () => {
    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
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
            initialRole: role,
            assignedBranchId: fixtures.growthSecondaryBranch.id,
            initialBranches: [
              fixtures.growthMainBranch,
              fixtures.growthSecondaryBranch,
            ],
          },
        },
      );

      expect(html).toContain("Assigned Branch");
      expect(html).toContain(fixtures.growthSecondaryBranch.name);
      expect(html).toMatch(/<select[^>]*disabled/);
    }
  });

  test("F8-03: ChurchSidebar uses live BranchProvider branches instead of static mockBranches fallback", async () => {
    const sidebarSrc = readRepoFile(BRANCH_UI_PATHS.churchSidebar);
    expect(sidebarSrc).toContain("useBranchContext");
    expect(sidebarSrc).not.toContain("mockBranches");

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchSidebar,
      "ChurchSidebar",
      {
        currentRole: "TREASURER",
        selectedBranchId: fixtures.growthChoriMandaliBranch.id,
        tenantName: "Grace Community",
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "TREASURER",
          assignedBranchId: fixtures.growthChoriMandaliBranch.id,
          initialBranches: [
            fixtures.growthMainBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain(fixtures.growthChoriMandaliBranch.name);
    expect(html).toContain("Assigned Branch");
  });

  test("F8-04: ChurchSettingsPage BRANCHES tab syncs with BranchProvider and supports edit / re-parent (PATCH)", async () => {
    const settingsSrc = readRepoFile(BRANCH_UI_PATHS.churchSettingsPage);
    expect(settingsSrc).toContain("updateBranch");
    expect(settingsSrc).toContain("refreshBranches");
    expect(settingsSrc).not.toContain("mockBranches");

    const html = await renderChurchComponentToHtml(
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
            fixtures.growthMainBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain("मण्डली व्यवस्थापन");
    expect(html).toContain("मुख्य मण्डली (Main)");
    expect(html).toContain("छोरी मण्डली");
    expect(html).toContain(fixtures.growthMainBranch.name);
    expect(html).toContain(fixtures.growthChoriMandaliBranch.name);
    expect(html).toMatch(/Edit|Re-parent|Deactivate|Activate/i);
  });

  test("F8-05: ChurchSettingsPage BRANCHES tab shows restricted alert for BRANCH_HEAD and TREASURER", async () => {
    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
      const html = await renderChurchComponentToHtml(
        BRANCH_UI_PATHS.churchSettingsPage,
        "default",
        { initialTab: "BRANCHES" },
        {
          relativePath: BRANCH_UI_PATHS.churchBranchContext,
          exportName: "BranchProvider",
          props: {
            initialRole: role,
            assignedBranchId: fixtures.growthSecondaryBranch.id,
          },
        },
      );

      expect(html).toContain('role="alert"');
      expect(html).toContain("restricted to Head Church leadership");
    }
  });

  test("F8-06: Consumer pages (members, attendance, pastoral-care, finance-route-guard) use live BranchProvider branches instead of mockBranches", async () => {
    const filesToCheck = [
      BRANCH_UI_PATHS.churchMembersPage,
      BRANCH_UI_PATHS.churchAttendancePage,
      BRANCH_UI_PATHS.churchPastoralCarePage,
      BRANCH_UI_PATHS.churchFinanceRouteGuard,
    ];

    for (const relPath of filesToCheck) {
      const src = readRepoFile(relPath);
      expect(src).not.toContain("mockBranches");
      expect(src).toContain("useBranchContext");
    }
  });
});
