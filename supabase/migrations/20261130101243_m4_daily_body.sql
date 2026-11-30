CREATE TYPE "public"."measurement_kind" AS ENUM('chest', 'waist', 'hips', 'shoulders', 'neck', 'biceps', 'forearm', 'thigh', 'calf');--> statement-breakpoint
CREATE TYPE "public"."photo_pose" AS ENUM('front', 'side', 'back');--> statement-breakpoint
CREATE TYPE "public"."food_rating" AS ENUM('clean', 'mostly', 'junk', 'treat');--> statement-breakpoint
CREATE TYPE "public"."protein_answer" AS ENUM('yes', 'unsure', 'no');--> statement-breakpoint
CREATE TABLE "body_weights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" date NOT NULL,
	"kg" numeric(5, 2) NOT NULL,
	CONSTRAINT "body_weights_range" CHECK ("body_weights"."kg" between 20 and 500)
);
--> statement-breakpoint
ALTER TABLE "body_weights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" date NOT NULL,
	"kind" "measurement_kind" NOT NULL,
	"cm" numeric(5, 1) NOT NULL,
	CONSTRAINT "measurements_range" CHECK ("measurements"."cm" between 5 and 300)
);
--> statement-breakpoint
ALTER TABLE "measurements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "progress_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" date NOT NULL,
	"pose" "photo_pose" DEFAULT 'front' NOT NULL,
	"storage_path" text NOT NULL,
	"uploaded_at" timestamp with time zone,
	CONSTRAINT "progress_photos_path" CHECK ("progress_photos"."storage_path" = "progress_photos"."user_id"::text || '/' || "progress_photos"."id"::text || '.jpg')
);
--> statement-breakpoint
ALTER TABLE "progress_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" date NOT NULL,
	"quality" smallint,
	"energy" smallint,
	"sleep" smallint,
	"soreness" smallint,
	"note" text,
	CONSTRAINT "daily_logs_quality_range" CHECK ("daily_logs"."quality" between 1 and 5),
	CONSTRAINT "daily_logs_energy_range" CHECK ("daily_logs"."energy" between 1 and 3),
	CONSTRAINT "daily_logs_sleep_range" CHECK ("daily_logs"."sleep" between 1 and 3),
	CONSTRAINT "daily_logs_soreness_range" CHECK ("daily_logs"."soreness" between 1 and 3),
	CONSTRAINT "daily_logs_note_length" CHECK (char_length("daily_logs"."note") <= 500)
);
--> statement-breakpoint
ALTER TABLE "daily_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "food_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" date NOT NULL,
	"rating" "food_rating" NOT NULL,
	"protein" "protein_answer",
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"note" text,
	CONSTRAINT "food_logs_tag_count" CHECK (cardinality("food_logs"."tags") <= 20),
	CONSTRAINT "food_logs_note_length" CHECK (char_length("food_logs"."note") <= 500)
);
--> statement-breakpoint
ALTER TABLE "food_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "food_checkin_time" time DEFAULT '08:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "weekend_food_default" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "clean_goal" smallint DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "slip_tags" jsonb DEFAULT '["Soft drink","Sweets","Fried","Fast food","Late-night snack"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "win_tags" jsonb DEFAULT '["Home food","Veggies","Fruit","Enough water"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "body_weights" ADD CONSTRAINT "body_weights_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_photos" ADD CONSTRAINT "progress_photos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_logs" ADD CONSTRAINT "food_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "body_weights_pull_cursor" ON "body_weights" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "body_weights_one_per_date" ON "body_weights" USING btree ("user_id","date") WHERE "body_weights"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "measurements_pull_cursor" ON "measurements" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "measurements_one_per_date_kind" ON "measurements" USING btree ("user_id","date","kind") WHERE "measurements"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "progress_photos_pull_cursor" ON "progress_photos" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "progress_photos_by_date" ON "progress_photos" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "daily_logs_pull_cursor" ON "daily_logs" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_logs_one_per_date" ON "daily_logs" USING btree ("user_id","date") WHERE "daily_logs"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "food_logs_pull_cursor" ON "food_logs" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "food_logs_one_per_date" ON "food_logs" USING btree ("user_id","date") WHERE "food_logs"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_clean_goal_range" CHECK ("settings"."clean_goal" between 1 and 7);--> statement-breakpoint
CREATE POLICY "owner can read" ON "body_weights" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "body_weights" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "body_weights" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "measurements" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "measurements" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "measurements" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "progress_photos" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "progress_photos" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "progress_photos" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "daily_logs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "daily_logs" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "daily_logs" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can read" ON "food_logs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "food_logs" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "food_logs" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);