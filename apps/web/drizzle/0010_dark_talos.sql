ALTER TABLE "builds" ADD COLUMN "rescue" jsonb;--> statement-breakpoint
ALTER TABLE "builds" ADD COLUMN "background" boolean DEFAULT false NOT NULL;