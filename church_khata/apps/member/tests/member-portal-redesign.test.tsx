import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { BottomNavigation } from "../components/bottom-navigation";
import { QrOfferingSheet } from "../components/qr-offering-sheet";
import MemberHomePage from "../app/page";
import MyGivingPage from "../app/giving/page";
import MemberAttendanceCheckInPage from "../app/attendance/page";
import MyDutyRosterPage from "../app/roster/page";
import MyFamilyPage from "../app/family/page";
import MemberTransferRequestPage from "../app/transfer/page";
import MemberProfileSettingsPage from "../app/profile/page";

const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe("Task 6: Member Portal Redesign (apps/member)", () => {
  describe("BottomNavigation", () => {
    test("renders all 5 navigation links with clean labels and zero emojis", () => {
      const html = renderToString(<BottomNavigation />);
      expect(html).toContain("Home");
      expect(html).toContain("Giving");
      expect(html).toContain("Duties");
      expect(html).toContain("Family");
      expect(html).toContain("Profile");
      expect(html).toContain("border-[#E4E4E7]");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MemberHomePage (/)", () => {
    test("renders serene pure white giving card, upcoming duty card, and greeting", () => {
      const html = renderToString(<MemberHomePage />);
      expect(html).toContain("Grace &amp; Peace,");
      expect(html).toContain("Barnabas Gurung");
      expect(html).toContain("QR Check-in");
      expect(html).toContain("Stewardship Offering");
      expect(html).toContain("Give Offering");
      expect(html).toContain("Upcoming Ministry Assignment");
      expect(html).toContain("Head Usher");
      expect(html).toContain("Swap");
      expect(html).toContain("Church Announcements");
      // Verify no gradients or raw blue banners
      expect(html).not.toContain("from-blue-600 to-indigo-700");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MyGivingPage (/giving)", () => {
    test("renders pure white KPI card, YTD giving amount, and receipts list", () => {
      const html = renderToString(<MyGivingPage />);
      expect(html).toContain("My Giving &amp; Tithes");
      expect(html).toContain("Year-To-Date (2083/84) Giving");
      expect(html).toContain("48,000"); // 15000 + 25000 + 8000
      expect(html).toContain("Recent Giving Receipts");
      expect(html).toContain("General Operating Fund");
      expect(html).toContain("Building Project Fund");
      expect(html).toContain("Missions &amp; Outreach");
      expect(html).toContain("Export All (CSV)");
      // Verify no emerald gradient card
      expect(html).not.toContain("from-emerald-600 to-teal-700");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("QrOfferingSheet", () => {
    test("renders modal sheet with amount, fund selector, and gateways without emojis", () => {
      const html = renderToString(
        <QrOfferingSheet isOpen={true} onClose={() => {}} />
      );
      expect(html).toContain("Digital Offering &amp; Tithes");
      expect(html).toContain("Offering Amount (NPR)");
      expect(html).toContain("Target Fund");
      expect(html).toContain("General Operating Fund");
      expect(html).toContain("FONEPAY QR");
      expect(html).toContain("ESEWA");
      expect(html).toContain("KHALTI");
      expect(html).toContain("Generate Payment QR");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MemberAttendanceCheckInPage (/attendance)", () => {
    test("renders digital badge, member code, and streak indicator without emojis", () => {
      const html = renderToString(<MemberAttendanceCheckInPage />);
      expect(html).toContain("Digital Check-in Badge");
      expect(html).toContain("MEM-001");
      expect(html).toContain("Barnabas Gurung");
      expect(html).toContain("8 Consecutive Sundays Attended");
      expect(html).toContain("Back to Home");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MyDutyRosterPage (/roster)", () => {
    test("renders volunteer duties and swap request action without emojis", () => {
      const html = renderToString(<MyDutyRosterPage />);
      expect(html).toContain("My Ministry Duties");
      expect(html).toContain("Head Usher");
      expect(html).toContain("Sunday Morning Main Service");
      expect(html).toContain("2083-08-07");
      expect(html).toContain("BS");
      expect(html).toContain("Request Shift Swap with Volunteer");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MyFamilyPage (/family)", () => {
    test("renders family card nodes and relocation indicator without emojis", () => {
      const html = renderToString(<MyFamilyPage />);
      expect(html).toContain("My Family Card");
      expect(html).toContain("Gurung Household");
      expect(html).toContain("Barnabas Gurung (You)");
      expect(html).toContain("Priscilla Gurung");
      expect(html).toContain("Timothy Gurung");
      expect(html).toContain("Grace Gurung");
      expect(html).toContain("Currently at Pokhara Lakeside Branch");
      expect(html).toContain("Transferred Out");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MemberTransferRequestPage (/transfer)", () => {
    test("renders church relocation application form without emojis", () => {
      const html = renderToString(<MemberTransferRequestPage />);
      expect(html).toContain("Apply for Church Relocation");
      expect(html).toContain("Destination Church Branch");
      expect(html).toContain("Pokhara Lakeside Branch");
      expect(html).toContain("Reason for Relocation");
      expect(html).toContain("Submit Relocation Application");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });

  describe("MemberProfileSettingsPage (/profile)", () => {
    test("renders profile details and Nepal Privacy Act 2075 compliance section", () => {
      const html = renderToString(<MemberProfileSettingsPage />);
      expect(html).toContain("My Account &amp; Privacy");
      expect(html).toContain("Profile Details");
      expect(html).toContain("Registered Mobile Number");
      expect(html).toContain("MEM-001");
      expect(html).toContain("Privacy Act 2075 / GDPR");
      expect(html).toContain("Request Copy of Personal Data (Data Portability)");
      expect(html).toContain("Sign Out of Member App");
      expect(EMOJI_REGEX.test(html)).toBe(false);
    });
  });
});
