# Project Management Module

## Scope and routes

Phase 6.1 implements project management only. The authenticated admin routes are:

- `/admin/projects` — paginated, searchable project list with status and featured filters.
- `/admin/projects/new` — create a project.
- `/admin/projects/[id]/edit` — edit a project and its image associations.
- `/api/admin/projects` and `/api/admin/projects/[id]` — authorized list, read, create, update, and delete operations.
- `/api/admin/projects/[id]/status` and `/api/admin/projects/reorder` — publication and ordering operations.
- `/api/admin/projects/media` and `/api/admin/projects/media/[id]` — private image upload and authenticated preview.
- `/api/projects/media/[id]` — public image delivery only when the image is referenced by a published project.

The shared admin HUD navigation links to the project list. Other CMS sections remain outside this phase.

## Data model and migration

The existing `Project`, `Media`, and `PublishStatus` models remain the source of truth. The additive migration `20261209000000_project_gallery_neon_media` adds the `NEON` media provider and a `ProjectGalleryItem` join model with stable sort order, per-project alt text, uniqueness constraints, indexes, cascading project cleanup, and restrictive media deletion. Cover media remains on the existing `Project.coverMediaId` relation.

The migration was reviewed and applied only to the verified development branch. Production was not changed. The development database previously had no project rows; the legacy import script migrated the four existing hardcoded portfolio entries and their images to the development database and private bucket. It refuses to run unless both the development branch name and expected branch ID match.

## Validation and authorization

`src/lib/projects/schema.ts` validates and normalizes title, slug, descriptions, HTTP(S) links, tags, status, ordering, and image references. Slugs are normalized to lowercase and uniqueness is enforced by the existing database constraint; conflicts return a safe client error. Image IDs must refer to image media, duplicate gallery entries and cover/gallery duplication are rejected.

Admin pages call the existing `requireAdmin()` guard. Every admin API route independently calls `getAdminAccess()`; mutation routes also require same-origin requests. Updates and deletes use `updatedAt` optimistic concurrency checks. Errors are mapped to user-safe responses and raw database or storage details are not returned.

## CRUD and media behavior

The form is shared between create and edit. New projects default to draft. Admins can edit text, URLs, tags, cover, gallery, featured state, status, and display order; the list provides publish/unpublish, reordering, preview, and confirmed deletion. Deleting a project removes its gallery associations, but never deletes media objects. The asset-delete endpoint refuses deletion while any supported model relation references the media.

Uploads accept JPEG, PNG, and WebP up to 10 MB, validate both the declared type and file signature, and use randomized owner-scoped keys in the existing private Neon `uploads` bucket. Failed database attachment attempts clean up only an object with no corresponding media row. Admin image previews require admin authorization.

The public media endpoint streams a private image with `no-store` and `nosniff` headers only if a published project references it as a cover or gallery item. Draft-only media is not publicly retrievable. The endpoint does not expose bucket credentials or object URLs.

## Public portfolio integration

The existing Projects section keeps its layout, card content structure, animation behavior, and `#projects` anchor. It now receives server-loaded published projects ordered by featured status, display order, publication time, then ID. Only published projects are queried. The four pre-existing projects were imported without replacing their content. The home page is dynamic so changes do not depend on a stale build-time project snapshot.

## Components and implementation files

- Admin UI: `src/app/admin/projects/`, `src/components/admin/projects/`, and the Projects link in `src/components/admin/AdminHUD.tsx`.
- Data and mutations: `src/server/project-data.ts`, `src/server/project-management.ts`, `src/server/project-media.ts`, and `src/server/project-api.ts`.
- Input schema: `src/lib/projects/schema.ts`.
- Route handlers: `src/app/api/admin/projects/` and `src/app/api/projects/media/`.
- Database: `prisma/schema.prisma` and the additive migration listed above.
- Legacy content import: `scripts/import-legacy-projects.ts`, invoked with `npm run projects:import-legacy` only against the guarded development branch.
- Reusable admin overlays and menus: `src/components/admin/ui/`; implementation and usage details are in [Reusable Admin UI components](ADMIN_UI_COMPONENTS.md).

## Verification

The development migration and legacy import completed successfully. The import reported four imported projects. Final read-only verification found four published projects, four Neon media rows, and four matching private bucket objects on the development branch. The migration status is up to date. No production connection or mutation was used.

### Final check results

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | Passed, 21 tests |
| `npx prisma validate` / `npx prisma generate` | Passed |
| `npx prisma migrate status` on development | Passed; two migrations found and schema up to date |
| `npm run build` | Passed in an isolated workspace copy. The first sandbox run could not capture Next.js's TypeScript child stdout; the unrestricted isolated run exposed and then verified the fix for the real client boundary error. |
| Admin CRUD | Passed live on development: created, edited, published, unpublished, and deleted temporary projects; filtered list by title. |
| Media | Passed live: uploaded a cover, attached it, published it, confirmed public rendering and image load, then removed the temporary project and its unreferenced upload using the guarded Media Library delete. |
| Public published-only behavior | Passed live: published test entry appeared, unpublishing removed it, and the four imported projects and their private-bucket image streams remained visible. |
| Responsive layout | Passed at 1440px, 768px, and 375px for the project list; project form checked at 375px. Document width did not overflow the viewport. |
| Unauthenticated mutation | Passed: a same-origin unauthenticated POST was rejected with HTTP 401 after the origin guard accepted it. |

## Limitations

Private bucket images are streamed through application routes and are deliberately non-cacheable. This is secure for the current scope but does not provide CDN caching. Gallery upload and management logic is implemented and validation-covered, but the live browser verification used a cover image. The current data set fits on one page, so multi-page navigation and the reorder controls were not exercised in the browser. Admin login behavior and production infrastructure were not modified. No paid service or production database operation is part of this phase.
