# Admin HUD Glassmorphism Upgrade

## Scope

Added a shared glassmorphism treatment to the existing JARVIS admin authentication screens and dashboard. This was a presentation-only update. Authentication, password recovery, route protection, Neon settings, dashboard data states, and public portfolio styling were left unchanged.

## Shared implementation

- Extended `HUDBackground` with one decorative ambient layer containing cyan, violet, and amber orbs. The orbs are shared by the auth pages and dashboard, ignore pointer input, and sit behind interactive content.
- Passed the existing auth phase to the background so the cyan accent and cyan orb follow the current denied and success state colors.
- Reused `hud-login-form`, `hud-panel`, `hud-sidebar`, `hud-topbar`, `hud-input`, and `hud-button` for glass panels, controls, and dashboard surfaces. The dashboard welcome panel now uses the same `hud-panel` class.
- Reused the existing `--hud-cyan`, `--hud-muted`, `--hud-panel`, and text colors. Added `--hud-amber` because the admin HUD had no amber token.
- Added shared glass shine and orb bob animations. Existing Arc Reactor, grid, focus, loading, and button sweep animations remain in place. Reduced-motion rules disable the new motion and the existing HUD motion covered by the stylesheet.
- Added a solid dark background fallback for browsers without `backdrop-filter` support.

No new components or dependencies were added. There are no existing dashboard modal or dropdown surfaces to style; current dashboard statistic cards, hero, identity panel, sidebar, and top navigation use the shared treatment.

## Visual verification

Inspected `/admin/login`, `/admin/forgot-password`, `/admin/reset-password`, and `/admin/dashboard` in a browser at 1440×900, 1280×800, 768×1024, and 375×812. The auth screens retain the centered JARVIS layout and share the same panel, input, and button styling. The dashboard keeps its existing sidebar and card grid; its mobile sidebar collapses behind the existing menu control. Screenshots showed no horizontal overflow at these widths. The browser console had no errors during the inspected routes.

Reduced-motion and auth-state colors were reviewed in the actual CSS and state wiring; OS reduced-motion emulation and live auth success/denied transitions were not triggered during this visual-only check.

## Checks

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 17 tests.
- `npm run build` — passed; the generated routes included the admin login, recovery, reset, and dashboard pages.

The final CSS-only button styling adjustment was followed by the same checks before completion.
