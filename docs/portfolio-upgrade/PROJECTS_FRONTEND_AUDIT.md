# Public Projects Frontend Audit

## Scope and method

This is a source-code-only audit of the public Projects section and its existing Neon-backed data and image paths. No browser or visual testing was performed. No application source, API, database, or Admin behavior was changed for this audit.

## 1. Existing component architecture — confirmed

- `src/app/page.tsx` is the App Router server page. It sets `dynamic = "force-dynamic"`, loads project data alongside Hero and About data with `Promise.all`, and passes the returned project list to `src/components/projects/Projects.jsx`.
- `Projects.jsx` renders the section heading, an empty message, and one `<article>` for each project. There is no separate public ProjectCard component, project detail route, modal, carousel, gallery interaction, client-side project filter, or pagination.
- Each card contains a cover image or title placeholder, project title, one description, external actions, and technology tags. Project `slug` is used as the React key; it does not link to a public detail page.
- The section uses the shared `Container`, `portfolio-section`, `glass-card`, `glass-control`, and theme-token styling. AOS attributes animate the section and alternate card entrance directions.

## 2. Neon project data flow — confirmed

1. The server page calls `getPublishedProjects()` from `src/server/project-data.ts`.
2. That server-only function queries Prisma through `getDb()` and filters `Project.status` to `PUBLISHED`.
3. Results are ordered by `featured` descending, `sortOrder` ascending, `publishedAt` descending, then `id` ascending.
4. The public projection includes `id`, `title`, `slug`, `shortDescription`, `fullDescription`, `liveUrl`, `repositoryUrl`, `tags`, `featured`, `sortOrder`, and cover media identifiers/provider/secure URL. It maps the cover relation to `imageUrl`. Cover `altText` is not selected in this public query.
5. `Projects.jsx` displays `shortDescription` or, when absent, the entire `fullDescription`. It does not display `featured` or `sortOrder` directly; those fields affect ordering only.

This is live database data, not a hardcoded project list. Query failure is caught server-side, logged with a generic message, and returned as an empty list. The public page then displays the same message used when no published project exists, so visitors cannot distinguish a database failure from a genuinely empty portfolio.

## 3. Existing project card and interaction — confirmed

- The card hierarchy is `<article>` → image → copy → `<h3>` title → optional description → actions → tags. The Projects heading is an `<h2>` under the shared section heading.
- Descriptions prefer `shortDescription`, then fall back to `fullDescription`. There is no excerpting, line clamp, or detail link; a full description can therefore make one card much taller than its neighbor.
- Tags use a wrapping flex row. The schema allows up to 30 tags per project, each up to 40 characters.
- A live URL is represented by a link icon. A repository URL is represented by a GitHub icon. Both open a new tab with `rel="noopener noreferrer"` and have project-specific accessible labels. Cards without one or both links simply omit the corresponding action.
- There is no project-level loading UI because data is supplied by the server page. There is an empty state, but no distinct query error state.

## 4. Image delivery and fallback — confirmed

- The public query chooses the cover media only; gallery images are not included in the public card projection or displayed in this section.
- For Neon media, `mediaUrl()` returns `/api/projects/media/{mediaId}`. `src/app/api/projects/media/[id]/route.ts` is a Node, force-dynamic route that calls `getPublicProjectImage()`.
- The server verifies that the media exists, is a Neon `IMAGE`, and is linked as a cover or gallery image to at least one published project. It permits JPEG, PNG, and WebP MIME types, retrieves the object from Neon Object Storage using the server storage client, and returns it with `nosniff` and `Cache-Control: no-store, max-age=0` headers. Errors return generic 404 or 502 responses.
- Non-Neon cover media uses its stored external URL after `safeExternalImageUrl()` permits only HTTP or HTTPS. The project schema also accepts HTTP and HTTPS demo/repository URLs.
- The public card uses a native `<img>` with `loading="lazy"` and generated alt text (`{title} project preview`). The wrapper sets an aspect ratio and the image uses `object-fit: cover`. When `imageUrl` is absent, a title placeholder appears. There is no image `onError` fallback for a URL that exists but fails to load.
- Although cover media has an `altText` field, `getPublishedProjects()` does not select it, so Admin-authored cover alt text is not used by this card.

## 5. Visual audit — confirmed findings

### Strengths

- The section uses the shared centered kicker/title hierarchy and theme-aware text, muted text, border, glass-card, tag, and surface tokens.
- The base grid uses two equal columns with an 18px gap. Cards have a consistent cover ratio, rounded border, theme-aware surface, and aligned top-level image/copy structure.
- The cover wrapper establishes its aspect ratio before the image loads, reducing layout shift despite the `<img>` lacking explicit width and height attributes.
- Descriptions, badges, and actions are separated into distinct groups. Tags and action buttons can wrap instead of requiring a horizontal scroller.
- Dark and Light themes both define surface, text, muted text, accent, border, and shadow tokens used by the cards.

### Weaknesses and risks

- `fullDescription` is used as an unrestricted card fallback, so content length can dominate the card layout and make the grid visually uneven.
- The two icon-only action links expose good screen-reader labels, but their visible icons do not state “Live demo” or “Source”; their purpose may be less obvious to sighted visitors.
- Image `object-fit: cover` can crop project screenshots. The card has no focal-point setting or per-image object position.
- A broken remote or storage image has no `onError` fallback. The placeholder only covers a missing/invalid `imageUrl` before the image request.
- The fallback title is put in `aria-label` on a generic `<div>` without an explicit role; that label is not a reliable replacement for image semantics.
- Tags and titles have no explicit `overflow-wrap:anywhere`. The schema permits long unbroken values, which can overflow their card on narrow screens.
- Shared `.glass-card` applies an 18px backdrop blur to every card. Its hover shadow also adds a fixed black shadow in both themes, which may read too heavy against the Light palette.
- The project title, description, buttons, and tags are not constrained to equal-height card regions. Variable text length creates uneven action positions.
- Gallery items are managed in the data model but are not surfaced by the public card; there is no public detail page for gallery content.

## 6. Responsive source audit

The following is inferred from CSS breakpoints only; these are not browser measurements.

| Viewport | Source-defined layout | Audit notes |
| --- | --- | --- |
| 375px | One column (`max-width: 900px`); image ratio 16:9 (`max-width: 760px`); section padding 10px and portfolio horizontal padding 7px (`max-width: 700px`). | Tags wrap and 39px icon links wrap. Long unbroken titles/tags can overflow. Many tags or full-description fallback can create a very tall card. |
| 390px | Same as 375px. | Same behavior and risks. No horizontal gallery or grid scrolling is defined. |
| 768px | One column; image remains 16:10 because it is above 760px. | Cards span the available section width. The `grid-template-columns` declaration under the 760px rule has no effect on a card whose display is `flex`; cards are already vertically stacked. |
| 1024px | Two equal grid columns; image ratio 16:10. | Each card gets roughly half the inner section width. Long descriptions and unbroken content can cause uneven height or overflow. |
| 1280px | Two equal columns; section is capped at 1270px with nested `Container` padding. | Content remains bounded; image and card sizes follow the same two-column rule. |
| 1440px | Two equal columns inside the 1270px Projects section cap. | Extra viewport width remains outside the centered section; no additional columns are introduced. |

The grid changes to one column at 900px, then the cover ratio changes at 760px. Thus tablet widths around 768px use one wide card per row but retain the desktop image ratio. There is no horizontal scrolling region. Cards use a flex column at all widths. Touch action targets are 39px square; consider making them at least 44px if comfortable mobile tapping is a redesign goal.

## 7. Accessibility and performance — source findings

- **Keyboard/focus:** External actions are anchors and are keyboard reachable. The global public CSS gives anchors and buttons a visible `:focus-visible` outline. Cards themselves are not interactive or keyboard-focusable, which matches the current absence of a detail interaction.
- **Names and headings:** The section has a visible `<h2>` and each project a `<h3>`. Action links have descriptive `aria-label`s. Image alt is title-based, not Admin-authored. The no-image placeholder's generic `<div aria-label>` is a semantics concern.
- **Reduced motion:** AOS runs on the section and cards. Global `prefers-reduced-motion` rules force public `[data-aos]` elements visible and remove their transforms; public transitions are shortened. Image hover scale is also reduced by the global transition-duration override.
- **Image loading:** All project `<img>` elements use lazy loading, which is appropriate for this section below the Hero. There is no responsive `srcset`/`sizes`, image optimizer component, explicit fetch/decode hint, or transformed thumbnail path.
- **Object Storage cost/latency:** The public route loads the full object into a byte array and responds `no-store`. No resize/thumbnail or cacheable public derivative is visible in this route. Repeated visits can repeatedly retrieve the same image from storage.
- **Animation/rendering:** AOS animates the section and alternates card entrance direction. The shared glass-card hover transition animates card transform/shadow, and image hover scales over 500ms. The shared 18px backdrop blur and layered card shadows are the main likely paint/compositing costs in this section.
- **Contrast:** Card text and tag colors use the existing Dark/Light theme variables. Exact contrast ratios and visual legibility cannot be confirmed without rendered screenshots; source inspection alone does not prove WCAG contrast.

## 8. Existing publication behavior to preserve — confirmed

- Only projects with status `PUBLISHED` reach the public query.
- Admin status changes revalidate `/` and `/admin/projects`. Project create/update/delete routes also revalidate the homepage, with edit/dashboard paths revalidated where relevant.
- Public Neon image delivery independently checks that the media is still related to a published project before returning the object.
- The audit did not inspect live Neon rows or alter any project, media object, schema, API, route, or Admin setting.

## 9. Recommended redesign direction — recommendations, not implemented

1. Keep the dynamic server query, publication filter/order, secure media URL, and existing theme-token system as the source of truth.
2. Use a stable card composition with title, concise existing description, technology tags, and clearly named Live demo / Source links. Keep missing actions omitted; do not invent project content.
3. Use one consistent cover ratio and preserve intentional screenshot content. Add a graceful failed-image state and use stored cover alt text where it is meaningful.
4. Let card copy grow predictably and align actions consistently. Apply `overflow-wrap` to long titles/tags and confirm long descriptions do not overwhelm the grid.
5. Retain responsive one-column behavior for narrow layouts, but review the 900px breakpoint and 768px wide-card treatment. Keep touch actions at least 44px and preserve tag wrapping without horizontal overflow.
6. Keep glass surfaces theme-aware, but reduce per-card blur/shadow intensity if visual review or profiling shows the current stacked surfaces are too heavy. Prefer existing tokens over fixed hover shadows.
7. Consider optimized responsive thumbnails and cacheable delivery only if it preserves the public route's published-project authorization check. Do not expose raw private storage keys or bypass the guarded route.
8. Consider a distinct, non-empty error state for data-load failure instead of rendering the normal “No published projects” message for both cases.
9. Maintain keyboard focus visibility, descriptive action names, meaningful image alternatives, and reduced-motion behavior. Verify real color contrast and screenshot crops manually after the redesign.

## 10. Exact files for a future frontend redesign

- `src/components/projects/Projects.jsx` — card markup, visible action labels, image failure state, text hierarchy, and optional extraction of a reusable card component.
- `src/index.css` — Projects grid/card/image/actions/tags styles, responsive breakpoints, Dark/Light surfaces, and reduced-motion/hover rules.
- `src/server/project-data.ts` — only if the public projection needs the existing cover `altText` or a different safe presentation field. Keep filtering and ordering intact.
- `src/server/project-media.ts` and `src/app/api/projects/media/[id]/route.ts` — only if image delivery is deliberately optimized; retain published relationship checks, allowed MIME types, and storage-key confidentiality.
- `tests/backend.test.ts` — update or add source/data-flow assertions only if the chosen redesign changes these contracts.

No database schema, Neon data, Admin project manager, publication API, or unrelated homepage section needs to change for a styling-focused redesign.

## Audit limitation

This report describes the implementation and responsive rules visible in source. It does not claim browser rendering, touch behavior, actual image quality, live Neon availability, runtime cache behavior, or measured contrast. Those require manual visual testing and, for delivery behavior, runtime profiling after the redesign.
