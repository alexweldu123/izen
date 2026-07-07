CREATE TYPE "izone_site"."reminder_status" AS ENUM('SCHEDULED', 'SENT', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "izone_site"."session_status" AS ENUM('BOOKED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');--> statement-breakpoint
CREATE TYPE "izone_site"."slot_status" AS ENUM('OPEN', 'BOOKED', 'BLOCKED');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."session_reminders" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"session_id" varchar(36) NOT NULL,
	"channel" varchar(20) NOT NULL,
	"send_at" timestamp with time zone NOT NULL,
	"status" "izone_site"."reminder_status" DEFAULT 'SCHEDULED' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."session_slots" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_min" integer DEFAULT 50 NOT NULL,
	"status" "izone_site"."slot_status" DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "session_slots_therapist_start_unique" UNIQUE("therapist_id","starts_at")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."sessions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"member_id" varchar(36) NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"slot_id" varchar(36) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_min" integer DEFAULT 50 NOT NULL,
	"status" "izone_site"."session_status" DEFAULT 'BOOKED' NOT NULL,
	"timezone" varchar(64) NOT NULL,
	"prep_note" text,
	"cancel_reason" varchar(500),
	"late_change" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."session_reminders" ADD CONSTRAINT "session_reminders_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "izone_site"."sessions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."session_slots" ADD CONSTRAINT "session_slots_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."sessions" ADD CONSTRAINT "sessions_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."sessions" ADD CONSTRAINT "sessions_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."sessions" ADD CONSTRAINT "sessions_slot_id_session_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "izone_site"."session_slots"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_reminders_session_idx" ON "izone_site"."session_reminders" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_reminders_due_idx" ON "izone_site"."session_reminders" USING btree ("status","send_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_slots_therapist_status_idx" ON "izone_site"."session_slots" USING btree ("therapist_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_member_idx" ON "izone_site"."sessions" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_therapist_idx" ON "izone_site"."sessions" USING btree ("therapist_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_starts_idx" ON "izone_site"."sessions" USING btree ("starts_at");