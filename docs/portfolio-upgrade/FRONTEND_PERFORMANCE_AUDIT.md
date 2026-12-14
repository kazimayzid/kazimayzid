# Portfolio Frontend Performance Audit

**Project:** `mayzid`  
**Audit type:** Read-only source review  
**Date:** 2026-12-14

## Executive summary

The public site has a useful server/client split: homepage and project data are fetched in server components, while interactive navigation, animation, canvas and project filtering live in client components. Several animation loops stop when offscreen or when reduced motion is requested, and event listeners/observers generally have cleanup paths.

The clearest optimization candidates are workload-heavy rather than confirmed user-visible regressions: the particle canvases process tens of thousands of points per frame, the hero strip effect updates flex sizing every animation frame, and the homepage waits for several database reads before returning its page tree. Client-side project filtering also receives the complete published-project collection. These patterns merit profiling on representative devices before changing visual behavior. **No LCP, INP, CLS, TTFB, bundle-size, frame-rate, Lighthouse, or field measurements were collected.** Severity below describes the potential impact if profiling confirms a bottleneck, not an observed metric failure.

## Confirmed performance issues and code-based risks

| Finding | Severity / confidence | Evidence and recommendation | Expected UX impact and risk |
|---|---|---|---|
| Two particle canvases perform substantial per-frame JavaScript and Canvas work. | **High potential / code confirmed; runtime impact unmeasured** | [`TechnologyParticleOrb.jsx`](../../src/components/banner/TechnologyParticleOrb.jsx#L84) allocates shell, dust, and logo particle arrays: 16,800 particles at its small-canvas setting and up to 30,800 at its normal setting. Its draw path loops through these points and writes a full `ImageData` buffer every frame ([lines 300–379](../../src/components/banner/TechnologyParticleOrb.jsx#L300)). [`ParticlePortrait.tsx`](../../src/components/banner/ParticlePortrait.tsx#L67) loops over 10,000 particles on narrow viewports or up to 24,000 otherwise and emits Canvas paths on each active frame. Profile CPU time, frame cadence, memory and long tasks on low-end mobile before tuning counts, cadence, or drawing strategy. | If these loops dominate main-thread or paint time, reducing measured work should improve scroll/input responsiveness and battery use. Changing density or drawing can alter the intended visual; compare output and quality after profiling. |
| The particle canvases are mounted in the initial homepage tree even though one is below the fold. | **Medium / confirmed** | `src/app/page.tsx` renders `<About />` and `<Scroll />` in its initial tree (lines 31–34). `AboutPortrait.tsx` mounts `ParticlePortrait`; `Scroll.jsx` mounts `TechnologyParticleOrb`. Both defer continuous drawing until intersection, but their client modules and initialization code are still part of the page's client dependency graph. Measure route JavaScript and startup cost; consider a client boundary/deferred load only if it improves real startup metrics without causing layout shift or a late visual pop-in. | Could reduce startup parse/evaluation work on mobile. Deferring visual modules may create delayed content or layout movement and needs a reserved-size strategy. |
| Fluted hero strips animate layout-affecting flex sizing each frame and animate backdrop filtering. | **Medium / code confirmed; cost unmeasured** | [`FlutedGlass.jsx`](../../src/components/banner/FlutedGlass.jsx#L44) calls `apply()` every animation frame, assigning each strip a new `flexGrow` value (lines 24–28); CSS transitions `flex-grow` ([`Banner.module.css`](../../src/components/banner/Banner.module.css#L257)) and breathes `backdrop-filter` between blur values ([lines 289–292](../../src/components/banner/Banner.module.css#L289)). This can require repeated layout/paint rather than only compositor transforms. Use a browser performance trace to identify layout, paint and compositing costs before changing the effect. | If costly, a measured compositor-oriented implementation could reduce rendering work. Reworking the effect risks changing its glass appearance and pointer response; reduced-motion mode already stops the loop. |
| Homepage response depends on database reads completing before the homepage tree is returned. | **Medium / confirmed dependency; latency impact unmeasured** | [`page.tsx`](../../src/app/page.tsx#L17) forces dynamic rendering and awaits `getPublicHeroSettings()` plus `getPublicAboutContent()` in `Promise.all` before JSX is returned (lines 19–23). The hero settings path performs setting/social-link reads and may read resume metadata ([`hero-settings.ts`](../../src/server/hero-settings.ts#L72)); About reads `site_settings` ([`about-content.ts`](../../src/server/about-content.ts#L28)). Projects have a separate Suspense boundary (homepage lines 34 and `ProjectsSection.tsx` lines 4–6). Measure production TTFB and server spans. If this is material, evaluate streaming/deferred boundaries or query consolidation while preserving content and error behavior. | Faster first response is possible if these reads dominate server latency. Moving work behind streaming can change when content appears and requires preserving SEO, fallback, and failure semantics. |
| Projects sends the complete published dataset to a client component, and the public query has no page-size cap. | **Medium, conditional on dataset size / confirmed** | [`project-data.ts`](../../src/server/project-data.ts#L33) calls `findMany` with published filtering/order but no `take`; it maps complete fields into `Project[]` (lines 35–74). `ProjectsSection.tsx` passes the result into client `Projects.tsx`; that component derives categories/tags and filters in the browser, though the homepage renders at most four cards (lines 112–121, 144–160). Measure serialized RSC payload and render time at the actual record count. If growth makes this significant, consider server-derived filter summaries or bounded/paginated listing while keeping published-only behavior and category navigation. | Less transfer and client work at scale. Pagination/server filtering can change filter interaction and route behavior; retain the featured item, category semantics and empty/error states. |
| React-fast-marquee is used in the skills section without an explicit reduced-motion prop or local motion gate. | **Low/Medium accessibility-performance review item / confirmed at call site** | [`Scroll.jsx`](../../src/components/scroll/Scroll.jsx#L21) supplies `pauseOnClick` and `gradient={false}` but no reduced-motion preference. Global `src/index.css` has a reduced-motion rule for CSS animations (lines 333–339), but the library's exact behavior under that rule was not independently tested. Verify the installed package behavior and user preference in browser tests before changing it; preserve a readable static skills list. | Users preferring reduced motion may otherwise see the marquee continue, depending on library CSS/runtime behavior. Verify rather than assuming the global CSS fully disables it. |
| Global AOS JavaScript and styles are loaded from the root layout, including routes that may not use AOS effects. | **Low / confirmed** | [`layout.tsx`](../../src/app/layout.tsx#L1) globally imports AOS CSS and renders `AOSInitializer`; [`AOSInitializer.jsx`](../../src/components/aos/AOSInitializer.jsx#L6) calls `AOS.init` on mount. Public sections use `data-aos`; root layout also wraps Admin routes. Inspect route bundle composition and CSS contribution before considering route scoping or removal. | Potentially lower client/CSS payload on routes that do not use AOS. Scoping it incorrectly could break section reveals; reduced-motion CSS already forces public AOS items visible. |
| External project images use a raw lazy `<img>` path instead of Next image optimization. | **Low/Medium / confirmed for external CMS images; impact unmeasured** | [`Projects.tsx`](../../src/components/projects/Projects.tsx#L16) uses `next/image` with `fill` and `sizes` for optimized Neon media, but external managed media is emitted as `<img loading="lazy">` (lines 20–27), without responsive `srcSet`/`sizes`. Measure actual external image dimensions, formats and transfer sizes. Consider responsive/transformed sources only if the provider supports them; retain domain flexibility and fallback behavior. | Smaller image transfers can improve image load and LCP when a project image is the LCP element. A proxy/optimizer adds provider, cache and reliability concerns. |

## Potential issues requiring runtime measurement

1. **Initial loading and client JavaScript:** `Banner.jsx`, `Navbar.jsx`, `Scroll.jsx`, the project UI and the canvas components are client modules. The Next.js server component structure remains intact around them, but the actual route chunks, hydration time and interaction delay are unknown. Inspect a production build analyzer and Chrome Performance trace; do not infer bundle size from source imports alone.
2. **Hero text animation render frequency:** `Banner.jsx` starts two `react-simple-typewriter` effects after mount, including a looping role label and a one-time long introduction. `HeroVisual.tsx` updates React state character-by-character every 22–52 ms (with longer pauses). Updates are localized to these client components, but their CPU/paint cost and perceived loading effect need profiling. Respect the existing reduced-motion static text path.
3. **Canvas pair checks:** `NetworkBackground.tsx` has a 110-particle cap and checks each unordered pair in its draw loop, at most 5,995 pairs per frame, plus Canvas operations. It pauses when offscreen or reduced motion is enabled and cleans up observers/listeners. This is bounded and intentionally decorative; measure before changing density or interaction.
4. **Glass and blur rendering:** Shared public surfaces use backdrop blur values up to 22px; hero strips animate blur, and cards use 16–18px. The number of visible filtered layers, overlap, device GPU, and paint cost determine the real effect. Use Chrome Rendering/Performance tools on representative devices; do not lower blur based on CSS values alone.
5. **AOS, Motion and marquee:** Motion, AOS and marquee work may contribute to initial JavaScript or ongoing rendering. Project motion uses `useReducedMotion`, `whileInView` and one-time viewport reveals; `HeroVisual` also uses `useReducedMotion`. Validate reduced-motion end-to-end, including the marquee package. No runtime re-render profiler data was collected.
6. **Fonts:** `src/app/layout.tsx` uses `next/font/google` Outfit with four weights and `display: "swap"`, which Next.js handles as a build-time font asset rather than a direct browser Google Fonts import. The Admin HUD stylesheet imports Google Fonts remotely (`src/app/admin/hud.css`); confirm that CSS is scoped to Admin routes and assess only Admin cold-load behavior separately. Font transfer size and fallback-induced CLS were not measured.
7. **Images and layout stability:** Project thumbnails reserve a 16:10 aspect ratio in CSS and use lazy loading for external images. Verify actual image transfer, decode time and CLS; the leading hero image/visual is CSS/canvas-rendered rather than a conventional image. The asset directory contains multi-megabyte legacy PNGs (for example `src/assets/petroil.png` is about 5.8 MB), but this audit found no matching imports in the inspected public route component search. Their effect on production chunks is unconfirmed and they should not be treated as shipped assets without bundle evidence.
8. **Navigation and loading:** Homepage projects stream behind a Suspense fallback with its own network canvas (`ProjectsLoading.tsx`); the real project section also mounts a network canvas. During fallback-to-content replacement these can briefly overlap. Measure whether the data request commonly lasts long enough for that overlap to matter. `src/app/projects/loading.tsx` exists for the listing route; no root `src/app/loading.tsx` was found in the inspected app tree.
9. **Navbar scroll work:** `Navbar.jsx` uses a passive scroll listener and `requestAnimationFrame`, scans the configured navigation sections and updates React state when it runs. It cleans up on route changes. Profile scroll traces for forced layout or redundant renders before altering this behavior.

## File-by-file findings

| File | Finding |
|---|---|
| `package.json` | Next.js 16.5.1, React 19.1.1, Motion 15, AOS, Lenis, `react-fast-marquee`, and `react-simple-typewriter` are installed. Scripts include build/typecheck/lint but no performance measurement script. `build` uses `next build --webpack`; `prebuild` runs Prisma generate. |
| `src/app/page.tsx` | Dynamic homepage awaits hero and About data before rendering; projects are isolated behind Suspense. Client-visible sections are composed at this root. |
| `src/app/layout.tsx` | Root Outfit font setup (`display: swap`), global AOS CSS, AOS initializer, and theme script. These apply across routes. |
| `src/server/hero-settings.ts` | Public hero settings, social links and conditional resume metadata are loaded server-side. |
| `src/server/about-content.ts` | Public About content is read via a SQL query and schema-parsed with a default fallback. |
| `src/components/banner/Banner.jsx` | Client boundary includes Motion, typewriter, social icon selection, FlutedGlass and HeroVisual. Reduced motion displays static copy. |
| `src/components/banner/FlutedGlass.jsx` | Infinite rAF loop mutates eight strips' flex growth; loop stops for reduced motion and cleans up listeners/frame. |
| `src/components/banner/Banner.module.css` | Strip flex sizing, backdrop blur breathing, hero animation CSS, and reduced-motion rules. |
| `src/components/banner/HeroVisual.tsx` | Character-by-character React updates, pointer-driven Motion values and badge loops; `useReducedMotion` disables the typing loop and floating animation. |
| `src/components/banner/ParticlePortrait.tsx` | Canvas particle count, per-frame point loops, reduced-motion static drawing, visibility/viewport pauses, observer and listener cleanup. |
| `src/components/about/AboutPortrait.tsx` | Client Motion reveal wraps the portrait; viewport-once behavior and reduced-motion branch. |
| `src/components/banner/TechnologyParticleOrb.jsx` | Canvas point generation/drawing, pixel buffer, device-based particle counts, visibility and reduced-motion handling, lifecycle cleanup. |
| `src/components/scroll/Scroll.jsx` | Client skills section renders the particle orb and animated `react-fast-marquee`; no explicit reduced-motion prop at this call site. |
| `src/components/aos/AOSInitializer.jsx` | Root client effect initializes AOS with 1.2-second animation duration. |
| `src/components/projects/ProjectsSection.tsx` | Server component loads the published project result for homepage Suspense. |
| `src/server/project-data.ts` | Public query filters published status, orders rows, selects UI fields, and currently has no pagination limit. |
| `src/components/projects/Projects.tsx` | Client filter/card rendering, Motion transitions, thumbnails, and tech marquee; homepage limits displayed cards to four after receiving all data. |
| `src/components/projects/ProjectsLoading.tsx` | Suspense skeleton and a NetworkBackground canvas. |
| `src/components/projects/NetworkBackground.tsx` | Bounded Canvas particle network; nested pair comparisons; offscreen/reduced-motion pause and cleanup. |
| `src/components/projects/Projects.module.css` | Card blur, aspect ratios, animation keyframes, responsive grid and reduced-motion CSS. |
| `src/app/projects/page.tsx` and `src/app/projects/loading.tsx` | Listing route fetches the project result server-side and provides a route loading boundary. |
| `src/components/navbar/Navbar.jsx` | Client navigation, passive scroll listener, rAF section scan, active state and listener cleanup. |
| `src/components/scroll/PublicLenisRoot.tsx` | Lenis manual RAF integration through Motion frame scheduler; cleanup on unmount and `respectReducedMotion: true`. |
| `src/components/scroll/PublicScrollProgress.tsx` | Scroll progress is Motion value/transform driven, without React state updates on each scroll tick. |
| `src/components/background/PublicHudBackground.tsx`, `src/index.css` | Fixed background glows and global glass/blur surfaces; global reduced-motion rule disables public CSS animation/transition and makes AOS content visible. |
| `src/app/admin/layout.tsx`, `src/app/admin/hud.css` | Admin HUD stylesheet includes remote Google Fonts import; Admin-only cold-load should be measured separately. |

## Recommended optimizations, UX impact, risks, and order

1. **Establish a production baseline first.** Profile a cold and warm load at a representative desktop and mid/low-end mobile viewport. Capture LCP, INP, CLS, TTFB, long tasks, JS transfer/evaluation, Canvas frame time, layout/paint and image transfer. Record browser/device/network conditions and repeatability. This identifies whether canvas or server data actually dominates.
2. **Correlate homepage TTFB with its server reads.** Add temporary measurement/instrumentation in a development branch or use existing hosting traces (not production changes during this audit). If hero/About reads dominate, prototype streaming/consolidation in a non-production environment and compare TTFB plus content stability. Risk: altered streaming/error presentation.
3. **Profile canvas workloads before tuning.** Sample `TechnologyParticleOrb` and `ParticlePortrait` separately and together, on-screen and while scrolled away. If they cause long tasks/frame drops, experiment with measured particle budgets, adaptive cadence or drawing strategies in a branch. Keep image quality, pointer response, visibility pause, cleanup and reduced-motion static render. Risk: appearance or responsiveness may change.
4. **Measure FlutedGlass layout/paint.** Verify layout events per frame and backdrop-filter paint cost. If costly, try a transform/opacity-based equivalent or reduce updates only as an opt-in experiment, then compare visual quality. Risk: strip geometry/pointer-follow timing changes.
5. **Track project payload growth.** Measure serialized RSC payload and client filter work with current production data and a representative larger fixture. If growth is material, evaluate server-side category summaries, pagination, or route-level query boundaries. Preserve the current publication filter, URL category behavior and all public projects on the listing route. Risk: pagination and tab state semantics.
6. **Verify image behavior and font layout.** Record which element is LCP, image bytes, decoded dimensions and CLS. Where a controllable source supports variants, serve appropriate responsive sizes and preserve intrinsic aspect ratio. Measure generated Outfit font payload/fallback behavior; keep readable fallback and `font-display: swap`. Risk: image hosting/cache changes or font appearance shifts.
7. **Verify reduced-motion behavior across third-party motion.** With OS reduced motion enabled, confirm marquee stops, canvas work settles statically, AOS reveals remain visible, and Motion/Lenis remain usable. Only then adjust library integration if required. Risk: animation may remain active or content may become hidden if overrides are misapplied.
8. **Inspect route bundles and AOS scope.** Use a production bundle analyzer or Next build output after the existing production build issue is resolved. Identify AOS/Motion/library contribution by route. Scope libraries only if bundle evidence demonstrates avoidable transfer/evaluation and regression coverage is available.

No animation is recommended for removal based on this audit; there are no measured results supporting that decision.

## Verification strategy and metric definitions

- **LCP:** measure with Lighthouse/Chrome Performance on a production build and field `PerformanceObserver`/Web Vitals data. Confirm the actual LCP element before prioritizing an image or font change.
- **INP:** collect field Web Vitals where available; reproduce slow interactions in Chrome Performance (project filter, mobile menu, theme toggle) and inspect event processing, React work and long tasks. Lab interaction latency is diagnostic, not an INP field score.
- **CLS:** use Lighthouse and field Web Vitals; inspect layout shifts around fonts, project thumbnails, canvas sizes and streamed content. Verify reserved dimensions at mobile/tablet/desktop sizes.
- **TTFB:** use the production document request and server timing/traces. Separate hosting/network latency from database read time; compare cold/warm requests without exposing credentials.
- **JavaScript bundle size:** inspect production route/chunk output or a bundle analyzer. Compare compressed transfer size and parse/evaluation time per route. Source-level import counts are not a substitute.
- **Animation/rendering:** record Chrome Performance traces and FPS/frame-duration/long-task data while canvases are visible, during scrolling, and during filter/navigation interaction. Test reduced-motion and a low-power device.
- **Build caveat:** this audit did not run the build or bundle analysis. The repository has a previously reported Next.js TypeScript `--showConfig` build failure; resolve/diagnose that separately before treating build output or bundle stats as available.
- **Regression checks after any future implementation:** typecheck, lint, focused tests, production build, keyboard navigation, responsive layout, Light/Dark modes, reduced-motion, and manual visual review. This audit itself did not run tests or browser checks.

## Exact files inspected

Direct source/config inspection:

- `package.json`
- `next.config.ts`
- `tsconfig.json`
- `src/app/page.tsx`
- `src/app/layout.tsx`
- `src/app/projects/page.tsx`
- `src/app/projects/loading.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/hud.css`
- `src/server/hero-settings.ts`
- `src/server/about-content.ts`
- `src/server/project-data.ts`
- `src/components/aos/AOSInitializer.jsx`
- `src/components/about/About.jsx`
- `src/components/about/AboutPortrait.tsx`
- `src/components/banner/Banner.jsx`
- `src/components/banner/Banner.module.css`
- `src/components/banner/FlutedGlass.jsx`
- `src/components/banner/HeroVisual.tsx`
- `src/components/banner/HeroVisual.module.css`
- `src/components/banner/ParticlePortrait.tsx`
- `src/components/banner/TechnologyParticleOrb.jsx`
- `src/components/scroll/Scroll.jsx`
- `src/components/scroll/PublicLenisRoot.tsx`
- `src/components/scroll/PublicScrollProgress.tsx`
- `src/components/projects/ProjectsSection.tsx`
- `src/components/projects/Projects.tsx`
- `src/components/projects/ProjectsLoading.tsx`
- `src/components/projects/Projects.module.css`
- `src/components/projects/NetworkBackground.tsx`
- `src/components/navbar/Navbar.jsx`
- `src/components/background/PublicHudBackground.tsx`
- `src/index.css`

Also searched `src/app` and `src/components` for client boundaries, animation APIs, observers/listeners, image usage, script/font references and CSS blur/reduced-motion rules; searched public/source asset sizes. Asset sizes are filesystem metadata, not evidence that those assets ship in a route bundle. `package-lock.json`, installed third-party implementation internals, generated production chunks, deployment/runtime traces, browser behavior, and field analytics were not inspected. No code, dependencies, environment, database, or deployment configuration was changed.
