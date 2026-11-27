import { boolean, index, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import { organization } from "./organization";

export const branch = pgTable(
  "branch",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    parentBranchId: uuid("parent_branch_id").references(
      (): AnyPgColumn => branch.id,
      { onDelete: "set null" },
    ),
    name: text("name").notNull(),
    code: text("code").notNull(), // e.g., "KTM-MAIN", "POK-01"
    city: text("city").notNull(),
    address: text("address"),
    phone: text("phone"),
    email: text("email"),
    isMainBranch: boolean("is_main_branch").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    umbrellaVisibility: boolean("umbrella_visibility").notNull().default(false),
    umbrellaVisibleFields: jsonb("umbrella_visible_fields")
      .$type<Record<string, boolean>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgBranchCodeUnique: uniqueIndex("branch_org_code_unique").on(
      table.organizationId,
      table.code,
    ),
    orgBranchEmailUnique: uniqueIndex("branch_org_email_unique").on(
      table.organizationId,
      table.email,
    ),
    orgBranchPhoneUnique: uniqueIndex("branch_org_phone_unique").on(
      table.organizationId,
      table.phone,
    ),
    orgBranchIdx: index("branch_organization_idx").on(table.organizationId),
  }),
);

export type Branch = InferSelectModel<typeof branch>;
export type NewBranch = InferInsertModel<typeof branch>;

/** Explicit opt-in report sharing; distinct from directory visibility. */
export const branchReportGrant = pgTable(
  "branch_report_grant",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    sourceBranchId: uuid("source_branch_id")
      .notNull()
      .references(() => branch.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    recipientScope: text("recipient_scope").notNull().default("HEAD"),
    recipientBranchIds: jsonb("recipient_branch_ids")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    allowedFieldKeys: jsonb("allowed_field_keys")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    sourceBranchUnique: uniqueIndex("branch_report_grant_source_unique").on(
      table.sourceBranchId,
    ),
    orgSourceIndex: index("branch_report_grant_org_source_idx").on(
      table.organizationId,
      table.sourceBranchId,
    ),
  }),
);

export type BranchReportGrant = InferSelectModel<typeof branchReportGrant>;
export type NewBranchReportGrant = InferInsertModel<typeof branchReportGrant>;
