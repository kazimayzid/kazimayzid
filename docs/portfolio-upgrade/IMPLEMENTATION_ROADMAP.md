# Implementation roadmap

This is a proposal only. No source, package, deployment, database or production data was changed. Dependencies below are candidates, not installed packages.

## Phase 0 — decisions and baseline

- Confirm this repository is the intended portfolio (it is Vite/React, despite prompt naming Next.js).
- Confirm that converting the frontend to Next.js is authorized and Cloudflare is only a candidate; current host/remote are unknown.
- Inspect existing diffs before touching files; prior worktree already contains modifications. Record a reproducible clean install/build baseline. Build is currently blocked by missing Rollup optional binary.
- Agree launch scope for blog, detail pages, experience, education and CMS modules.

## Phase 1 — framework migration, preserve UI

- Introduce Next.js App Router in current repo only after approval; do not scaffold over it. Proposed files: `app/layout.tsx`, `app/page.tsx`, route-group layouts; migrate `src/App.jsx` composition and section components incrementally.
- Preserve `src/components/**`, `src/assets/**`, `src/ui/Particles.jsx`, section IDs, animations and visual behavior; mark only browser-dependent components as client components.
- Set metadata and resolve existing document-title conflict (`App.jsx` and `About.jsx`). Validate desktop/mobile, theme decision, hydration and reduced-motion.
- Add/choose TypeScript only if agreed; current project is JS and no TS version exists.

## Phase 2 — data foundation and public reads

- Candidate additions: `prisma`, `@prisma/client` (or current compatible Prisma package split), PostgreSQL driver/adapter, `zod`; exact versions require a chosen Next/Node/deployment matrix.
- Add `prisma/schema.prisma`, server-only `src/lib/db.ts`, `src/lib/dal/**`, typed content queries, seed/import script for current hard-coded records. Never migrate production in an implementation task without separate data-safe approval.
- Change section components to accept data props while preserving markup; build public project/service/skill/profile reads. Add slug detail pages only after content agreed.

## Phase 3 — admin authentication and CMS

- Candidate `better-auth` and Prisma adapter; add `/api/auth/[...all]/route.ts`, protected `/admin` route-group layout, `/admin/login`, dashboard and resource forms. Every mutation authorizes server-side.
- Implement project, service, skill, profile/social/SEO/settings first. Add blog/experience/education after scope confirmation.
- Add audit fields and draft/published workflow; public read queries filter published content.

## Phase 4 — media, resume and contact

- Candidate Cloudinary SDK/upload policy; add media library and admin-managed resume activation with transactional single-active rule. Public preview/download points only at active PDF.
- Convert current contact fields into accessible form; Server Action or Route Handler validates with Zod, rate-limits, persists `ContactMessage`, then attempts Resend notification. Add admin inbox/status. Add `wa.me` as independent shortcut.
- Plan quota failures: database message remains saved if Resend unavailable; upload fails visibly when media quota exhausted; keep local/manual recovery.

## Phase 5 — deployment decision and verification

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
