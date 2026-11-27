import { Injectable, Optional } from "@nestjs/common";
import { FundRepository } from "../repositories/fund.repository";
import { VoucherRepository } from "../repositories/voucher.repository";
import { parseNepaliFiscalYear } from "../../../common/utils/nepali-date";
import { generateVoucherNo } from "../utils/voucher-no";

export class RecordExpenseDto {
  tenantId?: string;
  branchId?: string;
  fundId!: string;
  amount!: number;
  category!: string;
  recordedBy!: string;
  dateBs!: string;
  notes?: string;
  receiptUrl?: string;
}

@Injectable()
export class RecordExpenseService {
  constructor(
    private readonly fundRepository: FundRepository,
    @Optional() private readonly voucherRepository?: VoucherRepository,
  ) {}

  async execute(dto: RecordExpenseDto) {
    if (dto.amount <= 0) {
      throw new Error("Expense amount must be greater than zero.");
    }

    const fund = await this.fundRepository.findById(dto.fundId);
    if (!fund) {
      throw new Error(`Fund not found with id: ${dto.fundId}`);
    }

    // Restriction check
    if (fund.type === "RESTRICTED" && !dto.notes && !dto.category) {
      throw new Error("Restricted funds require clear category and expenditure justification.");
    }

    const requiresApproval = dto.amount > 10000;
    const fiscalYearBs = parseNepaliFiscalYear(dto.dateBs);

    // Update fund balance
    const updated = await this.fundRepository.updateBalance(dto.fundId, -dto.amount);

    let voucherRecord = null;
    if (this.voucherRepository) {
      const tenant = dto.tenantId || "default-tenant";
      voucherRecord = await this.voucherRepository.createVoucher({
        organizationId: tenant,
        branchId: dto.branchId || "default-branch",
        fundId: dto.fundId,
        voucherNo: generateVoucherNo("EXP", tenant),
        type: "PAYMENT",
        date: new Date().toISOString().split("T")[0],
        dateBs: dto.dateBs,
        fiscalYearBs,
        narration: dto.notes || `Expense for ${dto.category}`,
        totalAmount: dto.amount,
        receiptUrl: dto.receiptUrl,
      });
    }

    return {
      success: true,
      transactionId: voucherRecord?.id || `tx-exp-${Date.now()}`,
      fundId: dto.fundId,
      fundName: fund.name,
      amount: dto.amount,
      newBalance: updated.newBalance,
      requiresApproval,
      status: requiresApproval ? "PENDING_APPROVAL" : "POSTED_TO_GENERAL_LEDGER",
    };
  }
}
