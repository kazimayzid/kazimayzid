# Free deployment plan

This is a conditional deployment plan, not a hosting change. Current production host and domain are unknown. Cloudflare Workers Free + OpenNext is a candidate that requires proving the Next/Prisma/auth combination.

## Compatibility status

- **Current repo to OpenNext:** Next.js 16.5.1 App Router is present. Adapter build/runtime compatibility and deployment have not been tested or configured.
- **OpenNext Next versions:** its docs state all Next 16 minor/patch versions and the latest minor of Next 15; Next 14 is no longer supported. Exact adapter `next` peer dependency must be checked at version selection. OpenNext expects Next Node runtime, not Edge runtime. [OpenNext Cloudflare](https://opennext.js.org/cloudflare).
- **Cloudflare default recommendation:** Cloudflare docs currently recommend vinext as the default Next.js-on-Workers path and describe vinext as beta; existing projects can still use OpenNext, and automatic configuration continues using OpenNext in some flows. Since this project requires OpenNext, follow its official manual guide and test it rather than switching adapters implicitly. [Cloudflare Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [automatic configuration](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/).
- **Runtime limits:** Cloudflare Workers Free documentation lists 100,000 requests/day and 10 ms CPU per invocation. Dynamic rendering, DB access, admin uploads and email must be benchmarked and tested under actual runtime; quota/CPU failures must not lose contact records or corrupt CMS state. [Limits](https://developers.cloudflare.com/workers/platform/limits/).
- **Database:** Prisma’s Cloudflare docs explain Workers lack ordinary raw TCP by default and describe compatible drivers/Node compatibility. Do not assume Neon connection strings work with arbitrary Prisma adapters. Verify with a minimal Next Server Component read, Server Action write, migration workflow and connection pool test. [Prisma Cloudflare Workers](https://www.prisma.io/docs/guides/deployment/cloudflare-workers).

## Free-only operating policy

1. Stay on Workers Free; do not enable a paid plan or automatic upgrade. A `workers.dev` hostname avoids a purchased custom domain, but account signup/payment method requirements were not verified in current official docs.
2. Check current Neon Free quotas and billing behavior in official plan/account documentation at adoption; current published sources were inconsistent as to storage quota due to recent updates. Keep data small and exportable. Do not presume backups/retention features match a paid tier.
3. Cloudinary Free is listed as 25 credits per month, shared across storage, transformations and bandwidth, and no credit card is required. Keep an asset-size cap; retain local source copies; stop new uploads gracefully at quota. [Billing](https://cloudinary.com/documentation/billing_and_plans).
4. Resend Free lists 3,000 emails/month, 100/day, and 30-day retention. Do not enable paid overage or pay-as-you-go. Persist messages first; provider failure/quota exhaustion should only mark notification failed, never discard message. Verify sender domain requirements and ownership before production. [Pricing](https://resend.com/pricing).
5. WhatsApp `wa.me` is a free external link, not a guaranteed contact transport. Keep email/form alternative.
6. GitHub Free is a candidate only; this checkout has `.git` but no verified remote/account plan.

## Quota-safe behavior

- **Database quota/unavailable:** public pages show cached/published content where available; admin mutations fail with retryable message and no partial writes. Contact submission must not falsely claim delivery. Export/backups are documented before production.
- **Email quota/outage:** save submission and show “received”; queue/retry or let admin view in inbox; show internal delivery status. No paid fallback.
- **Media quota/outage:** reject new uploads with clear admin error, preserve prior active CV and media, never replace active asset until new upload is confirmed.
- **Workers quota/CPU:** monitor/test, return safe error page for dynamic requests; maintain static assets and no writes on retryable failure. Free plan exhaustion may make dynamic endpoints unavailable; test this failure path.

## Deployment gates

1. Select supported Next version and OpenNext release; inspect peer dependency constraints.
2. Build and run locally with adapter; test server/client components and all animation libraries.
3. Prove Neon connectivity with selected Prisma driver on Workers runtime.
4. Test Better Auth cookies/session and authorization in deployed preview.
5. Test Cloudinary upload and public active-resume delivery within quota.
6. Test Resend sender verification, daily/monthly cap and overage-disabled behavior.
7. Confirm account signup/card/domain requirements directly before any account creation.
8. Obtain explicit approval for host migration, then deploy preview; no production switch until rollback, export and quota failure drills pass.
