import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { createdAtColumn, primaryKeyId, updatedAtColumn } from "./common";
import { organization } from "./organization";
import { branch } from "./branch";
import { user } from "./auth";
import { member } from "./members";
import {
  approvalStatusEnum,
  approvalTypeEnum,
  pastoralPriorityEnum,
  pastoralStatusEnum,
  rosterStatusEnum,
  transferStatusEnum,
} from "./enums";

export const transferRequest = pgTable(
  "transfer_request",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    sourceBranchId: uuid("source_branch_id")
      .notNull()
      .references(() => branch.id, { onDelete: "cascade" }),
    targetBranchId: uuid("target_branch_id").references(() => branch.id, {
      onDelete: "set null",
    }),
    targetChurchName: text("target_church_name"),
    reason: text("reason"),
    status: transferStatusEnum("status").notNull().default("PENDING_CLEARANCE"),
    financialCleared: boolean("financial_cleared").notNull().default(true),
    outstandingLiabilityNote: text("outstanding_liability_note"),
    pastoralAttestation: text("pastoral_attestation"),
    pastorId: uuid("pastor_id").references(() => user.id, { onDelete: "set null" }),
    digitalSignatureHash: text("digital_signature_hash"),
    clearanceCertificateUrl: text("clearance_certificate_url"),
    effectiveDateBs: text("effective_date_bs"),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgTransferIdx: index("transfer_request_organization_idx").on(table.organizationId),
    memberIdx: index("transfer_request_member_idx").on(table.memberId),
    statusIdx: index("transfer_request_status_idx").on(table.status),
  }),
);

export type TransferRequest = InferSelectModel<typeof transferRequest>;
export type NewTransferRequest = InferInsertModel<typeof transferRequest>;

export const pastoralCase = pgTable(
  "pastoral_case",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    assignedPastorId: uuid("assigned_pastor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    category: text("category").notNull(),
    priority: pastoralPriorityEnum("priority").notNull().default("MEDIUM"),
    status: pastoralStatusEnum("status").notNull().default("OPEN"),
    notes: text("notes"),
    followUpDateBs: text("follow_up_date_bs"),
    overdueDays: integer("overdue_days").default(0),
    resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgPastoralIdx: index("pastoral_case_organization_idx").on(table.organizationId),
    memberIdx: index("pastoral_case_member_idx").on(table.memberId),
    statusIdx: index("pastoral_case_status_idx").on(table.status),
  }),
);

export type PastoralCase = InferSelectModel<typeof pastoralCase>;
export type NewPastoralCase = InferInsertModel<typeof pastoralCase>;

export const serviceAttendance = pgTable(
  "service_attendance",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    serviceDateBs: text("service_date_bs").notNull(),
    serviceType: text("service_type").notNull(),
    headcountMen: integer("headcount_men").notNull().default(0),
    headcountWomen: integer("headcount_women").notNull().default(0),
    headcountChildren: integer("headcount_children").notNull().default(0),
    headcountVisitors: integer("headcount_visitors").notNull().default(0),
    totalAttendance: integer("total_attendance").notNull().default(0),
    notes: text("notes"),
    recordedById: uuid("recorded_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgAttendanceIdx: index("service_attendance_organization_idx").on(
      table.organizationId,
    ),
    branchAttendanceIdx: index("service_attendance_branch_idx").on(table.branchId),
    dateAttendanceIdx: index("service_attendance_date_idx").on(table.serviceDate),
  }),
);

export type ServiceAttendance = InferSelectModel<typeof serviceAttendance>;
export type NewServiceAttendance = InferInsertModel<typeof serviceAttendance>;

export const dutyRoster = pgTable(
  "duty_roster",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    serviceDateBs: text("service_date_bs").notNull(),
    roleName: text("role_name").notNull(),
    assignedMemberId: uuid("assigned_member_id").references(() => member.id, {
      onDelete: "set null",
    }),
    assignedMemberName: text("assigned_member_name").notNull(),
    status: rosterStatusEnum("status").notNull().default("CONFIRMED"),
    swapWithMemberId: uuid("swap_with_member_id").references(() => member.id, {
      onDelete: "set null",
    }),
    swapWithMemberName: text("swap_with_member_name"),
    swapReason: text("swap_reason"),
    notes: text("notes"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgRosterIdx: index("duty_roster_organization_idx").on(table.organizationId),
    serviceDateIdx: index("duty_roster_service_date_idx").on(table.serviceDate),
    statusIdx: index("duty_roster_status_idx").on(table.status),
  }),
);

export type DutyRoster = InferSelectModel<typeof dutyRoster>;
export type NewDutyRoster = InferInsertModel<typeof dutyRoster>;

export const approvalInbox = pgTable(
  "approval_inbox",
  {
    id: primaryKeyId,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branch.id, { onDelete: "set null" }),
    type: approvalTypeEnum("type").notNull(),
    title: text("title").notNull(),
    requestedById: uuid("requested_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    requestedByName: text("requested_by_name").notNull(),
    amount: numeric("amount", { precision: 18, scale: 4 }),
    thresholdAmount: numeric("threshold_amount", { precision: 18, scale: 4 }).default(
      "10000.0000",
    ),
    status: approvalStatusEnum("status").notNull().default("PENDING"),
    actionDateBs: text("action_date_bs"),
    resolvedById: uuid("resolved_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    resolutionNotes: text("resolution_notes"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => ({
    orgApprovalIdx: index("approval_inbox_organization_idx").on(table.organizationId),
    statusApprovalIdx: index("approval_inbox_status_idx").on(table.status),
  }),
);

export type ApprovalInbox = InferSelectModel<typeof approvalInbox>;
export type NewApprovalInbox = InferInsertModel<typeof approvalInbox>;
