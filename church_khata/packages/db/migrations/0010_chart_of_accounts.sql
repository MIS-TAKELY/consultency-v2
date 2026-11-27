DO $$ BEGIN
  CREATE TYPE "public"."account_type" AS ENUM('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "ledger" ADD COLUMN IF NOT EXISTS "account_type" "account_type" DEFAULT 'INCOME' NOT NULL;
