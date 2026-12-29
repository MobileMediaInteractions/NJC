-- Three openers made for our originals. None plays until someone chooses it in NJC+ Studio, under Intro.
INSERT INTO "media_assets" ("id", "blob_url", "pathname", "filename", "mime_type", "size", "width", "height", "alt_text", "credit", "source", "extension", "sha256", "duration_ms") VALUES
('7c1d0000-0000-4000-8000-000000000001', 'https://cdn.thejerseycourier.com/assets/idents/v1/njc.mp4', 'idents/v1/njc.mp4', 'njc.mp4', 'video/mp4', 5812175, 1920, 1080, 'The letters N, J and C strike onto a green field crossed by gold lines.', 'The New Jersey Courier', 'brand', 'mp4', '3aca63984a9006e5a444611a293b354e1032633aa0f640bc8d85ef3d413eb261', 7367),
('7c1d0000-0000-4000-8000-000000000002', 'https://cdn.thejerseycourier.com/assets/idents/v1/njc-plus.mp4', 'idents/v1/njc-plus.mp4', 'njc-plus.mp4', 'video/mp4', 4941423, 1920, 1080, 'A lime needle crosses a radio dial, lights the letters NJC and becomes a plus sign.', 'The New Jersey Courier', 'brand', 'mp4', '192b54be49a72899cf89937d3bc46ca748028d592e9400405c5a1f2863e1b135', 7833),
('7c1d0000-0000-4000-8000-000000000003', 'https://cdn.thejerseycourier.com/assets/idents/v1/njc-films.mp4', 'idents/v1/njc-films.mp4', 'njc-films.mp4', 'video/mp4', 11333942, 1920, 1080, 'A lighthouse turns over dark water until its light reveals the words NJC Films.', 'The New Jersey Courier', 'brand', 'mp4', '3e0ddca3517c4c0955fae82ea406fb04aa8269760c7d9271338a9196a5bd1e8b', 11033)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "premium_platform_intros" ("id", "title", "media_asset_id", "duration_ms", "black_gap_ms", "slot", "status", "created_by_clerk_id") VALUES
('7c1d0000-0000-4000-8000-000000000011', 'NJC: The Press', '7c1d0000-0000-4000-8000-000000000001', 7367, 1000, 'news', 'inactive', 'system'),
('7c1d0000-0000-4000-8000-000000000012', 'NJC+: The Dial', '7c1d0000-0000-4000-8000-000000000002', 7833, 1000, 'njc_plus', 'inactive', 'system'),
('7c1d0000-0000-4000-8000-000000000013', 'NJC Films: The Lighthouse', '7c1d0000-0000-4000-8000-000000000003', 11033, 1000, 'films', 'inactive', 'system')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "media_asset_usages" ("asset_id", "product", "owner_type", "owner_id", "field")
SELECT "media_asset_id", 'njc_plus', 'platform_intro', "id"::text, 'media' FROM "premium_platform_intros" WHERE "created_by_clerk_id" = 'system'
ON CONFLICT DO NOTHING;
