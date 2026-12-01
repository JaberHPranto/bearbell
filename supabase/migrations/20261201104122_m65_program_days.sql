CREATE TABLE "program_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"program_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"routine_id" uuid NOT NULL,
	CONSTRAINT "program_days_weekday_range" CHECK ("program_days"."weekday" between 1 and 7)
);
--> statement-breakpoint
ALTER TABLE "program_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "routines" ADD COLUMN "is_addon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "week_actions" ADD COLUMN "weekday" smallint;--> statement-breakpoint
ALTER TABLE "program_days" ADD CONSTRAINT "program_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_days" ADD CONSTRAINT "program_days_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_days" ADD CONSTRAINT "program_days_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "program_days_pull_cursor" ON "program_days" USING btree ("user_id","updated_at","id");--> statement-breakpoint
CREATE INDEX "program_days_routine" ON "program_days" USING btree ("routine_id");--> statement-breakpoint
CREATE UNIQUE INDEX "program_days_one_per_day" ON "program_days" USING btree ("program_id","weekday") WHERE "program_days"."deleted_at" is null;--> statement-breakpoint
CREATE POLICY "owner can read" ON "program_days" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can insert" ON "program_days" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = user_id);--> statement-breakpoint
CREATE POLICY "owner can update" ON "program_days" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);