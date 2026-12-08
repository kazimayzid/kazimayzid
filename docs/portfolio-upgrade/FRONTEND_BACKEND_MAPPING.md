# Frontend/backend mapping

This maps the actual Vite frontend and suggests an eventual seam for backend data. It does not prescribe rewriting existing components.

| Existing page/component | Existing implementation | Dynamic content required | Proposed backend connection |
|---|---|---|---|
| `App.jsx` / `/` | Static one-page composition and theme | Site metadata, section visibility/order, profile | Fetch published site/profile through server-side data layer in eventual Next app, or a versioned public API if Vite is retained |
| `Banner.jsx`, `About.jsx` | Hard-coded name, role, bio, image, resume button | Profile, tagline, biography, portrait, active CV URL | Profile/CV read model; render existing layout with props/data |
| `Scroll.jsx` skills | Static `logos` array | Skill name, category, icon, sort order, visibility | Public skills query; preserve marquee component |
| `Projects.jsx` | Four inline records with image/description/tags/external links | Project slug, body, images, categories/tags, featured/order, URLs | Published projects query; add detail route only if desired |
| `Services.jsx` | Four inline service records | Title, copy, image, order/visibility | Published services query |
| `ContactMe.jsx` | Inputs and button without form behavior | Server validation, message persistence, status feedback | Server Action or Route Handler; persist then asynchronously notify |
| `footer.jsx`, `Navbar.jsx` | Duplicated social URLs and footer contact text | Social links, email/WhatsApp, legal/SEO config | Site settings/profile read model; centralize duplicate source |
| Project detail/blog/experience/education | Not present | New content and routes | Add when CMS scope confirmed; use slug lookup and published-only reads |
| Admin | Not present | All CRUD/media/settings/message workflows | Separate protected route group/layout; server-authorized mutations |

If choosing Next.js, use App Router and migrate existing React components incrementally, preserving `src/assets` and visual behavior; no current SEO-friendly detail URLs are being changed because none exist. If keeping Vite, a separate API service would be required, but the brief forbids Express and requires Next.js backend, so this would not meet that constraint. Recommended direction is a controlled conversion of the existing UI into Next App Router while preserving it as the visual base—not generating a fresh starter or discarding components.

## New public routes proposed

- `/projects/[slug]` and `/blog/[slug]`: detail route with static/metadata generation where appropriate.
- `/blog`, `/experience`, `/education`, `/resume`: introduce only with approved content and navigation placement.
- Existing one-page anchors should remain available during transition; avoid changing section URLs without evidence/need.
