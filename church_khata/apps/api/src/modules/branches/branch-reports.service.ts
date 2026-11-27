import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  Inject,
} from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { schema } from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../database/drizzle.provider";
import {
  ConfigureBranchReportGrantDto,
  ReportRecipientScope,
} from "./dto/configure-branch-report-grant.dto";

const ALLOWED_FIELD_KEYS = new Set([
  "finance.receipts",
  "finance.payments",
  "finance.netBalance",
  "members.count",
  "members.activeCount",
]);

type BranchLike = {
  id: string;
  organizationId: string;
  isMainBranch: boolean;
  isActive: boolean;
};

type GrantLike = {
  sourceBranchId: string;
  organizationId: string;
  enabled: boolean;
  recipientScope: ReportRecipientScope;
  recipientBranchIds: string[];
  allowedFieldKeys: string[];
};

@Injectable()
export class BranchReportsService {
  constructor(@Optional() @Inject(DRIZZLE_DB) private readonly db?: DrizzleDb) {}

  private get memoryStore(): any | undefined {
    const candidate = this.db as any;
    return Array.isArray(candidate?.branches) && Array.isArray(candidate?.grants)
      ? candidate
      : undefined;
  }

  private async findBranch(
    organizationId: string,
    branchId: string,
  ): Promise<BranchLike | null> {
    const memory = this.memoryStore;
    if (memory) {
      return memory.branches.find(
        (branch: BranchLike) =>
          branch.id === branchId && branch.organizationId === organizationId,
      ) ?? null;
    }
    if (!this.db) return null;
    return (await this.db.query.branch.findFirst({
      where: and(
        eq(schema.branch.id, branchId),
        eq(schema.branch.organizationId, organizationId),
      ),
    })) ?? null;
  }

  private async activeMainBranches(organizationId: string): Promise<BranchLike[]> {
    const memory = this.memoryStore;
    if (memory) {
      return memory.branches.filter(
        (branch: BranchLike) =>
          branch.organizationId === organizationId &&
          branch.isMainBranch === true &&
          branch.isActive !== false,
      );
    }
    if (!this.db) return [];
    return (await this.db
      .select()
      .from(schema.branch)
      .where(
        and(
          eq(schema.branch.organizationId, organizationId),
          eq(schema.branch.isMainBranch, true),
          eq(schema.branch.isActive, true),
        ),
      )) as BranchLike[];
  }

  /**
   * The head church recipient is only unambiguous when the tenant has exactly one
   * active main branch. Legacy tenants with several main branches receive nothing
   * under HEAD scope until their hierarchy is corrected.
   */
  private async isHeadRecipient(
    organizationId: string,
    recipient: BranchLike,
    sourceBranchId: string,
  ): Promise<boolean> {
    if (recipient.id === sourceBranchId || recipient.isMainBranch !== true) {
      return false;
    }
    const mains = await this.activeMainBranches(organizationId);
    return mains.length === 1 && mains[0].id === recipient.id;
  }

  private async requireActiveBranch(organizationId: string, branchId: string) {
    const branch = await this.findBranch(organizationId, branchId);
    if (!branch || branch.isActive === false) {
      throw new ForbiddenException(
        "Forbidden: branch does not belong to this tenant or is inactive.",
      );
    }
    return branch;
  }

  private validateDto(dto: ConfigureBranchReportGrantDto) {
    if (!dto || typeof dto !== "object" || typeof dto.enabled !== "boolean") {
      throw new BadRequestException("Field 'enabled' must be a boolean.");
    }
    if (!["HEAD", "ALL", "SELECTED"].includes(dto.recipientScope)) {
      throw new BadRequestException(
        "Field 'recipientScope' must be HEAD, ALL, or SELECTED.",
      );
    }
    if (!Array.isArray(dto.allowedFieldKeys) || dto.allowedFieldKeys.length === 0) {
      throw new BadRequestException("At least one allowed report field is required.");
    }
    const allowedFieldKeys = [...new Set(dto.allowedFieldKeys)];
    if (allowedFieldKeys.some((key) => typeof key !== "string" || !ALLOWED_FIELD_KEYS.has(key))) {
      throw new BadRequestException("Unsupported report field requested.");
    }
    const suppliedRecipients = dto.recipientBranchIds ?? [];
    if (!Array.isArray(suppliedRecipients) || suppliedRecipients.some((id) => typeof id !== "string")) {
      throw new BadRequestException("Field 'recipientBranchIds' must be an array of IDs.");
    }
    const recipientBranchIds = [...new Set(suppliedRecipients)];
    if (dto.recipientScope === "SELECTED" && recipientBranchIds.length === 0) {
      throw new BadRequestException("SELECTED sharing requires at least one recipient branch.");
    }
    if (dto.recipientScope !== "SELECTED" && recipientBranchIds.length > 0) {
      throw new BadRequestException("recipientBranchIds is only valid with SELECTED sharing.");
    }
    return {
      enabled: dto.enabled,
      recipientScope: dto.recipientScope as ReportRecipientScope,
      recipientBranchIds,
      allowedFieldKeys,
    };
  }

  async configureGrant(
    organizationId: string,
    sourceBranchId: string,
    dto: ConfigureBranchReportGrantDto,
  ): Promise<GrantLike> {
    const source = await this.requireActiveBranch(organizationId, sourceBranchId);
    const validated = this.validateDto(dto);
    for (const recipientId of validated.recipientBranchIds) {
      if (recipientId === source.id) {
        throw new BadRequestException("A branch cannot grant a report to itself.");
      }
      await this.requireActiveBranch(organizationId, recipientId);
    }
    const grant: GrantLike = { sourceBranchId: source.id, organizationId, ...validated };
    const memory = this.memoryStore;
    if (memory) {
      const index = memory.grants.findIndex(
        (item: GrantLike) => item.sourceBranchId === source.id,
      );
      if (index >= 0) memory.grants[index] = grant;
      else memory.grants.push(grant);
      return grant;
    }
    if (!this.db) throw new NotFoundException("Report grant storage is unavailable.");
    await this.db
      .insert(schema.branchReportGrant)
      .values(grant)
      .onConflictDoUpdate({
        target: schema.branchReportGrant.sourceBranchId,
        set: { ...validated, updatedAt: new Date() },
      });
    return grant;
  }

  private async findGrant(organizationId: string, sourceBranchId: string) {
    const memory = this.memoryStore;
    if (memory) {
      return memory.grants.find(
        (item: GrantLike) =>
          item.organizationId === organizationId && item.sourceBranchId === sourceBranchId,
      ) as GrantLike | undefined;
    }
    if (!this.db) return undefined;
    return await this.db.query.branchReportGrant.findFirst({
      where: and(
        eq(schema.branchReportGrant.organizationId, organizationId),
        eq(schema.branchReportGrant.sourceBranchId, sourceBranchId),
      ),
    });
  }

  async getGrantConfiguration(organizationId: string, sourceBranchId: string) {
    const source = await this.requireActiveBranch(organizationId, sourceBranchId);
    const grant = await this.findGrant(organizationId, source.id);
    const config = grant ?? {
      sourceBranchId: source.id,
      enabled: false,
      recipientScope: "HEAD" as const,
      recipientBranchIds: [],
      allowedFieldKeys: [],
    };
    return {
      sourceBranchId: config.sourceBranchId,
      enabled: config.enabled,
      recipientScope: config.recipientScope,
      recipientBranchIds: config.recipientBranchIds,
      allowedFieldKeys: config.allowedFieldKeys,
    };
  }

  private async aggregates(organizationId: string, sourceBranchId: string) {
    const memory = this.memoryStore;
    if (memory) {
      return memory.totals[sourceBranchId] ?? {
        receipts: 0, payments: 0, memberCount: 0, activeMemberCount: 0,
      };
    }
    if (!this.db) return { receipts: 0, payments: 0, memberCount: 0, activeMemberCount: 0 };
    const [vouchers, members] = await Promise.all([
      this.db.select({ type: schema.voucher.type, totalAmount: schema.voucher.totalAmount })
        .from(schema.voucher)
        .where(and(
          eq(schema.voucher.organizationId, organizationId),
          eq(schema.voucher.branchId, sourceBranchId),
          eq(schema.voucher.status, "POSTED"),
        )),
      this.db.select({ memberStatus: schema.member.memberStatus })
        .from(schema.member)
        .where(and(
          eq(schema.member.organizationId, organizationId),
          eq(schema.member.branchId, sourceBranchId),
        )),
    ]);
    const receipts = vouchers.filter((voucher) => voucher.type === "RECEIPT")
      .reduce((sum, voucher) => sum + Number(voucher.totalAmount), 0);
    const payments = vouchers.filter((voucher) => voucher.type === "PAYMENT")
      .reduce((sum, voucher) => sum + Number(voucher.totalAmount), 0);
    return {
      receipts,
      payments,
      memberCount: members.length,
      activeMemberCount: members.filter((member) => member.memberStatus === "ACTIVE").length,
    };
  }

  async getSharedReport(
    organizationId: string,
    sourceBranchId: string,
    recipientBranchId: string,
  ): Promise<{ sourceBranchId: string; fields: Record<string, number> }> {
    const source = await this.requireActiveBranch(organizationId, sourceBranchId);
    const recipient = await this.requireActiveBranch(organizationId, recipientBranchId);
    const grant = await this.findGrant(organizationId, source.id);
    if (!grant?.enabled) {
      throw new ForbiddenException("Forbidden: this branch has not shared a report.");
    }
    const permitted =
      (grant.recipientScope === "HEAD" &&
        (await this.isHeadRecipient(organizationId, recipient, source.id))) ||
      (grant.recipientScope === "ALL" && recipient.id !== source.id) ||
      (grant.recipientScope === "SELECTED" && grant.recipientBranchIds.includes(recipient.id));
    if (!permitted) {
      throw new ForbiddenException("Forbidden: this report was not shared with this branch.");
    }
    const totals = await this.aggregates(organizationId, source.id);
    const values: Record<string, number> = {
      "finance.receipts": totals.receipts,
      "finance.payments": totals.payments,
      "finance.netBalance": totals.receipts - totals.payments,
      "members.count": totals.memberCount,
      "members.activeCount": totals.activeMemberCount,
    };
    return {
      sourceBranchId: source.id,
      fields: Object.fromEntries(grant.allowedFieldKeys.map((key) => [key, values[key]])),
    };
  }
}
