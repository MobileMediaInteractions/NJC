DROP INDEX "premium_platform_intros_one_active_idx";--> statement-breakpoint
ALTER TABLE "premium_platform_intros" ADD COLUMN "slot" text DEFAULT 'njc_plus' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "premium_platform_intros_one_active_slot_idx" ON "premium_platform_intros" USING btree ("slot") WHERE "premium_platform_intros"."status" = 'active';--> statement-breakpoint
ALTER TABLE "premium_platform_intros" ADD CONSTRAINT "premium_platform_intros_slot_check" CHECK ("premium_platform_intros"."slot" in ('njc_plus', 'films', 'news'));