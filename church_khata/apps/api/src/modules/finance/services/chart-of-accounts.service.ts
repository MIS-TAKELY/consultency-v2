import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import {
  ACCOUNT_CLASS_GROUPS,
  AccountClass,
  normalBalanceFor,
  schema,
} from "@church-khata/db";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";

const ACCOUNT_CLASSES: AccountClass[] = [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
];

const CODE_PREFIX: Record<AccountClass, string> = {
  ASSET: "AST",
  LIABILITY: "LIA",
  EQUITY: "EQU",
  INCOME: "INC",
  EXPENSE: "EXP",
};

export interface ChartAccount {
  id: string;
  name: string;
  code: string;
  accountClass: AccountClass;
  balanceType: "DEBIT" | "CREDIT";
  isActive: boolean;
  description: string | null;
  groupName: string;
  fundId: string | null;
}

export interface CreateChartAccountDto {
  name?: string;
  code?: string;
  accountClass?: string;
  balanceType?: string;
  description?: string | null;
  fundId?: string | null;
}

export interface UpdateChartAccountDto {
  name?: string;
  description?: string | null;
  isActive?: boolean;
  fundId?: string | null;
}

/**
 * Chart-of-accounts maintenance: create and retire ledger accounts for one
 * church. Codes and classes are immutable once created because vouchers and
 * opening balances already point at them.
 */
@Injectable()
export class ChartOfAccountsService {
  private readonly memory = new Map<string, ChartAccount[]>();

  constructor(
    @Optional() @Inject(DRIZZLE_DB) private readonly db?: DrizzleDb,
  ) {}

  /** In-memory / preview mode only. */
  seed(organizationId: string, accounts: ChartAccount[]): void {
    this.memory.set(organizationId, accounts.map((account) => ({ ...account })));
  }

  async list(organizationId: string): Promise<ChartAccount[]> {
    if (!this.db) {
      return [...(this.memory.get(organizationId) ?? [])].sort(compareAccounts);
    }

    const rows = await this.db
      .select({
        id: schema.ledger.id,
        name: schema.ledger.name,
        code: schema.ledger.code,
        accountClass: schema.ledger.accountType,
        balanceType: schema.ledger.balanceType,
        isActive: schema.ledger.isActive,
        description: schema.ledger.description,
        fundId: schema.ledger.fundId,
        groupName: schema.group.name,
      })
      .from(schema.ledger)
      .leftJoin(schema.group, eq(schema.group.id, schema.ledger.groupId))
      .where(eq(schema.ledger.organizationId, organizationId));

    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        code: row.code,
        accountClass: (row.accountClass ?? "INCOME") as AccountClass,
        balanceType: row.balanceType as "DEBIT" | "CREDIT",
        isActive: row.isActive,
        description: row.description ?? null,
        groupName: row.groupName ?? ACCOUNT_CLASS_GROUPS[(row.accountClass ?? "INCOME") as AccountClass].name,
        fundId: row.fundId ?? null,
      }))
      .sort(compareAccounts);
  }

  private validateClass(value: string | undefined): AccountClass {
    const normalized = String(value ?? "INCOME").trim().toUpperCase();
    if (!ACCOUNT_CLASSES.includes(normalized as AccountClass)) {
      throw new BadRequestException(
        "Account class must be one of ASSET, LIABILITY, EQUITY, INCOME or EXPENSE.",
      );
    }
    return normalized as AccountClass;
  }

  private validateName(value: string | undefined): string {
    const name = typeof value === "string" ? value.trim() : "";
    if (name.length < 2) {
      throw new BadRequestException("Account name must be at least 2 characters.");
    }
    if (name.length > 120) {
      throw new BadRequestException("Account name must be 120 characters or fewer.");
    }
    return name;
  }

  private validateBalanceType(
    value: string | undefined,
    accountClass: AccountClass,
  ): "DEBIT" | "CREDIT" {
    const normalized = String(value ?? "").trim().toUpperCase();
    if (!normalized) return normalBalanceFor(accountClass);
    if (normalized !== "DEBIT" && normalized !== "CREDIT") {
      throw new BadRequestException(
        "Normal balance must be DEBIT or CREDIT.",
      );
    }
    return normalized;
  }

  private nextCode(accountClass: AccountClass, taken: Set<string>): string {
    const prefix = CODE_PREFIX[accountClass];
    let counter = 1;
    let candidate = `${prefix}-${String(counter).padStart(3, "0")}`;
    while (taken.has(candidate)) {
      counter += 1;
      candidate = `${prefix}-${String(counter).padStart(3, "0")}`;
    }
    return candidate;
  }

  private async resolveGroup(
    organizationId: string,
    accountClass: AccountClass,
  ): Promise<string> {
    const meta = ACCOUNT_CLASS_GROUPS[accountClass];
    const existing = await this.db!
      .select({ id: schema.group.id })
      .from(schema.group)
      .where(
        and(
          eq(schema.group.organizationId, organizationId),
          eq(schema.group.name, meta.name),
        ),
      )
      .limit(1);
    if (existing.length > 0) return existing[0].id;

    const id = crypto.randomUUID();
    await this.db!.insert(schema.group).values({
      id,
      organizationId,
      name: meta.name,
      nature: meta.nature,
      isSystem: true,
      description: `${meta.label} accounts`,
    });
    return id;
  }

  async create(
    organizationId: string,
    dto: CreateChartAccountDto,
  ): Promise<ChartAccount> {
    const name = this.validateName(dto?.name);
    const accountClass = this.validateClass(dto?.accountClass);
    const balanceType = this.validateBalanceType(dto?.balanceType, accountClass);
    const description =
      typeof dto?.description === "string" && dto.description.trim()
        ? dto.description.trim()
        : null;
    const fundId =
      typeof dto?.fundId === "string" && dto.fundId.trim()
        ? dto.fundId.trim()
        : null;

    const existing = await this.list(organizationId);
    const taken = new Set(existing.map((account) => account.code.toUpperCase()));

    const requestedCode =
      typeof dto?.code === "string" ? dto.code.trim().toUpperCase() : "";
    const code = requestedCode || this.nextCode(accountClass, taken);
    if (requestedCode && taken.has(requestedCode)) {
      throw new BadRequestException(
        `An account with code "${requestedCode}" already exists.`,
      );
    }

    if (!this.db) {
      const account: ChartAccount = {
        id: crypto.randomUUID(),
        name,
        code,
        accountClass,
        balanceType,
        isActive: true,
        description,
        groupName: ACCOUNT_CLASS_GROUPS[accountClass].name,
        fundId,
      };
      this.memory.set(organizationId, [...existing, account]);
      return account;
    }

    if (fundId) {
      const fund = await this.db
        .select({ id: schema.fund.id })
        .from(schema.fund)
        .where(
          and(
            eq(schema.fund.id, fundId),
            eq(schema.fund.organizationId, organizationId),
          ),
        )
        .limit(1);
      if (fund.length === 0) {
        throw new BadRequestException("Selected fund does not belong to this church.");
      }
    }

    const groupId = await this.resolveGroup(organizationId, accountClass);
    const [row] = await this.db
      .insert(schema.ledger)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        groupId,
        fundId,
        name,
        code,
        balanceType,
        accountType: accountClass,
        openingBalance: "0.0000",
        isActive: true,
        description,
      })
      .returning();

    return {
      id: row.id,
      name: row.name,
      code: row.code,
      accountClass: row.accountType as AccountClass,
      balanceType: row.balanceType as "DEBIT" | "CREDIT",
      isActive: row.isActive,
      description: row.description ?? null,
      groupName: ACCOUNT_CLASS_GROUPS[accountClass].name,
      fundId: row.fundId ?? null,
    };
  }

  async update(
    organizationId: string,
    id: string,
    dto: UpdateChartAccountDto,
  ): Promise<ChartAccount> {
    if (!id) throw new BadRequestException("Account id is required.");

    const patch: Record<string, unknown> = {};
    if (dto?.name !== undefined) patch.name = this.validateName(dto.name);
    if (dto?.description !== undefined) {
      patch.description =
        typeof dto.description === "string" && dto.description.trim()
          ? dto.description.trim()
          : null;
    }
    if (dto?.isActive !== undefined) {
      if (typeof dto.isActive !== "boolean") {
        throw new BadRequestException("Field 'isActive' must be true or false.");
      }
      patch.isActive = dto.isActive;
    }
    if (dto?.fundId !== undefined) {
      patch.fundId =
        typeof dto.fundId === "string" && dto.fundId.trim()
          ? dto.fundId.trim()
          : null;
    }

    if (Object.keys(patch).length === 0) {
      throw new BadRequestException("Nothing to update.");
    }

    if (!this.db) {
      const accounts = this.memory.get(organizationId) ?? [];
      const index = accounts.findIndex((account) => account.id === id);
      if (index === -1) throw new NotFoundException("Account not found.");
      accounts[index] = { ...accounts[index], ...(patch as Partial<ChartAccount>) };
      this.memory.set(organizationId, accounts);
      return accounts[index];
    }

    const existing = await this.db
      .select()
      .from(schema.ledger)
      .where(
        and(
          eq(schema.ledger.id, id),
          eq(schema.ledger.organizationId, organizationId),
        ),
      )
      .limit(1);
    if (existing.length === 0) throw new NotFoundException("Account not found.");

    const [row] = await this.db
      .update(schema.ledger)
      .set(patch as any)
      .where(
        and(
          eq(schema.ledger.id, id),
          eq(schema.ledger.organizationId, organizationId),
        ),
      )
      .returning();

    return {
      id: row.id,
      name: row.name,
      code: row.code,
      accountClass: row.accountType as AccountClass,
      balanceType: row.balanceType as "DEBIT" | "CREDIT",
      isActive: row.isActive,
      description: row.description ?? null,
      groupName:
        ACCOUNT_CLASS_GROUPS[(row.accountType ?? "INCOME") as AccountClass].name,
      fundId: row.fundId ?? null,
    };
  }
}

function compareAccounts(a: ChartAccount, b: ChartAccount): number {
  const order = (value: AccountClass) => ACCOUNT_CLASSES.indexOf(value);
  if (order(a.accountClass) !== order(b.accountClass)) {
    return order(a.accountClass) - order(b.accountClass);
  }
  return a.code.localeCompare(b.code);
}
