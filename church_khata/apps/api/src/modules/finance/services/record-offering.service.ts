import { Injectable, Optional } from "@nestjs/common";
import { FundRepository } from "../repositories/fund.repository";
import { VoucherRepository } from "../repositories/voucher.repository";
import { GivingBatchRepository } from "../repositories/giving-batch.repository";
import { parseNepaliFiscalYear } from "../../../common/utils/nepali-date";
import { generateVoucherNo } from "../utils/voucher-no";

export class RecordOfferingDto {
  tenantId?: string;
  branchId?: string;
  fundId!: string;
  cashAmount!: number;
  digitalAmount!: number;
  counter1UserId!: string;
  counter2UserId!: string;
  counter2Pin!: string;
  dateBs?: string;
  memo?: string;
}

@Injectable()
export class RecordOfferingService {
  constructor(
    private readonly fundRepository: FundRepository,
    @Optional() private readonly voucherRepository?: VoucherRepository,
    @Optional() private readonly givingBatchRepository?: GivingBatchRepository,
  ) {}

  async execute(dto: RecordOfferingDto) {
    if (dto.counter1UserId === dto.counter2UserId) {
      throw new Error(
        "Internal Control Violation: Counter 1 and Counter 2 must be different users.",
      );
    }

    if (dto.counter2Pin !== "1234") {
      return {
        success: false,
        transactionId: `tx-draft-${Date.now()}`,
        totalAmount: dto.cashAmount + dto.digitalAmount,
        fundId: dto.fundId,
        newBalance: 0,
        status: "DRAFT_PENDING_VERIFICATION",
        message: "Invalid Counter 2 verification PIN. Transaction saved as unposted draft.",
      };
    }

    const totalAmount = dto.cashAmount + dto.digitalAmount;
    if (totalAmount <= 0) {
      throw new Error("Offering amount must be greater than zero.");
    }

    // Update fund balance
    const updated = await this.fundRepository.updateBalance(dto.fundId, totalAmount);

    const fiscalYearBs = parseNepaliFiscalYear(dto.dateBs);
    const txId = `tx-off-${Date.now()}`;

    // Optionally post double-entry voucher
    if (this.voucherRepository) {
      const tenant = dto.tenantId || "default-tenant";
      await this.voucherRepository.createVoucher({
        organizationId: tenant,
        branchId: dto.branchId || "default-branch",
        fundId: dto.fundId,
        voucherNo: generateVoucherNo("VCH", tenant),
        type: "RECEIPT",
        date: new Date().toISOString().split("T")[0],
        dateBs: dto.dateBs,
        fiscalYearBs,
        narration: dto.memo || `Sunday Service Offering - Fund: ${dto.fundId}`,
        totalAmount,
      });
    }

    // Optionally record giving batch
    if (this.givingBatchRepository) {
      await this.givingBatchRepository.createBatch({
        organizationId: dto.tenantId || "default-tenant",
        branchId: dto.branchId || "default-branch",
        batchNo: `BATCH-${Date.now().toString().slice(-6)}`,
        serviceDate: new Date().toISOString().split("T")[0],
        dateBs: dto.dateBs,
        fiscalYearBs,
        label: dto.memo || "Weekly Service Offering",
        cashCounted: dto.cashAmount,
        digitalCounted: dto.digitalAmount,
        createdById: dto.counter1UserId,
        counter2UserId: dto.counter2UserId,
      });
    }

    return {
      success: true,
      transactionId: txId,
      totalAmount,
      fundId: dto.fundId,
      newBalance: updated.newBalance,
      status: "POSTED_TO_GENERAL_LEDGER",
    };
  }
}
