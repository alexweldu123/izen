CREATE TYPE "izone_site"."assignment_kind" AS ENUM('EXERCISE', 'JOURNAL_PROMPT');--> statement-breakpoint
CREATE TYPE "izone_site"."assignment_status" AS ENUM('ASSIGNED', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "izone_site"."exercise_category" AS ENUM('CBT', 'BREATHING', 'GROUNDING', 'MINDFULNESS');--> statement-breakpoint
CREATE TYPE "izone_site"."journal_kind" AS ENUM('GUIDED', 'FREEFORM');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."assignments" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"member_id" varchar(36) NOT NULL,
	"kind" "izone_site"."assignment_kind" NOT NULL,
	"exercise_id" varchar(36),
	"prompt" varchar(500),
	"note" varchar(1000),
	"status" "izone_site"."assignment_status" DEFAULT 'ASSIGNED' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."exercise_completions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"exercise_id" varchar(36) NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."exercises" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(160) NOT NULL,
	"category" "izone_site"."exercise_category" NOT NULL,
	"duration_min" integer NOT NULL,
	"summary" varchar(500) DEFAULT '' NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exercises_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."journal_entries" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"kind" "izone_site"."journal_kind" NOT NULL,
	"prompt" varchar(500),
	"body" text NOT NULL,
	"shared_with_therapist" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."mood_check_ins" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"mood" integer NOT NULL,
	"note" varchar(500),
	"factors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."assignments" ADD CONSTRAINT "assignments_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."assignments" ADD CONSTRAINT "assignments_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."assignments" ADD CONSTRAINT "assignments_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "izone_site"."exercises"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."exercise_completions" ADD CONSTRAINT "exercise_completions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."exercise_completions" ADD CONSTRAINT "exercise_completions_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "izone_site"."exercises"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."journal_entries" ADD CONSTRAINT "journal_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."mood_check_ins" ADD CONSTRAINT "mood_check_ins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assignments_member_idx" ON "izone_site"."assignments" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assignments_therapist_idx" ON "izone_site"."assignments" USING btree ("therapist_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "exercise_completions_user_idx" ON "izone_site"."exercise_completions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "exercises_category_idx" ON "izone_site"."exercises" USING btree ("category");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entries_user_idx" ON "izone_site"."journal_entries" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mood_check_ins_user_idx" ON "izone_site"."mood_check_ins" USING btree ("user_id","created_at");