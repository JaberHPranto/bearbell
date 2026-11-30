CREATE TABLE "weekly_recaps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"week_start" date NOT NULL,
	"headline" text NOT NULL,
	"highlights" jsonb NOT NULL,
	"tip" text NOT NULL,
	CONSTRAINT "weekly_recaps_headline_length" CHECK (char_length("weekly_recaps"."headline") between 1 and 120),
	CONSTRAINT "weekly_recaps_tip_length" CHECK (char_length("weekly_recaps"."tip") between 1 and 240),
	CONSTRAINT "weekly_recaps_highlights_shape" CHECK (jsonb_typeof("weekly_recaps"."highlights") = 'array')
);
--> statement-breakpoint
ALTER TABLE "weekly_recaps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "weekly_recaps" ADD CONSTRAINT "weekly_recaps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "weekly_recaps_pull_cursor" ON "weekly_recaps" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_recaps_one_per_week" ON "weekly_recaps" USING btree ("user_id","week_start") WHERE "weekly_recaps"."deleted_at" is null;--> statement-breakpoint
CREATE POLICY "owner can read" ON "weekly_recaps" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "weekly_recaps" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "weekly_recaps" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);