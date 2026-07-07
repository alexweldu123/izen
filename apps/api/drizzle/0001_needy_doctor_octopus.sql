CREATE TYPE "izone_site"."instrument" AS ENUM('GAD7', 'PHQ9');--> statement-breakpoint
CREATE TYPE "izone_site"."risk_severity" AS ENUM('LOW', 'MODERATE', 'HIGH');--> statement-breakpoint
CREATE TYPE "izone_site"."severity_band" AS ENUM('MINIMAL', 'MILD', 'MODERATE', 'MODERATELY_SEVERE', 'SEVERE');--> statement-breakpoint
ALTER TYPE "izone_site"."user_role" ADD VALUE 'MEMBER';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."assessments" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"instrument" "izone_site"."instrument" NOT NULL,
	"answers" jsonb NOT NULL,
	"total_score" integer NOT NULL,
	"severity_band" "izone_site"."severity_band" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."care_preferences" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"goals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_modalities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_therapist_gender" varchar(20) DEFAULT 'NO_PREFERENCE' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "care_preferences_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."consent_records" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"document_type" varchar(60) DEFAULT 'INFORMED_CONSENT' NOT NULL,
	"version" varchar(40) NOT NULL,
	"accepted_at" timestamp DEFAULT now() NOT NULL,
	"ip_address" varchar(45),
	"user_agent" varchar(500)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."risk_events" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"assessment_id" varchar(36),
	"type" varchar(60) NOT NULL,
	"severity" "izone_site"."risk_severity" NOT NULL,
	"detail" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."assessments" ADD CONSTRAINT "assessments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."care_preferences" ADD CONSTRAINT "care_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."consent_records" ADD CONSTRAINT "consent_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."risk_events" ADD CONSTRAINT "risk_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."risk_events" ADD CONSTRAINT "risk_events_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "izone_site"."assessments"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessments_user_idx" ON "izone_site"."assessments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessments_instrument_idx" ON "izone_site"."assessments" USING btree ("instrument");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consent_records_user_idx" ON "izone_site"."consent_records" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "risk_events_user_idx" ON "izone_site"."risk_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "risk_events_type_idx" ON "izone_site"."risk_events" USING btree ("type");