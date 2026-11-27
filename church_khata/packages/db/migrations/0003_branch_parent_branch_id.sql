ALTER TABLE "branch" ADD COLUMN IF NOT EXISTS "parent_branch_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "branch" ADD CONSTRAINT "branch_parent_branch_id_branch_id_fk" FOREIGN KEY ("parent_branch_id") REFERENCES "branch"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
