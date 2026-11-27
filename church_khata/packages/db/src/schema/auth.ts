import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import { organization } from "./organization";
import { branch } from "./branch";

export const user = pgTable(
  "user",
  {
    id: primaryKeyId,
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    organizationId: uuid("organization_id").references(() => organization.id, {
      onDelete: "cascade",
    }),
    role: text("role").notNull().default("user"),
    pinHash: text("pin_hash"), // Dual PIN authorization hash
    banned: boolean("banned").notNull().default(false),
    banReason: text("ban_reason"),
    banExpires: timestamp("ban_expires", { withTimezone: true, mode: "date" }),
    needsPasswordChange: boolean("needs_password_change").notNull().default(false),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    emailUnique: uniqueIndex("user_email_unique").on(table.email),
    orgIdx: index("user_organization_idx").on(table.organizationId),
  }),
);

export type User = InferSelectModel<typeof user>;
export type NewUser = InferInsertModel<typeof user>;

export const session = pgTable(
  "session",
  {
    id: primaryKeyId,
    token: text("token").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    activeOrganizationId: uuid("active_organization_id").references(
      () => organization.id,
      { onDelete: "set null" },
    ),
    activeTeamId: uuid("active_team_id"),
    impersonatedBy: uuid("impersonated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    tokenUnique: uniqueIndex("session_token_unique").on(table.token),
    userIdx: index("session_user_idx").on(table.userId),
  }),
);

export type Session = InferSelectModel<typeof session>;
export type NewSession = InferInsertModel<typeof session>;

export const account = pgTable(
  "account",
  {
    id: primaryKeyId,
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    scope: text("scope"),
    tokenType: text("token_type"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
      mode: "date",
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    accountUnique: uniqueIndex("account_provider_account_unique").on(
      table.providerId,
      table.accountId,
    ),
    userIdx: index("account_user_idx").on(table.userId),
  }),
);

export type Account = InferSelectModel<typeof account>;
export type NewAccount = InferInsertModel<typeof account>;

export const verification = pgTable(
  "verification",
  {
    id: primaryKeyId,
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    identifierValueUnique: uniqueIndex("verification_identifier_value_unique").on(
      table.identifier,
      table.value,
    ),
  }),
);

export type Verification = InferSelectModel<typeof verification>;
export type NewVerification = InferInsertModel<typeof verification>;

export const churchMember = pgTable(
  "church_member",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    /** Church unit this staff account is assigned to. Null means organization-wide (head church) scope. */
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    createdAt: createdAtColumn,
  },
  (table) => ({
    userOrganizationUnique: uniqueIndex("church_member_user_organization_unique").on(
      table.userId,
      table.organizationId,
    ),
    organizationIdx: index("church_member_organization_idx").on(table.organizationId),
    userIdx: index("church_member_user_idx").on(table.userId),
    branchIdx: index("church_member_branch_idx").on(table.branchId),
  }),
);

export type ChurchMember = InferSelectModel<typeof churchMember>;
export type NewChurchMember = InferInsertModel<typeof churchMember>;

export const invitation = pgTable(
  "invitation",
  {
    id: primaryKeyId,
    email: text("email").notNull(),
    inviterId: uuid("inviter_id").references(() => user.id, {
      onDelete: "set null",
    }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    status: text("status").notNull().default("pending"),
    teamId: uuid("team_id"),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    invitationUnique: uniqueIndex("invitation_email_organization_unique").on(
      table.email,
      table.organizationId,
    ),
  }),
);

export type Invitation = InferSelectModel<typeof invitation>;
export type NewInvitation = InferInsertModel<typeof invitation>;
