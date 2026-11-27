import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import { schema } from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";

export const GIVING_TYPES = [
  "TITHE",
  "OFFERING",
  "DONATION",
  "PLEDGE",
  "SPECIAL",
  "OTHER",
] as const;

export type GivingType = (typeof GIVING_TYPES)[number];
export type EntryMode = "DATED" | "SUMMARY";

export interface MemberRef {
  id: string;
  fullName: string;
  branchId?: string | null;
}

export interface HistoricalGivingRowInput {
  memberId?: string;
  memberName?: string;
  givingType: string;
  entryMode?: EntryMode;
  amount: number | string;
  contributedOn?: string;
  periodLabel?: string | null;
  note?: string | null;
  currency?: string | null;
}

export interface HistoricalGivingImportDto {
  organizationId: string;
  branchId?: string | null;
  label: string;
  asOfDate: string;
  notes?: string | null;
  rows: HistoricalGivingRowInput[];
  createdById?: string | null;
}

export interface HistoricalGivingRowResult {
  index: number;
  status: "VALID" | "ERROR" | "DUPLICATE";
  errors: string[];
  memberId: string | null;
  memberName: string | null;
  givingType: string;
  entryMode: EntryMode;
  amount: number;
  currency: string;
  contributedOn: string;
  periodLabel: string | null;
  note: string | null;
  rowHash: string | null;
}

export interface HistoricalGivingPreview {
  rows: HistoricalGivingRowResult[];
  totals: {
    rows: number;
    valid: number;
    errors: number;
    duplicates: number;
    totalAmount: number;
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Za-z]{3}$/;

function isValidDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function hashRow(parts: Array<string | number>): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

/**
 * Imports giving history from paper books or spreadsheets.
 *
 * Dated rows keep the original gift dates. When old records only have a total,
 * the church records a SUMMARY entry per member and giving type, which is stored
 * and reported separately so it is never mistaken for a dated receipt.
 */
@Injectable()
export class ImportHistoricalGivingService {
  private readonly memoryMembers = new Map<string, MemberRef[]>();
  private readonly memoryImports: Array<{
    batch: any;
    rows: HistoricalGivingRowResult[];
  }> = [];

  constructor(
    @Optional() @Inject(DRIZZLE_DB) private readonly db?: DrizzleDb,
  ) {}

  /** In-memory / preview mode only: supplies the member directory. */
  seedMembers(organizationId: string, members: MemberRef[]): void {
    this.memoryMembers.set(organizationId, members);
  }

  async listMembers(organizationId: string): Promise<MemberRef[]> {
    if (!this.db) return this.memoryMembers.get(organizationId) ?? [];
    const rows = await this.db
      .select({
        id: schema.member.id,
        fullName: schema.member.fullName,
        branchId: schema.member.branchId,
      })
      .from(schema.member)
      .where(eq(schema.member.organizationId, organizationId));
    return rows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      branchId: row.branchId,
    }));
  }

  private resolveMember(
    row: HistoricalGivingRowInput,
    members: MemberRef[],
  ): { member: MemberRef | null; error: string | null } {
    if (row.memberId) {
      const byId = members.find((member) => member.id === row.memberId);
      return byId
        ? { member: byId, error: null }
        : { member: null, error: "Member not found for this church." };
    }

    const name = typeof row.memberName === "string" ? row.memberName.trim() : "";
    if (!name) {
      return { member: null, error: "Choose a member for this history row." };
    }
    const matches = members.filter(
      (member) => member.fullName.trim().toLowerCase() === name.toLowerCase(),
    );
    if (matches.length === 0) {
      return { member: null, error: `No member named "${name}".` };
    }
    if (matches.length > 1) {
      return {
        member: null,
        error: `More than one member is named "${name}". Use the member ID instead.`,
      };
    }
    return { member: matches[0], error: null };
  }

  private async existingHashes(
    organizationId: string,
    hashes: string[],
  ): Promise<Set<string>> {
    if (hashes.length === 0) return new Set();
    if (!this.db) {
      const stored = new Set<string>();
      for (const entry of this.memoryImports) {
        for (const row of entry.rows) {
          if (row.rowHash) stored.add(row.rowHash);
        }
      }
      return stored;
    }
    const rows = await this.db
      .select({ rowHash: schema.historicalGiving.rowHash })
      .from(schema.historicalGiving)
      .where(
        and(
          eq(schema.historicalGiving.organizationId, organizationId),
          inArray(schema.historicalGiving.rowHash, hashes),
        ),
      );
    return new Set(rows.map((row) => row.rowHash));
  }

  async preview(
    organizationId: string,
    dto: {
      asOfDate: string;
      rows: HistoricalGivingRowInput[];
    },
    suppliedMembers?: MemberRef[],
  ): Promise<HistoricalGivingPreview> {
    if (!organizationId) {
      throw new BadRequestException("Field 'organizationId' is required.");
    }
    if (!Array.isArray(dto?.rows) || dto.rows.length === 0) {
      throw new BadRequestException("Add at least one history row to preview.");
    }
    const asOfDate =
      typeof dto.asOfDate === "string" ? dto.asOfDate.trim() : "";
    if (!isValidDate(asOfDate)) {
      throw new BadRequestException(
        "Choose the date these old records are complete up to (YYYY-MM-DD).",
      );
    }

    const members =
      suppliedMembers && suppliedMembers.length > 0
        ? suppliedMembers
        : await this.listMembers(organizationId);

    const candidateHashes = dto.rows
      .map((row) => {
        const amount = Number(row?.amount);
        if (!Number.isFinite(amount) || amount <= 0) return null;
        const memberKey = row?.memberId || row?.memberName || "";
        const entered = row?.contributedOn || asOfDate;
        return hashRow([
          memberKey,
          row?.entryMode === "SUMMARY" ? "SUMMARY" : "DATED",
          String(row?.givingType || "").toUpperCase(),
          amount.toFixed(4),
          entered,
          row?.periodLabel || "",
        ]);
      })
      .filter((value): value is string => Boolean(value));

    const alreadyImported = await this.existingHashes(
      organizationId,
      candidateHashes,
    );
    const seen = new Map<string, number>();

    const rows: HistoricalGivingRowResult[] = dto.rows.map((row, index) => {
      const errors: string[] = [];
      const resolved = this.resolveMember(row ?? {}, members);
      if (resolved.error) errors.push(resolved.error);

      const givingType = String(row?.givingType || "").trim().toUpperCase();
      if (!GIVING_TYPES.includes(givingType as GivingType)) {
        errors.push(
          `Giving type must be one of ${GIVING_TYPES.join(", ")}.`,
        );
      }

      const entryMode: EntryMode =
        row?.entryMode === "SUMMARY"
          ? "SUMMARY"
          : row?.entryMode === "DATED"
            ? "DATED"
            : row?.contributedOn
              ? "DATED"
              : "SUMMARY";

      const amount = Number(row?.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        errors.push("Amount must be a number greater than 0.");
      }

      let contributedOn = asOfDate;
      if (entryMode === "DATED") {
        const supplied =
          typeof row?.contributedOn === "string"
            ? row.contributedOn.trim()
            : "";
        if (!supplied) {
          errors.push(
            "A dated contribution needs its date. Use a summary total if the date is unknown.",
          );
        } else if (!isValidDate(supplied)) {
          errors.push("Date must be a valid date (YYYY-MM-DD).");
        } else {
          contributedOn = supplied;
        }
      }

      const currency =
        typeof row?.currency === "string" && row.currency.trim()
          ? row.currency.trim().toUpperCase()
          : "NPR";
      if (!CURRENCY.test(currency)) {
        errors.push("Currency must be a three-letter code such as NPR.");
      }

      const periodLabel =
        typeof row?.periodLabel === "string" && row.periodLabel.trim()
          ? row.periodLabel.trim().slice(0, 40)
          : null;

      const rowHash = errors.length
        ? null
        : hashRow([
            resolved.member?.id ?? row?.memberId ?? row?.memberName ?? "",
            entryMode,
            givingType,
            Number(amount).toFixed(4),
            contributedOn,
            periodLabel ?? "",
          ]);

      let status: HistoricalGivingRowResult["status"] = errors.length
        ? "ERROR"
        : "VALID";
      if (rowHash) {
        const earlier = seen.get(rowHash);
        if (earlier !== undefined) {
          status = "DUPLICATE";
          errors.push(
            `Same entry appears earlier in this import (row ${earlier + 1}).`,
          );
        } else if (alreadyImported.has(rowHash)) {
          status = "DUPLICATE";
          errors.push("This entry was already imported before.");
        } else {
          seen.set(rowHash, index);
        }
      }

      return {
        index,
        status,
        errors,
        memberId: resolved.member?.id ?? null,
        memberName: resolved.member?.fullName ?? null,
        givingType,
        entryMode,
        amount: Number.isFinite(amount) ? Number(amount.toFixed(4)) : 0,
        currency,
        contributedOn,
        periodLabel,
        note:
          typeof row?.note === "string" && row.note.trim()
            ? row.note.trim().slice(0, 300)
            : null,
        rowHash,
      };
    });

    return {
      rows,
      totals: {
        rows: rows.length,
        valid: rows.filter((row) => row.status === "VALID").length,
        errors: rows.filter((row) => row.status === "ERROR").length,
        duplicates: rows.filter((row) => row.status === "DUPLICATE").length,
        totalAmount: Number(
          rows
            .filter((row) => row.status === "VALID")
            .reduce((sum, row) => sum + row.amount, 0)
            .toFixed(4),
        ),
      },
    };
  }

  async import(
    dto: HistoricalGivingImportDto,
    suppliedMembers?: MemberRef[],
  ) {
    if (!dto || typeof dto !== "object") {
      throw new BadRequestException("Import details are required.");
    }
    const label = typeof dto.label === "string" ? dto.label.trim() : "";
    if (!label) {
      throw new BadRequestException(
        "Give this import a name, for example 'Paper books 2078-2081'.",
      );
    }

    const preview = await this.preview(
      dto.organizationId,
      { asOfDate: dto.asOfDate, rows: dto.rows },
      suppliedMembers,
    );

    const blocking = preview.rows.filter((row) => row.status !== "VALID");
    if (blocking.length > 0) {
      const details = blocking
        .slice(0, 5)
        .map(
          (row) =>
            `Row ${row.index + 1}: ${row.errors.join(" ") || "invalid entry."}`,
        )
        .join(" ");
      throw new BadRequestException(
        `Nothing was imported. Fix ${blocking.length} row${
          blocking.length === 1 ? "" : "s"
        } first. ${details}`,
      );
    }

    const rows = preview.rows;
    const totalAmount = Number(
      rows.reduce((sum, row) => sum + row.amount, 0).toFixed(4),
    );
    const asOfDate = dto.asOfDate.trim();

    if (!this.db) {
      const batch = {
        id: crypto.randomUUID(),
        organizationId: dto.organizationId,
        branchId: dto.branchId ?? null,
        label,
        asOfDate,
        notes: dto.notes ?? null,
        createdById: dto.createdById ?? null,
        rowCount: rows.length,
        totalAmount,
        createdAt: new Date().toISOString(),
      };
      this.memoryImports.push({ batch, rows });
      return { ...batch, rows };
    }

    const batch = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.historicalGivingImport)
        .values({
          organizationId: dto.organizationId,
          branchId: dto.branchId ?? null,
          label,
          asOfDate,
          notes: dto.notes ?? null,
          createdById: dto.createdById ?? null,
          rowCount: rows.length,
          totalAmount: totalAmount.toFixed(4),
        })
        .returning();

      await tx.insert(schema.historicalGiving).values(
        rows.map((row) => ({
          organizationId: dto.organizationId,
          branchId: dto.branchId ?? null,
          importId: created.id,
          memberId: row.memberId as string,
          givingType: row.givingType,
          entryMode: row.entryMode,
          amount: row.amount.toFixed(4),
          currency: row.currency,
          contributedOn: row.contributedOn,
          periodLabel: row.periodLabel,
          sourceNote: row.note,
          rowHash: row.rowHash as string,
        })),
      );

      return created;
    });

    return { ...batch, rows };
  }

  async summary(organizationId: string, memberId?: string) {
    const members = await this.listMembers(organizationId);

    let stored: Array<{
      memberId: string;
      givingType: string;
      entryMode: EntryMode;
      amount: number;
      currency: string;
      contributedOn: string;
      periodLabel: string | null;
    }>;

    if (!this.db) {
      stored = this.memoryImports
        .filter((entry) => entry.batch.organizationId === organizationId)
        .flatMap((entry) =>
          entry.rows.map((row) => ({
            memberId: row.memberId as string,
            givingType: row.givingType,
            entryMode: row.entryMode,
            amount: row.amount,
            currency: row.currency,
            contributedOn: row.contributedOn,
            periodLabel: row.periodLabel,
          })),
        );
    } else {
      const rows = await this.db
        .select()
        .from(schema.historicalGiving)
        .where(eq(schema.historicalGiving.organizationId, organizationId));
      stored = rows.map((row) => ({
        memberId: row.memberId,
        givingType: row.givingType,
        entryMode: row.entryMode as EntryMode,
        amount: Number(row.amount),
        currency: row.currency,
        contributedOn: row.contributedOn,
        periodLabel: row.periodLabel ?? null,
      }));
    }

    const filtered = memberId
      ? stored.filter((row) => row.memberId === memberId)
      : stored;
    const nameById = new Map(members.map((member) => [member.id, member.fullName]));

    const byMember = new Map<
      string,
      {
        memberId: string;
        memberName: string;
        datedTotal: number;
        summaryTotal: number;
        total: number;
        byType: Record<string, number>;
      }
    >();

    for (const row of filtered) {
      const entry =
        byMember.get(row.memberId) ??
        {
          memberId: row.memberId,
          memberName: nameById.get(row.memberId) ?? row.memberId,
          datedTotal: 0,
          summaryTotal: 0,
          total: 0,
          byType: {},
        };
      if (row.entryMode === "SUMMARY") entry.summaryTotal += row.amount;
      else entry.datedTotal += row.amount;
      entry.total += row.amount;
      entry.byType[row.givingType] =
        (entry.byType[row.givingType] ?? 0) + row.amount;
      byMember.set(row.memberId, entry);
    }

    return {
      note: "Historical records are brought-forward history, not current-period receipts.",
      members: Array.from(byMember.values()).map((entry) => ({
        ...entry,
        datedTotal: Number(entry.datedTotal.toFixed(4)),
        summaryTotal: Number(entry.summaryTotal.toFixed(4)),
        total: Number(entry.total.toFixed(4)),
      })),
      totals: {
        members: byMember.size,
        datedTotal: Number(
          filtered
            .filter((row) => row.entryMode === "DATED")
            .reduce((sum, row) => sum + row.amount, 0)
            .toFixed(4),
        ),
        summaryTotal: Number(
          filtered
            .filter((row) => row.entryMode === "SUMMARY")
            .reduce((sum, row) => sum + row.amount, 0)
            .toFixed(4),
        ),
      },
    };
  }
}
