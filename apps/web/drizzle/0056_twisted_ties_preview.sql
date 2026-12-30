-- The short silent clip shown when someone rests on TWISTED TIES: THE LAST CALL. Leaves any choice already made in Studio alone.
UPDATE "premium_content" SET "presentation" = "presentation" || '{"previewUrl":"https://cdn.thejerseycourier.com/assets/twisted-ties/v1/last-call-preview.mp4"}'::jsonb
WHERE "id" = '7c1d0000-0000-4000-8000-000000000030' AND coalesce("presentation"->>'previewUrl', '') = '';
