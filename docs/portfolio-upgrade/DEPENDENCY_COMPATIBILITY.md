# Dependency compatibility plan

## Current dependency facts

Before Phase 1, `package.json` declared React/React DOM `^19.1.1`, Vite `^7.1.2`, Tailwind CSS and Vite plugin `^4.1.13`, AOS `^2.3.4`, Flowbite `^3.1.2`, Framer Motion `^12.23.12`, GSAP `^3.13.0`, lucide-react `^0.544.0`, OGL `^1.0.11`, react-fast-marquee `^1.6.5`, react-scroll `^1.9.3`, react-simple-typewriter `^5.0.1`. ESLint 9.33 and React Vite plugin 5 were dev dependencies.

Phase 1 is implemented with Next.js `16.5.1`, React/React DOM `19.1.1`, TypeScript `5.9.3`, Tailwind CSS `4.x`, and `@tailwindcss/postcss` `4.x`. The installed package manifest and lockfile are authoritative for exact ranges/resolved versions. Vite and its React/Tailwind plugins are removed from direct dependencies. Other UI/animation packages were retained.

No Next.js/TypeScript dependency, React Router, `import.meta.env`, dynamic import/lazy route, global provider/context, data-fetching library, backend client, environment example, tests, or deployment adapter was found. `react-scroll` is section navigation, not React Router.

## Disposition by dependency

| Dependency | Proposed disposition | Compatibility work / risk |
|---|---|---|
| `react`, `react-dom` | Retained at `19.1.1` | Next `16.5.1` build and runtime verified. |
| `next` | Added at `16.5.1` | App Router foundation and scripts use Next. |
| `typescript`, `@types/node` | Added | TypeScript config supports gradual migration while JSX remains in use. |
| `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite` | Removed from direct dependencies | Vite bootstrap is inactive; Next uses its own runtime. Legacy Vite files are preserved but not imported by Next. |
| `tailwindcss`, `@tailwindcss/postcss` | Retained / added | Tailwind v4 runs through the PostCSS plugin and existing CSS tokens remain. |
| `aos` | Conditional retain | DOM mutation/observer library; initialize in narrow client component after mount; verify cleanup/StrictMode behavior and server imports. Alternative: IntersectionObserver/CSS only if compatibility proven issue. |
| `ogl` | Conditional retain | WebGL/browser API in `Particles`; isolate/dynamic client load; inspect server import/build and worker browser support. Disable gracefully without WebGL. |
| `react-fast-marquee` | Conditional retain | Client animation dependency; wrap in client component and verify SSR output/hydration. |
| `react-simple-typewriter` | Conditional retain | Client state/timers; keep in client island. |
| `react-scroll` | Conditional retain | Existing section navigation only. Keep if IDs and behavior work in Next; otherwise native anchor links avoid unnecessary dependency. |
| `lucide-react` | Retain | React icon render; use accessible names on icon-only links/buttons. |
| `flowbite`, `framer-motion`, `gsap` | Investigate then potentially remove | No direct source import found. Check full diffs/lockfile and intended usage before pruning. |
| ESLint packages | Reconfigure/retain as compatible | Existing flat ESLint config is Vite-oriented; add Next rules/config as needed, do not replace blindly. |
| Next.js | Added | Version `16.5.1`; Cloudflare adapter/deployment configuration is not part of Phase 1. |
| TypeScript | Added | Version `5.9.3`; existing components remain mostly `.jsx`. |
| Prisma + PostgreSQL driver | Add later | Must prove specific Cloudflare runtime connector; Workers do not provide ordinary raw TCP in default mode. Prisma provides Worker-specific choices; Neon+adapter combination is not yet verified. |
| Better Auth + adapter | Add later | Next route handler and supported adapter setup; check exact package versions and cookie/session tests. |
| Zod | Add later | Server-side schemas for contact/admin writes. |
| Cloudinary SDK, Resend SDK | Optional later | Avoid if free-tier limitations or quota behavior fail requirements; secrets remain server-side. |

## Browser APIs and SSR audit

### Phase 1 verification record (2026-12-08)

- `npm run lint` and `npm run typecheck` passed.
- `npm run build -- --webpack` passed and prerendered `/` and `/_not-found`.
- Default `npm run build` (Turbopack) did not complete in this environment: it raised `EPERM` while creating a subprocess/binding a port during CSS processing. The Webpack build is the successful production compilation result.
- Production HTTP smoke check returned 200, confirmed the page title, all six section anchors (`banner`, `about`, `skills`, `projects`, `services`, `contact`), and navigation labels. All 12 emitted Next image assets returned 200 after URL handling was corrected to use imported asset `.src` values.
- Mobile browser review at 390×844 verified navigation open/close, anchor scrolling, theme toggle, and header fit.
- `npm install` reported 9 vulnerabilities (2 moderate, 6 high, 1 critical). Registry access failed during a follow-up audit query, so no audit remediation was applied as part of this phase.

The following table records the actual treatment in the active Next import graph. Legacy Vite `src/App.jsx` is not imported by Next and remains unchanged for preservation.

Next Client Components can still be prerendered to HTML on first load. Therefore adding `'use client'` alone does **not** make render-time access safe. Next guidance reserves browser APIs for client behavior and describes hydration of server-pre-rendered Client Components. [Next Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).

| Source | Browser-only behavior | Required treatment |
|---|---|---|
| `src/App.jsx` (legacy) | localStorage, document mutation, AOS, title | Not imported in Next. Active Next theme provider starts deterministically and reads/writes theme in effects; AOS has a client initializer; metadata is in root layout. |
| `About.jsx` | Previously set document title | Title effect removed; root layout metadata owns the document title. [Metadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata). |
| `Scroll.jsx` | Marquee and viewport sizing | Client component; uses deterministic initial width and updates after mount; resize listener is cleaned up. |
| `Particles.jsx` | OGL/WebGL, window resize, mouse events, RAF | Isolated in a client component and verified by production build. |
| `BackToTop.jsx` | Window scroll listener/scrollTo | Client component with listener cleanup, initial visibility check, and semantic button. |
| `main.jsx:6` | `document.getElementById` and `createRoot` | Vite bootstrap is replaced by Next-managed `app/layout`/`page`; not ported. |
| `index.css` | Global Tailwind/font imports | Import stylesheet in root App Router layout. Verify Tailwind v4 integration; Next’s App Router imports global CSS at root layout. [CSS styling](https://nextjs.org/learn/dashboard-app/css-styling). |
| Asset imports | Vite had transformed imported image modules | Next static imports produce module objects; URL usages now read `.src`. HTTP smoke check verified all 12 emitted image assets. |

No `import.meta.env` usage exists, so there is no environment variable rename. Future server secrets should be unprefixed and server-only; only deliberate public values may use `NEXT_PUBLIC_`.

## Later-phase dependency changes

Backend and deployment dependencies remain deferred: Prisma/client/driver adapter, Better Auth/adapter, Zod, and optional storage/email SDKs. Select exact versions and verify Cloudflare/runtime compatibility when those phases begin.
