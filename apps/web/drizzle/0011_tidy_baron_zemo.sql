ALTER TABLE "builds" ADD COLUMN IF NOT EXISTS "rescue" jsonb;--> statement-breakpoint
ALTER TABLE "builds" ADD COLUMN IF NOT EXISTS "background" boolean DEFAULT false NOT NULL;