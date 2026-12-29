CREATE TABLE "game_edition_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"answer" jsonb NOT NULL,
	"reason" text NOT NULL,
	"actor_clerk_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_editions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game" text NOT NULL,
	"number" integer,
	"edition_date" text,
	"slug" text,
	"title" text,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"difficulty" text NOT NULL,
	"definition" jsonb NOT NULL,
	"answer" jsonb NOT NULL,
	"seed" text NOT NULL,
	"generator_version" integer NOT NULL,
	"origin" text DEFAULT 'generated' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"note" text,
	"withdrawn_reason" text,
	"updated_by_clerk_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_editions_status_check" CHECK ("game_editions"."status" in ('draft', 'scheduled', 'published', 'withdrawn'))
);
--> statement-breakpoint
CREATE TABLE "game_plays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"player_key_hash" text,
	"user_clerk_id" text,
	"edition_revision" integer NOT NULL,
	"status" text DEFAULT 'playing' NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"hints" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"score" jsonb,
	"on_day" boolean DEFAULT false NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_plays_status_check" CHECK ("game_plays"."status" in ('playing', 'solved', 'missed'))
);
--> statement-breakpoint
CREATE TABLE "game_result_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"play_id" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"config" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_by_clerk_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_clerk_id" text NOT NULL,
	"achievement" text NOT NULL,
	"source_id" text,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reward_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"kind" text NOT NULL,
	"cost_picas" integer NOT NULL,
	"grant" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"per_person" integer,
	"stock" integer,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"updated_by_clerk_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_catalog_cost_check" CHECK ("reward_catalog"."cost_picas" > 0)
);
--> statement-breakpoint
CREATE TABLE "reward_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_clerk_id" text NOT NULL,
	"balance" text NOT NULL,
	"amount" integer NOT NULL,
	"kind" text NOT NULL,
	"reason" text NOT NULL,
	"source_type" text,
	"source_id" text,
	"reversal_of_id" uuid,
	"idempotency_key" text NOT NULL,
	"created_by_clerk_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_ledger_balance_check" CHECK ("reward_ledger"."balance" in ('xp', 'picas')),
	CONSTRAINT "reward_ledger_xp_check" CHECK ("reward_ledger"."balance" <> 'xp' or "reward_ledger"."amount" > 0 or "reward_ledger"."kind" = 'reversal')
);
--> statement-breakpoint
CREATE TABLE "reward_redemptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_clerk_id" text NOT NULL,
	"catalog_id" uuid NOT NULL,
	"ledger_id" uuid NOT NULL,
	"status" text DEFAULT 'completed' NOT NULL,
	"receipt" jsonb NOT NULL,
	"used_at" timestamp with time zone,
	"used_for" text,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_redemptions_status_check" CHECK ("reward_redemptions"."status" in ('pending', 'completed', 'refunded'))
);
--> statement-breakpoint
ALTER TABLE "game_edition_revisions" ADD CONSTRAINT "game_edition_revisions_edition_id_game_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."game_editions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_plays" ADD CONSTRAINT "game_plays_edition_id_game_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."game_editions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_result_links" ADD CONSTRAINT "game_result_links_play_id_game_plays_id_fk" FOREIGN KEY ("play_id") REFERENCES "public"."game_plays"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_redemptions" ADD CONSTRAINT "reward_redemptions_catalog_id_reward_catalog_id_fk" FOREIGN KEY ("catalog_id") REFERENCES "public"."reward_catalog"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_redemptions" ADD CONSTRAINT "reward_redemptions_ledger_id_reward_ledger_id_fk" FOREIGN KEY ("ledger_id") REFERENCES "public"."reward_ledger"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "game_edition_revisions_idx" ON "game_edition_revisions" USING btree ("edition_id","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "game_editions_number_idx" ON "game_editions" USING btree ("game","number");--> statement-breakpoint
CREATE UNIQUE INDEX "game_editions_date_idx" ON "game_editions" USING btree ("game","edition_date");--> statement-breakpoint
CREATE UNIQUE INDEX "game_editions_slug_idx" ON "game_editions" USING btree ("game","slug");--> statement-breakpoint
CREATE INDEX "game_editions_calendar_idx" ON "game_editions" USING btree ("edition_date","status");--> statement-breakpoint
CREATE UNIQUE INDEX "game_plays_user_idx" ON "game_plays" USING btree ("edition_id","user_clerk_id");--> statement-breakpoint
CREATE UNIQUE INDEX "game_plays_browser_idx" ON "game_plays" USING btree ("edition_id","player_key_hash");--> statement-breakpoint
CREATE INDEX "game_plays_history_idx" ON "game_plays" USING btree ("user_clerk_id","finished_at");--> statement-breakpoint
CREATE UNIQUE INDEX "game_result_links_token_idx" ON "game_result_links" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "game_result_links_play_idx" ON "game_result_links" USING btree ("play_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_achievements_idx" ON "player_achievements" USING btree ("user_clerk_id","achievement");--> statement-breakpoint
CREATE INDEX "reward_catalog_active_idx" ON "reward_catalog" USING btree ("active","cost_picas");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_ledger_idempotency_idx" ON "reward_ledger" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "reward_ledger_user_idx" ON "reward_ledger" USING btree ("user_clerk_id","balance","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_ledger_reversal_idx" ON "reward_ledger" USING btree ("reversal_of_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_redemptions_idempotency_idx" ON "reward_redemptions" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "reward_redemptions_user_idx" ON "reward_redemptions" USING btree ("user_clerk_id","created_at");