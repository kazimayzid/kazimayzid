-- Preserve the two real profiles that were previously displayed in the public Hero.
-- Existing Admin-configured records with the same platform and label win.
INSERT INTO "social_links" ("id", "platform", "label", "url", "sortOrder", "isVisible", "createdAt", "updatedAt")
VALUES
  ('hero-seed-github', 'github', 'GitHub', 'https://github.com/kazimayzid', 0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('hero-seed-linkedin', 'linkedin', 'LinkedIn', 'https://www.linkedin.com/in/kazi-mayzid-46903733b', 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("platform", "label") DO NOTHING;
