ALTER TABLE "routines" DROP CONSTRAINT "routines_weekday_range";--> statement-breakpoint
ALTER TABLE "routines" DROP CONSTRAINT "routines_program_id_programs_id_fk";
--> statement-breakpoint
ALTER TABLE "week_actions" DROP CONSTRAINT "week_actions_routine_id_routines_id_fk";
--> statement-breakpoint
DROP INDEX "routines_program";--> statement-breakpoint
ALTER TABLE "week_actions" ALTER COLUMN "weekday" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "routines" DROP COLUMN "program_id";--> statement-breakpoint
ALTER TABLE "routines" DROP COLUMN "weekday";--> statement-breakpoint
ALTER TABLE "week_actions" DROP COLUMN "routine_id";--> statement-breakpoint
ALTER TABLE "week_actions" ADD CONSTRAINT "week_actions_weekday_range" CHECK ("week_actions"."weekday" between 1 and 7);