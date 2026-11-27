import { Injectable, Optional } from "@nestjs/common";
import { FundRepository } from "../repositories/fund.repository";
import { VoucherRepository } from "../repositories/voucher.repository";

export interface FundBalanceDto {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  type: string;
  color?: string;
  currentBalance: number;
  budgetAmount: number;
  netIncome: number;
  netExpense: number;
}

@Injectable()
export class GetFundBalancesService {
  constructor(
    private readonly fundRepository: FundRepository,
    @Optional() private readonly voucherRepository?: VoucherRepository,
  ) {}

  async execute(tenantId: string, fiscalYearBs?: string): Promise<FundBalanceDto[]> {
    const funds = await this.fundRepository.findAll(tenantId);
    let vouchers: any[] = [];
    if (this.voucherRepository) {
      vouchers = await this.voucherRepository.findAll(tenantId);
    }

    return funds.map((f) => {
      const fundVouchers = vouchers.filter(
        (v) =>
          v.fundId === f.id &&
          (!fiscalYearBs || v.fiscalYearBs === fiscalYearBs),
      );

      const netIncome = fundVouchers
        .filter((v) => v.type === "RECEIPT")
        .reduce((sum, v) => sum + Number(v.totalAmount), 0);

      const netExpense = fundVouchers
        .filter((v) => v.type === "PAYMENT")
        .reduce((sum, v) => sum + Number(v.totalAmount), 0);

      return {
        id: f.id,
        organizationId: (f as any).organizationId || tenantId,
        name: f.name,
        code: f.code,
        type: f.type,
        color: (f as any).color || "#4F46E5",
        currentBalance: f.currentBalance,
        budgetAmount: f.budgetAmount,
        netIncome,
        netExpense,
      };
    });
  }
}
