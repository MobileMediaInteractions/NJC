-- Starter items for Picas. None of them touch NJC+ access. Staff can change or switch off any of them in Games Studio.
INSERT INTO "reward_catalog" ("id", "name", "description", "kind", "cost_picas", "grant", "active", "per_person") VALUES
('6b1f7a10-0000-4000-8000-000000000001', 'Streak patch', 'Mends one missed day from the last week, in one game.', 'streak', 60, '{}', true, NULL),
('6b1f7a10-0000-4000-8000-000000000002', 'Diner inks', 'Pink, teal and orange plates for Overprint.', 'inks', 90, '{"set":"diner"}', true, 1),
('6b1f7a10-0000-4000-8000-000000000003', 'Shore inks', 'Shell, slate and grass plates for Overprint.', 'inks', 90, '{"set":"shore"}', true, 1),
('6b1f7a10-0000-4000-8000-000000000004', 'Boardwalk inks', 'Violet, red and green plates for Overprint.', 'inks', 90, '{"set":"boardwalk"}', true, 1),
('6b1f7a10-0000-4000-8000-000000000005', 'Title: Night Editor', 'A title for your games page.', 'title', 40, '{"title":"Night Editor"}', true, 1),
('6b1f7a10-0000-4000-8000-000000000006', 'Title: Proof Reader', 'A title for your games page.', 'title', 40, '{"title":"Proof Reader"}', true, 1)
ON CONFLICT ("id") DO NOTHING;
