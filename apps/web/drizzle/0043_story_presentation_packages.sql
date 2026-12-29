CREATE TABLE "story_package_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"package_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"story_id" uuid,
	"live_event_id" uuid,
	"note" text,
	CONSTRAINT "story_package_items_one_target_check" CHECK (num_nonnulls("story_package_items"."story_id", "story_package_items"."live_event_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "story_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_by_clerk_id" text NOT NULL,
	"updated_by_clerk_id" text NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "story_packages_status_check" CHECK ("story_packages"."status" in ('draft', 'published', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "presentation" jsonb;--> statement-breakpoint
ALTER TABLE "story_package_items" ADD CONSTRAINT "story_package_items_package_id_story_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."story_packages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_package_items" ADD CONSTRAINT "story_package_items_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_package_items" ADD CONSTRAINT "story_package_items_live_event_id_live_events_id_fk" FOREIGN KEY ("live_event_id") REFERENCES "public"."live_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_package_items_package_idx" ON "story_package_items" USING btree ("package_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "story_package_items_story_idx" ON "story_package_items" USING btree ("package_id","story_id");--> statement-breakpoint
CREATE UNIQUE INDEX "story_package_items_live_idx" ON "story_package_items" USING btree ("package_id","live_event_id");--> statement-breakpoint
CREATE INDEX "story_package_items_by_story_idx" ON "story_package_items" USING btree ("story_id");--> statement-breakpoint
CREATE UNIQUE INDEX "story_packages_slug_idx" ON "story_packages" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "story_packages_status_updated_idx" ON "story_packages" USING btree ("status","updated_at");