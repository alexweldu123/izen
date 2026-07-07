CREATE TABLE IF NOT EXISTS "izone_site"."therapist_selections" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "therapist_selections_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."therapists" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"name" varchar(160) NOT NULL,
	"credentials" varchar(120) DEFAULT '' NOT NULL,
	"title" varchar(160) DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"photo_url" varchar(1000),
	"intro_video_url" varchar(1000),
	"gender" varchar(20) NOT NULL,
	"specialties" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"modalities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"languages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"years_experience" integer DEFAULT 0 NOT NULL,
	"handles_high_acuity" boolean DEFAULT false NOT NULL,
	"accepting_new_clients" boolean DEFAULT true NOT NULL,
	"open_slots" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "therapists_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."therapist_selections" ADD CONSTRAINT "therapist_selections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."therapist_selections" ADD CONSTRAINT "therapist_selections_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "therapist_selections_therapist_idx" ON "izone_site"."therapist_selections" USING btree ("therapist_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "therapists_slug_idx" ON "izone_site"."therapists" USING btree ("slug");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "therapists_accepting_idx" ON "izone_site"."therapists" USING btree ("accepting_new_clients");