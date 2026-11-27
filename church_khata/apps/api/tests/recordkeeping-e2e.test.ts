import { describe, expect, test } from "bun:test";
import { ForbiddenException } from "@nestjs/common";
import { SetupOpeningBalancesService } from "../src/modules/finance/services/setup-opening-balances.service";
import { ImportHistoricalGivingService } from "../src/modules/finance/services/import-historical-giving.service";
import { RecordInKindService } from "../src/modules/finance/services/record-inkind.service";
import { BranchReportsService } from "../src/modules/branches/branch-reports.service";

const ORG = "11111111-1111-4111-8111-111111111111";
const HEAD = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BRANCH_A = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const BRANCH_B = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const BRANCH_C = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const LEDGERS = [
  { id: "l-cash", name: "Cash on Hand", code: "1010", balanceType: "DEBIT" as const },
  { id: "l-bank", name: "Church Bank Account", code: "1020", balanceType: "DEBIT" as const },
  { id: "l-fund", name: "Opening Fund Balance", code: "3010", balanceType: "CREDIT" as const },
];

function networkStore() {
  return {
    branches: [
      { id: HEAD, organizationId: ORG, isMainBranch: true, isActive: true },
      { id: BRANCH_A, organizationId: ORG, isMainBranch: false, isActive: true },
      { id: BRANCH_B, organizationId: ORG, isMainBranch: false, isActive: true },
      { id: BRANCH_C, organizationId: ORG, isMainBranch: false, isActive: true },
    ],
    grants: [] as any[],
    totals: {
      [BRANCH_A]: {
        receipts: 25000,
        payments: 5000,
        memberCount: 30,
        activeMemberCount: 26,
      },
      [BRANCH_B]: {
        receipts: 9000,
        payments: 1500,
        memberCount: 12,
        activeMemberCount: 10,
      },
    },
  };
}

describe("record-keeping end to end", () => {
  test("a church adopting mid-year can bring balances, giving history and an in-kind gift", async () => {
    // 1. Opening balances as of the fiscal year start.
    const opening = new SetupOpeningBalancesService();
    opening.seedLedgers(ORG, LEDGERS);
    const balances = await opening.execute({
      organizationId: ORG,
      fiscalYearLabel: "2082/83",
      startDate: "2026-07-17",
      endDate: "2027-07-16",
      currency: "NPR",
      lines: [
        { ledgerId: "l-cash", amount: 25000 },
        { ledgerId: "l-bank", amount: 150000 },
        { ledgerId: "l-fund", amount: 175000 },
      ],
    });
    expect(balances).toMatchObject({
      configured: true,
      totalDebit: 175000,
      totalCredit: 175000,
      status: "POSTED",
    });

    // 2. Old paper giving: one dated gift plus one member total.
    const giving = new ImportHistoricalGivingService();
    giving.seedMembers(ORG, [
      { id: "m-ram", fullName: "Ram Shrestha", branchId: BRANCH_A },
      { id: "m-sita", fullName: "Sita Gurung", branchId: BRANCH_A },
    ]);
    const imported = await giving.import({
      organizationId: ORG,
      branchId: BRANCH_A,
      label: "Paper books 2081",
      asOfDate: "2026-07-16",
      rows: [
        {
          memberName: "Ram Shrestha",
          givingType: "TITHE",
          entryMode: "DATED",
          amount: 1500,
          contributedOn: "2025-01-05",
        },
        {
          memberName: "Sita Gurung",
          givingType: "TITHE",
          entryMode: "SUMMARY",
          amount: 24000,
          periodLabel: "2080/81",
        },
      ],
    });
    expect(imported.rowCount).toBe(2);

    const givingSummary = await giving.summary(ORG);
    expect(givingSummary.totals).toEqual({
      members: 2,
      datedTotal: 1500,
      summaryTotal: 24000,
    });
    expect(givingSummary.note).toContain("not current-period receipts");

    // 3. A donated chair never becomes cash.
    const inKind = new RecordInKindService();
    await inKind.record({
      organizationId: ORG,
      branchId: BRANCH_A,
      donorName: "Ram Shrestha",
      itemDescription: "10 plastic chairs",
      quantity: 10,
      unit: "chair",
      estimatedValue: 12000,
      receivedDate: "2026-07-20",
    });
    expect(await inKind.summarize(ORG, BRANCH_A)).toEqual({
      count: 1,
      estimatedValue: 12000,
      cashReceipts: 0,
      cashPayments: 0,
      affectsCashBalance: false,
    });

    // 4. That branch shares a filtered report with the head church.
    const reports = new BranchReportsService(networkStore() as any);
    await reports.configureGrant(ORG, BRANCH_A, {
      enabled: true,
      recipientScope: "HEAD",
      allowedFieldKeys: ["finance.receipts", "members.activeCount"],
    });
    const shared = await reports.getSharedReport(ORG, BRANCH_A, HEAD);
    expect(shared.fields).toEqual({
      "finance.receipts": 25000,
      "members.activeCount": 26,
    });
    expect(shared.fields["finance.netBalance"]).toBeUndefined();
    expect(shared.fields["members.count"]).toBeUndefined();
  });

  test("a network shares selected fields only with selected units", async () => {
    const reports = new BranchReportsService(networkStore() as any);

    // Sharing is off until the branch opts in.
    expect(await reports.getGrantConfiguration(ORG, BRANCH_A)).toMatchObject({
      enabled: false,
      recipientScope: "HEAD",
    });
    await expect(reports.getSharedReport(ORG, BRANCH_A, BRANCH_B)).rejects.toThrow(
      ForbiddenException,
    );

    await reports.configureGrant(ORG, BRANCH_A, {
      enabled: true,
      recipientScope: "SELECTED",
      recipientBranchIds: [BRANCH_B],
      allowedFieldKeys: ["members.count"],
    });

    // Chosen recipient sees exactly one field.
    expect(await reports.getSharedReport(ORG, BRANCH_A, BRANCH_B)).toEqual({
      sourceBranchId: BRANCH_A,
      fields: { "members.count": 30 },
    });

    // The head church and a sister branch were not selected.
    await expect(reports.getSharedReport(ORG, BRANCH_A, HEAD)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(reports.getSharedReport(ORG, BRANCH_A, BRANCH_C)).rejects.toThrow(
      ForbiddenException,
    );

    // Revoking stops access immediately.
    await reports.configureGrant(ORG, BRANCH_A, {
      enabled: false,
      recipientScope: "SELECTED",
      recipientBranchIds: [BRANCH_B],
      allowedFieldKeys: ["members.count"],
    });
    await expect(reports.getSharedReport(ORG, BRANCH_A, BRANCH_B)).rejects.toThrow(
      ForbiddenException,
    );
  });

  test("a branch cannot share more than the supported aggregate fields", async () => {
    const reports = new BranchReportsService(networkStore() as any);
    await expect(
      reports.configureGrant(ORG, BRANCH_A, {
        enabled: true,
        recipientScope: "HEAD",
        allowedFieldKeys: ["finance.receipts", "members.phoneNumbers"],
      }),
    ).rejects.toThrow(/Unsupported report field/);
  });
});
