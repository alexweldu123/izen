CREATE TYPE "izone_site"."care_goal_status" AS ENUM('ACTIVE', 'ACHIEVED', 'PAUSED', 'DISCONTINUED');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."care_goals" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"member_id" varchar(36) NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"status" "izone_site"."care_goal_status" DEFAULT 'ACTIVE' NOT NULL,
	"progress_note" varchar(1000),
	"target_date" timestamp with time zone,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."care_goals" ADD CONSTRAINT "care_goals_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."care_goals" ADD CONSTRAINT "care_goals_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "care_goals_member_idx" ON "izone_site"."care_goals" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "care_goals_therapist_idx" ON "izone_site"."care_goals" USING btree ("therapist_id");