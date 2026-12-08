# Dependency compatibility plan

## Current dependency facts

Before Phase 1, `package.json` declared React/React DOM `^19.1.1`, Vite `^7.1.2`, Tailwind CSS and Vite plugin `^4.1.13`, AOS `^2.3.4`, Flowbite `^3.1.2`, Framer Motion `^12.23.12`, GSAP `^3.13.0`, lucide-react `^0.544.0`, OGL `^1.0.11`, react-fast-marquee `^1.6.5`, react-scroll `^1.9.3`, react-simple-typewriter `^5.0.1`. ESLint 9.33 and React Vite plugin 5 were dev dependencies.

The App Router is implemented with Next.js `16.5.1`, React/React DOM `19.1.1`, TypeScript `5.9.3`, Tailwind CSS `4.1.13`, and `@tailwindcss/postcss` `4.3.5`. Vite and its React/Tailwind plugins are removed from direct dependencies. Flowbite, Framer Motion, GSAP and react-scroll were also removed after confirming no application imports or setup; active animation dependencies are AOS, OGL, react-fast-marquee and react-simple-typewriter.

The pre-migration audit found no Next.js/TypeScript dependency or application test suite. The current app has no React Router, `import.meta.env`, data-fetching library, backend client, or deployment adapter. Native anchors now handle section navigation.

## Disposition by dependency

| Dependency | Proposed disposition | Compatibility work / risk |
|---|---|---|
| `react`, `react-dom` | Retained at `19.1.1` | Next `16.5.1` build and runtime verified. |
| `next` | Added at `16.5.1` | App Router foundation and scripts use Next. |
| `typescript`, `@types/node` | Added | TypeScript config supports gradual migration while JSX remains in use. |
| `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite` | Removed from direct dependencies | Vite bootstrap is inactive; Next uses its own runtime. Legacy Vite files are preserved but not imported by Next. |
| `tailwindcss`, `@tailwindcss/postcss` | Retained / added | Tailwind v4 runs through the PostCSS plugin and existing CSS tokens remain. |
| `aos` | Retained | Initialized in a narrow client effect. Reduced-motion CSS disables entrance transforms/transitions. |
| `ogl` | Retained | WebGL/browser APIs run in client effect; animation loop is skipped when reduced motion is requested. Production build passed. |
| `react-fast-marquee` | Retained | Skills marquee remains in a client component and CSS motion respects reduced-motion preference. |
| `react-simple-typewriter` | Retained | Banner typewriter runs in a client component; static text replaces animation for reduced-motion preference. |
| `react-scroll` | Removed | Replaced by native `#section` anchors; no remaining source import. |
| `lucide-react` | Retained | React icon render; icon-only links/buttons have accessible names. |
| `flowbite`, `framer-motion`, `gsap` | Removed | No source import or runtime setup existed. Removing Flowbite also eliminated optional-peer Rollup/picomatch production advisory paths. |
| ESLint packages | Retained | ESLint 9 flat config and existing hooks/refresh rules pass on the Next source tree; refresh preset is lint-only and is not a Vite runtime integration. |
| `prisma`, `@prisma/client`, `@prisma/adapter-neon` | Added at 7.10.1 | Prisma schema validates and client generates with Node 22.21.1. Neon adapter is documented for serverless/edge; no database credentials or Cloudflare deployment test exist. See Phase 3 docs. |
| Better Auth + adapter | Add later | Next route handler and supported adapter setup; check exact package versions and cookie/session tests. |
| Zod | Added at 4.6.7 | Used only for lazy typed server/public environment validation; contact/admin request schemas remain future work. |
| Cloudinary SDK, Resend SDK | Optional later | Avoid if free-tier limitations or quota behavior fail requirements; secrets remain server-side. |

## Browser APIs and SSR audit

### Phase 1 verification record (2026-12-08)

- `npm run lint` and `npm run typecheck` passed.
- `npm run build -- --webpack` passed and prerendered `/` and `/_not-found`.
- Default `npm run build` (Turbopack) did not complete in this environment: it raised `EPERM` while creating a subprocess/binding a port during CSS processing. The Webpack build is the successful production compilation result.
- Production HTTP smoke check returned 200, confirmed the page title, all six section anchors (`banner`, `about`, `skills`, `projects`, `services`, `contact`), and navigation labels. All 12 emitted Next image assets returned 200 after URL handling was corrected to use imported asset `.src` values.
- Phase 1 browser review at 390×844 verified navigation open/close, anchor scrolling, the then-existing theme toggle, and header fit. Phase 2 subsequently removed the toggle per the confirmed light-only public design.
- `npm install` reported 9 vulnerabilities (2 moderate, 6 high, 1 critical). Registry access failed during a follow-up audit query, so no audit remediation was applied as part of this phase.

### Phase 2 security and frontend record (2026-12-08)

- Online `npm audit --json` succeeded. Before cleanup it reported 9 package advisories; Flowbite introduced two production advisory paths. Flowbite, Framer Motion, GSAP and react-scroll were removed only after confirming no application imports/setup.
- After those removals, 7 advisories remained in development tooling. A dry-run preview confirmed semver-compatible fixes; `npm audit fix --ignore-scripts` (without `--force`) updated eight transitive packages. The final full audit and production-only audit both report 0 vulnerabilities.
- `npm ls --depth=0` verifies the installed direct dependency tree. Exact before/after versions and package paths are in `DEPENDENCY_SECURITY_REVIEW.md`.

The following table records the actual treatment in the active Next import graph. Legacy Vite `src/App.jsx` is not imported by Next and remains unchanged for preservation.

### Phase 3 database foundation record (2026-12-08)

- Added Prisma 7.10.1, client and Neon adapter at 7.10.1, Zod, dotenv, server-only, and tsx. The selected Prisma 7 release is stable; Prisma 8 is currently a prerelease tag.
- Schema validation and generated client generation pass on Node 22.21.1. `DATABASE_URL` is validated as a Neon pooled URL; `DIRECT_URL` is reserved for Prisma CLI operations.
- Prisma CLI's `effect@3.20.0` dependency was affected by a high-severity ReDoS advisory. The advisory lists `3.22.1` as patched. An npm override to 3.22.1 was applied and Prisma validation/generation/tests were rerun.
- The initial migration was generated and reviewed locally, but no database URL is configured; it has not been applied. Cloudflare Worker compatibility remains unverified.

Next Client Components can still be prerendered to HTML on first load. Therefore adding `'use client'` alone does **not** make render-time access safe. Next guidance reserves browser APIs for client behavior and describes hydration of server-pre-rendered Client Components. [Next Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).

| Source | Browser-only behavior | Required treatment |
|---|---|---|
| `src/App.jsx` (legacy) | localStorage, document mutation, AOS, title | Not imported in Next. Public theme localStorage state and title mutation were removed from the active app; AOS has a client initializer and metadata is in root layout. |
| `About.jsx` | Previously set document title | Title effect removed; root layout metadata owns the document title. [Metadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata). |
| `Scroll.jsx` | Marquee and viewport sizing | Client component; uses deterministic initial width and updates after mount; resize listener is cleaned up. |
| `Particles.jsx` | OGL/WebGL, window resize, mouse events, RAF | Isolated in a client component and verified by production build. |
| `BackToTop.jsx` | Window scroll listener/scrollTo | Client component with listener cleanup, initial visibility check, and semantic button. |
| `main.jsx:6` | `document.getElementById` and `createRoot` | Vite bootstrap is replaced by Next-managed `app/layout`/`page`; not ported. |
| `index.css` | Global Tailwind/font imports and theme tokens | Imported in root layout; Tailwind v4 PostCSS build passes. Public dark tokens were removed per the light-only design. [CSS styling](https://nextjs.org/learn/dashboard-app/css-styling). |
| Asset imports | Vite had transformed imported image modules | Next static imports produce module objects; URL usages now read `.src`. HTTP smoke check verified all 12 emitted image assets. |

No `import.meta.env` usage exists, so there is no environment variable rename. Future server secrets should be unprefixed and server-only; only deliberate public values may use `NEXT_PUBLIC_`.

## Later-phase dependency changes

Remaining backend/deployment dependencies are Better Auth/adapter and optional storage/email SDKs. Prisma, Neon adapter, and Zod are now installed for the foundation; live DB use and Cloudflare runtime compatibility remain unverified.
