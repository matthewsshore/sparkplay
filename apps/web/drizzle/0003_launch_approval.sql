ALTER TABLE "games" ADD COLUMN "launch_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parents" ADD COLUMN "approve_launches" boolean DEFAULT false NOT NULL;