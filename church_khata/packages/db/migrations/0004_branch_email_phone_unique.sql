CREATE UNIQUE INDEX IF NOT EXISTS "branch_org_email_unique" ON "branch" ("organization_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "branch_org_phone_unique" ON "branch" ("organization_id","phone");
