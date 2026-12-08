# Vite to Next.js migration plan

**Planning only.** This plan targets the checked-out Vite + React portfolio and the requested future Next.js full-stack system. It does not create or modify app files.

## Recommendation

Convert the current repository in place, incrementally, to Next.js App Router. Treat the framework transition as a distinct milestone before CMS/backend work. Retain `src/components/**`, `src/ui/Particles.jsx`, `src/assets/**`, `src/index.css`, visual composition, section IDs and existing animations where compatible. Do not generate a replacement app over the current repository.

The public app can use Server Components for content reads and static composition, with small Client Component islands for navigation state, theme, AOS/typewriter/marquee, back-to-top and WebGL animation. Admin pages should use a separate route-group layout and server-side auth. Once the public migration is stable, add a server-only DAL, Prisma/PostgreSQL, Better Auth, Zod, CMS, uploads and contact handling.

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

## Current baseline and critical blockers

This is not currently a Next project; exact Next.js, TypeScript, Prisma or Node `engines` versions do not exist. Existing `npm run build` fails in the current installed dependencies because Rollup's Linux native optional package is missing. Establish a reproducible baseline before the migration. No production host or Git remote was verified.

## Phase 1 implementation record — 2026-12-08

- Added Next.js **16.5.1** App Router under `src/app/`; retained React/React DOM **19.1.1** and observed Node **22.21.1**. Added TypeScript **5.9.3**, `@types/node`, Tailwind v4 PostCSS integration, Next config, root metadata/layout, and `.env.example` (no Phase 1 environment variables are needed).
- `src/app/page.tsx` preserves `/`, existing section order and anchors. Static sections (`About`, `Services`, `ContactMe`, `Footer`) remain server-rendered; navigation, typewriter, theme, marquee, project canvas and back-to-top remain client-side. Added narrow Theme and AOS helpers.
- Imported images now use Next static asset `.src` URLs. Removed Vite build dependencies and scripts; old Vite entry/config files are preserved but inactive. No backend, database, admin, email or upload work was started.
- Fixed the render-time `window.innerWidth` read, removed the conflicting About title effect in favor of Metadata API, added cleanup to the back-to-top listener, made the mobile menu a named button, and changed its fixed header to full available width.
- Checks: `npm run lint` and `npm run typecheck` pass. `npm run build -- --webpack` passes and prerenders `/` and `/_not-found`. Default `npm run build` (Turbopack) fails in this environment with a subprocess port-bind `EPERM` while processing CSS; Webpack build succeeds. Production HTTP smoke check returned 200, all six section IDs were present, and all 12 emitted image assets returned 200. Browser check at 390×844 exercised mobile menu, section scroll, and theme toggle. No automated test suite exists.
- npm install reported 9 dependency advisories (2 moderate, 6 high, 1 critical); an audit detail request could not reach the registry. No automatic fixes were applied.
- `src/App.jsx`, `src/main.jsx`, `vite.config.js`, and root `index.html` remain as inactive legacy files and are not imported by App Router. Do not use the old Vite entry/scripts going forward.
