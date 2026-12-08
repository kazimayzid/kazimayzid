# Database design proposal

This document records the pre-Phase-3 model proposal. Phase 3 implements a reviewed subset in `prisma/schema.prisma` and creates an unapplied initial migration. No database currently exists in the configured project environment, and no credentials or target database were available. See [database implementation](DATABASE_IMPLEMENTATION.md) for the actual model scope and omissions.

## Original proposed models (historical)

| Model | Need | Key fields/constraints | Relationships and rationale |
|---|---|---|---|
| `User` | Required for admin auth | Better Auth-required user fields; unique normalized email | Admin identity. Do not expose self-registration. |
| `Profile` | Required | singleton/id, name, headline, biography, portrait media ID, email, phone/WhatsApp, active resume ID | Current banner/about/footer source. Enforce one active/profile record. |
| `Project` | Required | title, unique slug, summary/body, status, featured, sortOrder, repo/live URL, publishedAt | Current four project records. Index `(status, sortOrder)` and unique slug. |
| `ProjectImage` | Optional if multi-image detail | mediaId, projectId, alt, sortOrder | One-to-many project gallery; can omit and use one cover media field for minimal launch. |
| `Service` | Required | title, body, imageId, sortOrder, published | Maps four cards. |
| `SkillCategory` | Optional | unique name/slug, sortOrder | Only if category grouping appears in UI. |
| `Skill` | Required if CMS manages carousel | name, icon/media ID, categoryId nullable, sortOrder, published | Current logo list. |
| `Media` | Recommended | provider, providerAssetId, secure URL, resource type, MIME, bytes, dimensions, alt, owner, createdAt | References Cloudinary asset without copying binary into PostgreSQL. |
| `Resume` | Required for requested CV management | mediaId, version/name, active, uploadedAt | Enforce at most one active via transaction/partial unique DB index. |
| `ContactMessage` | Required | name, email, message, status, createdAt, IP hash/abuse metadata only if justified | Admin inbox; indexes on `(status, createdAt)`; define retention/deletion policy. |
| `SocialLink` | Optional | label, URL, icon key, sortOrder, enabled | Replaces duplicate navbar/footer URLs. |
| `SiteSetting` | Optional | unique key, typed JSON/value, updatedAt | SEO/general settings; avoid an untyped dumping ground for profile fields. |

## Later modules

- `BlogPost`, `BlogCategory`, and `Tag` with unique slug, draft/published status, publishedAt, many-to-many join tables, and indexes for public listing. Add only when blog UI is in scope.
- `Experience` and `Education` ordered records only when those sections are approved.
- `ProjectCategory` is optional; current tags are simple strings. Use `Tag` + join table if cross-project filtering/search is needed.
- `ContactMessage` email delivery state/outbox record may be useful for reliable retry, but avoid adding complexity before actual email volume warrants it.

## Relationship sketch

```mermaid
erDiagram
  USER ||--o{ MEDIA : uploads
  PROJECT ||--o{ PROJECT_IMAGE : contains
  MEDIA ||--o{ PROJECT_IMAGE : referenced
  SERVICE }o--|| MEDIA : image
  SKILL_CATEGORY ||--o{ SKILL : groups
  MEDIA ||--o{ SKILL : icon
  MEDIA ||--o{ RESUME : file
  PROFILE }o--|| MEDIA : portrait
  PROJECT }o--o{ TAG : tagged
  BLOG_POST }o--o{ TAG : tagged
```

ERD includes optional later tag/blog structures. Use foreign keys with restrictive delete for referenced active media/resume and explicit cleanup workflow for orphaned remote assets. Cascade only for owned child rows such as project-image joins.

## Data ownership and consistency

PostgreSQL is source of truth for metadata, status and references; Cloudinary stores binaries. Store provider asset identifiers for reliable deletion/replace. Use transactions for activation of a new CV and deactivation of old. Never accept a public client-supplied `published`/`role` value as trusted authorization.
