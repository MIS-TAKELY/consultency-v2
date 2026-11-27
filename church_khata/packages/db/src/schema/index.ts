export * from "./common";
export * from "./enums";
export * from "./organization";
export * from "./branch";
export * from "./auth";
export * from "./family";
export * from "./members";
export * from "./accounting";
export * from "./workflows";

import { organization } from "./organization";
import { branch, branchReportGrant } from "./branch";
import { user, session, account, verification, churchMember, invitation } from "./auth";
import { family } from "./family";
import { member, memberRelationship } from "./members";
import {
  fund,
  group,
  ledger,
  voucher,
  voucherEntry,
  voucherSequence,
  givingFund,
  givingBatch,
  givingContribution,
  givingReceiptSequence,
  givingBatchSequence,
  inKindDonation,
  openingBalanceBatch,
  openingBalanceLine,
  historicalGivingImport,
  historicalGiving,
} from "./accounting";
import {
  transferRequest,
  pastoralCase,
  serviceAttendance,
  dutyRoster,
  approvalInbox,
} from "./workflows";

export const schema = {
  organization,
  branch,
  branchReportGrant,
  user,
  session,
  account,
  verification,
  churchMember,
  invitation,
  family,
  member,
  memberRelationship,
  fund,
  group,
  ledger,
  voucher,
  voucherEntry,
  voucherSequence,
  givingFund,
  givingBatch,
  givingContribution,
  givingReceiptSequence,
  givingBatchSequence,
  inKindDonation,
  openingBalanceBatch,
  openingBalanceLine,
  historicalGivingImport,
  historicalGiving,
  transferRequest,
  pastoralCase,
  serviceAttendance,
  dutyRoster,
  approvalInbox,
};

export type AppSchema = typeof schema;
