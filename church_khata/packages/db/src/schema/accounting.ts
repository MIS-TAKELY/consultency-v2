import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import { organization } from "./organization";
import { branch } from "./branch";
import { user } from "./auth";
import { member } from "./members";
import {
  accountTypeEnum,
  balanceTypeEnum,
  entryTypeEnum,
  fundTypeEnum,
  givingBatchStatusEnum,
  givingDonorTypeEnum,
  givingFundKindEnum,
  givingMethodEnum,
  natureEnum,
  voucherStatusEnum,
  voucherTypeEnum,
} from "./enums";

export const fund = pgTable(
  "fund",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    type: fundTypeEnum("type").notNull().default("UNRESTRICTED"),
    currentBalance: numeric("current_balance", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    budgetAmount: numeric("budget_amount", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    color: text("color").default("#2563EB"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgFundCodeUnique: uniqueIndex("fund_organization_code_unique").on(
      table.organizationId,
      table.code,
    ),
    orgFundIdx: index("fund_organization_idx").on(table.organizationId),
  }),
);

export type Fund = InferSelectModel<typeof fund>;
export type NewFund = InferInsertModel<typeof fund>;

export const group = pgTable(
  "group",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    nature: natureEnum("nature").notNull(),
    parentGroupId: uuid("parent_group_id"),
    description: text("description"),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    parentGroupIndex: index("group_parent_group_idx").on(table.parentGroupId),
    orgGroupIdx: index("group_organization_idx").on(table.organizationId),
  }),
);

export type Group = InferSelectModel<typeof group>;
export type NewGroup = InferInsertModel<typeof group>;

export const ledger = pgTable(
  "ledger",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => group.id, { onDelete: "restrict" }),
    fundId: uuid("fund_id").references(() => fund.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    openingBalance: numeric("opening_balance", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    balanceType: balanceTypeEnum("balance_type").notNull(),
    accountType: accountTypeEnum("account_type").notNull().default("INCOME"),
    isActive: boolean("is_active").notNull().default(true),
    description: text("description"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgCodeUnique: uniqueIndex("ledger_organization_code_unique").on(
      table.organizationId,
      table.code,
    ),
    orgActiveIndex: index("ledger_organization_active_idx").on(
      table.organizationId,
      table.isActive,
    ),
  }),
);

export type Ledger = InferSelectModel<typeof ledger>;
export type NewLedger = InferInsertModel<typeof ledger>;

export const voucher = pgTable(
  "voucher",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    fundId: uuid("fund_id").references(() => fund.id, { onDelete: "set null" }),
    voucherNo: text("voucher_no").notNull(),
    type: voucherTypeEnum("type").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    dateBs: text("date_bs"),
    fiscalYearBs: text("fiscal_year_bs"), // e.g. "2082/83"
    monthBs: integer("month_bs"),
    narration: text("narration"),
    reference: text("reference"),
    totalAmount: numeric("total_amount", { precision: 18, scale: 4 }).notNull(),
    status: voucherStatusEnum("status").notNull().default("DRAFT"),
    receiptUrl: text("receipt_url"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgVoucherNoUnique: uniqueIndex("voucher_organization_voucher_no_unique").on(
      table.organizationId,
      table.voucherNo,
    ),
    orgDateIndex: index("voucher_organization_date_idx").on(
      table.organizationId,
      table.date,
    ),
    orgFiscalYearIdx: index("voucher_fiscal_year_idx").on(
      table.organizationId,
      table.fiscalYearBs,
    ),
  }),
);

export type Voucher = InferSelectModel<typeof voucher>;
export type NewVoucher = InferInsertModel<typeof voucher>;

export const voucherEntry = pgTable(
  "voucher_entry",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    voucherId: uuid("voucher_id")
      .notNull()
      .references(() => voucher.id, { onDelete: "cascade" }),
    ledgerId: uuid("ledger_id")
      .notNull()
      .references(() => ledger.id, { onDelete: "restrict" }),
    type: entryTypeEnum("type").notNull(),
    amount: numeric("amount", { precision: 18, scale: 4 }).notNull(),
    narration: text("narration"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    voucherIndex: index("voucher_entry_voucher_idx").on(table.voucherId),
    organizationLedgerIndex: index("voucher_entry_organization_ledger_idx").on(
      table.organizationId,
      table.ledgerId,
    ),
  }),
);

export type VoucherEntry = InferSelectModel<typeof voucherEntry>;
export type NewVoucherEntry = InferInsertModel<typeof voucherEntry>;

export const voucherSequence = pgTable("voucher_sequence", {
  organizationId: uuid("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  lastNumber: integer("last_number").notNull().default(0),
  createdAt: createdAtColumn,
  updatedAt: updatedAtColumn,
});

export type VoucherSequence = InferSelectModel<typeof voucherSequence>;
export type NewVoucherSequence = InferInsertModel<typeof voucherSequence>;

/**
 * Non-cash gifts (chairs, chai, equipment, services). Deliberately kept out of
 * voucher/fund balances so a donated item never looks like money received.
 */
export const inKindDonation = pgTable(
  "in_kind_donation",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, {
      onDelete: "set null",
    }),
    memberId: uuid("member_id").references(() => member.id, {
      onDelete: "set null",
    }),
    donorName: text("donor_name").notNull().default("Anonymous"),
    itemDescription: text("item_description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 })
      .notNull()
      .default("1.00"),
    unit: text("unit"),
    estimatedValue: numeric("estimated_value", { precision: 18, scale: 4 }),
    currency: text("currency").notNull().default("NPR"),
    receivedDate: date("received_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    recordedById: uuid("recorded_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgBranchIdx: index("in_kind_donation_org_branch_idx").on(
      table.organizationId,
      table.branchId,
    ),
    orgDateIdx: index("in_kind_donation_org_date_idx").on(
      table.organizationId,
      table.receivedDate,
    ),
  }),
);

export type InKindDonation = InferSelectModel<typeof inKindDonation>;
export type NewInKindDonation = InferInsertModel<typeof inKindDonation>;

/**
 * Provenance for brought-forward balances, so a church that adopts mid-year can
 * show when and how its opening balances were established.
 */
export const openingBalanceBatch = pgTable(
  "opening_balance_batch",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, {
      onDelete: "set null",
    }),
    fiscalYearLabel: text("fiscal_year_label").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    currency: text("currency").notNull().default("NPR"),
    status: text("status").notNull().default("POSTED"),
    totalDebit: numeric("total_debit", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    totalCredit: numeric("total_credit", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    postedById: uuid("posted_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    postedAt: timestamp("posted_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgFiscalYearUnique: uniqueIndex(
      "opening_balance_batch_org_fiscal_year_unique",
    ).on(table.organizationId, table.fiscalYearLabel),
  }),
);

export type OpeningBalanceBatch = InferSelectModel<typeof openingBalanceBatch>;
export type NewOpeningBalanceBatch = InferInsertModel<typeof openingBalanceBatch>;

export const openingBalanceLine = pgTable(
  "opening_balance_line",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => openingBalanceBatch.id, { onDelete: "cascade" }),
    ledgerId: uuid("ledger_id")
      .notNull()
      .references(() => ledger.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 18, scale: 4 }).notNull(),
    balanceType: balanceTypeEnum("balance_type").notNull(),
    note: text("note"),
    createdAt: createdAtColumn,
  },
  (table) => ({
    batchLedgerUnique: uniqueIndex("opening_balance_line_batch_ledger_unique").on(
      table.batchId,
      table.ledgerId,
    ),
  }),
);

export type OpeningBalanceLine = InferSelectModel<typeof openingBalanceLine>;
export type NewOpeningBalanceLine = InferInsertModel<typeof openingBalanceLine>;

/**
 * One migration effort for past giving records (paper books or spreadsheets).
 * A single batch keeps the provenance of brought-in history auditable.
 */
export const historicalGivingImport = pgTable(
  "historical_giving_import",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    asOfDate: date("as_of_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    createdById: uuid("created_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    rowCount: integer("row_count").notNull().default(0),
    totalAmount: numeric("total_amount", { precision: 18, scale: 4 })
      .notNull()
      .default("0.0000"),
    createdAt: createdAtColumn,
  },
  (table) => ({
    orgCreatedIdx: index("historical_giving_import_org_idx").on(
      table.organizationId,
      table.createdAt,
    ),
  }),
);

export type HistoricalGivingImport = InferSelectModel<typeof historicalGivingImport>;
export type NewHistoricalGivingImport = InferInsertModel<typeof historicalGivingImport>;

/**
 * `entryMode` separates real dated gifts (DATED) from an opening total for a
 * member (SUMMARY). A summary total is never shown as a dated contribution.
 */
export const historicalGiving = pgTable(
  "historical_giving",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, {
      onDelete: "set null",
    }),
    importId: uuid("import_id")
      .notNull()
      .references(() => historicalGivingImport.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    givingType: text("giving_type").notNull(),
    entryMode: text("entry_mode").notNull(),
    amount: numeric("amount", { precision: 18, scale: 4 }).notNull(),
    currency: text("currency").notNull().default("NPR"),
    contributedOn: date("contributed_on", { mode: "string" }).notNull(),
    periodLabel: text("period_label"),
    sourceNote: text("source_note"),
    rowHash: text("row_hash").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => ({
    orgRowHashUnique: uniqueIndex("historical_giving_org_row_hash_unique").on(
      table.organizationId,
      table.rowHash,
    ),
    orgMemberIdx: index("historical_giving_org_member_idx").on(
      table.organizationId,
      table.memberId,
    ),
    orgImportIdx: index("historical_giving_org_import_idx").on(
      table.organizationId,
      table.importId,
    ),
  }),
);

export type HistoricalGiving = InferSelectModel<typeof historicalGiving>;
export type NewHistoricalGiving = InferInsertModel<typeof historicalGiving>;

export const givingFund = pgTable(
  "giving_fund",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    kind: givingFundKindEnum("kind").notNull(),
    ledgerId: uuid("ledger_id")
      .notNull()
      .references(() => ledger.id, { onDelete: "restrict" }),
    fundId: uuid("fund_id").references(() => fund.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    description: text("description"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgCodeUnique: uniqueIndex("giving_fund_org_code_unique").on(
      table.organizationId,
      table.code,
    ),
    orgLedgerIdx: index("giving_fund_org_ledger_idx").on(
      table.organizationId,
      table.ledgerId,
    ),
  }),
);

export type GivingFund = InferSelectModel<typeof givingFund>;
export type NewGivingFund = InferInsertModel<typeof givingFund>;

export const givingBatch = pgTable(
  "giving_batch",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    batchNo: text("batch_no").notNull(),
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    dateBs: text("date_bs"),
    fiscalYearBs: text("fiscal_year_bs"),
    monthBs: integer("month_bs"),
    label: text("label").notNull(),
    status: givingBatchStatusEnum("status").notNull().default("OPEN"),
    cashCounted: numeric("cash_counted", { precision: 18, scale: 4 }),
    digitalCounted: numeric("digital_counted", { precision: 18, scale: 4 }),
    denominations: jsonb("denominations").$type<Record<string, number>>(),
    varianceReason: text("variance_reason"),
    notes: text("notes"),
    voucherId: uuid("voucher_id").references(() => voucher.id, {
      onDelete: "set null",
    }),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    counter2UserId: uuid("counter2_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    counter2VerifiedAt: timestamp("counter2_verified_at", {
      withTimezone: true,
      mode: "date",
    }),
    submittedById: uuid("submitted_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    submittedAt: timestamp("submitted_at", {
      withTimezone: true,
      mode: "date",
    }),
    postedById: uuid("posted_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    postedAt: timestamp("posted_at", {
      withTimezone: true,
      mode: "date",
    }),
    voidReason: text("void_reason"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgBatchNoUnique: uniqueIndex("giving_batch_org_batch_no_unique").on(
      table.organizationId,
      table.batchNo,
    ),
    orgStatusIdx: index("giving_batch_org_status_idx").on(
      table.organizationId,
      table.status,
    ),
    orgServiceDateIdx: index("giving_batch_org_service_date_idx").on(
      table.organizationId,
      table.serviceDate,
    ),
  }),
);

export type GivingBatch = InferSelectModel<typeof givingBatch>;
export type NewGivingBatch = InferInsertModel<typeof givingBatch>;

export const givingContribution = pgTable(
  "giving_contribution",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => givingBatch.id, { onDelete: "cascade" }),
    receiptNo: text("receipt_no").notNull(),
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    dateBs: text("date_bs"),
    donorType: givingDonorTypeEnum("donor_type").notNull(),
    memberId: uuid("member_id").references(() => member.id, {
      onDelete: "set null",
    }),
    donorName: text("donor_name").notNull(),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => givingFund.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 18, scale: 4 }).notNull(),
    method: givingMethodEnum("method").notNull(),
    reference: text("reference"),
    note: text("note"),
    recordedAt: timestamp("recorded_at", {
      withTimezone: true,
      mode: "date",
    })
      .defaultNow()
      .notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgReceiptNoUnique: uniqueIndex("giving_contrib_org_receipt_unique").on(
      table.organizationId,
      table.receiptNo,
    ),
    orgBatchIdx: index("giving_contrib_org_batch_idx").on(
      table.organizationId,
      table.batchId,
    ),
    orgMemberIdx: index("giving_contrib_org_member_idx").on(
      table.organizationId,
      table.memberId,
    ),
    orgFundIdx: index("giving_contrib_org_fund_idx").on(
      table.organizationId,
      table.fundId,
    ),
  }),
);

export type GivingContribution = InferSelectModel<typeof givingContribution>;
export type NewGivingContribution = InferInsertModel<typeof givingContribution>;

export const givingReceiptSequence = pgTable(
  "giving_receipt_sequence",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    lastNumber: integer("last_number").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    pk: primaryKey({ columns: [table.organizationId, table.year] }),
  }),
);

export type GivingReceiptSequence = InferSelectModel<typeof givingReceiptSequence>;
export type NewGivingReceiptSequence = InferInsertModel<typeof givingReceiptSequence>;

export const givingBatchSequence = pgTable("giving_batch_sequence", {
  organizationId: uuid("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  lastNumber: integer("last_number").notNull().default(0),
  createdAt: createdAtColumn,
  updatedAt: updatedAtColumn,
});

export type GivingBatchSequence = InferSelectModel<typeof givingBatchSequence>;
export type NewGivingBatchSequence = InferInsertModel<typeof givingBatchSequence>;
