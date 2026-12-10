# Hero CTA, CV, and Social Settings

## Implementation

The public Hero keeps its existing tagline, Full Stack Developer typewriter, introduction, theme, spacing, four-sided fog blend, and Motion.dev stagger. It now renders the Admin-configured `View My Projects` action (a fixed `#projects` anchor), an optional `Download CV` action, the existing `Contact Me` action, and a social row immediately beneath the actions. The social row is omitted when there are no enabled, valid profiles. Public social icons come from the installed Lucide icon set; unknown platform identifiers use the generic link icon. External links use HTTPS, open in a new tab, and include `noopener noreferrer`; email links use `mailto:`.

The Hero receives serializable public data from the App Router server page. Database access stays in server-only modules. Public reads return only CTA labels/visibility, safe enabled profile URLs in saved order, and whether a downloadable CV is available.

## Existing data models reused

No Prisma schema changes were needed:

- `SiteSetting` stores the singleton `publicHero` JSON value: CTA labels and visibility plus the `currentCvResumeId` pointer. The Project CTA has no configurable destination.
- `Resume` records the current uploaded CV and its publication state through `isActive`.
- `Media` records the Neon object key, MIME type, PDF format, byte size, and original filename. File bytes remain in Object Storage.
- `SocialLink` stores platform, accessible label, destination, visibility, and display order.

The database already limits active Resume rows through its existing partial unique index. Public reads require the explicitly configured Resume reference and an active PDF record; they do not scan or enumerate private objects.

## Admin settings

The new `/admin/settings/hero` page is linked from the existing Admin navigation as **Hero & Social**. It is server-guarded with the existing `requireAdmin()` policy. Settings and CV mutations use the existing Neon Managed Auth session check and same-origin mutation guard.

The settings form manages the two configurable CTA labels and visibility, plus add/edit/delete, enable/disable, and up/down ordering for social profiles. The destination validator accepts HTTPS URLs and `mailto:` email addresses only. It rejects HTTP and unsafe protocols on the server. CTA destinations cannot be edited.

The CV panel shows the current filename, upload timestamp, file size, preview, and download controls. Uploads replace the current file and retain its publication state. A first upload starts unpublished. Admin can publish/unpublish, replace, preview, download, or remove the configured CV. Removing it clears the current pointer and makes public download return not found.

## Private upload and public download

CV upload reuses the existing private Neon `uploads` bucket and the authenticated admin storage prefix, under a generated `cv/<uuid>.pdf` key. The server checks the `.pdf` extension, `application/pdf` MIME type, PDF signature, non-empty body, and configured size limit. `CV_MAX_UPLOAD_BYTES` sets the maximum; the default is 10 MiB and accepted configuration is capped at 25 MiB. The browser's `accept` value is only a usability hint.

The public endpoint is `GET /api/cv/download`. It accepts no object key, media ID, or path parameter. It reads the configured current Resume, requires it to be active, then fetches only its recorded private object. Responses use `application/pdf`, an attachment filename derived from the saved filename, `nosniff`, and `no-store`. An absent, unpublished, unsupported, or unconfigured CV returns not found. Admin preview/download uses a separate authenticated endpoint that also resolves only the configured CV; it does not expose the general private media browser.

## Social profile migration

The Hero previously rendered the existing GitHub and LinkedIn destinations from `src/data/portfolio-links.js`. The new additive data migration inserts those same real profiles into `social_links` only when a matching platform/label is not already configured. Existing Admin values win. The Footer and navbar continue using their existing shared profile data; this task changes the Hero social source to Admin-managed records.

## Files changed

- `src/app/page.tsx` — loads public settings on the server and passes them to Hero.
- `src/components/banner/Banner.jsx`, `Banner.module.css` — fixed Projects anchor, configurable CV action, managed icons, CTA styling, and stagger order.
- `src/components/admin/navigation.ts` — activates the Hero & Social Admin route.
- `src/components/admin/HeroSettingsManager.tsx` and `src/app/admin/settings/hero/page.tsx` — Admin forms and settings page.
- `src/app/api/admin/settings/hero/route.ts` — guarded CTA/social updates.
- `src/app/api/admin/settings/hero/cv/route.ts` and `cv/file/route.ts` — guarded upload, publication, removal, preview, and download.
- `src/app/api/cv/download/route.ts` — dedicated public CV endpoint.
- `src/lib/hero-settings/schema.ts`, `src/server/hero-settings.ts`, `src/server/hero-cv.ts`, `src/server/hero-cv-response.ts` — validation, server data access, and private PDF handling.
- `prisma/migrations/20261210000000_seed_hero_social_links/migration.sql` — idempotent seed of the two existing Hero profiles; there are no schema changes.
- `tests/backend.test.ts` — URL, settings, upload-signature, route-security, and public endpoint checks.

## Migration and deployment

The migration has **not** been applied to any database. Review the data-only migration, confirm the selected Neon branch is the development branch, and point the Prisma CLI's `DIRECT_URL` at that development branch. Then apply pending migrations there with:

```bash
npm run db:migrate:deploy
```

Verify the two `social_links` rows and test CV upload/download on development. No production migration or database operation was run. The same additive seed migration must be included in the normal release migration process before deploying the updated Hero to an environment that should use the seeded profiles. Set `CV_MAX_UPLOAD_BYTES` on the app host only if the default 10 MiB limit needs adjustment.

## Verification

Code-level checks for this implementation:

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — 37 tests passed, including new URL policy, PDF signature and filename, configured-CV route, Admin authorization, fixed CTA destination, and migration-seed checks.
- `npm run db:validate` — passed; the existing Prisma schema is valid and unchanged.
- `npm run build` — passed with Next.js 16.5.1. The sandboxed attempt could not parse the TypeScript `--showConfig` child output; rerunning the unchanged build with child-process output permitted succeeded. Prisma Client generation, TypeScript, page generation, build traces, and the new Admin/API routes completed.
- No browser or visual testing was performed.

Live Neon database and Object Storage operations were not executed. After applying the migration on development, manually verify admin upload/replacement, preview, publish/unpublish, removal, public 404/download behavior, link visibility/order, and the layout at desktop and mobile widths.
