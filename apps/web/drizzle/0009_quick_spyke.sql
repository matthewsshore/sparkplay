CREATE TYPE "public"."world_status" AS ENUM('cards', 'drawing', 'pictures', 'building', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "worlds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kid_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" "world_status" DEFAULT 'cards' NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rounds" jsonb DEFAULT '{"rounds":[]}'::jsonb NOT NULL,
	"world" jsonb,
	"build_id" uuid,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "worlds" ADD CONSTRAINT "worlds_kid_id_kids_id_fk" FOREIGN KEY ("kid_id") REFERENCES "public"."kids"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "worlds_kid_idx" ON "worlds" USING btree ("kid_id");