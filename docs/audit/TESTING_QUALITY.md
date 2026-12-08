# Testing and quality

## Repository evidence

No unit, integration, end-to-end, API or security tests/configuration were found. `package.json` has `lint`, `build`, `dev`, and `preview` scripts, but no test script. Coverage is unavailable.

## Checks run (2026-12-07)

- `npm run lint` — passed (ESLint exited 0).
- `npm run build` — failed before application compilation: Rollup cannot load `@rollup/rollup-linux-x64-gnu` from installed `node_modules` (Node 22.21.1). No package install/recovery was attempted, to preserve the read-only audit constraints.

No type check exists (JSX/JS source; no TypeScript config). These checks do not establish that all UI interactions work. Browser compatibility, accessibility, responsive layout, links and actual production deployment remain unverified.
