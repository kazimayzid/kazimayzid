# Migration risk register

Ratings are planning estimates from source inspection, not evidence of incidents.

| ID | Priority | Risk and evidence | Impact | Mitigation / verification |
|---|---|---|---|---|
| R1 | CRITICAL | Current project is Vite/React, not Next; migration changes framework and deployment model. | Build/release disruption or accidental frontend replacement. | In-place staged conversion, preserve components/assets, snapshot baseline, deploy preview first, rollback plan. |
| R2 | HIGH | Existing worktree has modified package/source files before planning; provenance unknown. | Migration may overwrite user work or bake incomplete state into baseline. | Review every diff with owner/source control before implementation; do not reset/clean files. |
| R3 | HIGH | `App.jsx` reads localStorage at render, `Scroll.jsx` reads `window.innerWidth`; Client Components are still pre-rendered. | Server exceptions or hydration mismatch. | Deterministic initial render and effects/cookie-based theme; SSR and hydration tests. |
| R4 | HIGH | OGL and AOS touch browser DOM/WebGL; `Particles` creates RAF/listeners. | SSR import/build failures, GPU/browser failure, leaks, poor mobile performance. | Client-only boundary/dynamic import as necessary; fallback without WebGL; verify unmount, resize, reduced motion. |
| R5 | HIGH | Existing `npm run build` currently fails due missing Rollup Linux optional dependency. | No trusted migration baseline; hides regressions. | Reproducible lockfile install in isolated environment; do not modify current node_modules/config during planning. |
| R6 | HIGH | Cloudflare/OpenNext/Prisma/Neon runtime combination not proven; Workers has CPU/request quotas. | Runtime errors, quota outage, failed writes. | Minimal deployment spike; exact peer versions, driver, integration and quota-exhaustion tests before adoption. |
| R7 | HIGH | Admin CMS creates privileged mutation and draft exposure surfaces absent today. | Unauthorized content changes, data disclosure. | Server-side auth per action/query; no public signup; test direct requests/non-admin access. |
| R8 | HIGH | Contact messages and media/resume are personal content; free-tier provider limits and retention apply. | Lost contact, privacy exposure, upload failure or billing. | Persist before email, explicit retention, private secrets, quota alerts/limits, no paid overages, export/backup. |
| R9 | MEDIUM | Current dark public theme conflicts with final light-only public direction. | Visible behavior changes and possible styling regressions. | Separate explicit theme conversion from framework mechanics; approve visual acceptance criteria. |
| R10 | MEDIUM | Current contact/resume CTAs are inert; resume asset absent. | Scope may grow beyond simple migration. | Track as new feature work; define copy/flow/asset before integrating backend. |
| R11 | MEDIUM | Current homepage has fixed project section height and viewport-width elements. | Clipping/horizontal overflow on responsive layouts. | Visual regression checks at narrow/tablet/wide viewport, especially after dynamic content. |
| R12 | MEDIUM | No test suite, CI, deployment manifest or documented host discovered. | Regressions and deployment assumptions can go unnoticed. | Introduce tests/CI before data-backed public rollout; inventory host/remote before migration. |
| R13 | LOW | README is default Vite guide; document title overwritten by About effect. | Confusing onboarding and poor SEO metadata. | Replace README content in separate approved change; use Next Metadata API. |

## Stop conditions

Pause implementation and resolve when: intended repo/framework target is disputed; pre-existing edits cannot be identified safely; clean build cannot be reproduced; chosen Next/OpenNext/Prisma versions are outside documented compatibility; provider requires paid activation; free quota exhaustion risks paid billing or silent data loss; or a security test reveals an authorization bypass.

## Required test evidence by phase

See [Migration plan](MIGRATION_PLAN.md) for gates. At minimum, run a clean install/build, SSR/hydration smoke tests, responsive visual checks, server authorization tests, migration against disposable DB, integration tests for DAL/contact/media, adapter deployment preview and quota failure tests. No test results are asserted by this planning document.
