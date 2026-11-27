ALTER TABLE "organization" ADD COLUMN "umbrella_visibility" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organization" ADD COLUMN "umbrella_visible_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "umbrella_visibility" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "umbrella_visible_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "umbrella_visibility" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "umbrella_visible_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;
