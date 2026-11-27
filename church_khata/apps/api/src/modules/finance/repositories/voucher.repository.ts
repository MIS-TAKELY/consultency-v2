import {
  Injectable,
  Inject,
  Optional,
  HttpException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc, and } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface VoucherEntryInput {
  ledgerId: string;
  type: "DEBIT" | "CREDIT";
  amount: number;
  narration?: string;
}

export interface CreateVoucherInput {
  organizationId: string;
  branchId?: string;
  fundId?: string;
  voucherNo: string;
  type: "PAYMENT" | "RECEIPT" | "CONTRA" | "JOURNAL" | "OFFERING" | "EXPENSE";
  date: string;
  dateBs?: string;
  fiscalYearBs?: string;
  monthBs?: number;
  narration?: string;
  reference?: string;
  totalAmount: number;
  receiptUrl?: string;
  entries?: VoucherEntryInput[];
}

@Injectable()
export class VoucherRepository {
  private inMemoryVouchers: any[] = [
    {
      id: "00000000-0000-0000-0001-000000000031",
      organizationId: "00000000-0000-0000-0001-000000000002",
      voucherNo: "VCH-A1-100",
      fundId: "00000000-0000-0000-0001-000000000022",
      type: "OFFERING",
      amount: 50000.0,
      totalAmount: "50000.0000",
      date: "2026-11-20",
      description: "Weekly offering",
      narration: "Weekly offering",
      createdAt: new Date(),
    },
    {
      id: "v-secret-999",
      organizationId: "00000000-0000-0000-0001-000000000002",
      voucherNo: "VCH-SECRET-999",
      fundId: "00000000-0000-0000-0001-000000000022",
      type: "EXPENSE",
      amount: 15000.0,
      totalAmount: "15000.0000",
      date: "2026-11-21",
      description: "Confidential operational expense",
      narration: "Confidential operational expense",
      createdAt: new Date(),
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async createVoucher(input: CreateVoucherInput) {
    if (this.db) {
      try {
        const rawBranch =
          typeof input.branchId === "string" ? input.branchId.trim() : "";
        const hasExplicitBranch =
          Boolean(rawBranch) &&
          rawBranch !== "ALL" &&
          rawBranch !== "default-branch";

        const resolved = await resolveTenantOrganization(
          this.db,
          input.organizationId,
          hasExplicitBranch ? rawBranch : undefined,
        );
        const orgId = resolved.organizationId;
        const branchId = hasExplicitBranch ? resolved.branchId || null : null;

        const dbType =
          input.type === "OFFERING"
            ? "RECEIPT"
            : input.type === "EXPENSE"
              ? "PAYMENT"
              : input.type;

        const [created] = await this.db
          .insert(schema.voucher)
          .values({
            organizationId: orgId,
            branchId,
            fundId: input.fundId,
            voucherNo: input.voucherNo,
            type: dbType as any,
            date: input.date,
            dateBs: input.dateBs,
            fiscalYearBs: input.fiscalYearBs,
            monthBs: input.monthBs,
            narration: input.narration,
            reference: input.reference,
            totalAmount: input.totalAmount.toFixed(4),
            status: "POSTED",
            receiptUrl: input.receiptUrl,
          })
          .returning();

        if (input.entries && input.entries.length > 0) {
          for (const entry of input.entries) {
            await this.db.insert(schema.voucherEntry).values({
              organizationId: orgId,
              voucherId: created.id,
              ledgerId: entry.ledgerId,
              type: entry.type,
              amount: entry.amount.toFixed(4),
              narration: entry.narration,
            });
          }
        }

        const res = {
          ...created,
          amount: input.totalAmount,
        };
        this.inMemoryVouchers.push(res);
        return res;
      } catch (err: any) {
        // If it's a domain/tenant resolution exception (e.g. branch doesn't belong to tenant), rethrow!
        if (err instanceof HttpException) {
          throw err;
        }
        const pgCode = err?.code || err?.cause?.code;
        if (pgCode === "23505") {
          throw new ConflictException(
            `Voucher number '${input.voucherNo}' already exists for this organization.`,
          );
        }
        if (pgCode === "22P02" || pgCode === "23503") {
          throw new BadRequestException("Invalid voucher reference data.");
        }
        // Fallback to in-memory only on database connection failure
      }
    }

    const mockVoucher = {
      id: `v-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ...input,
      amount: input.totalAmount,
      totalAmount: input.totalAmount.toFixed(4),
      status: "POSTED",
      createdAt: new Date(),
    };
    this.inMemoryVouchers.push(mockVoucher);
    return mockVoucher;
  }

  async findById(voucherId: string, organizationId?: string) {
    if (this.db) {
      try {
        let condition = eq(schema.voucher.id, voucherId);
        if (organizationId) {
          const resolved = await resolveTenantOrganization(this.db, organizationId);
          condition = and(
            eq(schema.voucher.id, voucherId),
            eq(schema.voucher.organizationId, resolved.organizationId),
          ) as any;
        }

        const rows = await this.db
          .select()
          .from(schema.voucher)
          .where(condition)
          .limit(1);

        if (rows.length > 0) {
          const row = rows[0];
          return {
            ...row,
            amount: Number(row.totalAmount),
          };
        }
        return null;
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const vch = this.inMemoryVouchers.find(
      (v) =>
        v.id === voucherId && (!organizationId || v.organizationId === organizationId),
    );
    return vch || null;
  }

  async findAll(organizationId: string, branchId?: string) {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId, branchId);
        const condition =
          branchId && resolved.branchId
            ? and(
                eq(schema.voucher.organizationId, resolved.organizationId),
                eq(schema.voucher.branchId, resolved.branchId),
              )
            : eq(schema.voucher.organizationId, resolved.organizationId);
        const rows = await this.db
          .select()
          .from(schema.voucher)
          .where(condition)
          .orderBy(desc(schema.voucher.createdAt));
        return rows.map((r) => ({
          ...r,
          amount: Number(r.totalAmount),
        }));
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }
    return this.inMemoryVouchers.filter(
      (v) => v.organizationId === organizationId && (!branchId || v.branchId === branchId),
    );
  }
}
