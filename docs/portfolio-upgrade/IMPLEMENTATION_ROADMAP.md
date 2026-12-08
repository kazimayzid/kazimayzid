# Implementation roadmap

Phases 1, 2, and the Phase 3 data foundation are implemented in this repository. No live database or production data was changed. Phases 4 onward remain proposals.

## Phase 0 — decisions and baseline (completed historically)

- The pre-migration audit confirmed this was the intended Vite/React portfolio.
- Preserve existing worktree changes; current host/remote remain unknown.
- Agree launch scope for blog, detail pages, experience, education and CMS modules.

## Phase 1 — framework migration, preserve UI (complete; see `MIGRATION_PLAN.md`)

- Implemented Next.js 16.5.1 App Router at `src/app/`; old Vite entry/config files remain inactive.
- Preserved source components, assets, section IDs and visual composition; browser behavior is isolated in client components.
- Added Metadata API, favicon, TypeScript configuration and Tailwind PostCSS integration; verified checks and results are recorded in the completion report.

## Phase 2 — frontend completion and stabilization (complete; see `FRONTEND_MIGRATION_COMPLETION.md`)

- Preserve the one existing public route and six section anchors, stabilize responsive behavior, client boundaries, accessibility and reduced motion.
- Review dependency paths, remove verified-unused direct packages, apply non-forced semver-compatible security fixes and document the lockfile changes.

## Phase 3 — data foundation (complete; see `DATABASE_IMPLEMENTATION.md`)

- Added Prisma 7.10.1, Neon adapter, Zod environment validation, Prisma schema, generated client setup, server-only lazy client, safe health-check script, tests, and an unapplied initial migration.
- No data was seeded and the public portfolio remains static. Neon credentials, live connectivity, migration application, and the Cloudflare Worker runtime remain unverified.
- Public data reads, seed/import, DAL, and UI conversion are still future work; never migrate production without explicit target verification and approval.

## Phase 4 — admin authentication and CMS

- Candidate `better-auth` and Prisma adapter; add `/api/auth/[...all]/route.ts`, protected `/admin` route-group layout, `/admin/login`, dashboard and resource forms. Every mutation authorizes server-side.
- Implement project, service, skill, profile/social/SEO/settings first. Add blog/experience/education after scope confirmation.
- Add audit fields and draft/published workflow; public read queries filter published content.

## Phase 5 — media, resume and contact

- Candidate Cloudinary SDK/upload policy; add media library and admin-managed resume activation with transactional single-active rule. Public preview/download points only at active PDF.
- Convert current contact fields into accessible form; Server Action or Route Handler validates with Zod, rate-limits, persists `ContactMessage`, then attempts Resend notification. Add admin inbox/status. Add `wa.me` as independent shortcut.
- Plan quota failures: database message remains saved if Resend unavailable; upload fails visibly when media quota exhausted; keep local/manual recovery.

## Phase 6 — deployment decision and verification

- First prove a minimal Next render + DB read + auth session + upload/email stubs on local and candidate free host. Check exact Next/OpenNext peer ranges and Prisma driver compatibility.
- Only migrate hosting after explicit approval. Keep paid services, trials, automatic upgrades and billing activation disabled.
- Add unit/integration/e2e coverage for public published reads, admin authorization, input validation, contact persistence, upload CV validation and quota failures. Add CI lint/build/test.
- Document backup/export, secrets, rollback and quota monitoring before real content launch.

## Breaking-change risks

- Vite to Next changes entry/build/deployment and client/server boundaries.
- Import paths and `window`/`localStorage` usage may need adaptation for SSR/hydration.
- Existing theme is light/dark; confirmed design excludes public dark mode, which is an intentional user-visible behavior change.
- Dynamic content introduces loading/empty/error states and draft visibility risk.
- Cloudflare Workers CPU/runtime/adapter limitations may affect Prisma, uploads and server actions.
- Admin route and database migrations add security/data recovery obligations.

Implementation priority: identify project/framework target → preserve/migrate UI → establish data layer → server-side admin auth → core CRUD → contact/CV/media → optional CMS modules → deployment and operational hardening.
