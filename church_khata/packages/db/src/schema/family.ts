import { jsonb, text, uniqueIndex, uuid, pgTable, index } from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import { organization } from "./organization";

export const family = pgTable(
  "family",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: jsonb("address"),
    notes: text("notes"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    organizationNameUnique: uniqueIndex("family_organization_name_unique").on(
      table.organizationId,
      table.name,
    ),
    orgIdx: index("family_organization_idx").on(table.organizationId),
  }),
);

export type Family = InferSelectModel<typeof family>;
export type NewFamily = InferInsertModel<typeof family>;
