CREATE TABLE IF NOT EXISTS "in_kind_donation" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "branch_id" uuid,
  "member_id" uuid,
  "donor_name" text DEFAULT 'Anonymous' NOT NULL,
  "item_description" text NOT NULL,
  "quantity" numeric(12, 2) DEFAULT '1.00' NOT NULL,
  "unit" text,
  "estimated_value" numeric(18, 4),
  "currency" text DEFAULT 'NPR' NOT NULL,
  "received_date" date NOT NULL,
  "notes" text,
  "recorded_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "in_kind_donation_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "in_kind_donation_branch_id_branch_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE set null,
  CONSTRAINT "in_kind_donation_member_id_member_id_fk"
    FOREIGN KEY ("member_id") REFERENCES "member"("id") ON DELETE set null,
  CONSTRAINT "in_kind_donation_recorded_by_id_user_id_fk"
    FOREIGN KEY ("recorded_by_id") REFERENCES "user"("id") ON DELETE set null
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "in_kind_donation_org_branch_idx" ON "in_kind_donation" ("organization_id","branch_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "in_kind_donation_org_date_idx" ON "in_kind_donation" ("organization_id","received_date");
