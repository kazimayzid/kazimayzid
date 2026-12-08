# Dependency security review

**Review date:** 2026-12-08  
**Sources:** installed dependency tree, `package-lock.json`, `npm explain`, `npm audit --json`, `npm audit --omit=dev --json`, and a non-mutating `npm audit fix --dry-run --json` preview.

## Findings and actions

| Audit stage | Result |
|---|---|
| Initial audit before Phase 2 cleanup | 9 package advisories: 2 moderate, 6 high, 1 critical. |
| Production dependency audit before cleanup | 2 high advisories through Flowbite's `flowbite-datepicker` / optional Rollup plugin peer chain (`picomatch`, `rollup`). |
| After removing verified-unused frontend packages | 7 package advisories remained: 2 moderate, 4 high, 1 critical, all under development dependencies. Production-only audit reported 0. |
| After compatible remediation | `npm audit` reports 0 vulnerabilities; `npm audit --omit=dev` reports 0. |

Flowbite was a direct production dependency with no app import, CSS integration or runtime setup. It introduced the only two production advisory paths. Framer Motion, GSAP and react-scroll also had no source imports; native anchors now cover section navigation. Those four unused direct dependencies were removed and the lockfile updated. Existing animation behavior uses AOS, OGL, react-fast-marquee and react-simple-typewriter.

## Vulnerable transitive development packages

Before remediation, `npm explain` traced each package into ESLint or its supporting configuration. None was a direct dependency or in the production dependency tree after Flowbite removal.

| Package before fix | Severity | Development dependency path | Fix available |
|---|---|---|---|
| `@humanfs/node@0.16.7` | Moderate | `eslint` | Yes |
| `ajv@6.12.6` | Moderate | `eslint` / `@eslint/eslintrc` | Yes |
| `brace-expansion@1.1.12` | High | `eslint` → `minimatch` | Yes |
| `cross-spawn@7.0.6` | Critical | `eslint` | Yes |
| `flatted@3.3.3` | High | `eslint` → `flat-cache` → `file-entry-cache` | Yes |
| `js-yaml@4.1.0` | High | `eslint` → `@eslint/eslintrc` | Yes |
| `minimatch@3.1.2` | High | `eslint`, `@eslint/config-array`, `@eslint/eslintrc` | Yes |

The critical `cross-spawn` advisories concern Windows command/argument injection when spawning batch files; it was present only under development tooling. The report's exact advisory links include [cross-spawn GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [brace-expansion GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg), [flatted GHSA-rf6f-7fwh-wjgh](https://github.com/advisories/GHSA-rf6f-7fwh-wjgh), and [js-yaml GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh). npm marked each package `fixAvailable: true`.

## Remediation

The dry run showed semver-compatible updates, with no major direct dependency upgrade required. The non-forced command `npm audit fix --ignore-scripts` was applied; `--force` was not used. It updated eight transitive packages:

| Package | Before | After |
|---|---:|---:|
| `@humanfs/node` | 0.16.7 | 0.16.8 |
| `@humanfs/core` | 0.19.1 | 0.19.2 |
| `ajv` | 6.12.6 | 6.15.0 |
| `brace-expansion` | 1.1.12 | 1.1.22 |
| `cross-spawn` | 7.0.6 | 7.1.2 |
| `flatted` | 3.3.3 | 3.6.1 |
| `js-yaml` | 4.1.0 | 4.3.3 |
| `minimatch` | 3.1.2 | 3.1.5 |

The lockfile changed intentionally and was verified by fresh full and production-only audits. `npm prune --offline --ignore-scripts` was run after dependency cleanup. `npm ls --depth=0` still reports three extraneous optional/platform artifacts at the workspace root (`@emnapi/runtime`, `@img/sharp-wasm32`, and `tslib`); the lockfile also contains optional/bundled copies under Tailwind's WASM package. They are not direct dependencies and do not appear in the zero-vulnerability audit. Lint, typecheck and production build were rerun afterward.

## Current risk

At the time of this review, both full-tree and production-only npm audit reports contain zero advisories. Continue reviewing lockfile changes on future dependency updates; this is a point-in-time registry audit, not a guarantee against later advisories.

## Phase 3 dependency update — 2026-12-08

Adding Prisma CLI 7.10.1 introduced `effect@3.20.0` through `prisma` → `@prisma/config`; npm reported a high-severity ReDoS advisory affecting `effect` versions through 3.22.0. The advisory identifies `3.22.1` as the patched release ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)). Because Prisma pins 3.20.0 and npm's automatic fix proposed changing Prisma major versions, the project applied an explicit same-major `effect@3.22.1` override rather than upgrading Prisma to the Prisma 8 prerelease or downgrading to Prisma 6. Prisma schema validation, client generation, tests, and production build then passed.

Post-remediation `npm audit --json`: 0 vulnerabilities across the full dependency tree. `npm audit --omit=dev --json`: 0 vulnerabilities. No remaining advisories were reported at the time of this check.
