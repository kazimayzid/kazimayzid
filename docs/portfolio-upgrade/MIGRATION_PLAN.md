# Vite to Next.js migration plan

This document began as a migration plan. Phase 1 and Phase 2 implementation records below supersede its original Vite-only baseline; backend and deployment work remain proposals.

## Recommendation

Convert the current repository in place, incrementally, to Next.js App Router. Treat the framework transition as a distinct milestone before CMS/backend work. Retain `src/components/**`, `src/ui/Particles.jsx`, `src/assets/**`, `src/index.css`, visual composition, section IDs and existing animations where compatible. Do not generate a replacement app over the current repository.

The public app uses Server Components for static composition, with small Client Component islands for navigation state, AOS/typewriter/marquee, back-to-top and WebGL animation. The public theme is light-only. Admin pages and backend remain future phases.

## Proposed structure

```text
app/
  (public)/
    layout.tsx                 # public shell
    page.tsx                   # existing portfolio at /
    projects/[slug]/page.tsx   # future detail route
    blog/page.tsx
    blog/[slug]/page.tsx
    experience/page.tsx
    education/page.tsx
    resume/page.tsx
  (admin)/admin/
    layout.tsx                 # dark admin shell + session gate
    login/page.tsx
    dashboard/page.tsx
    projects/...
    services/...
    skills/...
    blog/...
    messages/...
    media/...
    settings/...
  api/auth/[...all]/route.ts   # Better Auth integration
  actions/                     # optional server action modules
src/
  components/                  # retain public UI components and migrate incrementally
  ui/Particles.jsx             # browser-only canvas client island
  assets/                      # retain/import current images and logos
  lib/
    dal/                        # server-only read/write boundary
    auth.ts                     # server-only Better Auth
    db.ts                       # server-only Prisma client
    validation/                 # Zod schemas
prisma/schema.prisma
```

Exact path convention (root `app/` vs `src/app/`) must be chosen once; Vite currently uses `src/`, so `src/app/` can keep migration files colocated. Do not maintain two active route roots. Public and admin layouts share tokens/utilities but have intentionally distinct visual theme scopes.

## Migration order and gates

### Phase 1 — Next.js foundation

Create the App Router skeleton inside the existing repository after reviewing the pre-existing diffs. Replace Vite entry/build configuration only as part of this approved phase; retain and port the current content before introducing a database. Import global styles from root layout, move title/SEO to Next Metadata API, resolve duplicate titles, set favicon/metadata, and configure static assets. Keep styling dependencies until their use is checked.

**Gate:** clean install, Next dev/build, route `/`, CSS/assets load, no hydration warnings, prior worktree changes understood.

### Phase 2 — public UI migration

Mount existing sections in same order, preserving anchors and responsive utility styles. Isolate browser features in client modules and keep static sections server-rendered where practical. Public theme decision says light glass only, which intentionally removes current dark public toggle; treat it as an approved UX change and confirm screenshots/behavior. Preserve existing animations unless a compatibility/accessibility test reveals a verified fault.

**Gate:** anchor behavior, theme appearance, mobile/desktop layout, AOS/typewriter/marquee/particle interactions, keyboard accessibility, reduced-motion, console/hydration check.

### Phase 3 — backend foundation

Choose exact Next/Node/deployment matrix first. Add PostgreSQL + Prisma and prove local DAL read/write. Introduce Better Auth and a single provisioned admin, server-side role checks, Zod validation and published-only public reads. Keep all server modules out of client dependency graphs.

**Gate:** integration tests for DAL, migration applied only to disposable dev DB, session lifecycle, unauthorized request/action denied, secret scan.

### Phase 4 — admin CMS

Build admin dark-glass layout and CRUD in order: profile/settings, projects, services, skills, then blog/experience/education. Add draft/publish, slug validation, sorting and audit timestamps.

**Gate:** CRUD integration and browser tests; non-admin denied; drafts absent publicly; empty/error/loading states and keyboard navigation work.

### Phase 5 — public dynamic integration

Replace hardcoded values with server DAL reads while retaining component props/markup. Add project/blog slug pages, Metadata API, not-found behavior, caching/revalidation. Seed/import current data through reviewed script; do not silently drop assets or URLs.

**Gate:** output parity against existing page, published/draft separation, SEO metadata, revalidation after publish, build and route tests.

### Phase 6 — contact and resume

Persist contact submissions before best-effort Resend notification; rate-limit and validate. Add WhatsApp link. Admin-upload image/PDF with size/signature validation; activate CV transactionally and provide public preview/download only for active asset.

**Gate:** contact valid/invalid/rate-limit/quota tests; message remains if email provider fails; invalid/oversized upload rejected; only active PDF public.

### Phase 7 — free deployment

Only after separate hosting approval and a tested compatibility spike, deploy through OpenNext or an explicitly selected supported adapter to Cloudflare Workers Free with Neon. Use free-tier-only accounts, no paid activation/automatic upgrade/overage; configure and test safe quota behavior.

**Gate:** production-like preview, runtime compatibility, DB connectivity, auth cookies, upload and email limits, rollback/backup exercise, documented quota exhaustion.

## Historical pre-migration baseline (2026-12-08)

At audit time the repository used Vite and the build was blocked by a missing Rollup Linux optional package. The current implementation state is recorded below. No production host or Git remote was verified.

## Phase 1 implementation record — 2026-12-08

- Added Next.js **16.5.1** App Router under `src/app/`; retained React/React DOM **19.1.1** and observed Node **22.21.1**. Added TypeScript **5.9.3**, `@types/node`, Tailwind v4 PostCSS integration, Next config, root metadata/layout, and `.env.example` (no Phase 1 environment variables are needed).
- `src/app/page.tsx` preserves `/`, existing section order and anchors. Static sections (`About`, `Services`, `ContactMe`, `Footer`) remain server-rendered; navigation, typewriter, marquee, project canvas and back-to-top remain client-side. A narrow AOS helper handles animation initialization.
- Imported images now use Next static asset `.src` URLs. Removed Vite build dependencies and scripts; old Vite entry/config files are preserved but inactive. No backend, database, admin, email or upload work was started.
- Fixed the render-time `window.innerWidth` read, removed the conflicting About title effect in favor of Metadata API, added cleanup to the back-to-top listener, made the mobile menu a named button, and changed its fixed header to full available width.
- Checks at Phase 1: `npm run lint`, `npm run typecheck`, and `npm run build -- --webpack` passed. Default Turbopack build encountered environment `EPERM`; the later Phase 2 record includes its retry findings. HTTP smoke check returned 200, all six section IDs were present, and all 12 emitted image assets returned 200. No automated test suite exists.
- Phase 1's npm install reported 9 advisories; Phase 2's network-enabled audit and verified-unused dependency removals are recorded in `DEPENDENCY_SECURITY_REVIEW.md`.
- `src/App.jsx`, `src/main.jsx`, `vite.config.js`, and root `index.html` remain as inactive legacy files and are not imported by App Router. Do not use the old Vite entry/scripts going forward.

## Phase 2 implementation record — 2026-12-08

- Audited the original tracked Vite composition against the active Next route. The only original public page is `/`; its six section anchors and all major sections/assets remain in the same order.
- Applied the confirmed light-only public theme: removed the public toggle and obsolete ThemeProvider/localStorage state. Preserved the existing light palette and background assets.
- Converted section links to native anchors for keyboard access. Made social/project links descriptive, added image alt text, fixed heading hierarchy, semantic back-to-top button and visible focus styles. Resume download remains unavailable because no CV asset exists; it is now explicitly disabled. Contact form submission remains unimplemented as required by phase boundary.
- Added Open Graph metadata, favicon metadata, and reduced-motion behavior for CSS/AOS, the banner typewriter, and OGL particles. Browser APIs remain inside client effects/event handlers; static content remains server rendered.
- Responsive browser checks covered 1440, 1280, 768, and 375 CSS pixel widths; navigation and section anchors were exercised at mobile size. Webpack build, typecheck, lint and production preview results are recorded in `FRONTEND_MIGRATION_COMPLETION.md`.
- Removed Flowbite, Framer Motion, GSAP and react-scroll after confirming there were no application imports or setup. This removed the two production advisory paths and redundant animation/scroll dependencies; AOS, OGL, Marquee and Typewriter are the libraries actually in use.
- Backend, CMS, database, admin, contact submission, CV hosting and deployment remain deferred.

## Phase 3 implementation record — 2026-12-08

- Added Prisma ORM 7.10.1, `@prisma/client` 7.10.1, `@prisma/adapter-neon` 7.10.1, Zod, and a server-only lazy database client. Generated client code is ignored and generated on install/build.
- Added the normalized initial schema and `init_portfolio_database` migration for profile, social links, projects, services, skills, media, resumes, contact messages, and settings. Added a profile singleton check, optional proficiency range check, and partial unique index for a maximum of one active resume.
- Added `.env.example`, typed lazy server/public environment validation, safe health-check script, Prisma commands, and backend configuration tests.
- No Neon credentials were configured; no live connectivity test or migration application occurred. The public frontend remains static. Authentication, admin/CMS, contact handling, seeding, and Cloudflare deployment remain future phases.
