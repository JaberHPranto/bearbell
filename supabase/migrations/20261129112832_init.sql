CREATE TYPE "public"."equipment" AS ENUM('barbell', 'dumbbell', 'machine', 'cable', 'smith', 'ez_bar', 'bodyweight', 'other');--> statement-breakpoint
CREATE TYPE "public"."muscle" AS ENUM('chest', 'upper_back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'abs');--> statement-breakpoint
CREATE TYPE "public"."theme" AS ENUM('system', 'light', 'dark');--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"name" text NOT NULL,
	"equipment" "equipment" NOT NULL,
	"primary_muscle" "muscle" NOT NULL,
	"secondary_muscles" "muscle"[] DEFAULT '{}' NOT NULL,
	"is_custom" boolean DEFAULT false NOT NULL,
	"is_favourite" boolean DEFAULT false NOT NULL,
	"note" text,
	"archived_at" timestamp with time zone,
	CONSTRAINT "exercises_name_length" CHECK (char_length("exercises"."name") between 1 and 80)
);
--> statement-breakpoint
ALTER TABLE "exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"theme" "theme" DEFAULT 'system' NOT NULL,
	"rest_default_seconds" integer DEFAULT 120 NOT NULL,
	"reminder_time" time DEFAULT '18:30' NOT NULL,
	"bar_kg" integer DEFAULT 20 NOT NULL,
	"plates_kg" jsonb DEFAULT '[25,20,15,10,5,2.5,1.25]'::jsonb NOT NULL,
	CONSTRAINT "settings_rest_range" CHECK ("settings"."rest_default_seconds" between 15 and 900)
);
--> statement-breakpoint
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_unique_live_name" ON "exercises" USING btree ("user_id",lower("name")) WHERE "exercises"."deleted_at" is null and "exercises"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "exercises_pull_cursor" ON "exercises" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "settings_one_per_user" ON "settings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "settings_pull_cursor" ON "settings" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE POLICY "owner can read" ON "exercises" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "exercises" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "exercises" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "settings" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "settings" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "settings" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);