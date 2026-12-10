# Public Portfolio HUD Navbar

## Component architecture

The public `Navbar` now renders a fixed desktop HUD command bar above 700px and retains the existing compact mobile header, hamburger menu, social links, and theme toggle at 700px and below. The navbar is a client component because it owns menu state and a small scroll-spy. No new dependencies were added. All styles are scoped to the public portfolio command bar classes and existing portfolio theme variables; Admin components and HUD styles were not changed.

## Navigation destinations and icons

The links use the existing section IDs, in page order:

- Home — `#banner` — House
- About — `#about` — UserRound
- Skills — `#skills` — Sparkles
- Projects — `#projects` — BriefcaseBusiness
- Services — `#services` — Wrench
- Contact — `#contact` — Mail

Icons come from the installed `lucide-react` package. The mobile logo remains the existing home link. Its menu now presents the same six destinations and retains the existing GitHub and LinkedIn links.

## Tokens, themes, and visual behavior

The command bar reuses the portfolio's Outfit font, `--accent` / `--accent-strong`, `--mute`, `--text`, `--surface`, `--surface-popup`, `--glass-border`, `--radius-navigation`, and glass surface treatment. It inherits the current `data-theme` Light/Dark values; the existing `ThemeToggle` and localStorage behavior are unchanged. Accent edge lines, flares, dividers, underline, active glow, and focus rings all derive from the existing accent token.

The existing `MERN STACK DEVELOPER` hero role is used as the tagline. The right-side control is the existing theme toggle; Contact is already a navigation destination, so no duplicate CTA was added.

## Active section and anchor spacing

A passive scroll listener schedules at most one `requestAnimationFrame` update. It checks the six existing section tops against the requested 160px threshold, selects Contact at document end, and cleans up scroll, hash, history, and page-show listeners. Clicks set the active item immediately. `aria-current="location"` exposes the active section, and active styling includes icon, glow, and underline cues. Existing IDs receive scroll margins so fixed-bar anchor navigation leaves headings visible.

## Responsive behavior and accessibility

Above 900px the brand tagline and full command bar are visible. From 701–900px the tagline is hidden and brand/nav spacing is compacted while labels remain. At 700px and below, the desktop bar is hidden and the existing mobile hamburger behavior is retained. The fixed bars account for the safe-area top inset. Navigation is semantic (`nav`, `ul`, `li`), links preserve section anchors, icon controls have accessible names, and focus-visible outlines use the theme accent. Decorative lines, flares, dividers, and chevron are hidden from assistive technology. Reduced motion stops flare drift and shortens command bar transitions.

## Verification and manual review

Code-level verification passed: `npm run typecheck`, `npm run lint`, `npm test` (29 tests), and `npm run build`. The CRLF-aware diff whitespace check passed. No browser or visual testing was performed. Manually review the 701/700px breakpoint, all six anchors and scroll-spy behavior, Light and Dark contrast, mobile menu behavior, safe-area spacing, and reduced motion. The implementation adds no Admin routes, styles, or functionality.
