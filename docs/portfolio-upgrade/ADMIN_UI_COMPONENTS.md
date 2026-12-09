# Reusable Admin UI Components

## Scope

The Admin UI uses shared Base UI primitives styled for the JARVIS HUD and glass panel system. Motion is used for dialog transitions. The component layer is project-agnostic so future admin modules can reuse the same behavior without adding local menus or overlays.

## Packages

- `@base-ui/react` provides accessible Dialog, Select, and Menu primitives with focus behavior, keyboard navigation, popup positioning, and portal management.
- `motion` provides dialog enter/exit animation and respects the user’s reduced-motion preference through `MotionConfig reducedMotion="user"`.

Both were absent before this phase and are direct dependencies because this UI enhancement requires them.

## Shared components

### `AdminDialog`

Location: `src/components/admin/ui/AdminDialog.tsx`.

Controlled API: `open`, `title`, optional `description`, `onOpenChange`, `children`, optional width class and close label. It renders a Base UI modal dialog with a focus-managed popup, labeled title/description, visible close button, portal, blurred glass backdrop, and responsive scrollable body. Motion fades the backdrop and fades/scales/slides the panel. Reduced-motion preference disables transforms.

### `ConfirmationDialog`

Location: `src/components/admin/ui/ConfirmationDialog.tsx`.

Adds an async confirmation action, pending state, user-safe error feedback, success feedback, cancel action, and explicit completion action. Callers provide the displayed title and description, confirmation label, success text, and async operation. Project deletion includes the project name and states that image files remain in storage.

### `AdminSelect`

Location: `src/components/admin/ui/AdminSelect.tsx`.

Accepts a visible label, option list, optional form name, controlled or default value, change callback, disabled/required state, and placeholder. It uses Base UI Select’s native form value support and keyboard/typeahead behavior, then renders a styled portaled popup with selected and highlighted states. Open/close transitions use Base UI lifecycle attributes and CSS; reduced-motion disables those transitions.

### `DropdownMenu`

Location: `src/components/admin/ui/DropdownMenu.tsx`.

Accepts a trigger label, optional icon-only trigger, disabled state, and typed menu items with links, callbacks, icons, separators, and destructive styling. It uses Base UI Menu for keyboard navigation and popup positioning. The shared CSS supplies HUD hover, focus, disabled, and transition styles.

## Project module integration

- Create and edit routes remain `/admin/projects/new` and `/admin/projects/[id]/edit`; each now presents the existing form in `ProjectEditorDialog` over the project list. Closing by Escape, outside press, or close button returns to `/admin/projects`.
- The project filter and publication-status fields use `AdminSelect`; their values continue to submit through the existing GET form and existing project API contract.
- Project row actions are grouped in `DropdownMenu` while retaining edit, publish/unpublish, reorder, preview, and delete operations.
- Delete confirmation uses `ConfirmationDialog`; the existing delete API, optimistic concurrency token, and media preservation behavior are unchanged.
- `ProjectForm` reports pending, success, and error states without changing its payload or validation.

No other CMS module was implemented. No schema, migration, auth, API contract, or public portfolio behavior was changed for this UI phase.

## Accessibility and motion

Base UI manages modal semantics, focus trapping/restoration, Escape handling, outside press, menu arrow-key behavior, and Select keyboard/typeahead behavior. Select labels are visible. The confirmation identifies the project and presents distinct cancel/confirm actions. Async errors use `role="alert"`; success and pending messages use polite live regions. Motion uses `motion/react` with short fade and transform transitions; CSS popup transitions are removed under `prefers-reduced-motion`.

## Mobile layout, theme tokens, and scrolling

- The Projects table retains every column and uses a 1120px minimum width inside a horizontally scrollable, keyboard-focusable region. A screen-reader label tells users that horizontal scrolling exposes the remaining columns. The Base UI action menu is portaled outside the table scroller, so its popup is not clipped by the table's overflow.
- Shared `--hud-border-*`, `--hud-radius-*`, and `--hud-border-width` tokens define panel/control/divider hierarchy. Existing status colors remain intentionally distinct.
- The dialog and popup portal mount under `body`, outside `.hud-root`. HUD variables defined only on `.hud-root` therefore did not inherit into these portals; `var(--hud-text)` was invalid there and text could fall back to the browser's default black. The shared portal surface now declares the HUD variables, dark color scheme, text color, and font directly. Input, placeholder, and disabled colors are explicitly set as well.
- `.hud-scrollbar` provides native Firefox and Chromium scrollbar styling, including visible track, rounded thumb, and hover feedback. It is used on the dashboard's main scroll region, project table, dialog content, Select popup, and action menu. Native scrolling is retained, and reduced-motion disables smooth table scrolling.

Motion dependency audit: `motion` was already installed from the reusable UI work; `framer-motion` is not a separate direct dependency. Dialogs continue importing `motion/react`; no second animation package was added.

## Shared Admin background and dialog backdrop

`src/app/admin/layout.tsx` owns one `AdminVisualShell` for the Admin route segment. It keeps the existing `HUDBackground` layers (animated 44px grid drift, radial cyan glow, 9-second sweep, and three animated orbs) mounted across Login, Forgot Password, Reset Password, Dashboard, Projects, Media Library, and future Admin routes. Dashboard and auth page shells now render foreground content only. The auth phase is sent to the shared background through context so its idle/scanning/denied/success color behavior remains available without mounting another set of animated layers. Reduced-motion rules disable the same existing effects.

Dialog backdrop tokens now live on `:root`, so they also resolve inside Base UI portals. The overlay changed from `rgba(1,8,15,.78)` with `blur(7px)` to 42% black opacity and `blur(2px)`. The glass panel also previously inherited `blur(20px)` from `.hud-panel` and used a 96%-opaque surface; it now uses the shared 2px dialog blur and `--hud-dialog-surface: rgba(5,18,30,.78)`. Background base, overlay, glow, and grid colors are tokenized too. Select and action menu popups retain their own styling without adding a backdrop blur.

## Transparent Admin glass system

The New Project button remains the reference treatment: a light translucent gradient, subtle border, inset highlight, and small control blur. Shared `:root` tokens now define surface, elevated, interactive, control, and popup opacity; border colors and thickness; radius scale; glass/control blur; text colors; hover/active states; and surface, control, popup, and elevated shadows. Reusable classes include `.hud-panel`, `.hud-panel-elevated`, `.hud-panel-interactive`, `.hud-input`, `.hud-surface-popup`, and primary/secondary/ghost/destructive button variants.

The sidebar and top bar use the elevated translucent surface; dashboard cards use elevated interactive panels; filters, project forms, tables, Media Library, and galleries use the base glass panel; select and action menus use the popup surface. Buttons, inputs, textareas, file selectors, table rows, nav states, and popup selections use shared control/interaction tokens. The fallback for browsers without backdrop-filter remains translucent.

No unexplained opaque module cards or navigation surfaces remain in the audited Admin routes. Dialogs keep a somewhat denser 78% surface and popups use an 84% surface for text and option readability; both still allow the animated background to show through. The root background and small status badges remain intentionally distinct.

## Verification

- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: passed, 29 tests (including static UI regression tests for shared primitives, mobile table access, portal theme, scrollbars, global background/backdrop tokens, and glass variant reuse).
- `npm run build`: passed in an isolated copy of the workspace; Prisma Client generated, Next.js compiled, TypeScript completed, static pages generated, and route optimization finalized.
- Admin source audit: no native `<select>`/`<option>` elements or raw menu-role implementations remain under `src/app/admin` and `src/components/admin`.

No browser was opened and no visual website test was performed; manual interaction, focus, popup positioning, and responsive appearance remain for the owner to verify.
