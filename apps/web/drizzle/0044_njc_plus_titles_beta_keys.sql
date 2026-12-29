CREATE TABLE "premium_beta_key_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"feature_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"premium_content_included" boolean DEFAULT false NOT NULL,
	"content_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"show_member_branding" boolean DEFAULT false NOT NULL,
	"access_days" integer NOT NULL,
	"activates_at" timestamp with time zone DEFAULT now() NOT NULL,
	"redeem_by" timestamp with time zone NOT NULL,
	"reason" text NOT NULL,
	"created_by_clerk_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "premium_beta_key_batches_days_check" CHECK ("premium_beta_key_batches"."access_days" between 1 and 365),
	CONSTRAINT "premium_beta_key_batches_window_check" CHECK ("premium_beta_key_batches"."redeem_by" > "premium_beta_key_batches"."activates_at")
);
--> statement-breakpoint
CREATE TABLE "premium_beta_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"key_hash" text NOT NULL,
	"hint" text NOT NULL,
	"restricted_email" text,
	"restricted_clerk_id" text,
	"redeemed_by_clerk_id" text,
	"redeemed_at" timestamp with time zone,
	"grant_id" uuid,
	"revoked_at" timestamp with time zone,
	"revoked_by_clerk_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "premium_beta_keys_redemption_check" CHECK (("premium_beta_keys"."redeemed_at" is null) = ("premium_beta_keys"."redeemed_by_clerk_id" is null))
);
--> statement-breakpoint
CREATE TABLE "premium_watchlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_clerk_id" text NOT NULL,
	"content_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "premium_timeline_segments" DROP CONSTRAINT "premium_timeline_type_check";--> statement-breakpoint
ALTER TABLE "premium_content" ADD COLUMN "presentation" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "premium_content" ADD COLUMN "announced" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "premium_content" ADD COLUMN "available_from" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "premium_content" ADD COLUMN "available_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "premium_content" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "premium_beta_keys" ADD CONSTRAINT "premium_beta_keys_batch_id_premium_beta_key_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."premium_beta_key_batches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_beta_keys" ADD CONSTRAINT "premium_beta_keys_grant_id_premium_beta_tester_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."premium_beta_tester_grants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_watchlist" ADD CONSTRAINT "premium_watchlist_content_id_premium_content_id_fk" FOREIGN KEY ("content_id") REFERENCES "public"."premium_content"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "premium_beta_key_batches_created_idx" ON "premium_beta_key_batches" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "premium_beta_keys_hash_idx" ON "premium_beta_keys" USING btree ("key_hash");--> statement-breakpoint
CREATE INDEX "premium_beta_keys_batch_idx" ON "premium_beta_keys" USING btree ("batch_id","created_at");--> statement-breakpoint
CREATE INDEX "premium_beta_keys_redeemer_idx" ON "premium_beta_keys" USING btree ("redeemed_by_clerk_id");--> statement-breakpoint
CREATE UNIQUE INDEX "premium_watchlist_user_content_idx" ON "premium_watchlist" USING btree ("user_clerk_id","content_id");--> statement-breakpoint
CREATE INDEX "premium_watchlist_user_created_idx" ON "premium_watchlist" USING btree ("user_clerk_id","created_at");--> statement-breakpoint
ALTER TABLE "premium_timeline_segments" ADD CONSTRAINT "premium_timeline_type_check" CHECK ("premium_timeline_segments"."segment_type" in ('intro', 'recap', 'chapter', 'credits', 'custom'));