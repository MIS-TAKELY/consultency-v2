CREATE TABLE IF NOT EXISTS "historical_giving_import" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "branch_id" uuid,
  "label" text NOT NULL,
  "as_of_date" date NOT NULL,
  "notes" text,
  "created_by_id" uuid,
  "row_count" integer DEFAULT 0 NOT NULL,
  "total_amount" numeric(18, 4) DEFAULT '0.0000' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "historical_giving_import_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "historical_giving_import_branch_id_branch_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE set null,
  CONSTRAINT "historical_giving_import_created_by_id_user_id_fk"
    FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE set null
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "historical_giving_import_org_idx" ON "historical_giving_import" ("organization_id","created_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "historical_giving" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "branch_id" uuid,
  "import_id" uuid NOT NULL,
  "member_id" uuid NOT NULL,
  "giving_type" text NOT NULL,
  "entry_mode" text NOT NULL,
  "amount" numeric(18, 4) NOT NULL,
  "currency" text DEFAULT 'NPR' NOT NULL,
  "contributed_on" date NOT NULL,
  "period_label" text,
  "source_note" text,
  "row_hash" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "historical_giving_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "historical_giving_branch_id_branch_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE set null,
  CONSTRAINT "historical_giving_import_id_historical_giving_import_id_fk"
    FOREIGN KEY ("import_id") REFERENCES "historical_giving_import"("id") ON DELETE cascade,
  CONSTRAINT "historical_giving_member_id_member_id_fk"
    FOREIGN KEY ("member_id") REFERENCES "member"("id") ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "historical_giving_org_row_hash_unique" ON "historical_giving" ("organization_id","row_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "historical_giving_org_member_idx" ON "historical_giving" ("organization_id","member_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "historical_giving_org_import_idx" ON "historical_giving" ("organization_id","import_id");
