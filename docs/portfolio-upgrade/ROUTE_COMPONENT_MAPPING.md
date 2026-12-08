# Route and component mapping

## Route map

| Existing Vite route | Current component | Proposed Next.js route | Migration notes |
|---|---|---|---|
| `/` | `App.jsx` + all sections | `src/app/page.tsx` | Preserve root URL and section IDs. Existing app has no React Router. Implemented as a Server Component. |
| `/#banner` | `Banner.jsx` | `/` section `#banner` | Keep anchor; move title/SEO out of effect. |
| `/#about` | `About.jsx` | `/` section `#about` | Resume action later points to active CV. |
| `/#skills` | `Scroll.jsx` | `/` section `#skills` | Preserve marquee in client island if needed. |
| `/#projects` | `Projects.jsx` | `/` section `#projects` | Keep current listing. New optional `/projects/[slug]`; no existing detail URL to redirect. |
| `/#services` | `Services.jsx` | `/` section `#services` | Keep IDs and visual cards. |
| `/#contact` | `ContactMe.jsx` + footer | `/` section `#contact` | Form submission becomes server action/route handler. |
| None | — | `/blog`, `/blog/[slug]` | New routes, not migration of existing URLs. |
| None | — | `/experience`, `/education`, `/resume` | New routes; content/UI not present. |
| None | — | `/admin/login`, `/admin/dashboard`, `/admin/projects`, `/admin/services`, `/admin/skills`, `/admin/blog`, `/admin/messages`, `/admin/media`, `/admin/settings` | New protected route group; server authorization mandatory. |
| None | — | `/api/auth/[...all]` | New Better Auth Route Handler. |

Existing anchor URLs remain on `/`. The site has no route-level URL to redirect today. New slug routes should use stable slugs and 404 for missing/unpublished content. If a future content slug changes, maintain a slug history/redirect table or Next redirects; no existing page path is to be removed.

## Phase 1 implementation state

The foundation now uses the App Router under `src/app`. `src/app/layout.tsx` owns global CSS, metadata, theme and AOS providers; `src/app/page.tsx` composes the existing sections in their original order. The Vite entry files remain in the repository for reference but are not part of the Next.js route/import graph. No blog, admin, API, authentication, database, or content-management routes were added.

## Component disposition

The classifications below record the Phase 1 implementation, rather than proposed work.

| Component/file | Classification | Reason / migration work |
|---|---|---|
| `src/App.jsx` | LEGACY / INACTIVE | Vite composition root remains untouched for preservation and is not imported by the Next app. The active composition is `src/app/page.tsx`. |
| `src/main.jsx` | LEGACY / INACTIVE | Vite `createRoot` entry remains, but Next owns runtime entry through `src/app/layout.tsx` and `src/app/page.tsx`. |
| `src/components/container/Container.jsx` | REUSE AS-IS | Presentational wrapper; verify style after global CSS setup. |
| `Navbar.jsx` | CLIENT COMPONENT | Menu/theme interactions use local state and shared ThemeProvider; mobile toggle is a labeled button, section links remain anchors. |
| `Banner.jsx` | CLIENT COMPONENT | Typewriter and theme-dependent visuals run in the client; static images use Next's imported asset `.src`. |
| `About.jsx` | SERVER COMPONENT | Static section; title side effect removed because root metadata owns the document title. |
| `Scroll.jsx` | CLIENT COMPONENT | Marquee and theme context; viewport width is initialized deterministically and updated after mount. |
| `Projects.jsx` | CLIENT COMPONENT | Retains OGL interactive canvas and AOS attributes; imported static image URLs use `.src`. |
| `src/ui/Particles.jsx` | CLIENT COMPONENT | OGL/WebGL, resize and mouse listeners remain isolated in a client component. |
| `Services.jsx` | SERVER COMPONENT | Static cards render on the server; imported asset URL uses `.src`. |
| `ContactMe.jsx` | SERVER COMPONENT | Existing form-like UI is preserved without backend submission; JSX labels use `htmlFor`. Backend form handling remains future work. |
| `footer.jsx` | SERVER COMPONENT | Static footer; imported image URL uses `.src`. |
| `BackToTop.jsx` | CLIENT COMPONENT | Scroll listener has cleanup and initial visibility check; uses a semantic button. |
| `src/index.css` | ROOT GLOBAL CSS | Imported in root layout and processed through Tailwind's PostCSS plugin. |
| `src/App.css` | REUSE AS-IS | Empty stylesheet currently. |
| `src/assets/**` | PRESERVED | Existing images/logos retained; imported asset modules use `.src` where a URL string is required. |
| `src/components/scroll/Scroll.jsx` and project animation | KEEP AS CLIENT COMPONENT | Third-party/browser dependencies should be wrapped in client boundaries, not hoisted to entire route unnecessarily. |

The frontend is still the existing portfolio UI. Phase 1 establishes routing/runtime compatibility; backend and CMS work remains outside this phase.
