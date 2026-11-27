import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import MembersPage from "../app/members/page";
import { AddMemberDialog } from "../components/members/add-member-dialog";
import { BranchProvider } from "../lib/branch-context";
import { updateBranchPolicy, resetBranchPolicies } from "../lib/branch-visibility-store";

describe("Member Directory & Registration Branch Silo Suite", () => {
  it("renders only assigned branch members for BRANCH_HEAD", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <MembersPage />
      </BranchProvider>
    );

    // Kathmandu members must appear
    expect(html).toContain("Silas");
    expect(html).toContain("Barnabas");
    expect(html).toContain("Kathmandu Central Hall");

    // Other branch members must NOT appear
    expect(html).not.toContain("Timothy Rai");
    expect(html).not.toContain("Sarah Pradhan");
    expect(html).not.toContain("Esther Magar");
    expect(html).not.toContain("Bhaktapur Outreach Center");
  });

  it("locks the branchId input in AddMemberDialog for BRANCH_HEAD", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <AddMemberDialog
          isOpen={true}
          onClose={() => {}}
          initialTab="sacraments"
        />
      </BranchProvider>
    );

    // Should indicate assigned branch lock
    expect(html).toContain("Kathmandu Central Hall");
    expect(html).toContain("Assigned Branch");
    expect(html).toContain("disabled");
  });

  it("renders all network members for CHURCH_HEAD when ALL is selected", () => {
    updateBranchPolicy("br-ktm-central", { shareMembers: true });
    updateBranchPolicy("br-lalitpur", { shareMembers: true });
    updateBranchPolicy("br-pokhara", { shareMembers: true });
    updateBranchPolicy("br-bhaktapur", { shareMembers: true });
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <MembersPage />
      </BranchProvider>
    );

    expect(html).toContain("Silas");
    expect(html).toContain("Timothy");
    expect(html).toContain("Esther");
    expect(html).toContain("Bhaktapur Outreach Center");
  });
});
