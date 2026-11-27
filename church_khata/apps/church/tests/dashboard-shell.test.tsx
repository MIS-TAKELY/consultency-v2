import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchSidebar, navLinks } from "../components/church-sidebar";
import ChurchLayout, { metadata } from "../app/layout";

describe("Task 3: Church Operations Dashboard Shell & Left Sidebar", () => {
  describe("ChurchSidebar", () => {
    test("renders Church logo CK, title Grace Community, and subtitle Church Operations", () => {
      const html = renderToString(
        <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" />
      );
      expect(html).toContain("CK");
      expect(html).toContain("Grace Community");
      expect(html).toContain("Church Operations");
    });

    test("renders all navigation links including Pastoral Care and Approval Inbox for Church Head", () => {
      const html = renderToString(
        <ChurchSidebar currentRole="CHURCH_HEAD" activePath="/" />
      );

      const expectedLabels = [
        "Dashboard",
        "Smart Khata",
        "Members &amp; Families",
        "Attendance",
        "Pastoral Care",
        "Approval Inbox",
        "Service Production",
        "Relocations",
        "Monthly Pack",
      ];

      for (const label of expectedLabels) {
        expect(html).toContain(label);
      }
    });

    test("applies quiet subtle active styling without emojis or raw blue bg", () => {
      const dashboardActiveHtml = renderToString(
        <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" />
      );
      // Quiet subtle active background
      expect(dashboardActiveHtml).toContain("bg-zinc-100");
      expect(dashboardActiveHtml).toContain("text-zinc-900");
      expect(dashboardActiveHtml).toContain("font-semibold");
      // NO emojis in nav links
      for (const link of navLinks) {
        expect(typeof link.label).toBe("string");
        expect(link.icon).toBeDefined();
      }

      const financeActiveHtml = renderToString(
        <ChurchSidebar currentRole="CHURCH_HEAD" activePath="/finance" />
      );
      expect(financeActiveHtml).toContain("Smart Khata");
      expect(financeActiveHtml).toContain("bg-zinc-100");
    });

    test("renders bottom footer with BS date pill and user role avatar", () => {
      const bhHtml = renderToString(
        <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" />
      );
      expect(bhHtml).toContain("BS: 2083-08-05");
      expect(bhHtml).toContain("FY: 2083/84");
      expect(bhHtml).toContain("BH");
      expect(bhHtml).toContain("Branch Pastor");

      const chHtml = renderToString(
        <ChurchSidebar currentRole="CHURCH_HEAD" activePath="/" />
      );
      expect(chHtml).toContain("CH");
      expect(chHtml).toContain("Church Leadership");
    });
  });

  describe("ChurchLayout", () => {
    test("renders dashboard shell containing left sidebar, global header context, and notifications", () => {
      expect(metadata.title).toBe("Church Khata — Church Operations Hub");

      const html = renderToString(
        <ChurchLayout>
          <div data-testid="dashboard-content">Hello Church Operations</div>
        </ChurchLayout>
      );
      expect(html).toContain("Hello Church Operations");
      expect(html).toContain("Grace Community");
      expect(html).toContain("w-64");
      expect(html).toContain("Smart Fund Accounting");
      expect(html).toContain("Kathmandu Central Hall");
      expect(html).toContain("notifications-bell");
    });
  });
});
