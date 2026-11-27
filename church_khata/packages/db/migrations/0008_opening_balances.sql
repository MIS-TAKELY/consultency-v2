CREATE TABLE IF NOT EXISTS "opening_balance_batch" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "branch_id" uuid,
  "fiscal_year_label" text NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "currency" text DEFAULT 'NPR' NOT NULL,
  "status" text DEFAULT 'POSTED' NOT NULL,
  "total_debit" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
  "total_credit" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
  "posted_by_id" uuid,
  "posted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "opening_balance_batch_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "opening_balance_batch_branch_id_branch_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE set null,
  CONSTRAINT "opening_balance_batch_posted_by_id_user_id_fk"
    FOREIGN KEY ("posted_by_id") REFERENCES "user"("id") ON DELETE set null
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "opening_balance_batch_org_fiscal_year_unique" ON "opening_balance_batch" ("organization_id","fiscal_year_label");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "opening_balance_line" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "batch_id" uuid NOT NULL,
  "ledger_id" uuid NOT NULL,
  "amount" numeric(18, 4) NOT NULL,
  "balance_type" "balance_type" NOT NULL,
  "note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "opening_balance_line_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "opening_balance_line_batch_id_opening_balance_batch_id_fk"
    FOREIGN KEY ("batch_id") REFERENCES "opening_balance_batch"("id") ON DELETE cascade,
  CONSTRAINT "opening_balance_line_ledger_id_ledger_id_fk"
    FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE restrict
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "opening_balance_line_batch_ledger_unique" ON "opening_balance_line" ("batch_id","ledger_id");
