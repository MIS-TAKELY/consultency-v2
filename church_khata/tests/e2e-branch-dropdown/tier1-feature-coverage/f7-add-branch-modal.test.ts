import { describe, expect, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  createBranchFixtures,
  importRepoModule,
  readRepoFile,
  renderChurchComponentToHtml,
  repoFileExists,
} from "../harness";

describe("Tier 1 — F7: Streamlined AddBranchModal with Auto-Select", () => {
  const fixtures = createBranchFixtures("f7");

  test("F7-01: apps/church/components/add-branch-modal.tsx exists and exports AddBranchModal", async () => {
    expect(repoFileExists(BRANCH_UI_PATHS.addBranchModal)).toBe(true);
    const mod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const Component = mod.AddBranchModal || mod.default;
    expect(typeof Component).toBe("function");
  });

  test("F7-02: AddBranchModal uses @church-khata/ui Modal and filters Parent/Type <select> to top-level branches only", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      {
        isOpen: true,
        onClose: () => {},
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

    expect(html).toContain('role="dialog"');
    expect(html).toContain("Top-level");
    expect(html).toContain("मुख्य मण्डली");
    expect(html).toContain("छोरी मण्डली");
    // Top-level parents MUST appear in the parent dropdown
    expect(html).toContain(fixtures.growthMainBranch.name);
    expect(html).toContain(fixtures.growthSecondaryBranch.name);
    // Existing छोरी मण्डली MUST NOT appear as an eligible parent (1-level hierarchy enforcement)
    expect(html).not.toContain(fixtures.growthChoriMandaliBranch.name);
  });

  test("F7-03: AddBranchModal renders required Name * and City * fields", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      {
        isOpen: true,
        onClose: () => {},
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: { initialRole: "CHURCH_HEAD", initialBranchId: "ALL" },
      },
    );

    expect(html).toMatch(/Name\s*\*/i);
    expect(html).toMatch(/City\s*\*/i);
  });

  test("F7-04: AddBranchModal provides collapsible optional fields (Code, Address, Phone, Email)", async () => {
    const modalSrc = readRepoFile(BRANCH_UI_PATHS.addBranchModal);
    expect(modalSrc).toMatch(/Code/i);
    expect(modalSrc).toMatch(/Address/i);
    expect(modalSrc).toMatch(/Phone/i);
    expect(modalSrc).toMatch(/Email/i);
    // Should toggle optional fields rather than forcing all 6 visible upfront
    expect(modalSrc).toMatch(/showOptional|optional/i);

    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";
    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      {
        isOpen: true,
        onClose: () => {},
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: { initialRole: "CHURCH_HEAD", initialBranchId: "ALL" },
      },
    );

    expect(html).toContain("<form");
    expect(html).toMatch(/optional/i);
  });

  test("F7-05: AddBranchModal submission contract calls apiClient.branches.createBranch, refreshes BranchProvider, and auto-selects created branch", async () => {
    const modalSrc = readRepoFile(BRANCH_UI_PATHS.addBranchModal);
    expect(modalSrc).toContain("createBranch");
    expect(modalSrc).toContain("refreshBranches");
    expect(modalSrc).toContain("setActiveBranchId");
  });

  test("F7-06: Closed AddBranchModal (isOpen: false) renders no visible dialog", async () => {
    const modalMod = await importRepoModule<Record<string, any>>(BRANCH_UI_PATHS.addBranchModal);
    const exportName = modalMod.AddBranchModal ? "AddBranchModal" : "default";

    const html = await renderChurchComponentToHtml(
      BRANCH_UI_PATHS.addBranchModal,
      exportName,
      {
        isOpen: false,
        onClose: () => {},
      },
      {
        relativePath: BRANCH_UI_PATHS.churchBranchContext,
        exportName: "BranchProvider",
        props: { initialRole: "CHURCH_HEAD", initialBranchId: "ALL" },
      },
    );

    expect(html).not.toContain('role="dialog"');
  });
});
