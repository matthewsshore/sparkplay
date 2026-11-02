ALTER TABLE "conversations" ADD COLUMN "prompt_version" integer;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "cost_usd" real DEFAULT 0 NOT NULL;