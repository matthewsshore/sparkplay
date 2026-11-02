CREATE TYPE "public"."allowance_request_status" AS ENUM('pending', 'granted', 'declined');--> statement-breakpoint
CREATE TABLE "allowance_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kid_id" uuid NOT NULL,
	"game_id" uuid,
	"month" text NOT NULL,
	"status" "allowance_request_status" DEFAULT 'pending' NOT NULL,
	"extra" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "allowance_requests" ADD CONSTRAINT "allowance_requests_kid_id_kids_id_fk" FOREIGN KEY ("kid_id") REFERENCES "public"."kids"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allowance_requests" ADD CONSTRAINT "allowance_requests_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "allowance_requests_kid_idx" ON "allowance_requests" USING btree ("kid_id");--> statement-breakpoint
CREATE UNIQUE INDEX "allowance_requests_one_pending" ON "allowance_requests" USING btree ("kid_id") WHERE "allowance_requests"."status" = 'pending';