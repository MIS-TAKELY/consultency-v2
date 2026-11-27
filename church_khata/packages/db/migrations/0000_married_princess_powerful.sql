CREATE TYPE "public"."approval_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."approval_type" AS ENUM('EXPENSE', 'MEMBERSHIP', 'TRANSFER', 'BUDGET');--> statement-breakpoint
CREATE TYPE "public"."balance_type" AS ENUM('DEBIT', 'CREDIT');--> statement-breakpoint
CREATE TYPE "public"."blood_group" AS ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');--> statement-breakpoint
CREATE TYPE "public"."entry_type" AS ENUM('DEBIT', 'CREDIT');--> statement-breakpoint
CREATE TYPE "public"."family_role" AS ENUM('HEAD', 'SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'RELATIVE', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."fund_type" AS ENUM('UNRESTRICTED', 'RESTRICTED');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('MALE', 'FEMALE', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."giving_batch_status" AS ENUM('OPEN', 'PENDING', 'POSTED', 'VOID');--> statement-breakpoint
CREATE TYPE "public"."giving_donor_type" AS ENUM('MEMBER', 'VISITOR', 'ORGANIZATION', 'ANONYMOUS');--> statement-breakpoint
CREATE TYPE "public"."giving_fund_kind" AS ENUM('TITHE', 'OFFERING', 'DONATION', 'PLEDGE', 'SPECIAL', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."giving_method" AS ENUM('CASH', 'CHEQUE', 'BANK_TRANSFER', 'ESEWA', 'KHALTI', 'FONEPAY', 'CARD');--> statement-breakpoint
CREATE TYPE "public"."marital_status" AS ENUM('SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('ACTIVE', 'INACTIVE', 'PROSPECTIVE', 'TRANSFERRED', 'TRANSFERRED_OUT', 'DECEASED');--> statement-breakpoint
CREATE TYPE "public"."nature" AS ENUM('DEBIT', 'CREDIT');--> statement-breakpoint
CREATE TYPE "public"."organization_role" AS ENUM('owner', 'admin', 'member');--> statement-breakpoint
CREATE TYPE "public"."pastoral_priority" AS ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT');--> statement-breakpoint
CREATE TYPE "public"."pastoral_status" AS ENUM('OPEN', 'IN_PROGRESS', 'FOLLOW_UP_NEEDED', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."profession" AS ENUM('TEACHER', 'DOCTOR', 'ENGINEER', 'LAWYER', 'BUSINESS_OWNER', 'STUDENT', 'FARMER', 'HOUSEWIFE', 'GOVERNMENT_EMPLOYEE', 'PRIVATE_EMPLOYEE', 'SELF_EMPLOYED', 'RETIRED', 'UNEMPLOYED', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."relationship_nature" AS ENUM('BIOLOGICAL', 'ADOPTIVE', 'STEP', 'FOSTER', 'GUARDIAN');--> statement-breakpoint
CREATE TYPE "public"."relationship_type" AS ENUM('PARENT', 'SPOUSE', 'SIBLING');--> statement-breakpoint
CREATE TYPE "public"."roster_status" AS ENUM('CONFIRMED', 'SWAP_REQUESTED', 'SWAP_COMPLETED', 'ABSENT');--> statement-breakpoint
CREATE TYPE "public"."transfer_status" AS ENUM('PENDING_CLEARANCE', 'CLEARED', 'OUTSTANDING_PLEDGE_NOTED', 'COMPLETED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."voucher_status" AS ENUM('DRAFT', 'POSTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."voucher_type" AS ENUM('PAYMENT', 'RECEIPT', 'CONTRA', 'JOURNAL');--> statement-breakpoint
CREATE TABLE "organization" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo" text,
	"denomination" text,
	"subscription_plan" text DEFAULT 'STARTER' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "branch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"city" text NOT NULL,
	"address" text,
	"phone" text,
	"email" text,
	"is_main_branch" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider_id" text NOT NULL,
	"account_id" text NOT NULL,
	"password" text,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"scope" text,
	"token_type" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "church_member" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"inviter_id" uuid,
	"organization_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"team_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"active_organization_id" uuid,
	"active_team_id" uuid,
	"impersonated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"organization_id" uuid,
	"role" text DEFAULT 'user' NOT NULL,
	"pin_hash" text,
	"banned" boolean DEFAULT false NOT NULL,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"needs_password_change" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "family" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"address" jsonb,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"role" "organization_role" DEFAULT 'member' NOT NULL,
	"member_code" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text,
	"phone" text NOT NULL,
	"dob" timestamp with time zone,
	"gender" "gender",
	"photo" text,
	"blood_group" "blood_group",
	"nationality" text DEFAULT 'Nepali' NOT NULL,
	"address" jsonb,
	"education" jsonb,
	"marital_status" "marital_status",
	"church_roles" jsonb,
	"financial_role_id" uuid,
	"family_id" uuid,
	"family_role" "family_role",
	"profession" "profession",
	"profession_other" text,
	"member_since" timestamp with time zone DEFAULT now() NOT NULL,
	"baptism_status" boolean DEFAULT false NOT NULL,
	"baptism_date" timestamp with time zone,
	"member_status" "member_status" DEFAULT 'ACTIVE' NOT NULL,
	"current_location_badge" text,
	"can_receive_income" boolean DEFAULT false NOT NULL,
	"remarks" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_relationship" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"related_member_id" uuid NOT NULL,
	"type" "relationship_type" NOT NULL,
	"nature" "relationship_nature" DEFAULT 'BIOLOGICAL' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fund" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"type" "fund_type" DEFAULT 'UNRESTRICTED' NOT NULL,
	"current_balance" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
	"budget_amount" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
	"color" text DEFAULT '#2563EB',
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giving_batch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"batch_no" text NOT NULL,
	"service_date" date NOT NULL,
	"date_bs" text,
	"fiscal_year_bs" text,
	"month_bs" integer,
	"label" text NOT NULL,
	"status" "giving_batch_status" DEFAULT 'OPEN' NOT NULL,
	"cash_counted" numeric(18, 4),
	"digital_counted" numeric(18, 4),
	"denominations" jsonb,
	"variance_reason" text,
	"notes" text,
	"voucher_id" uuid,
	"created_by_id" uuid NOT NULL,
	"counter2_user_id" uuid,
	"counter2_verified_at" timestamp with time zone,
	"submitted_by_id" uuid,
	"submitted_at" timestamp with time zone,
	"posted_by_id" uuid,
	"posted_at" timestamp with time zone,
	"void_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giving_batch_sequence" (
	"organization_id" uuid PRIMARY KEY NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giving_contribution" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"receipt_no" text NOT NULL,
	"service_date" date NOT NULL,
	"date_bs" text,
	"donor_type" "giving_donor_type" NOT NULL,
	"member_id" uuid,
	"donor_name" text NOT NULL,
	"fund_id" uuid NOT NULL,
	"amount" numeric(18, 4) NOT NULL,
	"method" "giving_method" NOT NULL,
	"reference" text,
	"note" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giving_fund" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" "giving_fund_kind" NOT NULL,
	"ledger_id" uuid NOT NULL,
	"fund_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "giving_receipt_sequence" (
	"organization_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "giving_receipt_sequence_organization_id_year_pk" PRIMARY KEY("organization_id","year")
);
--> statement-breakpoint
CREATE TABLE "group" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"nature" "nature" NOT NULL,
	"parent_group_id" uuid,
	"description" text,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"fund_id" uuid,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"opening_balance" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
	"balance_type" "balance_type" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"fund_id" uuid,
	"voucher_no" text NOT NULL,
	"type" "voucher_type" NOT NULL,
	"date" date NOT NULL,
	"date_bs" text,
	"fiscal_year_bs" text,
	"month_bs" integer,
	"narration" text,
	"reference" text,
	"total_amount" numeric(18, 4) NOT NULL,
	"status" "voucher_status" DEFAULT 'DRAFT' NOT NULL,
	"receipt_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"voucher_id" uuid NOT NULL,
	"ledger_id" uuid NOT NULL,
	"type" "entry_type" NOT NULL,
	"amount" numeric(18, 4) NOT NULL,
	"narration" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_sequence" (
	"organization_id" uuid PRIMARY KEY NOT NULL,
	"last_number" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_inbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"type" "approval_type" NOT NULL,
	"title" text NOT NULL,
	"requested_by_id" uuid,
	"requested_by_name" text NOT NULL,
	"amount" numeric(18, 4),
	"threshold_amount" numeric(18, 4) DEFAULT '10000.0000',
	"status" "approval_status" DEFAULT 'PENDING' NOT NULL,
	"action_date_bs" text,
	"resolved_by_id" uuid,
	"resolution_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "duty_roster" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"service_date" date NOT NULL,
	"service_date_bs" text NOT NULL,
	"role_name" text NOT NULL,
	"assigned_member_id" uuid,
	"assigned_member_name" text NOT NULL,
	"status" "roster_status" DEFAULT 'CONFIRMED' NOT NULL,
	"swap_with_member_id" uuid,
	"swap_with_member_name" text,
	"swap_reason" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pastoral_case" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"member_id" uuid NOT NULL,
	"assigned_pastor_id" uuid,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"priority" "pastoral_priority" DEFAULT 'MEDIUM' NOT NULL,
	"status" "pastoral_status" DEFAULT 'OPEN' NOT NULL,
	"notes" text,
	"follow_up_date_bs" text,
	"overdue_days" integer DEFAULT 0,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"branch_id" uuid,
	"service_date" date NOT NULL,
	"service_date_bs" text NOT NULL,
	"service_type" text NOT NULL,
	"headcount_men" integer DEFAULT 0 NOT NULL,
	"headcount_women" integer DEFAULT 0 NOT NULL,
	"headcount_children" integer DEFAULT 0 NOT NULL,
	"headcount_visitors" integer DEFAULT 0 NOT NULL,
	"total_attendance" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"recorded_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transfer_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"source_branch_id" uuid NOT NULL,
	"target_branch_id" uuid,
	"target_church_name" text,
	"reason" text,
	"status" "transfer_status" DEFAULT 'PENDING_CLEARANCE' NOT NULL,
	"financial_cleared" boolean DEFAULT true NOT NULL,
	"outstanding_liability_note" text,
	"pastoral_attestation" text,
	"pastor_id" uuid,
	"digital_signature_hash" text,
	"clearance_certificate_url" text,
	"effective_date_bs" text,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "branch" ADD CONSTRAINT "branch_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "church_member" ADD CONSTRAINT "church_member_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "church_member" ADD CONSTRAINT "church_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_active_organization_id_organization_id_fk" FOREIGN KEY ("active_organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_impersonated_by_user_id_fk" FOREIGN KEY ("impersonated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family" ADD CONSTRAINT "family_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_relationship" ADD CONSTRAINT "member_relationship_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_relationship" ADD CONSTRAINT "member_relationship_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_relationship" ADD CONSTRAINT "member_relationship_related_member_id_member_id_fk" FOREIGN KEY ("related_member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund" ADD CONSTRAINT "fund_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund" ADD CONSTRAINT "fund_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_voucher_id_voucher_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."voucher"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_counter2_user_id_user_id_fk" FOREIGN KEY ("counter2_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_submitted_by_id_user_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch" ADD CONSTRAINT "giving_batch_posted_by_id_user_id_fk" FOREIGN KEY ("posted_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_batch_sequence" ADD CONSTRAINT "giving_batch_sequence_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_contribution" ADD CONSTRAINT "giving_contribution_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_contribution" ADD CONSTRAINT "giving_contribution_batch_id_giving_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."giving_batch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_contribution" ADD CONSTRAINT "giving_contribution_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_contribution" ADD CONSTRAINT "giving_contribution_fund_id_giving_fund_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."giving_fund"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_fund" ADD CONSTRAINT "giving_fund_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_fund" ADD CONSTRAINT "giving_fund_ledger_id_ledger_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledger"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_fund" ADD CONSTRAINT "giving_fund_fund_id_fund_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."fund"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giving_receipt_sequence" ADD CONSTRAINT "giving_receipt_sequence_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group" ADD CONSTRAINT "group_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_group_id_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."group"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_fund_id_fund_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."fund"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher" ADD CONSTRAINT "voucher_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher" ADD CONSTRAINT "voucher_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher" ADD CONSTRAINT "voucher_fund_id_fund_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."fund"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_entry" ADD CONSTRAINT "voucher_entry_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_entry" ADD CONSTRAINT "voucher_entry_voucher_id_voucher_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."voucher"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_entry" ADD CONSTRAINT "voucher_entry_ledger_id_ledger_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."ledger"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_sequence" ADD CONSTRAINT "voucher_sequence_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_inbox" ADD CONSTRAINT "approval_inbox_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_inbox" ADD CONSTRAINT "approval_inbox_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_inbox" ADD CONSTRAINT "approval_inbox_requested_by_id_user_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_inbox" ADD CONSTRAINT "approval_inbox_resolved_by_id_user_id_fk" FOREIGN KEY ("resolved_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duty_roster" ADD CONSTRAINT "duty_roster_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duty_roster" ADD CONSTRAINT "duty_roster_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duty_roster" ADD CONSTRAINT "duty_roster_assigned_member_id_member_id_fk" FOREIGN KEY ("assigned_member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duty_roster" ADD CONSTRAINT "duty_roster_swap_with_member_id_member_id_fk" FOREIGN KEY ("swap_with_member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pastoral_case" ADD CONSTRAINT "pastoral_case_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pastoral_case" ADD CONSTRAINT "pastoral_case_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pastoral_case" ADD CONSTRAINT "pastoral_case_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pastoral_case" ADD CONSTRAINT "pastoral_case_assigned_pastor_id_user_id_fk" FOREIGN KEY ("assigned_pastor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attendance" ADD CONSTRAINT "service_attendance_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attendance" ADD CONSTRAINT "service_attendance_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_attendance" ADD CONSTRAINT "service_attendance_recorded_by_id_user_id_fk" FOREIGN KEY ("recorded_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_request" ADD CONSTRAINT "transfer_request_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_request" ADD CONSTRAINT "transfer_request_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_request" ADD CONSTRAINT "transfer_request_source_branch_id_branch_id_fk" FOREIGN KEY ("source_branch_id") REFERENCES "public"."branch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_request" ADD CONSTRAINT "transfer_request_target_branch_id_branch_id_fk" FOREIGN KEY ("target_branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_request" ADD CONSTRAINT "transfer_request_pastor_id_user_id_fk" FOREIGN KEY ("pastor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "organization_slug_unique" ON "organization" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "branch_org_code_unique" ON "branch" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "branch_organization_idx" ON "branch" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "account_provider_account_unique" ON "account" USING btree ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "account_user_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "church_member_user_organization_unique" ON "church_member" USING btree ("user_id","organization_id");--> statement-breakpoint
CREATE INDEX "church_member_organization_idx" ON "church_member" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "church_member_user_idx" ON "church_member" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_email_organization_unique" ON "invitation" USING btree ("email","organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "session_token_unique" ON "session" USING btree ("token");--> statement-breakpoint
CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_unique" ON "user" USING btree ("email");--> statement-breakpoint
CREATE INDEX "user_organization_idx" ON "user" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "verification_identifier_value_unique" ON "verification" USING btree ("identifier","value");--> statement-breakpoint
CREATE UNIQUE INDEX "family_organization_name_unique" ON "family" USING btree ("organization_id","name");--> statement-breakpoint
CREATE INDEX "family_organization_idx" ON "family" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_code_organization_unique" ON "member" USING btree ("member_code","organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_user_organization_unique" ON "member" USING btree ("user_id","organization_id");--> statement-breakpoint
CREATE INDEX "member_family_idx" ON "member" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "member_branch_idx" ON "member" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "member_organization_idx" ON "member" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "member_relationship_unique" ON "member_relationship" USING btree ("member_id","related_member_id","type");--> statement-breakpoint
CREATE INDEX "member_relationship_member_idx" ON "member_relationship" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "member_relationship_related_idx" ON "member_relationship" USING btree ("related_member_id");--> statement-breakpoint
CREATE INDEX "member_relationship_organization_idx" ON "member_relationship" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fund_organization_code_unique" ON "fund" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "fund_organization_idx" ON "fund" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "giving_batch_org_batch_no_unique" ON "giving_batch" USING btree ("organization_id","batch_no");--> statement-breakpoint
CREATE INDEX "giving_batch_org_status_idx" ON "giving_batch" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "giving_batch_org_service_date_idx" ON "giving_batch" USING btree ("organization_id","service_date");--> statement-breakpoint
CREATE UNIQUE INDEX "giving_contrib_org_receipt_unique" ON "giving_contribution" USING btree ("organization_id","receipt_no");--> statement-breakpoint
CREATE INDEX "giving_contrib_org_batch_idx" ON "giving_contribution" USING btree ("organization_id","batch_id");--> statement-breakpoint
CREATE INDEX "giving_contrib_org_member_idx" ON "giving_contribution" USING btree ("organization_id","member_id");--> statement-breakpoint
CREATE INDEX "giving_contrib_org_fund_idx" ON "giving_contribution" USING btree ("organization_id","fund_id");--> statement-breakpoint
CREATE UNIQUE INDEX "giving_fund_org_code_unique" ON "giving_fund" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "giving_fund_org_ledger_idx" ON "giving_fund" USING btree ("organization_id","ledger_id");--> statement-breakpoint
CREATE INDEX "group_parent_group_idx" ON "group" USING btree ("parent_group_id");--> statement-breakpoint
CREATE INDEX "group_organization_idx" ON "group" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_organization_code_unique" ON "ledger" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "ledger_organization_active_idx" ON "ledger" USING btree ("organization_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "voucher_organization_voucher_no_unique" ON "voucher" USING btree ("organization_id","voucher_no");--> statement-breakpoint
CREATE INDEX "voucher_organization_date_idx" ON "voucher" USING btree ("organization_id","date");--> statement-breakpoint
CREATE INDEX "voucher_fiscal_year_idx" ON "voucher" USING btree ("organization_id","fiscal_year_bs");--> statement-breakpoint
CREATE INDEX "voucher_entry_voucher_idx" ON "voucher_entry" USING btree ("voucher_id");--> statement-breakpoint
CREATE INDEX "voucher_entry_organization_ledger_idx" ON "voucher_entry" USING btree ("organization_id","ledger_id");--> statement-breakpoint
CREATE INDEX "approval_inbox_organization_idx" ON "approval_inbox" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "approval_inbox_status_idx" ON "approval_inbox" USING btree ("status");--> statement-breakpoint
CREATE INDEX "duty_roster_organization_idx" ON "duty_roster" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "duty_roster_service_date_idx" ON "duty_roster" USING btree ("service_date");--> statement-breakpoint
CREATE INDEX "duty_roster_status_idx" ON "duty_roster" USING btree ("status");--> statement-breakpoint
CREATE INDEX "pastoral_case_organization_idx" ON "pastoral_case" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "pastoral_case_member_idx" ON "pastoral_case" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "pastoral_case_status_idx" ON "pastoral_case" USING btree ("status");--> statement-breakpoint
CREATE INDEX "service_attendance_organization_idx" ON "service_attendance" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "service_attendance_branch_idx" ON "service_attendance" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "service_attendance_date_idx" ON "service_attendance" USING btree ("service_date");--> statement-breakpoint
CREATE INDEX "transfer_request_organization_idx" ON "transfer_request" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "transfer_request_member_idx" ON "transfer_request" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "transfer_request_status_idx" ON "transfer_request" USING btree ("status");