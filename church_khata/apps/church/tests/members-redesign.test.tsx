import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import MembersDirectoryPage from "../app/members/page";
import MemberProfileDetailPage from "../app/members/[id]/page";
import FamilyTreeVisualizerPage from "../app/members/family-tree/page";
import { FamilyTreeNode } from "../components/family-tree-node";
import MemberRelocationHubPage from "../app/transfers/page";
import { TransferClearanceModal } from "../components/transfer-clearance-modal";
import AttendancePage from "../app/attendance/page";
import ActivitiesAndRostersPage from "../app/activities/page";
import MonthlyPackPage from "../app/monthly-pack/page";

describe("Task 5: Redesigned Church Directory, Families, and Sub-pages", () => {
  describe("MembersDirectoryPage (/members)", () => {
    test("renders header, KPI cards, and register member action", () => {
      const html = renderToString(<MembersDirectoryPage />);
      expect(html).toContain("Church Member Directory");
      expect(html).toContain("Interactive Family Trees");
      expect(html).toContain("Register Member");
      expect(html).toContain("Total Congregants");
      expect(html).toContain("Active Members");
      expect(html).toContain("Prospective / Inquirers");
      expect(html).toContain("Transferred Out");
    });

    test("renders clean search input and status filter tabs", () => {
      const html = renderToString(<MembersDirectoryPage />);
      expect(html).toContain("Search by name, phone, or household");
      expect(html).toContain("All (");
      expect(html).toContain("Active (");
      expect(html).toContain("Prospective (");
      expect(html).toContain("Transferred (");
    });

    test("renders members directory table without emojis", () => {
      const html = renderToString(<MembersDirectoryPage />);
      expect(html).toContain("Barnabas");
      expect(html).toContain("Gurung");
      expect(html).toContain("Kathmandu Central Hall");
      expect(html).toContain("NPR 78,000");
      // Verify emojis are eliminated
      expect(html).not.toContain("👑");
      expect(html).not.toContain("📍");
      expect(html).not.toContain("🌳");
    });
  });

  describe("MemberProfileDetailPage (/members/[id])", () => {
    test("renders profile header, member initials, and tabs for Details, Giving, Family, and Transfers", () => {
      const html = renderToString(<MemberProfileDetailPage params={{ id: "mem-101" }} />);
      expect(html).toContain("Barnabas Gurung");
      expect(html).toContain("MEM-001");
      expect(html).toContain("Details");
      expect(html).toContain("Giving &amp; Stewardship");
      expect(html).toContain("Family &amp; Kinship");
      expect(html).toContain("Transfer Actions");
      expect(html).toContain("Personal &amp; Sacramental Record");
      expect(html).toContain("Stewardship Snapshot");
      expect(html).not.toContain("🌳");
      expect(html).not.toContain("✈️");
    });
  });

  describe("FamilyTreeVisualizerPage & FamilyTreeNode", () => {
    test("renders family tree page with guarantee banner and lineage nodes", () => {
      const html = renderToString(<FamilyTreeVisualizerPage />);
      expect(html).toContain("Interactive Family Tree &amp; Kinship Visualizer");
      expect(html).toContain("Family Lineage Guarantee");
      expect(html).toContain("Household Unit: Gurung Family");
      expect(html).toContain("HEAD OF HOUSEHOLD");
      expect(html).toContain("Children &amp; Relatives");
      expect(html).toContain("Currently at Pokhara Branch");
    });

    test("renders family tree node with Lucide icons and no raw emojis", () => {
      const html = renderToString(
        <FamilyTreeNode
          name="Timothy Gurung"
          relationType="CHILD"
          status="TRANSFERRED_OUT"
          branchName="Pokhara Lakeside Branch"
          locationBadge="Currently at Pokhara Branch (College Transfer)"
          phone="+977-9860112233"
        />
      );
      expect(html).toContain("Timothy Gurung");
      expect(html).toContain("TRANSFERRED_OUT");
      expect(html).toContain("Pokhara Lakeside Branch");
      expect(html).toContain("Currently at Pokhara Branch (College Transfer)");
      expect(html).not.toContain("👑");
      expect(html).not.toContain("💍");
      expect(html).not.toContain("🌱");
      expect(html).not.toContain("📍");
    });
  });

  describe("MemberRelocationHubPage & TransferClearanceModal", () => {
    test("renders transfers queue with status tabs and relocation routes", () => {
      const html = renderToString(<MemberRelocationHubPage />);
      expect(html).toContain("Member Relocation &amp; Transfer Clearance Hub");
      expect(html).toContain("Total Relocations");
      expect(html).toContain("Pending Sign-Off");
      expect(html).toContain("Cleared &amp; Dispatched");
      expect(html).toContain("Flagged Liabilities");
      expect(html).toContain("Kathmandu Central Hall");
      expect(html).toContain("Pokhara Lakeside Branch");
      expect(html).toContain("Issue Clearance");
      expect(html).toContain("View Certificate");
      expect(html).not.toContain("✍️");
      expect(html).not.toContain("📄");
    });

    test("renders transfer clearance modal with financial audit and attestation", () => {
      const html = renderToString(
        <TransferClearanceModal
          isOpen={true}
          onClose={() => {}}
          memberId="mem-103"
          memberName="Timothy Gurung"
          currentBranch="Kathmandu Central Hall"
          destinationBranch="Pokhara Lakeside Branch"
          onClearanceCompleted={() => {}}
        />
      );
      expect(html).toContain("Member Relocation Clearance Sign-Off");
      expect(html).toContain("Timothy Gurung");
      expect(html).toContain("Financial Audit &amp; Stewardship Clearance");
      expect(html).toContain("Pastoral Letter of Attestation");
      expect(html).toContain("Issue Clearance &amp; Seal Certificate");
    });
  });

  describe("AttendancePage (/attendance)", () => {
    test("renders headcount cards and rapid headcount entry form without emojis", () => {
      const html = renderToString(<AttendancePage />);
      expect(html).toContain("Worship Attendance Tracking");
      expect(html).toContain("Total Attendance");
      expect(html).toContain("Men");
      expect(html).toContain("Women");
      expect(html).toContain("Children");
      expect(html).toContain("Visitors");
      expect(html).toContain("Rapid Sunday Headcount Entry");
      expect(html).toContain("Total Computed Count");
      expect(html).toContain("Attendance History Log");
      expect(html).not.toContain("⚡");
    });
  });

  describe("ActivitiesAndRostersPage (/activities)", () => {
    test("renders duty rosters, role tags, and swap approval workflow", () => {
      const html = renderToString(<ActivitiesAndRostersPage />);
      expect(html).toContain("Church Activities &amp; Volunteer Rosters");
      expect(html).toContain("Total Roster Shifts");
      expect(html).toContain("Confirmed Assignments");
      expect(html).toContain("Pending Swap Requests");
      expect(html).toContain("Upcoming Sunday Duty Roster");
      expect(html).toContain("WORSHIP LEADER");
      expect(html).toContain("Brother Daniel Tamang");
      expect(html).toContain("Approve Swap");
      expect(html).toContain("Roster Locked");
    });
  });

  describe("MonthlyPackPage (/monthly-pack)", () => {
    test("renders executive briefing, 4 pillars grid, and council sign-offs without emojis", () => {
      const html = renderToString(<MonthlyPackPage />);
      expect(html).toContain("One-Click Monthly Leadership Pack");
      expect(html).toContain("Download Monthly Pack PDF");
      expect(html).toContain("Executive Council Briefing");
      expect(html).toContain("1. Attendance Trends");
      expect(html).toContain("2. Financial Stewardship");
      expect(html).toContain("3. Membership &amp; Pastoral Care");
      expect(html).toContain("4. Volunteer &amp; Ministry Duty");
      expect(html).toContain("Pastor Samuel Thapa");
      expect(html).toContain("Sunita Rai");
      expect(html).toContain("Silas Shrestha");
      expect(html).not.toContain("📑");
    });
  });
});
