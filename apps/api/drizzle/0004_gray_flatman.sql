ALTER TYPE "izone_site"."user_role" ADD VALUE 'THERAPIST';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."conversations" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"member_id" varchar(36) NOT NULL,
	"therapist_id" varchar(36) NOT NULL,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_member_therapist_unique" UNIQUE("member_id","therapist_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "izone_site"."messages" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"conversation_id" varchar(36) NOT NULL,
	"sender_role" varchar(20) NOT NULL,
	"sender_user_id" varchar(36),
	"body" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD COLUMN "user_id" varchar(36);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."conversations" ADD CONSTRAINT "conversations_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "izone_site"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."conversations" ADD CONSTRAINT "conversations_therapist_id_therapists_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "izone_site"."therapists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "izone_site"."conversations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."messages" ADD CONSTRAINT "messages_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "izone_site"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_member_idx" ON "izone_site"."conversations" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_therapist_idx" ON "izone_site"."conversations" USING btree ("therapist_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_conversation_idx" ON "izone_site"."messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "izone_site"."therapists" ADD CONSTRAINT "therapists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "izone_site"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "izone_site"."therapists" ADD CONSTRAINT "therapists_user_id_unique" UNIQUE("user_id");