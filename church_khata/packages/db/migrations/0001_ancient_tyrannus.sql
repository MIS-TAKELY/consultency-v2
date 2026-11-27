ALTER TABLE "organization" ADD COLUMN "parent_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "organization" ADD COLUMN "is_network_head" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organization" ADD COLUMN "custom_domain" text;--> statement-breakpoint
ALTER TABLE "organization" ADD CONSTRAINT "organization_parent_organization_id_organization_id_fk" FOREIGN KEY ("parent_organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;