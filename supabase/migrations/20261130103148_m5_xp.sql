CREATE TYPE "public"."xp_source" AS ENUM('workout', 'pr', 'goal_week', 'medal', 'badge', 'clean_day');--> statement-breakpoint
CREATE TABLE "xp_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"source" "xp_source" NOT NULL,
	"ref_id" text NOT NULL,
	"amount" smallint NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "xp_events_amount_positive" CHECK ("xp_events"."amount" > 0),
	CONSTRAINT "xp_events_ref_length" CHECK (char_length("xp_events"."ref_id") between 1 and 64)
);
--> statement-breakpoint
ALTER TABLE "xp_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "xp_events_pull_cursor" ON "xp_events" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "xp_events_one_per_ref" ON "xp_events" USING btree ("user_id","source","ref_id") WHERE "xp_events"."deleted_at" is null;--> statement-breakpoint
CREATE POLICY "owner can read" ON "xp_events" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "xp_events" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "xp_events" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);