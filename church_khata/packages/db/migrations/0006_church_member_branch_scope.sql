ALTER TABLE "church_member" ADD COLUMN IF NOT EXISTS "branch_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "church_member" ADD CONSTRAINT "church_member_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "church_member_branch_idx" ON "church_member" USING btree ("branch_id");
