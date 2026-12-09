# Admin Mobile Radial Navigation

## Component architecture

`DashboardShell` mounts one `RadialNavigation` component for authenticated Admin dashboard pages. It renders its fixed layers into `document.body` with a React portal so the Admin background's overflow and stacking context cannot clip the wheel. A shared `adminNavigation` configuration supplies both the existing sidebar and the wheel. Only entries marked active are included in the wheel; disabled future modules remain unchanged in the desktop/tablet sidebar.

## Routes and responsive behavior

The three real destinations are:

- Overview — `/admin/dashboard` (`DASH`)
- Projects — `/admin/projects` (`PROJECT`)
- Media Library — `/admin/assets` (`ASSETS`)

At widths up to 700px the floating wheel replaces the legacy sidebar toggle/drawer. Above 700px the wheel portal returns no elements and existing tablet/desktop navigation behavior is retained. The prior drawer is automatically closed when resizing into the wheel breakpoint. The Admin main scroll area has additional bottom padding for the floating button and device safe area.

## Wheel, rotation, and snapping

The wheel is centered on the 60px floating trigger, remains anchored at the lower-right viewport edge, and opens within a clipped 230px area. The CSS disc and inline SVG rings use the existing `--hud-cyan` accent and HUD navy. Navigation entries orbit at 45-degree intervals with the 45ms stagger. Their links counter-rotate using the current wheel angle so icons and labels stay upright.

Pointer angle is calculated from the wheel element's actual bounding rectangle. Pointer tracking uses refs; movement below 8px remains a normal tap. After the threshold is crossed, pointer capture enables mouse/touch dragging, velocity adds bounded inertia, and the wheel snaps to a 45-degree step. A short capture-phase click guard prevents a drag from activating the link. Arrow keys rotate by one step, and focusing a link rotates it to the upper-left focus position. Current pathname matching highlights the selected route, including nested project routes.

## Accessibility and safe areas

The trigger and center hub have accessible names, expanded state, and a control relationship. Opening focuses the hub; closing with the hub, scrim, or Escape restores focus to the trigger. A focus cycle remains within the wheel, while the dashboard subtree becomes inert during the open state. A closed wheel is both hidden and inert. Safe-area insets are used for the trigger, clipped wheel, hint, and Admin content padding. Reduced motion disables the pulse and decorative ring rotations, removes stagger delay, and reduces transitions to near zero while retaining drag and keyboard operation.

## Verification and manual testing

The component intentionally uses only the installed Next.js, React, Lucide, and CSS stack. No browser or manual visual testing was performed. Verify at 700px and 701px, with touch and mouse, drag versus short tap, inert/focus return, route highlights, iPhone safe areas, and reduced motion. Existing Admin authentication and route authorization are unchanged.

Code-level verification completed: `npm run typecheck` passed, `npm run lint` passed, `npm test` passed (29 tests), `npm run build` passed, and `git diff --check` passed with CRLF-aware whitespace settings. The existing test suite does not exercise wheel pointer interaction or visual positioning; those still need manual browser testing.
