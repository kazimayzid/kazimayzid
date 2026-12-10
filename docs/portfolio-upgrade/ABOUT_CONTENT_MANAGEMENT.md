# About Content Management

## Audit

The public About section previously contained the label **Get to know me**, heading **About Me**, and three biography paragraphs in `src/components/about/About.jsx`. It has no highlight list, icons, portrait, or About-specific actions. The About Resume control had already been removed and remains absent. The separate Hero CV action and its Admin settings are unchanged.

The portfolio uses Next.js App Router, React 19.1.1, Prisma 7.10.1, TypeScript 5.9.3, and Zod 4.6.7. The existing `SiteSetting` model has a unique `key`, JSON `value`, and created/updated timestamps; the Hero settings already use this model. About uses that same model and does not add a table or alter the Prisma schema.

## Data and publication flow

- The singleton setting key is `publicAbout`.
- Its JSON envelope holds `published` and `draft` content versions. Paragraphs are plain-text strings in display order; there is no user-supplied HTML.
- The additive migration seeds the three exact existing paragraphs as the initial published version. It uses `ON CONFLICT ("key") DO NOTHING`, preserving an existing setting.
- **Save Draft** writes the draft while retaining the published version. The public page continues to show the last published content.
- **Publish** promotes the submitted content and clears the draft. **Unpublish** clears the published value and preserves the editor content as a draft.
- If no valid published version exists, the server returns the same built-in content as the original public section. A draft is never returned by the public getter.
- The homepage loads About content on the server alongside its other public data. Its parameterized SQL query selects only `value -> 'published'`, so draft JSON is not fetched by the public content path. `revalidatePath("/")` refreshes the public page after mutation. The route is already dynamic.
- Paragraphs render as React text, with line breaks preserved by `white-space: pre-line`.

## Admin and validation

The management page is `/admin/settings/about` and is linked from the existing Admin radial navigation. `requireAdmin()` protects page access. The PUT route checks same-origin requests, calls `getAdminAccess()` before writing, validates the complete payload on the server, and returns generic errors for storage failures.

Admin can edit the section label and heading; add, edit, delete, and reorder paragraphs; save a draft; publish; or unpublish. Limits are 80 characters for the label, 120 for the heading, 12 paragraphs, and 3,000 characters per paragraph. At least one non-empty paragraph is required for saving or publishing. The existing About section has no meaningful highlights, so none were invented or added.

## Migration safety and manual application

Migration file: `prisma/migrations/20261211000000_seed_about_content/migration.sql`.

This is a data-only seed against the existing `site_settings` table; no schema migration was needed. It has **not** been executed. No database branch or production data was modified.

Before applying it manually:

1. Review the SQL and confirm the target `DATABASE_URL` and `DIRECT_URL` resolve to the Neon **development** branch. Do not print or share those values.
2. Check all pending migration files; `npm run db:migrate:deploy` applies every pending migration, not just this seed.
3. From the verified development environment, run `npm run db:migrate:deploy`, then confirm the `publicAbout` row exists. Do not run this against production.

## Files

- `src/lib/about/schema.ts`
- `src/data/about-content.ts`
- `src/server/about-content.ts`
- `src/components/about/About.jsx`
- `src/components/admin/AboutSettingsManager.tsx`
- `src/components/admin/navigation.ts`
- `src/app/admin/settings/about/page.tsx`
- `src/app/api/admin/settings/about/route.ts`
- `src/app/page.tsx`
- `src/index.css`
- `prisma/migrations/20261211000000_seed_about_content/migration.sql`
- `tests/backend.test.ts`

## Verification

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — passed, 41 tests, including fallback, draft isolation, publish/unpublish, validation bounds, authorization, revalidation, and migration-seed checks.
- `npm run db:validate` — passed; Prisma schema valid.
- `npm run build` — passed; Prisma Client generated, Next.js compiled, TypeScript completed, and `/admin/settings/about` plus `/api/admin/settings/about` appeared in the route list.
- No browser or visual testing was performed. Please manually review the Admin editor and public About layout, especially with longer text.

## Manual step remaining

The About seed migration must be reviewed and applied by you to the verified development branch. Until then, the public About section uses the original content fallback.
