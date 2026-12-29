CREATE TABLE "published_tips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tip_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"headline" text NOT NULL,
	"body" text NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"published_by_clerk_id" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_tips_status_check" CHECK ("published_tips"."status" in ('published', 'removed'))
);
--> statement-breakpoint
ALTER TABLE "published_tips" ADD CONSTRAINT "published_tips_tip_id_news_tips_id_fk" FOREIGN KEY ("tip_id") REFERENCES "public"."news_tips"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "published_tips_tip_idx" ON "published_tips" USING btree ("tip_id");--> statement-breakpoint
CREATE UNIQUE INDEX "published_tips_slug_idx" ON "published_tips" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "published_tips_list_idx" ON "published_tips" USING btree ("status","published_at");