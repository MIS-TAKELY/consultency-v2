import { describe, expect, test } from "bun:test";
import { ImportHistoricalGivingService } from "../src/modules/finance/services/import-historical-giving.service";
import { AcceptTransferService } from "../src/modules/transfers/services/accept-transfer.service";

const ORG = "11111111-1111-4111-8111-111111111111";
const BRANCH_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BRANCH_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("member transfer keeps history", () => {
  test("moves the member to the receiving branch without losing old giving", async () => {
    const giving = new ImportHistoricalGivingService();
    giving.seedMembers(ORG, [
      { id: "m-1", fullName: "Ram Shrestha", branchId: BRANCH_A },
    ]);
    await giving.import({
      organizationId: ORG,
      branchId: BRANCH_A,
      label: "Paper books 2080/81",
      asOfDate: "2026-07-16",
      rows: [
        {
          memberId: "m-1",
          givingType: "TITHE",
          entryMode: "SUMMARY",
          amount: 12000,
          periodLabel: "2080/81",
        },
      ],
    });

    const transferUpdates: any[] = [];
    const memberUpdates: Array<{ id: string; patch: any }> = [];
    const accept = new AcceptTransferService(
      {
        update: async (_id: string, patch: any) => {
          transferUpdates.push(patch);
        },
      } as any,
      {
        update: async (id: string, patch: any) => {
          memberUpdates.push({ id, patch });
          return { id, ...patch };
        },
      } as any,
    );

    const result = await accept.execute({
      transferId: "t-1",
      memberId: "m-1",
      destinationBranchId: BRANCH_B,
      destinationBranchName: "Pokhara Fellowship",
    });

    expect(result).toMatchObject({
      success: true,
      status: "COMPLETED",
      destinationBranchId: BRANCH_B,
    });
    expect(transferUpdates[0]).toMatchObject({
      status: "COMPLETED",
      targetBranchId: BRANCH_B,
    });
    expect(memberUpdates[0]).toMatchObject({
      id: "m-1",
      patch: {
        branchId: BRANCH_B,
        membershipStatus: "ACTIVE",
      },
    });

    // Same member record, same history: nothing is deleted or re-created.
    const summary = await giving.summary(ORG, "m-1");
    expect(summary.members).toHaveLength(1);
    expect(summary.members[0]).toMatchObject({
      memberId: "m-1",
      memberName: "Ram Shrestha",
      summaryTotal: 12000,
      total: 12000,
    });
  });
});
