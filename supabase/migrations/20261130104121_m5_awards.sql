CREATE TYPE "public"."award_kind" AS ENUM('medal', 'badge');--> statement-breakpoint
CREATE TYPE "public"."medal_tier" AS ENUM('bronze', 'silver', 'gold', 'gem');--> statement-breakpoint
CREATE TABLE "awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"kind" "award_kind" NOT NULL,
	"code" text NOT NULL,
	"tier" "medal_tier",
	"earned_at" timestamp with time zone NOT NULL,
	CONSTRAINT "awards_code_length" CHECK (char_length("awards"."code") between 1 and 64),
	CONSTRAINT "awards_tier_for_medals" CHECK (("awards"."kind" = 'medal') = ("awards"."tier" is not null))
);
--> statement-breakpoint
ALTER TABLE "awards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "session_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"session_id" uuid NOT NULL,
	"training_date" date NOT NULL,
	"sets" smallint NOT NULL,
	"volume_kg" numeric(9, 2) NOT NULL,
	"duration_sec" integer NOT NULL,
	CONSTRAINT "session_stats_not_negative" CHECK ("session_stats"."sets" >= 0 and "session_stats"."volume_kg" >= 0 and "session_stats"."duration_sec" >= 0)
);
--> statement-breakpoint
ALTER TABLE "session_stats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_stats" ADD CONSTRAINT "session_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_stats" ADD CONSTRAINT "session_stats_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "awards_pull_cursor" ON "awards" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "awards_one_per_code" ON "awards" USING btree ("user_id","code") WHERE "awards"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "session_stats_pull_cursor" ON "session_stats" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "session_stats_one_per_session" ON "session_stats" USING btree ("user_id","session_id") WHERE "session_stats"."deleted_at" is null;--> statement-breakpoint
CREATE POLICY "owner can read" ON "awards" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "awards" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "awards" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "session_stats" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "session_stats" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "session_stats" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);