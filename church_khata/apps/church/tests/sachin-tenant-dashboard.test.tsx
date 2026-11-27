import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchSidebar } from "../components/church-sidebar";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";
import { ChurchDashboardView } from "../components/church-dashboard-view";
import ChurchDashboard from "../app/page";
import {
  extractTenantSlug,
  formatTenantName,
  formatTenantShortName,
  getTenantInitials,
} from "../lib/tenant-context";

describe("Sachin Community Church Dynamic Branding & Live Zero-State Suite", () => {
  describe("Subdomain Tenant Utilities", () => {
    test("extractTenantSlug detects sachin from sachin.localhost:3002 and variants", () => {
      expect(extractTenantSlug("sachin.localhost:3002")).toBe("sachin");
      expect(extractTenantSlug("sachin.localhost")).toBe("sachin");
      expect(extractTenantSlug("sachin.church-khata.hamroguruba.com.np")).toBe("sachin");
      expect(extractTenantSlug("localhost:3002")).toBeNull();
      expect(extractTenantSlug("127.0.0.1:3002")).toBeNull();
    });

    test("formatTenantName and formatTenantShortName format Sachin tenant correctly", () => {
      expect(formatTenantName("sachin")).toBe("Sachin Community Church");
      expect(formatTenantShortName("sachin")).toBe("Sachin Community");
      expect(formatTenantName(null)).toBe("Grace Community Fellowship");
      expect(formatTenantShortName(null)).toBe("Grace Community");
    });

    test("getTenantInitials returns SC for sachin and CK for default Grace fallback", () => {
      expect(getTenantInitials("sachin")).toBe("SC");
      expect(getTenantInitials("Sachin Community")).toBe("SC");
      expect(getTenantInitials("Sachin Community Church")).toBe("SC");
      expect(getTenantInitials(null)).toBe("CK");
      expect(getTenantInitials("grace")).toBe("CK");
      expect(getTenantInitials("Grace Community")).toBe("CK");
    });
  });

  describe("Dynamic Branding in ChurchSidebar", () => {
    test("renders Sachin Community with SC avatar when tenantSlug is sachin", () => {
      const html = renderToString(
        <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" tenantSlug="sachin" />
      );
      expect(html).toContain("SC");
      expect(html).toContain("Sachin Community");
      expect(html).toContain("Church Operations");
    });

    test("falls back to Grace Community with CK avatar when no subdomain is present", () => {
      const html = renderToString(
        <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" />
      );
      expect(html).toContain("CK");
      expect(html).toContain("Grace Community");
      expect(html).toContain("Church Operations");
    });
  });

  describe("Dynamic Branding in ChurchDashboardShell", () => {
    test("renders Sachin Community in breadcrumbs and headers when tenantSlug is sachin", () => {
      const html = renderToString(
        <ChurchDashboardShell tenantSlug="sachin">
          <div>Dashboard Content</div>
        </ChurchDashboardShell>
      );
      expect(html).toContain("Sachin Community");
      expect(html).toContain("SC");
      expect(html).toContain("Dashboard Content");
    });

    test("falls back to Grace Community in shell when tenantSlug is omitted", () => {
      const html = renderToString(
        <ChurchDashboardShell>
          <div>Dashboard Content</div>
        </ChurchDashboardShell>
      );
      expect(html).toContain("Grace Community");
      expect(html).toContain("CK");
      expect(html).toContain("Dashboard Content");
    });
  });

  describe("Main Dashboard Zero-State & Live Database Metrics (ChurchDashboard)", () => {
    const liveSachinFunds = [
      {
        id: "fund-sachin-gen",
        name: "General Operating Fund",
        code: "GEN-01",
        type: "UNRESTRICTED" as const,
        currentBalance: 150000,
        budgetAmount: 300000,
        color: "#2563EB",
      },
      {
        id: "fund-sachin-bld",
        name: "Building & Expansion",
        code: "BLD-02",
        type: "RESTRICTED" as const,
        currentBalance: 450000,
        budgetAmount: 1000000,
        color: "#059669",
      },
      {
        id: "fund-sachin-mis",
        name: "Missions & Outreach",
        code: "MIS-03",
        type: "RESTRICTED" as const,
        currentBalance: 75000,
        budgetAmount: 200000,
        color: "#D97706",
      },
    ];

    test("renders clean zero-state onboarding banner for fresh Sachin Community Church", () => {
      const html = renderToString(
        <ChurchDashboardView
          initialFunds={liveSachinFunds}
          initialTransactions={[]}
          initialMembers={[]}
          initialTenantSlug="sachin"
        />
      );

      // Onboarding Card
      expect(html).toContain("Welcome to Sachin Community Church! Your system is ready.");
      expect(html).toContain("Record your first Sunday offering or register your first church member.");
      expect(html).toContain("Record Sunday Offering");
      expect(html).toContain("Register Member");
    });

    test("computes accurate real fund reserves and 0-count metrics for fresh database state", () => {
      const html = renderToString(
        <ChurchDashboardView
          initialFunds={liveSachinFunds}
          initialTransactions={[]}
          initialMembers={[]}
          initialTenantSlug="sachin"
        />
      );

      // Total balance: 150,000 + 450,000 + 75,000 = 675,000
      expect(html).toContain("675,000");
      expect(html).toContain("Contributions (YTD): रु 0");

      // Zero-state active members & families
      expect(html).toContain("0 registered");
      expect(html).toContain("Clean Slate");
      expect(html).toContain("Awaiting first service turnout");
    });

    test("does not display dummy mock donors or fake attendance charts when live records are empty", () => {
      const html = renderToString(
        <ChurchDashboardView
          initialFunds={liveSachinFunds}
          initialTransactions={[]}
          initialMembers={[]}
          initialTenantSlug="sachin"
        />
      );

      // Fake mock donors MUST NOT appear
      expect(html).not.toContain("John Ram");
      expect(html).not.toContain("Maya Shrestha");
      expect(html).not.toContain("Samuel Rai");

      // Fake attendance chart bars MUST NOT appear
      expect(html).not.toContain("aria-label=\"Contributions trend: monthly giving up 20%\"");
      expect(html).not.toContain("aria-label=\"Attendance trend by week\"");

      // Instead, helpful empty state placeholders are rendered
      expect(html).toContain("No Offering Records Yet");
      expect(html).toContain("No Attendance Logs Yet");
      expect(html).toContain("No Giving Records Yet");
      expect(html).toContain("No Transactions Recorded Yet");
    });

    test("preserves populated dashboard when mock fallback is active", () => {
      const origEnv = process.env.NEXT_PUBLIC_USE_MOCK;
      try {
        process.env.NEXT_PUBLIC_USE_MOCK = "true";
        const html = renderToString(
          <ChurchDashboardView
            initialFunds={liveSachinFunds}
            initialTransactions={[]}
            initialMembers={[]}
          />
        );

        // Baseline structure preserved
        expect(html).toContain("Total Fund Reserves");
        expect(html).toContain("Active Members");
        expect(html).toContain("Monthly Contributions");
      } finally {
        process.env.NEXT_PUBLIC_USE_MOCK = origEnv;
      }
    });

    test("client window hostname auto-detection defaults to Sachin seeded funds and zero-state without props", () => {
      const origWindow = globalThis.window;
      try {
        (globalThis as any).window = {
          location: {
            hostname: "sachin.localhost:3002",
          },
        };

        const html = renderToString(
          <ChurchDashboardView loading={false} initialFunds={liveSachinFunds} />
        );

        expect(html).toContain("Welcome to Sachin Community Church! Your system is ready.");
        expect(html).toContain("Record Sunday Offering");
        expect(html).toContain("Register Member");
        expect(html).toContain("675,000"); // 150k + 450k + 75k
        expect(html).toContain("0 registered");
        expect(html).not.toContain("John Ram");
        expect(html).not.toContain("Maya Shrestha");
      } finally {
        (globalThis as any).window = origWindow;
      }
    });

    test("transitions out of zero state when live records are recorded for Sachin", () => {
      const recordedMember = {
        id: "mem-sachin-01",
        memberCode: "MEM-001",
        firstName: "Aron",
        lastName: "Tamang",
        phone: "+977-9841112233",
        gender: "MALE" as const,
        dateOfBirth: "1995-02-10",
        isHeadOfHousehold: true,
        membershipStatus: "ACTIVE" as const,
        householdName: "Tamang Family Household",
        branchId: "MAIN-01",
        branchName: "Kathmandu Central Hall",
        ytdGiving: 5000,
      };

      const recordedOffering = {
        id: "vch-sachin-01",
        type: "INCOME" as const,
        fundId: "fund-sachin-gen",
        fundName: "General Operating Fund",
        category: "Sunday Service Tithes & Offerings",
        amount: 5000,
        dateAd: "2026-11-21",
        dateBs: "2083-08-05",
        fiscalYearBs: "2083/84",
        monthBs: 8,
        recordedBy: "Aron Tamang",
        verifiedBy: "Pastor Anand",
        status: "VERIFIED" as const,
      };

      const html = renderToString(
        <ChurchDashboardView
          initialFunds={liveSachinFunds}
          initialTransactions={[recordedOffering]}
          initialMembers={[recordedMember]}
          initialTenantSlug="sachin"
        />
      );

      // Zero-state onboarding card is now dismissed
      expect(html).not.toContain("Welcome to Sachin Community Church! Your system is ready.");

      // Active members is now 1 and recorded transaction is listed
      expect(html).toContain("Aron Tamang");
      expect(html).toContain("Sunday Service Tithes");
      expect(html).toContain("5,000");

      // Mock fake donors MUST NOT appear
      expect(html).not.toContain("John Ram");
      expect(html).not.toContain("Maya Shrestha");
    });
  });
});
