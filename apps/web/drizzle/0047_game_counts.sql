CREATE TABLE "game_counts" (
	"day" text NOT NULL,
	"game" text NOT NULL,
	"event" text NOT NULL,
	"total" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "game_counts_idx" ON "game_counts" USING btree ("day","game","event");