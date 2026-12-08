# Migration risk register

Ratings reflect the current Phase 2 implementation state; historical findings are marked resolved where verified.

| ID | Priority | Risk and evidence | Impact | Mitigation / verification |
|---|---|---|---|---|
| R1 | RESOLVED | App Router now serves `/`; Webpack build and HTTP/browser checks verified the existing page and section anchors. | Framework migration could lose content or public URLs. | Same component composition/order retained; see `FRONTEND_MIGRATION_COMPLETION.md`. |
| R2 | ACTIVE | Worktree contains pre-existing and Phase 1 changes; provenance is only partly separable from CRLF rewrites. | Accidental loss of prior user work. | Changes were reviewed and preserved; no reset/clean/checkout restoration was used. Review worktree before commit. |
| R3 | RESOLVED FOR ACTIVE APP | Browser APIs are only used in client effects/event handlers in the Next import graph. Legacy `src/App.jsx` still contains Vite-only browser code but is not imported. | Server exceptions or hydration mismatch. | Deterministic responsive initialization, effects and production prerender/build check. |
| R4 | MEDIUM | AOS and OGL use browser APIs; OGL needs WebGL support. RAF/listeners clean up; reduced motion skips continuous particle and typewriter animation. No explicit fallback graphic if WebGL context creation fails. | Canvas can be blank or consume resources on unsupported devices. | Keep canvas isolated in client component; verify on target browsers and consider fallback only if issue observed. |
| R5 | RESOLVED | Webpack production build succeeds. Turbopack failure is an environment process/port `EPERM`, not an app compile failure. | Default build unavailable in this environment. | Use Webpack build as verified path; do not change build system to hide the permission issue. |
| R6 | HIGH | Cloudflare/OpenNext/Prisma/Neon runtime combination not proven; Workers has CPU/request quotas. | Runtime errors, quota outage, failed writes. | Minimal deployment spike; exact peer versions, driver, integration and quota-exhaustion tests before adoption. |
| R7 | HIGH | Admin CMS creates privileged mutation and draft exposure surfaces absent today. | Unauthorized content changes, data disclosure. | Server-side auth per action/query; no public signup; test direct requests/non-admin access. |
| R8 | HIGH | Contact messages and media/resume are personal content; free-tier provider limits and retention apply. | Lost contact, privacy exposure, upload failure or billing. | Persist before email, explicit retention, private secrets, quota alerts/limits, no paid overages, export/backup. |
| R9 | RESOLVED | Confirmed public light-only direction is applied; theme toggle and dark token overrides are removed. | None known in current scope. | Light appearance reviewed at desktop and mobile. |
| R10 | MEDIUM | Resume asset is absent and contact fields still have no submission behavior. | Visitors cannot download a CV or submit from the form. | Resume control is disabled with explanation; footer email/phone are actionable. Contact backend is explicitly deferred. |
| R11 | LOW | Existing fixed project-section height and legacy `w-screen` sizing remain in several sections. | Future content edits could clip or overflow. | Checked 1440, 1280, 768 and 375 widths; repeat when project content changes. |
| R12 | MEDIUM | No unit/integration test script or CI configuration exists. | Regressions require manual checks. | Current lint, typecheck, build, route and viewport checks are recorded; add automated suite before backend/data work. |
| R13 | RESOLVED | Root README now explains Next scripts and links to migration/security documentation; title/description/OG metadata are in root layout. | Onboarding and SEO could be misleading. | Keep docs in sync with later phases. |
| R14 | RESOLVED | Initial npm audit advisories were traced to Flowbite production peers and transitive development tooling. Unused packages were removed and semver-compatible fixes were applied. | Vulnerable build/lint tools could affect developer machines/CI. | Final full and production-only `npm audit` both report zero vulnerabilities; see `DEPENDENCY_SECURITY_REVIEW.md`. |

## Stop conditions

Pause implementation and resolve when: intended repo/framework target is disputed; pre-existing edits cannot be identified safely; clean build cannot be reproduced; chosen Next/OpenNext/Prisma versions are outside documented compatibility; provider requires paid activation; free quota exhaustion risks paid billing or silent data loss; or a security test reveals an authorization bypass.

## Required test evidence by phase

See [Migration plan](MIGRATION_PLAN.md) for gates. At minimum, run a clean install/build, SSR/hydration smoke tests, responsive visual checks, server authorization tests, migration against disposable DB, integration tests for DAL/contact/media, adapter deployment preview and quota failure tests. No test results are asserted by this planning document.
