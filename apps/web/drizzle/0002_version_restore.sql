CREATE TYPE "public"."version_kind" AS ENUM('sneak-peek', 'launch', 'edit', 'restore');--> statement-breakpoint
ALTER TABLE "versions" ALTER COLUMN "kind" SET DATA TYPE "public"."version_kind" USING "kind"::text::"public"."version_kind";--> statement-breakpoint
ALTER TABLE "versions" ADD COLUMN "restored_from" integer;