CREATE TYPE "public"."program_kind" AS ENUM('split', 'full_body', 'upper_lower', 'addons');--> statement-breakpoint
CREATE TYPE "public"."week_action" AS ENUM('skipped');--> statement-breakpoint
CREATE TABLE "exercise_setups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"exercise_id" uuid NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "exercise_setups_items_is_array" CHECK (jsonb_typeof("exercise_setups"."items") = 'array')
);
--> statement-breakpoint
ALTER TABLE "exercise_setups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"kind" "program_kind" DEFAULT 'split' NOT NULL,
	"days_per_week" smallint DEFAULT 5 NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "programs_name_length" CHECK (char_length("programs"."name") between 1 and 80),
	CONSTRAINT "programs_days_range" CHECK (("programs"."kind" = 'addons' and "programs"."days_per_week" = 0) or ("programs"."kind" <> 'addons' and "programs"."days_per_week" between 1 and 7))
);
--> statement-breakpoint
ALTER TABLE "programs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "program_weeks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"week_start" date NOT NULL,
	"program_id" uuid,
	"goal" smallint NOT NULL,
	CONSTRAINT "program_weeks_is_monday" CHECK (extract(isodow from "program_weeks"."week_start") = 1),
	CONSTRAINT "program_weeks_goal_range" CHECK ("program_weeks"."goal" between 1 and 7)
);
--> statement-breakpoint
ALTER TABLE "program_weeks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "week_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"week_start" date NOT NULL,
	"routine_id" uuid NOT NULL,
	"action" "week_action" DEFAULT 'skipped' NOT NULL,
	CONSTRAINT "week_actions_is_monday" CHECK (extract(isodow from "week_actions"."week_start") = 1)
);
--> statement-breakpoint
ALTER TABLE "week_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "routines" ADD COLUMN "program_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "exercise_setups" ADD CONSTRAINT "exercise_setups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_setups" ADD CONSTRAINT "exercise_setups_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_weeks" ADD CONSTRAINT "program_weeks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_weeks" ADD CONSTRAINT "program_weeks_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_actions" ADD CONSTRAINT "week_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "week_actions" ADD CONSTRAINT "week_actions_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exercise_setups_pull_cursor" ON "exercise_setups" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "exercise_setups_exercise" ON "exercise_setups" USING btree ("user_id","exercise_id");--> statement-breakpoint
CREATE INDEX "programs_pull_cursor" ON "programs" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "program_weeks_pull_cursor" ON "program_weeks" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "program_weeks_by_week" ON "program_weeks" USING btree ("user_id","week_start");--> statement-breakpoint
CREATE INDEX "week_actions_pull_cursor" ON "week_actions" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "week_actions_by_week" ON "week_actions" USING btree ("user_id","week_start");--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "routines_program" ON "routines" USING btree ("program_id");--> statement-breakpoint
CREATE POLICY "owner can read" ON "exercise_setups" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "exercise_setups" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "exercise_setups" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "programs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "programs" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "programs" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "program_weeks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "program_weeks" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "program_weeks" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "week_actions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "week_actions" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "week_actions" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);