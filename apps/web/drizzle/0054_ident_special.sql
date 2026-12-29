-- The opener for special reports. It does not play until someone chooses it in NJC+ Studio, under Intro.
INSERT INTO "media_assets" ("id", "blob_url", "pathname", "filename", "mime_type", "size", "width", "height", "alt_text", "credit", "source", "extension", "sha256", "duration_ms") VALUES
('7c1d0000-0000-4000-8000-000000000024', 'https://cdn.thejerseycourier.com/assets/idents/v2/njc-special.mp4', 'idents/v2/njc-special.mp4', 'njc-special.mp4', 'video/mp4', 13119492, 2048, 858, 'Red signals run along the county lines of a night map of New Jersey, then the words NJC Special Report strike beside it.', 'The New Jersey Courier', 'brand', 'mp4', '95728b9153cbf8d13d9d1f6c81e558c4ad91a9e81abd053a37191414abdb1104', 9000)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "premium_platform_intros" ("id", "title", "media_asset_id", "duration_ms", "black_gap_ms", "slot", "status", "created_by_clerk_id") VALUES
('7c1d0000-0000-4000-8000-000000000014', 'NJC Special Report: The Map', '7c1d0000-0000-4000-8000-000000000024', 9000, 1000, 'special', 'inactive', 'system')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "media_asset_usages" ("asset_id", "product", "owner_type", "owner_id", "field")
SELECT "media_asset_id", 'njc_plus', 'platform_intro', "id"::text, 'media' FROM "premium_platform_intros" WHERE "id" = '7c1d0000-0000-4000-8000-000000000014'
ON CONFLICT DO NOTHING;
