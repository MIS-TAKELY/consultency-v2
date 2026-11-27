import { describe, expect, test } from "bun:test";
import { BadRequestException } from "@nestjs/common";
import {
  ImportHistoricalGivingService,
  MemberRef,
} from "../src/modules/finance/services/import-historical-giving.service";

const ORG = "11111111-1111-4111-8111-111111111111";
const BRANCH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const MEMBERS: MemberRef[] = [
  { id: "m-ram", fullName: "Ram Shrestha", branchId: BRANCH },
  { id: "m-sita", fullName: "Sita Gurung", branchId: BRANCH },
  { id: "m-hari", fullName: "Hari Thapa", branchId: BRANCH },
];

function service() {
  const svc = new ImportHistoricalGivingService();
  svc.seedMembers(ORG, MEMBERS);
  return svc;
}

const AS_OF = "2026-07-16";

describe("historical giving migration", () => {
  test("keeps dated gifts and summary totals distinct", async () => {
    const svc = service();
    const preview = await svc.preview(ORG, {
      asOfDate: AS_OF,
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

    expect(preview.totals).toMatchObject({
      rows: 2,
      valid: 2,
      errors: 0,
      duplicates: 0,
      totalAmount: 25500,
    });
    expect(preview.rows[0]).toMatchObject({
      status: "VALID",
      memberId: "m-ram",
      entryMode: "DATED",
      contributedOn: "2025-01-05",
    });
    expect(preview.rows[1]).toMatchObject({
      status: "VALID",
      memberId: "m-sita",
      entryMode: "SUMMARY",
      // summary rows are keyed to the cutoff date, never given a fake gift date
      contributedOn: AS_OF,
      periodLabel: "2080/81",
    });
  });

  test("infers summary mode when no date is available and rejects dated rows without one", async () => {
    const svc = service();
    const preview = await svc.preview(ORG, {
      asOfDate: AS_OF,
      rows: [
        { memberName: "Hari Thapa", givingType: "TITHE", amount: 500 },
        {
          memberName: "Hari Thapa",
          givingType: "TITHE",
          entryMode: "DATED",
          amount: 700,
        },
      ],
    });

    expect(preview.rows[0].entryMode).toBe("SUMMARY");
    expect(preview.rows[0].status).toBe("VALID");
    expect(preview.rows[1].status).toBe("ERROR");
    expect(preview.rows[1].errors.join(" ")).toContain(
      "Use a summary total if the date is unknown",
    );
  });

  test("reports actionable row-level errors", async () => {
    const svc = service();
    const preview = await svc.preview(ORG, {
      asOfDate: AS_OF,
      rows: [
        { memberName: "Nobody Here", givingType: "TITHE", amount: 100 },
        { memberName: "Ram Shrestha", givingType: "SALARY", amount: 100 },
        { memberName: "Ram Shrestha", givingType: "TITHE", amount: 0 },
        {
          memberName: "Ram Shrestha",
          givingType: "TITHE",
          amount: 100,
          contributedOn: "2026-13-40",
          entryMode: "DATED",
        },
      ],
    });

    expect(preview.totals.errors).toBe(4);
    expect(preview.rows[0].errors[0]).toContain('No member named "Nobody Here"');
    expect(preview.rows[1].errors[0]).toContain("Giving type must be one of");
    expect(preview.rows[2].errors[0]).toContain("greater than 0");
    expect(preview.rows[3].errors[0]).toContain("valid date");
  });

  test("flags duplicate rows inside one import and from earlier imports", async () => {
    const svc = service();
    const row = {
      memberName: "Ram Shrestha",
      givingType: "TITHE",
      entryMode: "DATED" as const,
      amount: 1200,
      contributedOn: "2025-02-02",
    };

    const preview = await svc.preview(ORG, {
      asOfDate: AS_OF,
      rows: [row, { ...row }],
    });
    expect(preview.rows[1].status).toBe("DUPLICATE");
    expect(preview.rows[1].errors[0]).toContain("earlier in this import");

    await svc.import({
      organizationId: ORG,
      label: "Paper books 2081",
      asOfDate: AS_OF,
      rows: [row],
    });

    const again = await svc.preview(ORG, { asOfDate: AS_OF, rows: [row] });
    expect(again.rows[0].status).toBe("DUPLICATE");
    expect(again.rows[0].errors[0]).toContain("already imported");
  });

  test("posts nothing at all when any row is invalid", async () => {
    const svc = service();
    await expect(
      svc.import({
        organizationId: ORG,
        label: "Mixed import",
        asOfDate: AS_OF,
        rows: [
          {
            memberName: "Ram Shrestha",
            givingType: "TITHE",
            amount: 900,
            entryMode: "DATED",
            contributedOn: "2025-03-03",
          },
          { memberName: "Ghost Member", givingType: "TITHE", amount: 500 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    const summary = await svc.summary(ORG);
    expect(summary.members).toHaveLength(0);
  });

  test("summarises per member while separating dated and summary history", async () => {
    const svc = service();
    await svc.import({
      organizationId: ORG,
      label: "Paper books 2078-2081",
      asOfDate: AS_OF,
      rows: [
        {
          memberName: "Ram Shrestha",
          givingType: "TITHE",
          entryMode: "DATED",
          amount: 1500,
          contributedOn: "2025-01-05",
        },
        {
          memberName: "Ram Shrestha",
          givingType: "TITHE",
          entryMode: "DATED",
          amount: 2500,
          contributedOn: "2025-06-05",
        },
        {
          memberName: "Ram Shrestha",
          givingType: "OFFERING",
          entryMode: "SUMMARY",
          amount: 3000,
          periodLabel: "2080/81",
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

    const summary = await svc.summary(ORG);
    expect(summary.note).toContain("not current-period receipts");
    expect(summary.totals).toEqual({
      members: 2,
      datedTotal: 4000,
      summaryTotal: 27000,
    });

    const ram = summary.members.find((entry) => entry.memberId === "m-ram");
    expect(ram).toMatchObject({
      memberName: "Ram Shrestha",
      datedTotal: 4000,
      summaryTotal: 3000,
      total: 7000,
      byType: { TITHE: 4000, OFFERING: 3000 },
    });

    const sitaOnly = await svc.summary(ORG, "m-sita");
    expect(sitaOnly.members).toHaveLength(1);
    expect(sitaOnly.members[0].summaryTotal).toBe(24000);
  });

  test("requires a valid cutoff date and at least one row", async () => {
    const svc = service();
    await expect(
      svc.preview(ORG, { asOfDate: "16/07/2026", rows: [] }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      svc.preview(ORG, { asOfDate: AS_OF, rows: [] }),
    ).rejects.toThrow(BadRequestException);
  });
});
