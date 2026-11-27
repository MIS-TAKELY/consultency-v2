import { describe, expect, test } from "bun:test";
import {
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { RecordInKindService } from "../src/modules/finance/services/record-inkind.service";
import { FinanceController } from "../src/modules/finance/controllers/finance.controller";

const ORG = "11111111-1111-4111-8111-111111111111";
const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
const BRANCH_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BRANCH_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function service() {
  return new RecordInKindService();
}

function controller(inKind = service()) {
  return new FinanceController(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    undefined,
    inKind,
  );
}

describe("in-kind (non-cash) donations", () => {
  test("records a donated item without ever affecting cash", async () => {
    const recorded = await service().record({
      organizationId: ORG,
      branchId: BRANCH_A,
      donorName: "Sita Gurung",
      itemDescription: "10 plastic chairs",
      quantity: 10,
      unit: "chair",
      estimatedValue: 12000,
      receivedDate: "2026-11-20",
    });

    expect(recorded.affectsCashBalance).toBe(false);
    expect(recorded.itemDescription).toBe("10 plastic chairs");
    expect(recorded.quantity).toBe(10);
    expect(recorded.unit).toBe("chair");
    expect(recorded.estimatedValue).toBe(12000);
    expect(recorded.currency).toBe("NPR");
    expect(recorded.donorName).toBe("Sita Gurung");
  });

  test("keeps estimated value out of cash totals", async () => {
    const inKind = service();
    await inKind.record({
      organizationId: ORG,
      branchId: BRANCH_A,
      itemDescription: "Chai and snacks for fellowship",
      estimatedValue: 3500,
      receivedDate: "2026-11-21",
    });

    const summary = await inKind.summarize(ORG, BRANCH_A);
    expect(summary).toEqual({
      count: 1,
      estimatedValue: 3500,
      cashReceipts: 0,
      cashPayments: 0,
      affectsCashBalance: false,
    });
  });

  test("supports gifts with no estimated value and applies safe defaults", async () => {
    const recorded = await service().record({
      organizationId: ORG,
      donorName: "   ",
      itemDescription: "  Volunteer cleaning service  ",
      currency: "npr",
      receivedDate: "2026-11-22",
    });

    expect(recorded.donorName).toBe("Anonymous");
    expect(recorded.itemDescription).toBe("Volunteer cleaning service");
    expect(recorded.quantity).toBe(1);
    expect(recorded.estimatedValue).toBeNull();
    expect(recorded.currency).toBe("NPR");
  });

  test("rejects incomplete or impossible gift records", async () => {
    const inKind = service();
    const base = {
      organizationId: ORG,
      itemDescription: "Chairs",
      receivedDate: "2026-11-20",
    };

    await expect(
      inKind.record({ ...base, itemDescription: "   " }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, receivedDate: "2026-02-30" }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, receivedDate: "20/11/2026" }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, quantity: 0 }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, quantity: "many" }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, estimatedValue: -100 }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, currency: "RUPEE" }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      inKind.record({ ...base, organizationId: "" }),
    ).rejects.toThrow(BadRequestException);
  });

  test("lists gifts per branch and per organization only", async () => {
    const inKind = service();
    await inKind.record({
      organizationId: ORG,
      branchId: BRANCH_A,
      itemDescription: "Chairs",
      receivedDate: "2026-11-20",
    });
    await inKind.record({
      organizationId: ORG,
      branchId: BRANCH_B,
      itemDescription: "Sound cable",
      receivedDate: "2026-11-21",
    });
    await inKind.record({
      organizationId: OTHER_ORG,
      branchId: BRANCH_A,
      itemDescription: "Foreign gift",
      receivedDate: "2026-11-22",
    });

    const branchA = await inKind.list(ORG, BRANCH_A);
    expect(branchA.map((row) => row.itemDescription)).toEqual(["Chairs"]);

    const allOrg = await inKind.list(ORG, "ALL");
    expect(allOrg.map((row) => row.itemDescription)).toEqual([
      "Sound cable",
      "Chairs",
    ]);

    expect(await inKind.list(OTHER_ORG, "ALL")).toHaveLength(1);
  });

  test("exposes recording and listing through the finance controller", async () => {
    const inKind = service();
    const ctrl = controller(inKind);

    const created = await ctrl.recordInKind(
      {
        itemDescription: "Projector for youth hall",
        estimatedValue: 45000,
        receivedDate: "2026-11-23",
      },
      ORG,
      undefined,
      { tenantId: ORG, headers: {} },
    );
    expect(created.affectsCashBalance).toBe(false);
    expect(created.organizationId).toBe(ORG);

    const listed = await ctrl.getInKindDonations(ORG, undefined, {
      tenantId: ORG,
      headers: {},
    });
    expect(listed).toHaveLength(1);
    expect(listed[0].itemDescription).toBe("Projector for youth hall");

    const summary = await ctrl.getInKindSummary(ORG, undefined, {
      tenantId: ORG,
      headers: {},
    });
    expect(summary.cashReceipts).toBe(0);
    expect(summary.estimatedValue).toBe(45000);
  });

  test("rejects cross-tenant branch recording of in-kind gifts", async () => {
    const ctrl = controller();
    await expect(
      ctrl.recordInKind(
        {
          itemDescription: "Chairs",
          receivedDate: "2026-11-20",
        },
        ORG,
        "other-tenant-branch",
        { tenantId: ORG, headers: {} },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
