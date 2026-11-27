import { jsonb, text, boolean, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";

export const organization = pgTable(
  "organization",
  {
    id: primaryKeyId,
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    logo: text("logo"),
    denomination: text("denomination"),
    subscriptionPlan: text("subscription_plan").notNull().default("STARTER"),
    isActive: boolean("is_active").notNull().default(true),
    parentOrganizationId: uuid("parent_organization_id").references(
      (): AnyPgColumn => organization.id,
      { onDelete: "set null" },
    ),
    isNetworkHead: boolean("is_network_head").notNull().default(false),
    customDomain: text("custom_domain"),
    umbrellaVisibility: boolean("umbrella_visibility").notNull().default(false),
    umbrellaVisibleFields: jsonb("umbrella_visible_fields")
      .$type<Record<string, boolean>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    slugUnique: uniqueIndex("organization_slug_unique").on(table.slug),
  }),
);

export type Organization = InferSelectModel<typeof organization>;
export type NewOrganization = InferInsertModel<typeof organization>;
