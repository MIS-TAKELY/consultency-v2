import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  Headers,
  Req,
  Inject,
  Optional,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { eq } from "drizzle-orm";
import { schema } from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { RecordOfferingService } from "../services/record-offering.service";
import { RecordExpenseService } from "../services/record-expense.service";
import { GetFundBalancesService } from "../services/get-fund-balances.service";
import { VoucherRepository } from "../repositories/voucher.repository";
import { FundRepository } from "../repositories/fund.repository";
import { generateVoucherNo } from "../utils/voucher-no";
import { RecordInKindService } from "../services/record-inkind.service";
import { SetupOpeningBalancesService } from "../services/setup-opening-balances.service";
import { ImportHistoricalGivingService } from "../services/import-historical-giving.service";
import { ChartOfAccountsService } from "../services/chart-of-accounts.service";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller("api/v1/finance")
@UseGuards(TenantContextGuard)
export class FinanceController {
  constructor(
    private readonly recordOfferingService: RecordOfferingService,
    private readonly recordExpenseService: RecordExpenseService,
    private readonly getFundBalancesService: GetFundBalancesService,
    private readonly voucherRepository: VoucherRepository,
    private readonly fundRepository: FundRepository,
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
    @Optional()
    private inKindService?: RecordInKindService,
    @Optional()
    private openingBalancesService?: SetupOpeningBalancesService,
    @Optional()
    private historicalGivingService?: ImportHistoricalGivingService,
    @Optional()
    private chartOfAccountsService?: ChartOfAccountsService,
  ) {}

  private getHistoricalGiving(): ImportHistoricalGivingService {
    if (!this.historicalGivingService) {
      this.historicalGivingService = new ImportHistoricalGivingService(this.db);
    }
    return this.historicalGivingService;
  }

  private getInKind(): RecordInKindService {
    if (!this.inKindService) {
      this.inKindService = new RecordInKindService(this.db);
    }
    return this.inKindService;
  }

  private getOpeningBalances(): SetupOpeningBalancesService {
    if (!this.openingBalancesService) {
      this.openingBalancesService = new SetupOpeningBalancesService(this.db);
    }
    return this.openingBalancesService;
  }

  private getChartOfAccounts(): ChartOfAccountsService {
    if (!this.chartOfAccountsService) {
      this.chartOfAccountsService = new ChartOfAccountsService(this.db);
    }
    return this.chartOfAccountsService;
  }

  private async resolveOrganizationId(tenantId: string): Promise<string> {
    if (!this.db) return tenantId;
    const resolved = await resolveTenantOrganization(this.db, tenantId);
    return resolved.organizationId;
  }

  private async validateBranchForTenant(
    tenantId: string,
    branchId?: string,
  ): Promise<string | undefined> {
    const trimmedBranchId = typeof branchId === "string" ? branchId.trim() : "";
    if (
      !trimmedBranchId ||
      trimmedBranchId === "default-branch" ||
      trimmedBranchId === "ALL"
    ) {
      return undefined;
    }

    if (this.db) {
      const resolved = await resolveTenantOrganization(this.db, tenantId);
      if (
        trimmedBranchId === tenantId ||
        trimmedBranchId === resolved.organizationId
      ) {
        return undefined;
      }
      if (!UUID_REGEX.test(trimmedBranchId)) {
        throw new ForbiddenException(
          "Forbidden: cross-tenant branch recording rejected",
        );
      }
      const branchRow = await this.db.query.branch.findFirst({
        where: eq(schema.branch.id, trimmedBranchId),
      });
      if (!branchRow || branchRow.organizationId !== resolved.organizationId) {
        throw new ForbiddenException(
          "Forbidden: cross-tenant branch recording rejected",
        );
      }
      return branchRow.id;
    }

    if (trimmedBranchId !== tenantId) {
      throw new ForbiddenException(
        "Forbidden: cross-tenant branch recording rejected",
      );
    }
    return undefined;
  }

  @Post("offering")
  @HttpCode(HttpStatus.CREATED)
  async recordOffering(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      branchId,
    );

    const numAmount = Number(
      body.amount ?? (Number(body.cashAmount || 0) + Number(body.digitalAmount || 0)),
    );
    if (isNaN(numAmount) || numAmount <= 0) {
      throw new BadRequestException("Amount must be greater than 0");
    }

    if (!body.fundId) {
      throw new BadRequestException("Field 'fundId' is required");
    }

    const fund = await this.fundRepository.findById(body.fundId, effectiveTenantId);
    if (!fund) {
      throw new BadRequestException("Fund not found for current tenant");
    }

    // Support dual-counter internal control flow when counters are supplied
    if (body.counter1UserId && body.counter2UserId) {
      return await this.recordOfferingService.execute({
        ...body,
        tenantId: effectiveTenantId,
        branchId: validatedBranchId || "default-branch",
      });
    }

    // Contract payload flow: create voucher before updating balance so 409/errors cannot drift fund balance
    const explicitVoucherNo =
      typeof body.voucherNo === "string" ? body.voucherNo.trim() : "";
    const assignedVoucherNo =
      explicitVoucherNo || generateVoucherNo("VCH", effectiveTenantId);

    const created = await this.voucherRepository.createVoucher({
      organizationId: effectiveTenantId,
      branchId: validatedBranchId,
      fundId: body.fundId,
      voucherNo: assignedVoucherNo,
      type: "OFFERING",
      date: body.date || new Date().toISOString().split("T")[0],
      totalAmount: numAmount,
      narration: body.description || "Offering entry",
    });

    await this.fundRepository.updateBalance(
      body.fundId,
      numAmount,
      effectiveTenantId,
    );

    return {
      id: created.id,
      organizationId: created.organizationId || effectiveTenantId,
      branchId: created.branchId ?? validatedBranchId ?? null,
      voucherNo: assignedVoucherNo,
      fundId: body.fundId,
      type: "OFFERING",
      amount: numAmount,
      date: body.date || new Date().toISOString().split("T")[0],
      description: body.description || "Offering entry",
    };
  }

  @Post("expense")
  @HttpCode(HttpStatus.CREATED)
  async recordExpense(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      branchId,
    );

    const numAmount = Number(body.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      throw new BadRequestException("Amount must be greater than 0");
    }

    if (!body.fundId) {
      throw new BadRequestException("Field 'fundId' is required");
    }

    const fund = await this.fundRepository.findById(body.fundId, effectiveTenantId);
    if (!fund) {
      throw new BadRequestException("Fund not found for current tenant");
    }

    if (body.category && body.recordedBy) {
      return await this.recordExpenseService.execute({
        ...body,
        tenantId: effectiveTenantId,
        branchId: validatedBranchId || "default-branch",
      });
    }

    const explicitVoucherNo =
      typeof body.voucherNo === "string" ? body.voucherNo.trim() : "";
    const assignedVoucherNo =
      explicitVoucherNo || generateVoucherNo("VCH-EXP", effectiveTenantId);

    const created = await this.voucherRepository.createVoucher({
      organizationId: effectiveTenantId,
      branchId: validatedBranchId,
      fundId: body.fundId,
      voucherNo: assignedVoucherNo,
      type: "EXPENSE",
      date: body.date || new Date().toISOString().split("T")[0],
      totalAmount: numAmount,
      narration: body.description || "Expense entry",
    });

    await this.fundRepository.updateBalance(
      body.fundId,
      -numAmount,
      effectiveTenantId,
    );

    return {
      id: created.id,
      organizationId: created.organizationId || effectiveTenantId,
      branchId: created.branchId ?? validatedBranchId ?? null,
      voucherNo: assignedVoucherNo,
      fundId: body.fundId,
      type: "EXPENSE",
      amount: numAmount,
      date: body.date || new Date().toISOString().split("T")[0],
      description: body.description || "Expense entry",
    };
  }

  /**
   * Records a donated item or service. No voucher, ledger entry or fund balance is
   * created, so the gift never appears as cash received.
   */
  @Post("inkind")
  @HttpCode(HttpStatus.CREATED)
  async recordInKind(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      branchId,
    );
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getInKind().record({
      ...body,
      organizationId,
      branchId: validatedBranchId,
    });
  }

  @Get("inkind")
  async getInKindDonations(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Query("branchId") queryBranchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      queryBranchId,
    );
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getInKind().list(organizationId, validatedBranchId);
  }

  @Get("historical-giving/members")
  async getHistoricalGivingMembers(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getHistoricalGiving().listMembers(organizationId);
  }

  @Post("historical-giving/preview")
  @HttpCode(HttpStatus.OK)
  async previewHistoricalGiving(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getHistoricalGiving().preview(organizationId, {
      asOfDate: body?.asOfDate,
      rows: body?.rows,
    });
  }

  @Post("historical-giving/import")
  @HttpCode(HttpStatus.CREATED)
  async importHistoricalGiving(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      branchId,
    );
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getHistoricalGiving().import({
      ...body,
      organizationId,
      branchId: validatedBranchId,
    });
  }

  @Get("historical-giving/summary")
  async getHistoricalGivingSummary(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Query("memberId") memberId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getHistoricalGiving().summary(organizationId, memberId);
  }

  @Get("ledgers")
  async getLedgers(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getOpeningBalances().listLedgers(organizationId);
  }

  @Get("opening-balances")
  async getOpeningBalancesStatus(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Query("fiscalYearLabel") fiscalYearLabel?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getOpeningBalances().get(organizationId, fiscalYearLabel);
  }

  @Post("opening-balances")
  @HttpCode(HttpStatus.CREATED)
  async setupOpeningBalances(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      branchId,
    );
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getOpeningBalances().execute({
      ...body,
      organizationId,
      branchId: validatedBranchId,
    });
  }

  @Get("inkind/summary")
  async getInKindSummary(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Query("branchId") queryBranchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const validatedBranchId = await this.validateBranchForTenant(
      effectiveTenantId,
      queryBranchId,
    );
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getInKind().summarize(organizationId, validatedBranchId);
  }

  @Get("funds")
  async getFunds(
    @Query("fiscalYearBs") fiscalYearBs?: string,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    return await this.getFundBalancesService.execute(effectiveTenantId, fiscalYearBs);
  }

  @Get("vouchers")
  async getVouchers(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Query("organizationId") queryOrgId?: string,
    @Query("branchId") queryBranchId?: string,
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    let resolvedOrgId = effectiveTenantId;
    if (this.db) {
      const resolved = await resolveTenantOrganization(this.db, effectiveTenantId);
      resolvedOrgId = resolved.organizationId;
    }
    // Reject cross-tenant voucher exfiltration via query param (T4-02 Attack Vector 2)
    if (
      queryOrgId &&
      queryOrgId !== effectiveTenantId &&
      queryOrgId !== resolvedOrgId
    ) {
      return [];
    }
    // Branch-scoped cash book (Branch Head Smart Khata): validate and scope to branch
    const branchScope = await this.validateBranchForTenant(
      effectiveTenantId,
      queryBranchId,
    );
    return await this.voucherRepository.findAll(effectiveTenantId, branchScope);
  }

  @Get("vouchers/:id")
  async getVoucherById(
    @Param("id") id: string,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    let expectedOrgId = effectiveTenantId;
    if (this.db) {
      const resolved = await resolveTenantOrganization(this.db, effectiveTenantId);
      expectedOrgId = resolved.organizationId;
    }
    const voucher = await this.voucherRepository.findById(id, effectiveTenantId);
    if (!voucher || voucher.organizationId !== expectedOrgId) {
      throw new NotFoundException("Voucher not found or access denied");
    }
    return voucher;
  }

  @Get("chart-of-accounts")
  async getChartOfAccountsList(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getChartOfAccounts().list(organizationId);
  }

  @Post("chart-of-accounts")
  @HttpCode(HttpStatus.CREATED)
  async createChartOfAccounts(
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getChartOfAccounts().create(organizationId, body ?? {});
  }

  @Patch("chart-of-accounts/:id")
  async updateChartOfAccounts(
    @Param("id") id: string,
    @Body() body: any,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    const effectiveTenantId = req?.tenantId || tenantId;
    const organizationId = await this.resolveOrganizationId(effectiveTenantId);
    return await this.getChartOfAccounts().update(organizationId, id, body ?? {});
  }
}
