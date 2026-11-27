import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import {
  bloodGroupEnum,
  familyRoleEnum,
  genderEnum,
  maritalStatusEnum,
  memberStatusEnum,
  organizationRoleEnum,
  professionEnum,
  relationshipNatureEnum,
  relationshipTypeEnum,
} from "./enums";
import { organization } from "./organization";
import { branch } from "./branch";
import { family } from "./family";
import { user } from "./auth";

export const member = pgTable(
  "member",
  {
    id: primaryKeyId,
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    role: organizationRoleEnum("role").default("member").notNull(),
    memberCode: text("member_code").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email"),
    phone: text("phone").notNull(),
    dob: timestamp("dob", { withTimezone: true, mode: "date" }),
    gender: genderEnum("gender"),
    photo: text("photo"),
    bloodGroup: bloodGroupEnum("blood_group"),
    nationality: text("nationality").default("Nepali").notNull(),
    address: jsonb("address"),
    education: jsonb("education"),
    maritalStatus: maritalStatusEnum("marital_status"),
    churchRoles: jsonb("church_roles"),
    financialRoleId: uuid("financial_role_id"),
    familyId: uuid("family_id").references(() => family.id, { onDelete: "set null" }),
    familyRole: familyRoleEnum("family_role"),
    profession: professionEnum("profession"),
    professionOther: text("profession_other"),
    memberSince: timestamp("member_since", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    baptismStatus: boolean("baptism_status").default(false).notNull(),
    baptismDate: timestamp("baptism_date", { withTimezone: true, mode: "date" }),
    memberStatus: memberStatusEnum("member_status").default("ACTIVE").notNull(),
    currentLocationBadge: text("current_location_badge"),
    canReceiveIncome: boolean("can_receive_income").default(false).notNull(),
    umbrellaVisibility: boolean("umbrella_visibility").notNull().default(false),
    umbrellaVisibleFields: jsonb("umbrella_visible_fields")
      .$type<Record<string, boolean>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    remarks: text("remarks"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    memberCodeUnique: uniqueIndex("member_code_organization_unique").on(
      table.memberCode,
      table.organizationId,
    ),
    userOrganizationUnique: uniqueIndex("member_user_organization_unique").on(
      table.userId,
      table.organizationId,
    ),
    familyIdx: index("member_family_idx").on(table.familyId),
    branchIdx: index("member_branch_idx").on(table.branchId),
    orgIdx: index("member_organization_idx").on(table.organizationId),
  }),
);

export type Member = InferSelectModel<typeof member>;
export type NewMember = InferInsertModel<typeof member>;

export const memberRelationship = pgTable(
  "member_relationship",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    relatedMemberId: uuid("related_member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    type: relationshipTypeEnum("type").notNull(),
    nature: relationshipNatureEnum("nature").default("BIOLOGICAL").notNull(),
    notes: text("notes"),
    createdAt: createdAtColumn,
  },
  (table) => ({
    relationshipUnique: uniqueIndex("member_relationship_unique").on(
      table.memberId,
      table.relatedMemberId,
      table.type,
    ),
    memberIdx: index("member_relationship_member_idx").on(table.memberId),
    relatedMemberIdx: index("member_relationship_related_idx").on(table.relatedMemberId),
    orgIdx: index("member_relationship_organization_idx").on(table.organizationId),
  }),
);

export type MemberRelationship = InferSelectModel<typeof memberRelationship>;
export type NewMemberRelationship = InferInsertModel<typeof memberRelationship>;
