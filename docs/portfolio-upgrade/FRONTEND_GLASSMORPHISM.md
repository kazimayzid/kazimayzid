# Portfolio Glassmorphism Theme

## Theme architecture

The public homepage wraps its existing section sequence in `.portfolio-site`. The root document uses `data-theme="light"` by default and a `beforeInteractive` initialization script reads the saved `portfolio-theme` value before hydration. Only the valid `dark` value selects dark mode; invalid values and inaccessible storage resolve to light. The navbar's `ThemeToggle` updates the document attribute and attempts to persist the selection, with storage access guarded by `try/catch`. Theme variables and color-scheme are scoped to the portfolio wrapper so Admin retains its separate HUD styling.

## Font configuration

The root layout loads Outfit through `next/font/google` at weights 300, 400, 500, and 600 with `display: swap`. The public wrapper uses Outfit and the requested fallback stack `'Segoe UI', system-ui, sans-serif`; the existing `font-inter` and `font-poppins` utility names are mapped to this font for existing sections.

## Theme variables

The light and dark sets are declared under `html[data-theme="light"] .portfolio-site` and `html[data-theme="dark"] .portfolio-site`. Shared variables cover page background, text and muted text, line and surface colors, elevated/interactable/control/popup surfaces, shadows, hover, focus, accent, success, warning, and the reusable radius scale. Existing Tailwind semantic colors inherit from the wrapper's theme values. Light is the fallback. The accent gradient is selectively applied to existing section captions and the hero role line.

## Background glows

The homepage mounts exactly three decorative `.glass-glow` elements once, marked hidden from assistive technology and contained in a pointer-events-none layer. Their shared 14-second bob animation uses the specified delays and per-theme size, placement, blur, color, and opacity. The dark set uses 110px blur; the light set uses 90px. Reduced-motion preferences disable the continuous glow movement. The site clips horizontal overflow without adding a new section or layout frame.

## Reusable glass styles and component mapping

- `.glass-card`: project rows and existing service cards; 18px radius, theme-aware glass, border, inner highlight/shadow, backdrop filter, and restrained hover lift.
- `.glass-surface`, `.glass-surface-elevated`, `.glass-surface-interactive`, and `.glass-popup`: reusable surface variants for future public UI.
- `.glass-header`: desktop/mobile navigation and footer, with mode-specific blur and translucency.
- `.glass-control`: theme toggle, contact fields, skill labels, and social controls.
- `.glass-button`, `.glass-button-primary`, and `.glass-button-secondary`: existing contact actions, theme toggle behavior, and disabled resume action.
- `.glass-gradient-text`: existing accent labels; no new content or sections were added.

Existing About copy remains unboxed because it has no card surface in the current design. Project data, section order, routes, form markup/behavior, and Neon integration are unchanged. Project particles and AOS remain in place.

## Accessibility and responsive behavior

The theme control is a real button with mode-specific accessible names and a visible focus ring. The early script prevents the saved theme from flashing after page paint. Existing mobile navigation is retained, with a theme control available in the mobile header. Reduced motion uses the global reduced-motion rule and explicitly stops glow animation. The site uses fixed attachment on larger screens and scroll attachment on narrow screens; glows are non-interactive and clipped from horizontal scrolling.

## Known limitations

No browser or visual verification was performed, per the task instructions. Please manually review theme balance, glass contrast, navigation and form rendering at 375, 390, 768, 1024, 1280, and 1440px, including reduced-motion and browsers with limited backdrop-filter support. The existing contact section is presentational and its submission behavior was intentionally left untouched.
