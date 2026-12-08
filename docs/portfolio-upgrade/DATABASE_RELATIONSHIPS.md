# Database relationships

This diagram and the constraints below describe the **expected initial migration**, not a live Neon catalog. The migration has not been applied, so no live table or constraint is claimed as verified.

```mermaid
erDiagram
  Media ||--o| Profile : portrait
  Media ||--o{ Project : covers
  Media ||--o{ Service : covers
  Media ||--o{ Skill : icons
  Media ||--o{ Resume : file
  Profile {
    string id PK
    int singletonKey UK
    string profileImageId FK
  }
  SocialLink {
    string id PK
    string platform
    string label
    string url
  }
  Project {
    string id PK
    string slug UK
    string coverMediaId FK
    string_array tags
    enum status
  }
  Service {
    string id PK
    string slug UK
    string coverMediaId FK
    json features
    decimal startingPrice "optional"
    enum status
  }
  Skill {
    string id PK
    string name UK
    string iconMediaId FK
    int proficiency "optional 0..100"
  }
  Media {
    string id PK
    enum provider
    string storageKey
    string secureUrl
    enum resourceType
  }
  Resume {
    string id PK
    string mediaId FK
    boolean isActive
  }
  ContactMessage {
    string id PK
    enum status
    string email
  }
  SiteSetting {
    string id PK
    string key UK
    json value
  }
```

## Integrity rules

- `Profile.singletonKey` is unique, defaults to 1, and the initial migration adds a `CHECK (singletonKey = 1)`, allowing at most one profile row.
- `Resume` references `Media` with `ON DELETE RESTRICT`. A PostgreSQL partial unique index over rows where `isActive = true` permits historical inactive CVs and at most one active CV. Prisma schema syntax does not express this partial-index predicate; the SQL is in the initial migration and must be kept in future schema reviews.
- Profile portrait, project/service covers and skill icons use nullable media references with `ON DELETE SET NULL`, so removing an optional media row cannot orphan content.
- Project/service slugs, skill names, site-setting keys, provider/storage-key pairs and social platform/label pairs are unique.
- Publish state and contact-message state use enums. Project/service publishing/sorting, skill visibility/sorting, and contact status/time have indexes.
- Skill proficiency remains nullable; a database check limits provided values to 0–100. No proficiency values are seeded.
- Contact messages, settings, links, and content have no invented seed rows. No users/auth model, blog, experience, education, category, gallery, or join table is included yet because those features have no current UI requirement.

Foreign key delete behavior is explicit: optional asset references use `SET NULL`; a resume's required media uses `RESTRICT`. There are no owned child rows requiring cascading deletes in this minimal schema.
