import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { schema } from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";

export interface LedgerRef {
  id: string;
  name: string;
  code: string;
  balanceType: "DEBIT" | "CREDIT";
}

export interface OpeningBalanceLineInput {
  ledgerId: string;
  amount: number | string;
  balanceType?: "DEBIT" | "CREDIT";
  note?: string | null;
}

export interface SetupOpeningBalancesDto {
  organizationId: string;
  branchId?: string | null;
  fiscalYearLabel: string;
  startDate: string;
  endDate: string;
  currency?: string | null;
  lines: OpeningBalanceLineInput[];
  postedById?: string | null;
}

export interface OpeningBalanceSetupView {
  configured: boolean;
  fiscalYearLabel: string | null;
  startDate: string | null;
  endDate: string | null;
  currency: string | null;
  status: string | null;
  totalDebit: number;
  totalCredit: number;
  postedAt: string | null;
  lines: Array<{
    ledgerId: string;
    ledgerCode: string | null;
    ledgerName: string | null;
    amount: number;
    balanceType: "DEBIT" | "CREDIT";
    note: string | null;
  }>;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const FISCAL_YEAR = /^\d{4}\/\d{2,4}$/;
const CURRENCY = /^[A-Za-z]{3}$/;
const EPSILON = 0.0001;

function money(value: number): number {
  return Number(value.toFixed(4));
}

function isValidDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/**
 * Guided adoption of opening balances when a church starts using the system at
 * the beginning of — or partway through — a fiscal year.
 *
 * Opening amounts are written to `ledger.opening_balance` and recorded in an
 * auditable batch. They are never posted as receipts or expenses, so reports can
 * always tell brought-forward values apart from current-period activity.
 */
@Injectable()
export class SetupOpeningBalancesService {
  private readonly memory: Array<{
    organizationId: string;
    batch: any;
    lines: Array<{
      ledgerId: string;
      amount: number;
      balanceType: "DEBIT" | "CREDIT";
      note: string | null;
    }>;
  }> = [];

  private readonly memoryLedgers = new Map<string, LedgerRef[]>();

  constructor(
    @Optional() @Inject(DRIZZLE_DB) private readonly db?: DrizzleDb,
  ) {}

  /** In-memory / preview mode only: supplies the chart of accounts. */
  seedLedgers(organizationId: string, ledgers: LedgerRef[]): void {
    this.memoryLedgers.set(organizationId, ledgers);
  }

  async listLedgers(organizationId: string): Promise<LedgerRef[]> {
    if (!this.db) return this.memoryLedgers.get(organizationId) ?? [];
    const rows = await this.db
      .select()
      .from(schema.ledger)
      .where(
        and(
          eq(schema.ledger.organizationId, organizationId),
          eq(schema.ledger.isActive, true),
        ),
      );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      balanceType: row.balanceType as "DEBIT" | "CREDIT",
    }));
  }

  private validateBasics(dto: SetupOpeningBalancesDto) {
    if (!dto || typeof dto !== "object") {
      throw new BadRequestException("Opening balance details are required.");
    }
    if (!dto.organizationId) {
      throw new BadRequestException("Field 'organizationId' is required.");
    }

    const fiscalYearLabel =
      typeof dto.fiscalYearLabel === "string"
        ? dto.fiscalYearLabel.trim()
        : "";
    if (!FISCAL_YEAR.test(fiscalYearLabel)) {
      throw new BadRequestException(
        "Fiscal year must look like 2082/83 or 2026/27.",
      );
    }

    const startDate =
      typeof dto.startDate === "string" ? dto.startDate.trim() : "";
    const endDate = typeof dto.endDate === "string" ? dto.endDate.trim() : "";
    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      throw new BadRequestException(
        "Fiscal year start and end must be valid dates (YYYY-MM-DD).",
      );
    }
    if (endDate <= startDate) {
      throw new BadRequestException(
        "Fiscal year end date must be after the start date.",
      );
    }

    const currency =
      typeof dto.currency === "string" && dto.currency.trim()
        ? dto.currency.trim().toUpperCase()
        : "NPR";
    if (!CURRENCY.test(currency)) {
      throw new BadRequestException(
        "Currency must be a three-letter code such as NPR.",
      );
    }

    if (!Array.isArray(dto.lines) || dto.lines.length === 0) {
      throw new BadRequestException(
        "Enter at least one opening balance line.",
      );
    }

    return { fiscalYearLabel, startDate, endDate, currency };
  }

  private normalizeLines(
    dto: SetupOpeningBalancesDto,
    ledgers: LedgerRef[],
  ) {
    const byId = new Map(ledgers.map((ledger) => [ledger.id, ledger]));
    const seen = new Set<string>();

    return dto.lines.map((line, index) => {
      if (!line || typeof line !== "object" || !line.ledgerId) {
        throw new BadRequestException(
          `Row ${index + 1}: choose an account for this opening balance.`,
        );
      }
      if (seen.has(line.ledgerId)) {
        throw new BadRequestException(
          `Row ${index + 1}: this account is already used in another row.`,
        );
      }
      seen.add(line.ledgerId);

      const ledger = byId.get(line.ledgerId);
      if (!ledger) {
        throw new BadRequestException(
          `Row ${index + 1}: account does not belong to this church.`,
        );
      }

      const amount = Number(line.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new BadRequestException(
          `Row ${index + 1}: amount must be zero or a positive number.`,
        );
      }

      const balanceType =
        line.balanceType === "DEBIT" || line.balanceType === "CREDIT"
          ? line.balanceType
          : ledger.balanceType;
      if (balanceType !== "DEBIT" && balanceType !== "CREDIT") {
        throw new BadRequestException(
          `Row ${index + 1}: balance type must be DEBIT or CREDIT.`,
        );
      }

      const note =
        typeof line.note === "string" && line.note.trim()
          ? line.note.trim().slice(0, 300)
          : null;

      return { ledgerId: line.ledgerId, amount: money(amount), balanceType, note };
    });
  }

  private async existingBatch(organizationId: string, fiscalYearLabel: string) {
    if (!this.db) {
      const found = this.memory.find(
        (entry) =>
          entry.organizationId === organizationId &&
          entry.batch.fiscalYearLabel === fiscalYearLabel,
      );
      return found?.batch ?? null;
    }
    const rows = await this.db
      .select()
      .from(schema.openingBalanceBatch)
      .where(
        and(
          eq(schema.openingBalanceBatch.organizationId, organizationId),
          eq(schema.openingBalanceBatch.fiscalYearLabel, fiscalYearLabel),
        ),
      );
    return rows[0] ?? null;
  }

  async execute(
    dto: SetupOpeningBalancesDto,
    suppliedLedgers?: LedgerRef[],
  ): Promise<OpeningBalanceSetupView> {
    const basics = this.validateBasics(dto);

    const ledgers =
      suppliedLedgers && suppliedLedgers.length > 0
        ? suppliedLedgers
        : await this.listLedgers(dto.organizationId);
    if (ledgers.length === 0) {
      throw new BadRequestException(
        "No chart of accounts found. Set up your accounts before entering opening balances.",
      );
    }

    const lines = this.normalizeLines(dto, ledgers);
    const totalDebit = money(
      lines
        .filter((line) => line.balanceType === "DEBIT")
        .reduce((sum, line) => sum + line.amount, 0),
    );
    const totalCredit = money(
      lines
        .filter((line) => line.balanceType === "CREDIT")
        .reduce((sum, line) => sum + line.amount, 0),
    );

    if (totalDebit + totalCredit <= 0) {
      throw new BadRequestException(
        "Enter at least one opening balance with a value greater than zero.",
      );
    }
    if (Math.abs(totalDebit - totalCredit) > EPSILON) {
      throw new BadRequestException(
        `Debit and credit totals must match before saving. Debit ${totalDebit}, credit ${totalCredit}.`,
      );
    }

    const existing = await this.existingBatch(
      dto.organizationId,
      basics.fiscalYearLabel,
    );
    if (existing) {
      throw new BadRequestException(
        `Opening balances for ${basics.fiscalYearLabel} are already set. Start a new fiscal year instead of overwriting brought-forward values.`,
      );
    }

    const postedAt = new Date();

    if (!this.db) {
      const batch = {
        id: crypto.randomUUID(),
        organizationId: dto.organizationId,
        branchId: dto.branchId ?? null,
        ...basics,
        status: "POSTED",
        totalDebit,
        totalCredit,
        postedById: dto.postedById ?? null,
        postedAt: postedAt.toISOString(),
      };
      this.memory.push({ organizationId: dto.organizationId, batch, lines });
      return this.toView(batch, lines, ledgers);
    }

    const inserted = await this.db.transaction(async (tx) => {
      const [batch] = await tx
        .insert(schema.openingBalanceBatch)
        .values({
          organizationId: dto.organizationId,
          branchId: dto.branchId ?? null,
          fiscalYearLabel: basics.fiscalYearLabel,
          startDate: basics.startDate,
          endDate: basics.endDate,
          currency: basics.currency,
          status: "POSTED",
          totalDebit: totalDebit.toFixed(4),
          totalCredit: totalCredit.toFixed(4),
          postedById: dto.postedById ?? null,
          postedAt,
        })
        .returning();

      await tx.insert(schema.openingBalanceLine).values(
        lines.map((line) => ({
          organizationId: dto.organizationId,
          batchId: batch.id,
          ledgerId: line.ledgerId,
          amount: line.amount.toFixed(4),
          balanceType: line.balanceType,
          note: line.note,
        })),
      );

      for (const line of lines) {
        await tx
          .update(schema.ledger)
          .set({ openingBalance: line.amount.toFixed(4), updatedAt: new Date() })
          .where(
            and(
              eq(schema.ledger.id, line.ledgerId),
              eq(schema.ledger.organizationId, dto.organizationId),
            ),
          );
      }

      return batch;
    });

    return this.toView(inserted, lines, ledgers);
  }

  private toView(
    batch: any,
    lines: Array<{
      ledgerId: string;
      amount: number;
      balanceType: "DEBIT" | "CREDIT";
      note: string | null;
    }>,
    ledgers: LedgerRef[],
  ): OpeningBalanceSetupView {
    const byId = new Map(ledgers.map((ledger) => [ledger.id, ledger]));
    return {
      configured: true,
      fiscalYearLabel: batch.fiscalYearLabel,
      startDate: batch.startDate,
      endDate: batch.endDate,
      currency: batch.currency,
      status: batch.status,
      totalDebit: Number(batch.totalDebit),
      totalCredit: Number(batch.totalCredit),
      postedAt: batch.postedAt ? new Date(batch.postedAt).toISOString() : null,
      lines: lines.map((line) => ({
        ledgerId: line.ledgerId,
        ledgerCode: byId.get(line.ledgerId)?.code ?? null,
        ledgerName: byId.get(line.ledgerId)?.name ?? null,
        amount: line.amount,
        balanceType: line.balanceType,
        note: line.note,
      })),
    };
  }

  async get(
    organizationId: string,
    fiscalYearLabel?: string,
  ): Promise<OpeningBalanceSetupView> {
    const empty: OpeningBalanceSetupView = {
      configured: false,
      fiscalYearLabel: null,
      startDate: null,
      endDate: null,
      currency: null,
      status: null,
      totalDebit: 0,
      totalCredit: 0,
      postedAt: null,
      lines: [],
    };

    if (!this.db) {
      const entry = this.memory.find(
        (item) =>
          item.organizationId === organizationId &&
          (!fiscalYearLabel ||
            item.batch.fiscalYearLabel === fiscalYearLabel),
      );
      if (!entry) return empty;
      const ledgers = await this.listLedgers(organizationId);
      return this.toView(entry.batch, entry.lines, ledgers);
    }

    const conditions = [eq(schema.openingBalanceBatch.organizationId, organizationId)];
    if (fiscalYearLabel) {
      conditions.push(
        eq(schema.openingBalanceBatch.fiscalYearLabel, fiscalYearLabel),
      );
    }
    const batches = await this.db
      .select()
      .from(schema.openingBalanceBatch)
      .where(and(...conditions));
    const batch = batches[0];
    if (!batch) return empty;

    const rows = await this.db
      .select()
      .from(schema.openingBalanceLine)
      .where(eq(schema.openingBalanceLine.batchId, batch.id));
    const ledgers = await this.listLedgers(organizationId);

    return this.toView(
      batch,
      rows.map((row) => ({
        ledgerId: row.ledgerId,
        amount: Number(row.amount),
        balanceType: row.balanceType as "DEBIT" | "CREDIT",
        note: row.note ?? null,
      })),
      ledgers,
    );
  }
}
