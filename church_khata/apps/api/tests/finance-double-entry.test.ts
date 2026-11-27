import { describe, expect, test } from "bun:test";
import { FundRepository } from "../src/modules/finance/repositories/fund.repository";
import { VoucherRepository } from "../src/modules/finance/repositories/voucher.repository";
import { GivingBatchRepository } from "../src/modules/finance/repositories/giving-batch.repository";
import { RecordOfferingService } from "../src/modules/finance/services/record-offering.service";
import { RecordExpenseService } from "../src/modules/finance/services/record-expense.service";
import { GetFundBalancesService } from "../src/modules/finance/services/get-fund-balances.service";

describe("Smart Khata Finance Double-Entry Engine", () => {
  const fundRepo = new FundRepository();
  const voucherRepo = new VoucherRepository();
  const batchRepo = new GivingBatchRepository();

  test("RecordOfferingService rejects self-counting by same user", async () => {
    const service = new RecordOfferingService(fundRepo, voucherRepo, batchRepo);
    expect(
      service.execute({
        tenantId: "t1",
        branchId: "b1",
        fundId: "fund-gen",
        cashAmount: 5000,
        digitalAmount: 0,
        counter1UserId: "user-1",
        counter2UserId: "user-1",
        counter2Pin: "1234",
        dateBs: "2083-08-01",
      }),
    ).rejects.toThrow("Internal Control Violation");
  });

  test("RecordOfferingService saves unposted draft when PIN is invalid", async () => {
    const service = new RecordOfferingService(fundRepo, voucherRepo, batchRepo);
    const result = await service.execute({
      tenantId: "t1",
      branchId: "b1",
      fundId: "fund-gen",
      cashAmount: 5000,
      digitalAmount: 2000,
      counter1UserId: "user-1",
      counter2UserId: "user-2",
      counter2Pin: "0000",
      dateBs: "2083-08-01",
    });

    expect(result.success).toBe(false);
    expect(result.status).toBe("DRAFT_PENDING_VERIFICATION");
    expect(result.totalAmount).toBe(7000);
  });

  test("RecordOfferingService posts balanced double-entry voucher on verified PIN", async () => {
    const service = new RecordOfferingService(fundRepo, voucherRepo, batchRepo);
    const initialFund = await fundRepo.findById("fund-gen");
    const initialBal = initialFund?.currentBalance || 0;

    const result = await service.execute({
      tenantId: "t1",
      branchId: "b1",
      fundId: "fund-gen",
      cashAmount: 10000,
      digitalAmount: 5000,
      counter1UserId: "user-1",
      counter2UserId: "user-2",
      counter2Pin: "1234",
      dateBs: "2083-08-01",
      memo: "Sunday Tithe & General Offering",
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe("POSTED_TO_GENERAL_LEDGER");
    expect(result.totalAmount).toBe(15000);
    expect(result.newBalance).toBe(initialBal + 15000);

    const vouchers = await voucherRepo.findAll("t1");
    expect(vouchers.length).toBeGreaterThan(0);
    expect(vouchers[0].type).toBe("RECEIPT");
  });

  test("RecordExpenseService triggers executive approval flag for expenses > NPR 10,000", async () => {
    const service = new RecordExpenseService(fundRepo, voucherRepo);

    const smallExp = await service.execute({
      tenantId: "t1",
      branchId: "b1",
      fundId: "fund-gen",
      amount: 3500,
      category: "UTILITIES",
      recordedBy: "admin-1",
      dateBs: "2083-08-02",
      notes: "Monthly Internet Bill",
    });

    expect(smallExp.success).toBe(true);
    expect(smallExp.requiresApproval).toBe(false);
    expect(smallExp.status).toBe("POSTED_TO_GENERAL_LEDGER");

    const largeExp = await service.execute({
      tenantId: "t1",
      branchId: "b1",
      fundId: "fund-gen",
      amount: 25000,
      category: "EQUIPMENT",
      recordedBy: "admin-1",
      dateBs: "2083-08-03",
      notes: "Sanctuary Speaker Replacement",
    });

    expect(largeExp.success).toBe(true);
    expect(largeExp.requiresApproval).toBe(true);
    expect(largeExp.status).toBe("PENDING_APPROVAL");
  });

  test("GetFundBalancesService aggregates fund balances with fiscal year awareness", async () => {
    const service = new GetFundBalancesService(fundRepo, voucherRepo);
    const balances = await service.execute("t1", "2083/84");

    expect(balances.length).toBeGreaterThan(0);
    const genFund = balances.find((b) => b.code === "GEN-01");
    expect(genFund).toBeDefined();
    expect(genFund!.currentBalance).toBeGreaterThan(0);
  });
});
