CREATE SCHEMA "izone_site";
--> statement-breakpoint
CREATE TYPE "izone_site"."content_status" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "izone_site"."user_role" AS ENUM('SUPER_ADMIN', 'EDITOR');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."items" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"slug" varchar(200) NOT NULL,
	"status" "izone_site"."content_status" DEFAULT 'DRAFT' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"title" varchar(255) NOT NULL,
	"summary" varchar(500),
	"body" text,
	"cover_image_id" varchar(36),
	"seo_title" varchar(255),
	"seo_description" varchar(500),
	"published_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "items_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."media_assets" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"filename" varchar(255) NOT NULL,
	"original_filename" varchar(255) NOT NULL,
	"mime_type" varchar(120) NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer,
	"height" integer,
	"alt" varchar(500),
	"storage_driver" varchar(20) DEFAULT 'local' NOT NULL,
	"storage_path" varchar(500) NOT NULL,
	"public_url" varchar(1000),
	"uploaded_by_id" varchar(36),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."refresh_tokens" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"family_id" varchar(36) NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"replaced_by_hash" varchar(128),
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"user_agent" varchar(500),
	"ip_address" varchar(45),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "refresh_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."users" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"name" varchar(255) NOT NULL,
	"role" "izone_site"."user_role" DEFAULT 'EDITOR' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."items" ADD CONSTRAINT "items_cover_image_id_media_assets_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "izone_site"."media_assets"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."media_assets" ADD CONSTRAINT "media_assets_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "izone_site"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_slug_idx" ON "izone_site"."items" USING btree ("slug");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_status_idx" ON "izone_site"."items" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "media_assets_mime_idx" ON "izone_site"."media_assets" USING btree ("mime_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "media_assets_uploader_idx" ON "izone_site"."media_assets" USING btree ("uploaded_by_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refresh_tokens_user_idx" ON "izone_site"."refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refresh_tokens_family_idx" ON "izone_site"."refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refresh_tokens_expires_idx" ON "izone_site"."refresh_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "izone_site"."users" USING btree ("email");