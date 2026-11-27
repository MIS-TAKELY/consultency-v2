import { pgEnum } from "drizzle-orm/pg-core";

export const natureEnum = pgEnum("nature", ["DEBIT", "CREDIT"]);
export const balanceTypeEnum = pgEnum("balance_type", ["DEBIT", "CREDIT"]);
/** Chart-of-accounts class: where an account appears in the statements. */
export const accountTypeEnum = pgEnum("account_type", [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
]);
export const voucherTypeEnum = pgEnum("voucher_type", [
  "PAYMENT",
  "RECEIPT",
  "CONTRA",
  "JOURNAL",
]);
export const voucherStatusEnum = pgEnum("voucher_status", [
  "DRAFT",
  "POSTED",
  "CANCELLED",
]);
export const organizationRoleEnum = pgEnum("organization_role", [
  "owner",
  "admin",
  "member",
]);
export const entryTypeEnum = pgEnum("entry_type", ["DEBIT", "CREDIT"]);

export const genderEnum = pgEnum("gender", ["MALE", "FEMALE", "OTHER"]);

export const bloodGroupEnum = pgEnum("blood_group", [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
]);

export const maritalStatusEnum = pgEnum("marital_status", [
  "SINGLE",
  "MARRIED",
  "DIVORCED",
  "WIDOWED",
]);

export const professionEnum = pgEnum("profession", [
  "TEACHER",
  "DOCTOR",
  "ENGINEER",
  "LAWYER",
  "BUSINESS_OWNER",
  "STUDENT",
  "FARMER",
  "HOUSEWIFE",
  "GOVERNMENT_EMPLOYEE",
  "PRIVATE_EMPLOYEE",
  "SELF_EMPLOYED",
  "RETIRED",
  "UNEMPLOYED",
  "OTHER",
]);

export const memberStatusEnum = pgEnum("member_status", [
  "ACTIVE",
  "INACTIVE",
  "PROSPECTIVE",
  "TRANSFERRED",
  "TRANSFERRED_OUT",
  "DECEASED",
]);

export const familyRoleEnum = pgEnum("family_role", [
  "HEAD",
  "SPOUSE",
  "CHILD",
  "PARENT",
  "SIBLING",
  "RELATIVE",
  "OTHER",
]);

export const relationshipTypeEnum = pgEnum("relationship_type", [
  "PARENT",
  "SPOUSE",
  "SIBLING",
]);

export const relationshipNatureEnum = pgEnum("relationship_nature", [
  "BIOLOGICAL",
  "ADOPTIVE",
  "STEP",
  "FOSTER",
  "GUARDIAN",
]);

export const givingDonorTypeEnum = pgEnum("giving_donor_type", [
  "MEMBER",
  "VISITOR",
  "ORGANIZATION",
  "ANONYMOUS",
]);

export const givingMethodEnum = pgEnum("giving_method", [
  "CASH",
  "CHEQUE",
  "BANK_TRANSFER",
  "ESEWA",
  "KHALTI",
  "FONEPAY",
  "CARD",
]);

export const givingBatchStatusEnum = pgEnum("giving_batch_status", [
  "OPEN",
  "PENDING",
  "POSTED",
  "VOID",
]);

export const givingFundKindEnum = pgEnum("giving_fund_kind", [
  "TITHE",
  "OFFERING",
  "DONATION",
  "PLEDGE",
  "SPECIAL",
  "OTHER",
]);

export const fundTypeEnum = pgEnum("fund_type", [
  "UNRESTRICTED",
  "RESTRICTED",
]);

export const transferStatusEnum = pgEnum("transfer_status", [
  "PENDING_CLEARANCE",
  "CLEARED",
  "OUTSTANDING_PLEDGE_NOTED",
  "COMPLETED",
  "REJECTED",
]);

export const pastoralPriorityEnum = pgEnum("pastoral_priority", [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
]);

export const pastoralStatusEnum = pgEnum("pastoral_status", [
  "OPEN",
  "IN_PROGRESS",
  "FOLLOW_UP_NEEDED",
  "RESOLVED",
]);

export const rosterStatusEnum = pgEnum("roster_status", [
  "CONFIRMED",
  "SWAP_REQUESTED",
  "SWAP_COMPLETED",
  "ABSENT",
]);

export const approvalStatusEnum = pgEnum("approval_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const approvalTypeEnum = pgEnum("approval_type", [
  "EXPENSE",
  "MEMBERSHIP",
  "TRANSFER",
  "BUDGET",
]);
