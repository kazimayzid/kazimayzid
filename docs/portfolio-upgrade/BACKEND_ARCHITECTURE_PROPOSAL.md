# Backend architecture proposal

## Recommendation

The public frontend has now been migrated to Next.js App Router. This proposal describes later backend/CMS work only. Keep current visual components, assets, section IDs and working motion; adapt any new browser-only behavior behind client components.

## Logical layers

```mermaid
flowchart TD
  Public[Public App Router pages / Server Components] --> Read[Typed Data Access Layer]
  Admin[Protected admin layout/pages] --> Auth[Better Auth session + server authorization]
  Admin --> Actions[Server Actions / Route Handlers]
  Actions --> Zod[Zod validation]
  Actions --> DAL[Data Access Layer]
  Read --> DAL
  DAL --> Prisma[Prisma ORM]
  Prisma --> PG[(Neon PostgreSQL)]
  Actions --> Media[Signed upload flow]
  Media --> Cloudinary[(Cloudinary)]
  Actions --> Mail[Resend notification]
  Public --> WhatsApp[wa.me link]
```

Keep all secrets/database access server-only. Prefer Server Components for public reads, Server Actions for same-origin admin mutations, Route Handlers for inbound auth/webhooks/contact API where needed. Centralize queries and authorization in a data access layer; do not call Prisma directly from client components. Revalidate public paths after publish.

## Proposed stack and compatibility notes

- **Next.js App Router:** implemented at version 16.5.1. Decide Node/deployment compatibility before selecting an adapter or adding backend runtime code.
- **PostgreSQL + Prisma:** relational portfolio/CMS content fits structured relations. Cloudflare Workers deployment needs the OpenNext adapter/runtime constraints and a verified Prisma driver path; test a minimal vertical slice first.
- **Better Auth:** possible for one/few admin users; route handler integration and Prisma adapter documented by vendor. Keep authorization checks in each server action/route and page data function; route redirects are not the security boundary.
- **Zod:** validate all untrusted form/admin inputs server-side.
- **Cloudinary:** optional for image/CV asset storage; never store API secret client-side. Use signed uploads or server-mediated upload.
- **Resend:** optional message notification; database write is primary record, email is best-effort side effect with failure handling.
- **WhatsApp:** `https://wa.me/<countrycode><number>` direct link; no API, no server secret.

Current Next version is **not applicable**; compatibility cannot be confirmed until a framework/version choice is made. Do not state that Cloudflare/OpenNext or Better Auth are already compatible with the installed app.

## Authentication/data flow

1. Seed or provision a single administrator securely (never public admin signup).
2. Better Auth handles credentials/session and persists auth entities through its adapter. Require a strong password and MFA if supported/appropriate.
3. Admin route layout checks session for UX, while every query/mutation performs server-side role/ownership authorization.
4. Zod parses validated input; DAL applies allowlisted fields, ownership and publication rules.
5. Audit high-impact writes; avoid exposing drafts in public query functions.

## Architecture choices still needing decisions

- Convert Vite to Next.js now (recommended to honor backend requirement), or revise the Next.js-only constraint.
- Is Cloudflare Workers a firm host choice or merely a free candidate? Existing deployment provider is unknown. No host migration should occur without an explicit decision.
- Whether only one admin exists; if so, roles beyond `ADMIN` may be unnecessary.
- Whether blog, experience, education, project-detail pages are launch requirements or future modules.
