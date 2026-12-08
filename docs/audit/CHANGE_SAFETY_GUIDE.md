# BEFORE MODIFYING THIS PROJECT

## Coupling map

```mermaid
flowchart LR
  App --> Navbar
  App --> Sections[Banner / About / Skills / Projects / Services / Contact]
  App --> Footer
  App --> BackToTop
  App --> Theme[html.dark + localStorage]
  Navbar --> ScrollIDs[react-scroll section IDs]
  Sections --> Container
  Projects --> Particles[OGL canvas]
  Theme --> Tokens[src/index.css CSS variables]
```

## Safety notes

- Changing section names/IDs requires coordinated updates to `Navbar.jsx` targets and component IDs.
- Theme changes cross `App.jsx`, CSS variables in `index.css`, and components receiving `dark`. Preserve a single source of truth and test both themes.
- `Container` and global tokens affect many sections; check all responsive widths and dark mode after changes.
- Project layout has a fixed height and decorative canvas; check clipping, layering and scroll behavior when project content changes.
- There is no database today. If one is introduced, define ownership, schema/migrations, backups and data validation before deploying schema changes.
- Any future server-side contact processing must validate and rate-limit submissions on the server, protect secrets, and avoid trusting browser validation. No authorization checks exist today; do not expose future privileged routes without server-side checks.
- Regression checks for navigation/IDs, theme persistence, contact and resume actions, external links, mobile menu, scrolling, and particle cleanup are warranted after relevant changes.
- Current working tree includes pre-existing source and manifest modifications; inspect `git status` and diffs before editing or reverting.

Suggested dependency direction: `main.jsx` → `App.jsx` → page components → shared Container/assets. Theme is passed from App to components. Keep portfolio content separate from rendering if it grows; avoid coupling visual components to future service/data logic.
