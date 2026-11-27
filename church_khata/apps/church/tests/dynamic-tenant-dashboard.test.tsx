import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchDashboardView } from "../components/church-dashboard-view";

describe("Dynamic Tenant Dashboard Suite (Zero Hardcoding)", () => {
  const himalayanFunds = [
    {
      id: "fund-gen-himalayan",
      name: "General Operating Fund",
      code: "GEN-01",
      type: "UNRESTRICTED" as const,
      currentBalance: 0,
      budgetAmount: 500000,
      color: "#4F46E5",
    },
    {
      id: "fund-bld-himalayan",
      name: "Building Project Fund",
      code: "BLD-02",
      type: "RESTRICTED" as const,
      currentBalance: 0,
      budgetAmount: 2000000,
      color: "#059669",
    },
  ];

  test("himalayan-church renders clean zero-slate without fake NPR 22,000 or रु 200,000", () => {
    const html = renderToString(
      <ChurchDashboardView
        initialFunds={himalayanFunds}
        initialTransactions={[]}
        initialMembers={[]}
        initialTenantSlug="himalayan-church"
      />
    );

    // Dynamic church name
    expect(html).toContain("Welcome to Himalayan Community Church! Your system is ready.");

    // Strict zero-values: no hardcoded 200,000, 8,000,000 or 384
    expect(html).toContain("रु 0");
    expect(html).toContain("Contributions (YTD): रु 0");
    expect(html).not.toContain("रु 200,000");
    expect(html).not.toContain("रु 8,000,000");
    expect(html).not.toContain("384");

    // Zero-state active members & families
    expect(html).toContain("0 registered");
    expect(html).toContain("Clean Slate");

    // NO dummy mock draft transaction (NPR 22,000)
    expect(html).not.toContain("22,000");
    expect(html).not.toContain("Rural Outreach Offering");
    expect(html).not.toContain("Deacon Mark Gurung");

    // NO dummy mock donors
    expect(html).not.toContain("John Ram");
    expect(html).not.toContain("Maya Shrestha");

    // Clean empty state placeholders
    expect(html).toContain("No Offering Records Yet");
    expect(html).toContain("No Attendance Logs Yet");
    expect(html).toContain("No Giving Records Yet");
    expect(html).toContain("No Transactions Recorded Yet");
  });

  test("when real user transactions are added, metrics compute dynamically", () => {
    const realTransactions = [
      {
        id: "tx-real-1",
        type: "INCOME" as const,
        fundId: "fund-gen-himalayan",
        fundName: "General Operating Fund",
        category: "Sunday Service Offering",
        amount: 35000,
        dateAd: "2026-11-22",
        dateBs: "2083-08-07",
        fiscalYearBs: "2083/84",
        monthBs: 8,
        recordedBy: "User Admin",
        verifiedBy: "Elder Verifier",
        status: "VERIFIED" as const,
      },
    ];

    const html = renderToString(
      <ChurchDashboardView
        initialFunds={[{ ...himalayanFunds[0], currentBalance: 35000 }]}
        initialTransactions={realTransactions}
        initialMembers={[]}
        initialTenantSlug="himalayan-church"
      />
    );

    expect(html).toContain("35,000");
    expect(html).toContain("Contributions (YTD): रु 35,000");
    expect(html).not.toContain("रु 200,000");
    expect(html).not.toContain("रु 8,000,000");
  });
});
