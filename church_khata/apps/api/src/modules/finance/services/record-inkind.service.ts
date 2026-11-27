import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";
import { schema } from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";

export interface RecordInKindDto {
  organizationId: string;
  branchId?: string | null;
  memberId?: string | null;
  donorName?: string | null;
  itemDescription: string;
  quantity?: number | string | null;
  unit?: string | null;
  estimatedValue?: number | string | null;
  currency?: string | null;
  receivedDate: string;
  notes?: string | null;
  recordedById?: string | null;
}

export interface InKindDonationView {
  id: string;
  organizationId: string;
  branchId: string | null;
  memberId: string | null;
  donorName: string;
  itemDescription: string;
  quantity: number;
  unit: string | null;
  estimatedValue: number | null;
  currency: string;
  receivedDate: string;
  notes: string | null;
  recordedById: string | null;
  /** Always false: donated goods never change a cash or fund balance. */
  affectsCashBalance: false;
  createdAt?: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Za-z]{3}$/;

/**
 * Records donated goods or services (chairs, chai, equipment, labour).
 *
 * These records intentionally have no voucher, ledger or fund balance side
 * effect. An optional estimated value is informational only, so a donated chair
 * can never be mistaken for cash received.
 */
@Injectable()
export class RecordInKindService {
  private readonly memory: InKindDonationView[] = [];

  constructor(
    @Optional() @Inject(DRIZZLE_DB) private readonly db?: DrizzleDb,
  ) {}

  private normalize(dto: RecordInKindDto) {
    if (!dto || typeof dto !== "object") {
      throw new BadRequestException("In-kind donation details are required.");
    }
    if (!dto.organizationId || typeof dto.organizationId !== "string") {
      throw new BadRequestException("Field 'organizationId' is required.");
    }

    const itemDescription =
      typeof dto.itemDescription === "string" ? dto.itemDescription.trim() : "";
    if (!itemDescription) {
      throw new BadRequestException(
        "Describe what was given (for example: 10 plastic chairs).",
      );
    }
    if (itemDescription.length > 200) {
      throw new BadRequestException(
        "Item description must be 200 characters or fewer.",
      );
    }

    const receivedDate =
      typeof dto.receivedDate === "string" ? dto.receivedDate.trim() : "";
    const parsedDate = new Date(`${receivedDate}T00:00:00Z`);
    if (
      !ISO_DATE.test(receivedDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== receivedDate
    ) {
      throw new BadRequestException(
        "Field 'receivedDate' must be a valid date (YYYY-MM-DD).",
      );
    }

    const rawQuantity =
      dto.quantity === undefined || dto.quantity === null || dto.quantity === ""
        ? 1
        : Number(dto.quantity);
    if (!Number.isFinite(rawQuantity) || rawQuantity <= 0) {
      throw new BadRequestException("Quantity must be a number greater than 0.");
    }

    let estimatedValue: number | null = null;
    if (
      dto.estimatedValue !== undefined &&
      dto.estimatedValue !== null &&
      (dto.estimatedValue as any) !== ""
    ) {
      const parsed = Number(dto.estimatedValue);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new BadRequestException(
          "Estimated value must be zero or a positive number.",
        );
      }
      estimatedValue = Number(parsed.toFixed(4));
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

    const donorName =
      typeof dto.donorName === "string" && dto.donorName.trim()
        ? dto.donorName.trim()
        : "Anonymous";
    if (donorName.length > 120) {
      throw new BadRequestException("Donor name must be 120 characters or fewer.");
    }

    const unit =
      typeof dto.unit === "string" && dto.unit.trim()
        ? dto.unit.trim()
        : null;
    if (unit && unit.length > 24) {
      throw new BadRequestException("Unit must be 24 characters or fewer.");
    }

    const notes =
      typeof dto.notes === "string" && dto.notes.trim()
        ? dto.notes.trim()
        : null;
    if (notes && notes.length > 500) {
      throw new BadRequestException("Notes must be 500 characters or fewer.");
    }

    return {
      organizationId: dto.organizationId,
      branchId: dto.branchId || null,
      memberId: dto.memberId || null,
      donorName,
      itemDescription,
      quantity: Number(rawQuantity.toFixed(2)),
      unit,
      estimatedValue,
      currency,
      receivedDate,
      notes,
      recordedById: dto.recordedById || null,
    };
  }

  private toView(row: any): InKindDonationView {
    return {
      id: String(row.id),
      organizationId: String(row.organizationId ?? row.organization_id),
      branchId: row.branchId ?? row.branch_id ?? null,
      memberId: row.memberId ?? row.member_id ?? null,
      donorName: String(row.donorName ?? row.donor_name ?? "Anonymous"),
      itemDescription: String(
        row.itemDescription ?? row.item_description ?? "",
      ),
      quantity: Number(row.quantity ?? 1),
      unit: row.unit ?? null,
      estimatedValue:
        row.estimatedValue === null || row.estimatedValue === undefined
          ? (row.estimated_value ?? null) === null ||
            (row.estimated_value ?? null) === undefined
            ? null
            : Number(row.estimated_value)
          : Number(row.estimatedValue),
      currency: String(row.currency ?? "NPR"),
      receivedDate: String(row.receivedDate ?? row.received_date ?? ""),
      notes: row.notes ?? null,
      recordedById: row.recordedById ?? row.recorded_by_id ?? null,
      affectsCashBalance: false,
      createdAt: row.createdAt
        ? new Date(row.createdAt).toISOString()
        : row.created_at
          ? new Date(row.created_at).toISOString()
          : undefined,
    };
  }

  async record(dto: RecordInKindDto): Promise<InKindDonationView> {
    const values = this.normalize(dto);
    if (this.db) {
      const created = await this.db
        .insert(schema.inKindDonation)
        .values({
          organizationId: values.organizationId,
          branchId: values.branchId,
          memberId: values.memberId,
          donorName: values.donorName,
          itemDescription: values.itemDescription,
          quantity: values.quantity.toFixed(2),
          unit: values.unit,
          estimatedValue:
            values.estimatedValue === null
              ? null
              : values.estimatedValue.toFixed(4),
          currency: values.currency,
          receivedDate: values.receivedDate,
          notes: values.notes,
          recordedById: values.recordedById,
        })
        .returning();
      return this.toView(created[0]);
    }

    const view: InKindDonationView = {
      id: crypto.randomUUID(),
      ...values,
      affectsCashBalance: false,
      createdAt: new Date().toISOString(),
    };
    this.memory.push(view);
    return view;
  }

  private scopedBranch(branchId?: string | null): string | undefined {
    return branchId && branchId !== "ALL" && branchId !== "default-branch"
      ? branchId
      : undefined;
  }

  async list(
    organizationId: string,
    branchId?: string | null,
  ): Promise<InKindDonationView[]> {
    const scopedBranch = this.scopedBranch(branchId);
    if (this.db) {
      const rows = await this.db
        .select()
        .from(schema.inKindDonation)
        .where(
          and(
            eq(schema.inKindDonation.organizationId, organizationId),
            scopedBranch
              ? eq(schema.inKindDonation.branchId, scopedBranch)
              : undefined,
          ),
        )
        .orderBy(
          desc(schema.inKindDonation.receivedDate),
          desc(schema.inKindDonation.createdAt),
        );
      return rows.map((row) => this.toView(row));
    }

    return this.memory
      .filter(
        (row) =>
          row.organizationId === organizationId &&
          (!scopedBranch || row.branchId === scopedBranch),
      )
      .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate));
  }

  /**
   * Cash figures stay at zero: donated goods are reported separately and only as
   * an estimated value.
   */
  async summarize(organizationId: string, branchId?: string | null) {
    const rows = await this.list(organizationId, branchId);
    const estimatedValue = rows.reduce(
      (sum, row) => sum + (row.estimatedValue ?? 0),
      0,
    );
    return {
      count: rows.length,
      estimatedValue: Number(estimatedValue.toFixed(4)),
      cashReceipts: 0,
      cashPayments: 0,
      affectsCashBalance: false as const,
    };
  }
}
