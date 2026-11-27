import { describe, expect, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  createBranchFixtures,
  importRepoModule,
  readRepoFile,
  renderChurchComponentToHtml,
} from "../harness";

describe("Tier 1 — F6: Hierarchical BranchSwitcher & Topbar Dropdown with + Add", () => {
  const fixtures = createBranchFixtures("f6");

  test("F6-01: BranchSwitcher renders interactive oversight trigger and consolidated ALL state for CHURCH_HEAD", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "CHURCH_HEAD",
        selectedBranchId: "ALL",
      },
    );

    expect(html).toContain('aria-label="Switch branch or oversight scope"');
    expect(html).toContain("All Branches");
    expect(html).toContain("Church Leadership");
  });

  test("F6-02: BranchSwitcher reads live BranchProvider branches and groups छोरी मण्डली (↳) beneath parent मुख्य मण्डली", async () => {
    const switcherSrc = readRepoFile(BRANCH_UI_PATHS.branchSwitcher);
    expect(switcherSrc).toContain("useBranchContext");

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
            fixtures.growthMainBranch,
            fixtures.growthSecondaryBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain("↳");
    expect(html).toContain(fixtures.growthMainBranch.name);
    expect(html).toContain(fixtures.growthChoriMandaliBranch.name);
    expect(html).toContain(fixtures.growthSecondaryBranch.name);
    expect(html).not.toContain("Lalitpur Grace Fellowship");
    expect(html).not.toContain("Bhaktapur Outreach Center");
    expect(html.indexOf(fixtures.growthMainBranch.name)).toBeLessThan(
      html.indexOf(fixtures.growthChoriMandaliBranch.name),
    );
    expect(html.indexOf(fixtures.growthChoriMandaliBranch.name)).toBeLessThan(
      html.indexOf(fixtures.growthSecondaryBranch.name),
    );
  });

  test("F6-03: BranchSwitcher includes + Add Branch / छोरी मण्डली sticky footer trigger for CHURCH_HEAD", async () => {
    const switcherSrc = readRepoFile(BRANCH_UI_PATHS.branchSwitcher);
    expect(switcherSrc).toContain("AddBranchModal");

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
            fixtures.growthMainBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain("Add Branch");
    expect(html).toContain("छोरी मण्डली");
    expect(html).toMatch(/<button[^>]*>[\s\S]*Add Branch[\s\S]*<\/button>/i);
  });

  test("F6-04: BranchSwitcher strictly locks BRANCH_HEAD and displays Assigned Branch without dropdown or + Add", async () => {
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.branchSwitcher,
      "BranchSwitcher",
      {
        currentRole: "BRANCH_HEAD",
        selectedBranchId: fixtures.growthSecondaryBranch.id,
        defaultOpen: true,
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: {
          initialRole: "BRANCH_HEAD",
          assignedBranchId: fixtures.growthSecondaryBranch.id,
          initialBranches: [
            fixtures.growthMainBranch,
            fixtures.growthSecondaryBranch,
            fixtures.growthChoriMandaliBranch,
          ],
        },
      },
    );

    expect(html).toContain('aria-label="Assigned branch locked"');
    expect(html).toContain("Assigned Branch");
    expect(html).toContain(fixtures.growthSecondaryBranch.name);
    expect(html).not.toContain('aria-label="Switch branch or oversight scope"');
    expect(html).not.toContain("Add Branch / छोरी मण्डली");
  });

  test("F6-05: ChurchDashboardShell topbar renders live hierarchical <select> (↳ छोरी मण्डली) and + Add trigger for CHURCH_HEAD", async () => {
    const shellSrc = readRepoFile(BRANCH_UI_PATHS.churchDashboardShell);
    expect(shellSrc).toContain("↳");
    expect(shellSrc).toContain("AddBranchModal");
    expect(shellSrc).not.toContain("mockBranches");
    expect(shellSrc).not.toMatch(/getTenantBranches\(/);

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.churchDashboardShell,
      "ChurchDashboardShell",
      {
        initialRole: "CHURCH_HEAD",
        initialBranchId: "ALL",
        tenantName: "Grace Community",
      },
    );

    expect(html).toContain('aria-label="Select active branch"');
    expect(html).toContain("All Branches (Consolidated)");
    expect(html).toContain("+ Add");
  });

  test("F6-06: ChurchDashboardShell topbar locks BRANCH_HEAD and TREASURER with active-branch-name and zero <select>/+ Add", async () => {
    for (const role of ["BRANCH_HEAD", "TREASURER"] as const) {
      const html = await renderChurchComponentToHtml(
        BRANCH_UI_PATHS.churchDashboardShell,
        "ChurchDashboardShell",
        {
          initialRole: role,
          initialBranchId: fixtures.growthSecondaryBranch.id,
          tenantName: "Grace Community",
        },
      );

      expect(html).toContain('data-testid="active-branch-name"');
      expect(html).not.toContain('aria-label="Select active branch"');
      expect(html).not.toContain("+ Add");
    }
  });
});
