# Technical debt and risks

Priorities reflect observed impact, not a claim of exploitability.

## HIGH

1. **Build is currently blocked in this environment.** Evidence: `npm run build` fails because installed Rollup native optional package is missing. Impact: production artifact cannot be verified here. A clean lockfile install on the target OS and reproducible CI build should be established. Files: `package.json`, `package-lock.json` (both already modified in worktree); no repair made.

## MEDIUM

2. **Contact and resume calls to action are inert.** `ContactMe.jsx:20-63`, `Banner.jsx:60-62`, `About.jsx:48-51`. Visitors cannot submit a message/download a resume as the UI suggests. Wire an actual destination/workflow and user feedback, or change presentation.
3. **Potential layout/interaction issues are unverified.** Fixed project section height and multiple `w-screen` sections may produce overflow/clipping; verify at viewport sizes and adjust after evidence. `Projects.jsx:49`; several section files.
4. **Animation lifecycle/accessibility.** Back-to-top scroll listener lacks cleanup (`BackToTop.jsx:8-17`); particle animation is continuous without reduced-motion support (`Particles.jsx:182-218`). Add cleanup and motion preference handling.

## LOW

5. **Semantic/accessibility gaps.** `ContactMe.jsx` uses `for` instead of `htmlFor`; menu SVG and scroll control spans are not keyboard buttons; project images use `alt="#"` and icon-only anchors lack accessible names.
6. **Document metadata/title inconsistency.** Root HTML says “Vite + React” (`index.html:7`); App sets title, then About overwrites it. `public/index.html` says “Document”. Consolidate metadata/title ownership.
7. **No test suite or CI.** Add targeted component/browser checks once behavior is connected; currently lint is the only successful quality check.
8. **Dependency hygiene unclear.** `flowbite`, `framer-motion`, `gsap` appear unused by direct source imports. Confirm before pruning. README is still the default Vite guide.
9. **Hard-coded content and duplicate link arrays.** Navbar/footer repeat social links; centralize only if the portfolio grows.

## CRITICAL

No critical vulnerability or data-loss path was identified in this static frontend review. This does not cover hosting headers, dependency advisories, or external linked applications.
