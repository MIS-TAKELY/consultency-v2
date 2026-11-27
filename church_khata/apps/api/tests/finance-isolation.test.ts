import { describe, expect, test, beforeEach } from "bun:test";
import { FundRepository } from "../src/modules/finance/repositories/fund.repository";
import { VoucherRepository } from "../src/modules/finance/repositories/voucher.repository";
import { GivingBatchRepository } from "../src/modules/finance/repositories/giving-batch.repository";
import { RecordOfferingService } from "../src/modules/finance/services/record-offering.service";
import { RecordExpenseService } from "../src/modules/finance/services/record-expense.service";
import { GetFundBalancesService } from "../src/modules/finance/services/get-fund-balances.service";
import { FinanceController } from "../src/modules/finance/controllers/finance.controller";
import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";

describe("Finance Isolation & Quarantining Test Suite", () => {
  let fundRepo: FundRepository;
  let voucherRepo: VoucherRepository;
  let batchRepo: GivingBatchRepository;
  let offeringService: RecordOfferingService;
  let expenseService: RecordExpenseService;
  let fundBalancesService: GetFundBalancesService;
  let controller: FinanceController;

  const tenantAlphaHead = "00000000-0000-0000-0001-000000000001";
  const tenantAlphaBranch1 = "00000000-0000-0000-0001-000000000002";
  const tenantBetaBranch1 = "00000000-0000-0000-0002-000000000002";

  const fundAlphaHead = "00000000-0000-0000-0001-000000000021";
  const fundAlphaBranch1 = "00000000-0000-0000-0001-000000000022";
  const fundBetaBranch1 = "00000000-0000-0000-0002-000000000021";

  beforeEach(() => {
    fundRepo = new FundRepository();
    voucherRepo = new VoucherRepository();
    batchRepo = new GivingBatchRepository();
    offeringService = new RecordOfferingService(fundRepo, voucherRepo, batchRepo);
    expenseService = new RecordExpenseService(fundRepo, voucherRepo);
    fundBalancesService = new GetFundBalancesService(fundRepo, voucherRepo);
    controller = new FinanceController(
      offeringService,
      expenseService,
      fundBalancesService,
      voucherRepo,
      fundRepo,
    );
  });

  describe("Voucher Isolation & Direct Lookup", () => {
    test("allows voucher retrieval when caller tenant owns the voucher", async () => {
      // voucherA1_1 belongs to tenantAlphaBranch1
      const voucher = await controller.getVoucherById(
        "00000000-0000-0000-0001-000000000031",
        tenantAlphaBranch1,
      );
      expect(voucher).toBeDefined();
      expect(voucher.voucherNo).toBe("VCH-A1-100");
      expect(voucher.organizationId).toBe(tenantAlphaBranch1);
    });

    test("blocks cross-tenant voucher retrieval by ID with 404 NotFoundException", async () => {
      // tenantAlphaHead attempts to fetch secret voucher of branchA1
      expect(
        controller.getVoucherById("v-secret-999", tenantAlphaHead),
      ).rejects.toThrow(NotFoundException);

      // foreign Beta tenant attempts to fetch secret voucher of branchA1
      expect(
        controller.getVoucherById("v-secret-999", tenantBetaBranch1),
      ).rejects.toThrow(NotFoundException);
    });

    test("GET /vouchers returns only caller tenant vouchers", async () => {
      const vouchers = await controller.getVouchers(tenantAlphaBranch1);
      expect(Array.isArray(vouchers)).toBe(true);
      expect(vouchers.length).toBeGreaterThan(0);
      for (const v of vouchers) {
        expect(v.organizationId).toBe(tenantAlphaBranch1);
      }
    });

    test("GET /vouchers blocks cross-tenant exfiltration via query parameter by returning empty list", async () => {
      // Beta tenant queries with ?organizationId=AlphaBranch1
      const leaked = await controller.getVouchers(
        tenantBetaBranch1,
        tenantAlphaBranch1,
      );
      expect(leaked).toEqual([]);
    });
  });

  describe("Fund Balances & Quarantining", () => {
    test("clean tenant does not leak global mock funds", async () => {
      const cleanTenantId = "00000000-clean-0000-0000-000000000099";
      const funds = await fundRepo.findAll(cleanTenantId);
      expect(funds).toEqual([]);
    });

    test("getFundBalancesService returns organizationId on all fund items", async () => {
      const balances = await fundBalancesService.execute(tenantAlphaBranch1);
      expect(balances.length).toBeGreaterThan(0);
      for (const b of balances) {
        expect(b.organizationId).toBe(tenantAlphaBranch1);
      }
    });

    test("fund balance update enforces organizationId ownership", async () => {
      // Alpha Branch 1 cannot update fund of Beta Branch 1
      expect(
        fundRepo.updateBalance(fundBetaBranch1, 500, tenantAlphaBranch1),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("Transaction Recording & Branch Check Hardening", () => {
    test("records offering voucher independently with status 201 Created", async () => {
      const initialFund = await fundRepo.findById(fundAlphaBranch1, tenantAlphaBranch1);
      const initialBalance = initialFund!.currentBalance;

      const res = await controller.recordOffering(
        {
          fundId: fundAlphaBranch1,
          amount: 5000.0,
          description: "Mission Offering",
        },
        tenantAlphaBranch1,
      );

      expect(res.id).toBeDefined();
      expect(res.organizationId).toBe(tenantAlphaBranch1);
      expect(res.amount).toBe(5000.0);
      expect(res.type).toBe("OFFERING");

      const afterFund = await fundRepo.findById(fundAlphaBranch1, tenantAlphaBranch1);
      expect(afterFund!.currentBalance).toBe(initialBalance + 5000.0);
    });

    test("records expense voucher independently and updates balance with decimal precision", async () => {
      const initialFund = await fundRepo.findById(fundAlphaBranch1, tenantAlphaBranch1);
      const initialBalance = initialFund!.currentBalance;

      const precisionAmount = 1250.7525;
      const res = await controller.recordExpense(
        {
          fundId: fundAlphaBranch1,
          amount: precisionAmount,
          description: "Utility Expense",
        },
        tenantAlphaBranch1,
      );

      expect(res.id).toBeDefined();
      expect(res.organizationId).toBe(tenantAlphaBranch1);
      expect(res.amount).toBe(precisionAmount);
      expect(res.type).toBe("EXPENSE");

      const afterFund = await fundRepo.findById(fundAlphaBranch1, tenantAlphaBranch1);
      expect(afterFund!.currentBalance).toBe(
        Number((initialBalance - precisionAmount).toFixed(4)),
      );
    });

    test("rejects zero or negative amount in financial transactions", async () => {
      expect(
        controller.recordOffering(
          { fundId: fundAlphaBranch1, amount: 0 },
          tenantAlphaBranch1,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        controller.recordExpense(
          { fundId: fundAlphaBranch1, amount: -100 },
          tenantAlphaBranch1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    test("rejects cross-tenant fund usage", async () => {
      // Branch Alpha 1 tries to spend from Branch Beta 1's fund
      expect(
        controller.recordExpense(
          { fundId: fundBetaBranch1, amount: 1000 },
          tenantAlphaBranch1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    test("rejects cross-tenant branch recording with 403 Forbidden", async () => {
      // Head Church attempts to record transaction passing sub-branch ID in branch header
      expect(
        controller.recordOffering(
          { fundId: fundAlphaHead, amount: 2000 },
          tenantAlphaHead,
          tenantAlphaBranch1,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
