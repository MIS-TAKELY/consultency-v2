import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import { BranchProvider, useBranchContext } from "../lib/branch-context";
import { ChurchSidebar } from "../components/church-sidebar";
import MembersPage from "../app/members/page";
import BibleStudiesPage from "../app/bible-studies/page";
import CalendarPage from "../app/calendar/page";
import PastoralCarePage from "../app/pastoral-care/page";
import { AddMemberDialog } from "../components/members/add-member-dialog";
import { updateBranchPolicy, resetBranchPolicies } from "../lib/branch-visibility-store";

describe("Strict Cross-Branch Data Isolation & Siloing E2E Integration Suite", () => {
  it("enforces complete branch siloing and lock guards for BRANCH_HEAD", () => {
    // 1. Member Directory shows zero records from other branches
    const membersHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <MembersPage />
      </BranchProvider>
    );
    expect(membersHtml).toContain("Silas");
    expect(membersHtml).not.toContain("Timothy Rai");
    expect(membersHtml).not.toContain("Sarah Pradhan");
    expect(membersHtml).not.toContain("Esther Magar");
    expect(membersHtml).not.toContain("Bhaktapur Outreach Center");

    // 3. Add Member Dialog has branch selection locked
    const dialogHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <AddMemberDialog isOpen={true} onClose={() => {}} initialTab="sacraments" />
      </BranchProvider>
    );
    expect(dialogHtml).toContain("Kathmandu Central Hall");
    expect(dialogHtml).toContain("Assigned Branch");
    expect(dialogHtml).toContain("disabled");

    // 4. Bible studies isolated
    const studiesHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <BibleStudiesPage />
      </BranchProvider>
    );
    expect(studiesHtml).toContain("Central Kathmandu Midweek Fellowship");
    expect(studiesHtml).not.toContain("Lalitpur Youth");

    // 5. Calendar events isolated
    const calendarHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <CalendarPage />
      </BranchProvider>
    );
    expect(calendarHtml).toContain("Sunday Morning Main Worship Service");
    expect(calendarHtml).not.toContain("Youth Saturday Outreach");

    // 6. Pastoral Care cases isolated
    const careHtml = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <PastoralCarePage />
      </BranchProvider>
    );
    expect(careHtml).not.toContain("Ps. Rai");

    // 7. Sidebar exposes only branch-scoped Smart Khata; consolidated finance stays quarantined
    const sidebarHtml = renderToString(
      <ChurchSidebar currentRole="BRANCH_HEAD" />
    );
    expect(sidebarHtml).toContain("Smart Khata");
    expect(sidebarHtml).not.toContain("Monthly Pack");
    expect(sidebarHtml).not.toContain("Approval Inbox");
  });

  it("preserves cross-branch oversight and consolidated view for CHURCH_HEAD", () => {
    // There is no branch switcher; leadership always sees the consolidated view
    const sidebarHtml = renderToString(<ChurchSidebar currentRole="CHURCH_HEAD" />);
    expect(sidebarHtml).toContain("Church Leadership");
    expect(sidebarHtml).not.toContain("All Branches (Consolidated)");

    // Enable branch sharing for consolidated network view
    updateBranchPolicy("br-ktm-central", { shareMembers: true });
    updateBranchPolicy("br-lalitpur", { shareMembers: true });
    updateBranchPolicy("br-pokhara", { shareMembers: true });
    updateBranchPolicy("br-bhaktapur", { shareMembers: true });

    // Member Directory renders across network
    const membersHtml = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <MembersPage />
      </BranchProvider>
    );
    expect(membersHtml).toContain("Silas");
    expect(membersHtml).toContain("Timothy");
    expect(membersHtml).toContain("Esther");
    expect(membersHtml).toContain("Bhaktapur Outreach Center");

    // Bible Studies renders across network
    const studiesHtml = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <BibleStudiesPage />
      </BranchProvider>
    );
    expect(studiesHtml).toContain("Central Kathmandu Midweek Fellowship");
    expect(studiesHtml).toContain("Lalitpur Youth");
  });
});

