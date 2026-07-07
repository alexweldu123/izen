ALTER TABLE "izone_site"."care_preferences" ADD COLUMN "city" varchar(120);--> statement-breakpoint
ALTER TABLE "izone_site"."care_preferences" ADD COLUMN "region" varchar(120);--> statement-breakpoint
ALTER TABLE "izone_site"."care_preferences" ADD COLUMN "country" varchar(80);--> statement-breakpoint
ALTER TABLE "izone_site"."care_preferences" ADD COLUMN "preferred_session_format" varchar(20) DEFAULT 'NO_PREFERENCE' NOT NULL;--> statement-breakpoint
ALTER TABLE "izone_site"."sessions" ADD COLUMN "format" varchar(20) DEFAULT 'ONLINE' NOT NULL;--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD COLUMN "city" varchar(120);--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD COLUMN "region" varchar(120);--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD COLUMN "country" varchar(80);--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD COLUMN "session_formats" jsonb DEFAULT '["ONLINE"]'::jsonb NOT NULL;