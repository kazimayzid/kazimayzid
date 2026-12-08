# Frontend component inventory

This file records the pre-migration inventory. The current migration status for each route and component is in [frontend migration completion](FRONTEND_MIGRATION_COMPLETION.md).

## Route and page inventory

| URL/anchor | Purpose/current content | Existing interactions/assets | Status |
|---|---|---|---|
| `/` (`#banner`) | Intro/name, MERN title, biography snippet | Typewriter (static under reduced motion), light background, portrait; Contact CTA goes to contact anchor | Migrated; see completion record |
| `/#about` | Bio and developer claims | Download Resume unavailable; no resume asset/URL | Migrated; resume control explicitly disabled |
| `/#skills` | Static tech logo strip | `react-fast-marquee`, hard-coded list | Migrated; marquee retained |
| `/#projects` | Four portfolio project cards | static images, tags and external GitHub/live links; OGL particle background | Migrated; see completion record |
| `/#services` | Four service descriptions | static cards with AOS effects | Migrated |
| `/#contact` | Name/email/message fields | no `<form>` or submit behavior; footer contact text | Migrated; submission remains out of scope |
| `/admin/*`, `/projects/[slug]`, `/blog/*`, experience/education/CV pages | No corresponding route | Would require new route/layout work in whichever framework is selected | NOT IMPLEMENTED |

The original Vite state was not browser-tested during its audit. Phase 2 responsive/interactions are verified and recorded in `FRONTEND_MIGRATION_COMPLETION.md`.

## Reusable components and files

- `src/App.jsx`: composition root; AOS setup and global theme state. Avoid replacing; preserve section ordering and existing effects when adding data access.
- `src/components/container/Container.jsx`: shared width wrapper used by sections.
- `src/components/navbar/Navbar.jsx`: separate desktop/mobile nav; currently links to section IDs and social profiles.
- `Banner.jsx`, `About.jsx`, `Scroll.jsx`, `Projects.jsx`, `Services.jsx`, `ContactMe.jsx`, `footer.jsx`, `BackToTop.jsx`: existing page sections and controls.
- `src/ui/Particles.jsx`: OGL/WebGL rendering lifecycle.
- `src/index.css`: theme tokens, fonts, Tailwind, gradients.
- `src/assets/`: portfolio imagery and skill logos. Project preview images: `chattingApp.png`, `innovate.png`, `petroil.png`, `finsweet.png`; profile: `mayzidpic.jpg`.

## Current hard-coded content

1. Identity/name, banner role and biography: `Banner.jsx`; bio copy and resume button: `About.jsx`.
2. Skill names/assets: `Scroll.jsx` (`logos` array).
3. Four project title/description/repository/live URL/image/tag sets: `Projects.jsx`. One description is populated; three are blank.
4. Four service headings/copy/images and animation metadata: `Services.jsx`.
5. Social profile URLs repeated in navbar and footer; phone/email printed in footer: `Navbar.jsx`, `footer.jsx`.
6. Original theme preference: `App.jsx`, `index.css`; public dark mode is now intentionally removed per confirmed light-only direction.

## Design evidence to preserve during data wiring

Palette and typography are CSS variables/Tailwind tokens in `src/index.css`; Inter and Poppins are loaded from Google Fonts. Repeated cards use rounded corners, borders, hover effects and responsive stacking. Navbar is fixed; content wrappers use `Container`; sections use `data-aos` animation attributes. Public UI now uses the confirmed light-only theme; reduced-motion handling is applied to AOS, typewriter, CSS transitions and particle animation.
