-- The same three openers in cinema scope. Whether each one is playing stays exactly as Studio left it.
INSERT INTO "media_assets" ("id", "blob_url", "pathname", "filename", "mime_type", "size", "width", "height", "alt_text", "credit", "source", "extension", "sha256", "duration_ms") VALUES
('7c1d0000-0000-4000-8000-000000000021', 'https://cdn.thejerseycourier.com/assets/idents/v2/njc.mp4', 'idents/v2/njc.mp4', 'njc.mp4', 'video/mp4', 11094129, 2048, 858, 'The letters N, J and C strike onto a green field crossed by gold lines, throwing sparks.', 'The New Jersey Courier', 'brand', 'mp4', 'a880907bf3e79d4aaf1180aeb884298f6dfe9f0a2c8b8270c5480ab26d0ddbb8', 7375),
('7c1d0000-0000-4000-8000-000000000022', 'https://cdn.thejerseycourier.com/assets/idents/v2/njc-plus.mp4', 'idents/v2/njc-plus.mp4', 'njc-plus.mp4', 'video/mp4', 11363197, 2048, 858, 'A lime needle crosses a radio dial, lights the letters NJC and becomes a plus sign.', 'The New Jersey Courier', 'brand', 'mp4', 'cf90eca4fffe476b46d5638fad19546ecc3704ccbc43ea45ed89f1169dfcf7a4', 7833),
('7c1d0000-0000-4000-8000-000000000023', 'https://cdn.thejerseycourier.com/assets/idents/v2/njc-films.mp4', 'idents/v2/njc-films.mp4', 'njc-films.mp4', 'video/mp4', 17266291, 2048, 858, 'A lighthouse turns over dark water until its light reveals the words NJC Films.', 'The New Jersey Courier', 'brand', 'mp4', '0abdeaef23f56f58360f34bdc405c0c95bc450c3f79f7243a350fe8e25547df9', 11042)
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "premium_platform_intros" AS i SET "media_asset_id" = n."id", "duration_ms" = n."duration_ms", "updated_at" = now()
FROM "media_assets" AS o, "media_assets" AS n
WHERE i."media_asset_id" = o."id" AND o."pathname" LIKE 'idents/v1/%' AND n."pathname" = replace(o."pathname", 'idents/v1/', 'idents/v2/');--> statement-breakpoint
UPDATE "media_asset_usages" AS u SET "asset_id" = i."media_asset_id"
FROM "premium_platform_intros" AS i, "media_assets" AS o
WHERE u."owner_type" = 'platform_intro' AND u."owner_id" = i."id"::text AND u."asset_id" = o."id" AND o."pathname" LIKE 'idents/v1/%';
