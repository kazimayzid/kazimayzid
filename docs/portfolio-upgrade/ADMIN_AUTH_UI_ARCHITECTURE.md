# Admin authentication UI

## Canonical design

The existing login in `src/components/auth/SignInForm.tsx` is the source of truth. Its shell uses `HUDBackground`, `HUDTelemetry`, and the large SVG `ArcReactor`; the stage is limited to 420px and presents the MAYZID.DEV wordmark, typewritten subtitle, framed cyan form, and secure-access footer. The page background is `#03080f`; form glass uses `rgba(8,28,44,.55)`, with cyan `#4fe3ff`, white/cyan text, and Orbitron and Rajdhani typography.

Inputs use dark fills, cyan Orbitron labels, Rajdhani text, and an underline that sweeps in over `.35s` on focus. The notched submit button has a cyan hover/focus fill and a `.7s` shine. The stage changes reactor speed and accent colors for scanning, denied, and success states. The subtitle types at 34ms per character, while the existing grid, reactor rings/core, telemetry, and status message keep their CSS keyframes. Small-screen telemetry is hidden below 700px. The existing reduced-motion media query disables those animations and transitions. No new animation library or dependency was added.

## Shared components and routes

`src/components/admin/auth/AdminAuthLayout.tsx` now owns the shared background, telemetry, reactor, brand, subtitle, footer, and auth phase context. `AuthInput`, `PasswordField`, `AuthButton`, `AuthStatus`, and `AuthPanelHeading` reuse the canonical input, reveal control, button, status, and heading styles.

- `/admin/login` keeps its Neon email sign-in, server session check, safe admin redirect, and status states. The page composition moved into `AdminAuthLayout`; the login form uses the shared controls.
- `/admin/forgot-password` uses the same shell and controls while retaining generic reset-request responses, duplicate-submit protection, and success-only email clearing.
- `/admin/reset-password` uses the same shell and controls for setup/reset, verification, and completion. The installed Neon Auth reset flow and verification endpoints remain in place.

The reset form enforces 8–128 characters and exact confirmation using the existing shared validation. Login does not enforce the new-password minimum. No public signup, Neon production operation, or reset-token persistence was introduced.

## Verification

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 17 tests passed, including reset validation, generic recovery errors, email preservation on failure, and duplicate-submit handling.
- `npm run build`: blocked before compilation because Next.js cannot parse the empty output from this installed TypeScript package's `bin/tsc` when Next launches it as a child process. The normal `tsc --noEmit` command passes. The build was attempted in temporary copies to preserve the workspace `.next` output and generated files.
- A live reset email and browser-side visual comparison were not exercised as part of this UI refactor.
