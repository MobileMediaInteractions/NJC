CREATE TABLE "interactive_saves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_clerk_id" text NOT NULL,
	"content_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"format" integer,
	"save" jsonb,
	"settings" jsonb,
	"seconds" integer DEFAULT 0 NOT NULL,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "interactive_saves" ADD CONSTRAINT "interactive_saves_content_id_premium_content_id_fk" FOREIGN KEY ("content_id") REFERENCES "public"."premium_content"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "interactive_saves_user_content_idx" ON "interactive_saves" USING btree ("user_clerk_id","content_id");