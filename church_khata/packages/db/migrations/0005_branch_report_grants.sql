CREATE TABLE IF NOT EXISTS "branch_report_grant" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "source_branch_id" uuid NOT NULL,
  "enabled" boolean DEFAULT false NOT NULL,
  "recipient_scope" text DEFAULT 'HEAD' NOT NULL,
  "recipient_branch_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_field_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "branch_report_grant_organization_id_organization_id_fk"
    FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE cascade,
  CONSTRAINT "branch_report_grant_source_branch_id_branch_id_fk"
    FOREIGN KEY ("source_branch_id") REFERENCES "branch"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "branch_report_grant_source_unique" ON "branch_report_grant" ("source_branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "branch_report_grant_org_source_idx" ON "branch_report_grant" ("organization_id", "source_branch_id");
