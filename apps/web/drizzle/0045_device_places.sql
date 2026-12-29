ALTER TABLE "device_pairing_requests" ADD COLUMN "requester_place" text;--> statement-breakpoint
ALTER TABLE "device_sessions" ADD COLUMN "place" text;