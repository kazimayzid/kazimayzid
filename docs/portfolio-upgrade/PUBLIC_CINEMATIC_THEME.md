# Public Portfolio Cinematic Theme

## Scope and architecture

The public homepage now uses a cinematic dark studio / ice-blue glass design, with a coordinated Light theme. Styles are scoped to `.portfolio-site` or CSS modules. The Admin Dashboard and Admin Login theme files were not changed. The App Router page remains server rendered where it loads published projects; only the interactive hero orb, navigation, and existing theme controls use client behavior.

The root theme initializer selects Dark as the first-visit default on `/`, while retaining the existing `portfolio-theme` localStorage value and theme toggle. Other routes keep their existing Light fallback. Both public themes share the same design tokens and layout.

## Theme tokens and replaced public styles

`src/index.css` now centralizes public colors and surface values for page/elevated backgrounds, text, accent, line, glass/card/control/popup surfaces, active and hover states, shadows, focus rings, radii, and hero surfaces. The Dark palette starts from the requested `#03060d`, `#eef3fb`, `#93a4bd`, and `#9fc0ee` reference values. The Light palette retains equivalent ice-blue accents and glass contrast.

The old homepage visual theme was replaced: prior violet-oriented page surfaces, project layout, cards, contact/footer presentation, and CSS glow assumptions no longer define the page. The shared `PublicHudBackground` component remains mounted once as requested; its CSS atmosphere is retuned to the new theme. The obsolete SVG Hero reactor component and its CSS were removed. The existing shared background infrastructure and its motion/accessibility behavior were retained. No dependency was added.

## Hero clearance and edge blending

The navbar wrapper now reserves the fixed bar's actual space in document flow with `--public-nav-reservation`, plus a 20px `--hero-nav-gap`. The underlying navbar remains fixed: its measured dimensions are 88px/10px for desktop, 74px/10px for the compact tablet bar, and 60px/8px for the mobile header. Reservation accounts for the portfolio wrapper's safe-area padding without counting it twice. The Hero min-height subtracts the reservation and gap so it fills the remaining first viewport; its content uses only a small responsive top spacing. This fixes the overlap cause: the fixed navbar itself does not occupy flow space.

The Hero's decorative background, fluted strips, and fold combine horizontal and vertical linear-gradient masks, matching the Skills marquee's `mask-image` side-fade technique and extending it to all four edges. Responsive horizontal fades are 18% desktop, 13% tablet, and 11% mobile; vertical fades are 14%, 12%, and 9%. The masks intersect so corners fade on both axes. The orb remains unmasked and interactive. No Hero border, outline, card shadow, or rounded frame remains.

The Hero has no border, outline, rounded card edge, or outer frame shadow. A single `::before` background layer uses theme-aware radial lighting and combined horizontal/vertical masks to dissolve on all four sides. The fold and fluted strips use matching masks. Hero foreground remains above the decorative layer; no mask or opacity is applied to its text or controls.

## Navigation and Hero

The public navbar keeps the existing Home, About, Skills, Projects, Services, Contact order and anchors, active-section tracking, mobile menu, and theme toggle. The desktop HUD command bar uses the new tokens and ice-blue lines/flares. Its brand still reads Kazi Mayzid, with the subtitle updated to “FULL STACK DEVELOPER.” Shared GitHub and LinkedIn data in `src/data/portfolio-links.js` feeds the Hero, navbar, and footer.

The Hero uses a responsive two-column composition on desktop, with existing copy, actions, and social links on the left and an animated code-editor/live-preview visual on the right. At 800px and below the visual stacks after the copy. The heading is “Building digital experiences that matter.” and the role is “Full Stack Developer”; the introduction, Contact Me destination, CTA destinations, and managed social links remain. The owner’s name stays in the navbar and page metadata. HeroVisual's editor, output preview, labels, syntax colors, borders, badges, and shadows derive from the active public theme tokens, so Dark mode reads as a dark workspace and Light mode as a light workspace. Theme changes transition over 250ms without resetting the typing or pointer animation. It uses the installed `motion/react` package and disables motion under reduced-motion preferences. The earlier particle portrait remains in About, not Hero. It draws from the current `--text` color in Dark mode and a blend of `--accent-strong` and `--text` in Light mode; a small Light-mode alpha increase and accent glow improve contrast. A MutationObserver rereads the existing CSS tokens on `html[data-theme]` changes and updates the canvas palette without rebuilding particle positions or restarting its frame loop. The Hero keeps its four-sided fog background and navbar clearance. About layout:

- Eight frosted strips sit behind the copy. They slide in on load, the blur gently breathes, and the wider strip emphasis sweeps across the row when idle, following pointer position while hovered. Reduced motion holds the strips at a centered static state.
- A low-opacity inline SVG fold supplies the upper-right detail.
- `TechnologyParticleOrb` is mounted once inside the Skills section, not the Hero. It renders a rotating particle shell, surrounding dust, and a morphing JavaScript/React particle mark sampled from the corresponding local skill-logo assets. Its accessible selectors derive from the existing shared skill data.
- On desktop, Skills pairs the featured orb with the existing marquee of all 14 skills. Below 900px, the orb stacks above the marquee; the list and touch-sized selectors remain available.
- The orb uses an ImageData canvas, springs for morph/hover/squeeze/throw, responsive density, and static reduced-motion rendering. It waits for the local logo assets and visibility observer before starting its single animation loop. Page visibility, intersection, resize, reduced motion, pointer listeners, and animation frames are cleaned up on unmount.
- Hero copy uses Motion.dev variants with staggered entrance. The existing motion preference renders the copy immediately and disables the typewriter under reduced motion.

## Sections and preserved functionality

- **About:** The existing Backend-managed label, heading, and published biography paragraphs remain server-rendered from the existing SiteSetting source. A two-column desktop layout places copy on the left and the existing animated particle portrait on the right; below 700px the content stacks first and the centered portrait follows. The existing biography glass panel remains, with no new image frame or database fields. The removed Resume action stays removed. No statistics or download behavior were invented.
- **Projects:** The page still calls `getPublishedProjects()` and passes its real, published Neon results to the component. Dynamic ordering, fields, project links, guarded image URLs, and private media integration remain in the existing data path. Cards and responsive layout were restyled only.
- **Skills:** All 14 existing technologies, logos, names, order, and marquee interaction remain sourced from one data module. The orb selectors use existing JavaScript and React entries and their local logo assets. No proficiency values were added.
- **Services:** All four existing service cards, copy, and icons remain; only their public presentation changed.
- **Contact:** The existing Name, Email, and Message controls and displayed real email/phone details remain. Audit found that the previous component had no form element, validation, submit handler, API action, or success/error states; the redesign does not claim or add a working submission flow.
- **Footer:** Existing copyright, phone, email, GitHub, and LinkedIn destinations remain.

The public container now uses responsive max-width/padding rather than fixed width. Project cards, skill tiles, service cards, inputs, buttons, navigation, and footer use the shared public glass tokens. Narrow layouts stack content and cards, preserve horizontal project media scrolling where needed, and reduce the Hero orb size. Focus styles, semantic navigation, selector labels/pressed state, and decorative `aria-hidden` treatment are present. Public rules are scoped to the portfolio root; Admin HUD styles remain separate.

## Files changed

- `src/app/layout.tsx`, `src/app/page.tsx`
- `src/index.css`
- `src/components/about/About.jsx`, `AboutPortrait.tsx`, `AboutPortrait.module.css`
- `src/components/banner/Banner.jsx`, `Banner.module.css`, `HeroVisual.tsx`, `HeroVisual.module.css`, `ParticlePortrait.tsx`, `ParticlePortrait.module.css`, `FlutedGlass.jsx`, `TechnologyParticleOrb.jsx`, `TechnologyParticleOrb.module.css`
- `src/components/background/PublicHudBackground.tsx` (retuned styles are in `src/index.css`)
- `src/components/contactMe/ContactMe.jsx`
- `src/components/container/Container.jsx`
- `src/components/footer/footer.jsx`
- `src/components/navbar/Navbar.jsx`
- `src/components/projects/Projects.jsx`
- `src/components/scroll/Scroll.jsx`
- `src/components/services/Services.jsx`
- `src/data/portfolio-links.js`, `src/data/portfolio-skills.js`
- `src/ui/Particles.jsx` and the obsolete Hero reactor component/styles were removed.

The existing `package.json` / lockfile changes that remove the old unused OGL rendering dependency predate this redesign work and were preserved. No package was added for this theme.

## Verification

Results for the public portfolio redesign and the Hero/Skills update:

- `npm run typecheck` — passed.
- `npm run lint` — passed after correcting two unused icon references in the new shared social-link rendering.
- `npm test` — passed, 29 tests (backend and existing Admin coverage).
- `npm run build` — passed with Next.js 16.5.1 and Prisma Client generation. The sandboxed attempt initially failed because its TypeScript `--showConfig` child process returned empty output; the build passed when rerun with child-process output permitted. No TypeScript workaround or weakened setting was used.
- Source audit confirmed the new Hero `h1`, retained owner identity in the navbar and metadata, and the Full Stack Developer label in the Hero and navbar. The About biography's existing MERN reference and all 14 existing Skills entries were preserved.
- Source audit confirmed `TechnologyParticleOrb` is rendered once, in Skills, with its JS/React selectors sourced from existing skill entries and logo assets. The animation waits for visibility, pauses when hidden or out of view, respects reduced motion, and cleans up its observers, listeners, and animation frame.
- The particle portrait is rendered once by the About-only client component. Its existing canvas sampling, pointer-driven particle repulsion, reduced-motion static frame, and cleanup remain; its animation loop now starts only while the canvas is in view and the document is visible. The About reveal runs once when it enters view, with reduced motion disabling the reveal transition. The existing implementation has pointer repulsion but no drag/release handler.
- Hero clearance, 20px navbar gap, and four-sided fog masks remain in the existing Hero styles. No browser or visual testing was performed, as requested.

## Manual review still needed

Please visually inspect Light and Dark modes at 375px, 390px, 768px, 1024px, 1280px, and 1440px; check Hero fold/strip contrast and orb quality, particle selector states, navbar/mobile menu, sections and cards, contact fields, scroll behavior, reduced motion, and actual public project images. The current Contact section is display-only because no submission behavior existed before this redesign.
