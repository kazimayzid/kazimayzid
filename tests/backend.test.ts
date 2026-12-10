import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseServerEnv } from "../src/lib/env";
import { getDb } from "../src/server/db";
import { getAdminEmails, getSingleAdminEmail, normalizeEmail, resolveAdminAccess } from "../src/server/admin-policy";
import { rejectPublicSignup } from "../src/server/auth-routes";
import { projectInputSchema, slugifyProjectTitle } from "../src/lib/projects/schema";
import { defaultHeroSettings, heroSettingsUpdateSchema, parseHeroSettingValue, socialLinkInputSchema } from "../src/lib/hero-settings/schema";
import { isPdfFile, isPrivateHeroCvStorageKey } from "../src/server/hero-cv";
import { getCvDownloadName } from "../src/server/hero-settings";
import { detectProjectImageType } from "../src/server/project-media";
import { isSameOriginMutation } from "../src/server/request-security";
import { MAX_ADMIN_PASSWORD_LENGTH, MIN_ADMIN_PASSWORD_LENGTH, SubmissionGate, submitPasswordResetRequest, validateAdminPassword } from "../src/lib/auth/password-reset";

test("server environment accepts pooled and optional direct PostgreSQL URLs", () => {
  assert.deepEqual(
    parseServerEnv({ DATABASE_URL: "postgresql://app:secret@ep-db-pooler.region.aws.neon.tech/app?sslmode=require" }),
    { DATABASE_URL: "postgresql://app:secret@ep-db-pooler.region.aws.neon.tech/app?sslmode=require" },
  );
});

test("server environment rejects missing or malformed database URLs without exposing values", () => {
  assert.throws(() => parseServerEnv({}), /Database environment configuration is invalid/);
  assert.throws(
    () => parseServerEnv({ DATABASE_URL: "postgresql://app@ep-db.region.aws.neon.tech/app" }),
    /Database environment configuration is invalid/,
  );
  assert.throws(
    () => parseServerEnv({ DATABASE_URL: "postgresql://db/app", NEXT_PUBLIC_DATABASE_URL: "x" }),
    /must not use the NEXT_PUBLIC_/,
  );
});

test("database client initialization is lazy and validates before constructing a client", () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    assert.throws(() => getDb(), /Database environment configuration is invalid/);
  } finally {
    if (previous !== undefined) process.env.DATABASE_URL = previous;
  }
});

test("database client can initialize from a server URL without opening a connection", async () => {
  const previous = process.env.DATABASE_URL;
  const globalWithClient = globalThis as typeof globalThis & { portfolioPrisma?: ReturnType<typeof getDb> };
  process.env.DATABASE_URL = "postgresql://app:placeholder@ep-db-pooler.region.aws.neon.tech/app?sslmode=require";
  try {
    const client = getDb();
    assert.ok(client);
    await client.$disconnect();
  } finally {
    delete globalWithClient.portfolioPrisma;
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});

test("Prisma access is marked server-only and has no client-component imports", async () => {
  const dbSource = await readFile(fileURLToPath(new URL("../src/server/db.ts", import.meta.url)), "utf8");
  assert.match(dbSource, /^import ["']server-only["'];/);
  assert.doesNotMatch(dbSource, /from ["'][^"']*\.client["']/);
});

test("Prisma CLI config prioritizes the direct URL and never falls back to the pooled URL", async () => {
  const previousDirect = process.env.DIRECT_URL;
  const previousPooled = process.env.DATABASE_URL;
  const directUrl = "postgresql://cli:placeholder@ep-db.region.aws.neon.tech/app?sslmode=require";
  process.env.DIRECT_URL = directUrl;
  process.env.DATABASE_URL = "postgresql://app:placeholder@ep-db-pooler.region.aws.neon.tech/app?sslmode=require";
  try {
    const config = await import("../prisma7.config");
    assert.equal(config.default.datasource?.url, directUrl);
  } finally {
    if (previousDirect === undefined) delete process.env.DIRECT_URL;
    else process.env.DIRECT_URL = previousDirect;
    if (previousPooled === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousPooled;
  }
});

test("initial schema and migration encode PostgreSQL provider and integrity requirements", async () => {
  const schema = await readFile(fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url)), "utf8");
  const migration = await readFile(
    fileURLToPath(new URL("../prisma/migrations/20261208000000_init_portfolio_database/migration.sql", import.meta.url)),
    "utf8",
  );
  assert.match(schema, /provider\s*=\s*"postgresql"/);
  for (const model of ["Profile", "SocialLink", "Project", "Service", "Skill", "Media", "Resume", "ContactMessage", "SiteSetting"]) {
    assert.match(schema, new RegExp(`model ${model} \\{`));
  }
  for (const table of ["profiles", "social_links", "projects", "services", "skills", "media", "resumes", "contact_messages", "site_settings"]) {
    assert.match(migration, new RegExp(`CREATE TABLE "${table}"`));
    assert.match(schema, new RegExp(`@@map\\("${table}"\\)`));
  }
  assert.match(migration, /profiles_singleton_key_check/);
  assert.match(migration, /WHERE "isActive" = true/);
  assert.match(migration, /skills_proficiency_range_check/);
});

const validAdminSession = {
  session: { expiresAt: new Date("2030-01-01T00:00:00.000Z") },
  user: { id: "admin-1", email: " Owner@Example.com ", emailVerified: true, banned: false },
};

test("admin authorization allows only an active verified exact allowlisted session", async () => {
  process.env.NEON_ADMIN_EMAILS = " owner@example.com ";
  const access = await resolveAdminAccess(async () => ({ data: validAdminSession }), Date.parse("2029-01-01"));
  assert.deepEqual(access.user, { id: "admin-1", email: "owner@example.com" });
});

test("admin authorization fails closed for absent, errored, expired, unverified, banned, or non-allowlisted sessions", async () => {
  process.env.NEON_ADMIN_EMAILS = "owner@example.com";
  const reject = async (data: typeof validAdminSession | null, error?: unknown, now = Date.parse("2029-01-01")) =>
    resolveAdminAccess(async () => ({ data, error }), now);
  assert.equal((await reject(null)).response.status, 401);
  assert.equal((await reject(validAdminSession, new Error("upstream"))).response.status, 401);
  assert.equal((await reject({ ...validAdminSession, session: { expiresAt: new Date("2028-01-01") } })).response.status, 403);
  assert.equal((await reject({ ...validAdminSession, user: { ...validAdminSession.user, emailVerified: false } })).response.status, 403);
  assert.equal((await reject({ ...validAdminSession, user: { ...validAdminSession.user, banned: true } })).response.status, 403);
  assert.equal((await reject({ ...validAdminSession, user: { ...validAdminSession.user, id: "" } })).response.status, 403);
  assert.equal((await reject({ ...validAdminSession, user: { ...validAdminSession.user, email: "owner@example.com.evil" } })).response.status, 403);
  assert.equal((await resolveAdminAccess(async () => ({ data: validAdminSession }), Date.parse("2029-01-01"), "owner@example.com,other@example.com")).response.status, 403);
  assert.equal((await resolveAdminAccess(async () => ({ data: validAdminSession }), Date.parse("2029-01-01"), "not-an-email")).response.status, 403);
  delete process.env.NEON_ADMIN_EMAILS;
  assert.equal((await reject(validAdminSession)).response.status, 403);
});

test("admin email configuration trims, lowercases, and ignores malformed entries", () => {
  assert.equal(normalizeEmail(" Owner@Example.com "), "owner@example.com");
  assert.deepEqual([...getAdminEmails(" , owner@example.com,not-an-email,ADMIN@example.org ")], ["owner@example.com", "admin@example.org"]);
  assert.equal(getAdminEmails("").size, 0);
});

test("single-owner configuration requires exactly one valid email address", () => {
  assert.equal(getSingleAdminEmail(" Owner@Example.com "), "owner@example.com");
  assert.equal(getSingleAdminEmail(""), null);
  assert.equal(getSingleAdminEmail("   "), null);
  assert.equal(getSingleAdminEmail("owner@example.com,admin@example.com"), null);
  assert.equal(getSingleAdminEmail("invalid-email"), null);
  assert.equal(getSingleAdminEmail("owner@example.com,invalid-email"), null);
});

test("Auth proxy rejects account-creating flows while preserving password login, logout, reset, verify, and session flows", async () => {
  const signup = await rejectPublicSignup(new Request("https://portfolio.test/api/auth/sign-up/email", { method: "POST" }));
  assert.equal(signup?.status, 403);
  const socialSignup = await rejectPublicSignup(new Request("https://portfolio.test/api/auth/sign-in/social", { method: "POST" }));
  assert.equal(socialSignup?.status, 403);
  const otpSignup = await rejectPublicSignup(new Request("https://portfolio.test/api/auth/sign-in/email-otp", { method: "POST" }));
  assert.equal(otpSignup?.status, 403);
  const otpLoginRequest = new Request("https://portfolio.test/api/auth/email-otp/send-verification-otp", { method: "POST", body: JSON.stringify({ type: "sign-in", email: "new@example.com" }) });
  assert.equal((await rejectPublicSignup(otpLoginRequest))?.status, 403);
  for (const type of ["email-verification", "forget-password"]) {
    const allowedOtp = new Request("https://portfolio.test/api/auth/email-otp/send-verification-otp", { method: "POST", body: JSON.stringify({ type, email: "owner@example.com" }) });
    assert.equal(await rejectPublicSignup(allowedOtp), undefined);
  }
  for (const path of ["sign-in/email", "sign-out", "get-session", "request-password-reset", "reset-password", "send-verification-otp", "verify-email"]) {
    assert.equal(await rejectPublicSignup(new Request(`https://portfolio.test/api/auth/${path}`, { method: "POST" })), undefined);
  }
});

test("admin reset password policy accepts 8 through 128 characters and requires exact confirmation", () => {
  assert.equal(MIN_ADMIN_PASSWORD_LENGTH, 8);
  assert.equal(MAX_ADMIN_PASSWORD_LENGTH, 128);
  assert.equal(validateAdminPassword("1234567", "1234567"), "Password must contain at least 8 characters.");
  for (const length of [8, 9, 12, 128]) {
    const password = "a".repeat(length);
    assert.equal(validateAdminPassword(password, password), null, `${length} characters should be accepted`);
  }
  assert.equal(validateAdminPassword("a".repeat(129), "a".repeat(129)), "Password cannot exceed 128 characters.");
  assert.equal(validateAdminPassword("eight888", "eight889"), "Passwords do not match.");
});

test("password reset request clears the controlled email only after the server accepts it", async () => {
  let cleared = false;
  let backendFinished = false;
  await submitPasswordResetRequest("owner@example.com", () => {
    assert.equal(backendFinished, true);
    cleared = true;
  }, async (input, init) => {
    assert.equal(input, "/api/admin/auth/password-reset");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), { email: "owner@example.com" });
    backendFinished = true;
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  assert.equal(cleared, true);
});

test("password reset backend failure preserves the email and exposes only a generic error", async () => {
  let cleared = false;
  await assert.rejects(
    submitPasswordResetRequest("owner@example.com", () => { cleared = true; }, async () =>
      new Response(JSON.stringify({ error: "Password recovery is temporarily unavailable." }), { status: 503 }),
    ),
    /Password recovery could not be completed\. Try again later\./,
  );
  assert.equal(cleared, false);
});

test("password reset submission gate prevents duplicate requests and allows retry after completion", () => {
  const gate = new SubmissionGate();
  assert.equal(gate.begin(), true);
  assert.equal(gate.begin(), false);
  gate.end();
  assert.equal(gate.begin(), true);
  gate.end();
});

test("forgot password form uses controlled state without calling reset on a dispatched event", async () => {
  const source = await readFile(new URL("../src/components/auth/ForgotPasswordForm.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /event\.currentTarget\.reset\s*\(/);
  assert.doesNotMatch(source, /\.reset\s*\(/);
  assert.match(source, /value=\{email\}/);
  assert.match(source, /useRef\(new SubmissionGate\(\)\)/);
  const signInSource = await readFile(new URL("../src/components/auth/SignInForm.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(signInSource, /minLength|maxLength/);
});

test("project validation normalizes slugs, optional text, URLs, tags, and gallery references", () => {
  assert.equal(slugifyProjectTitle("Crème Café / Portfolio"), "creme-cafe-portfolio");
  const valid = projectInputSchema.safeParse({
    title: "New Project",
    slug: "New-Project",
    shortDescription: "  A short summary  ",
    fullDescription: "",
    liveUrl: "https://example.com/project",
    repositoryUrl: "",
    tags: [" React ", "React", "Tailwind"],
    featured: false,
    status: "DRAFT",
    sortOrder: 0,
    coverMediaId: null,
    galleryImages: [{ mediaId: "image-1", altText: "Preview" }],
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.slug, "new-project");
    assert.equal(valid.data.shortDescription, "A short summary");
    assert.equal(valid.data.fullDescription, null);
    assert.deepEqual(valid.data.tags, ["React", "Tailwind"]);
  }
  assert.equal(projectInputSchema.safeParse({
    title: "Unsafe URL",
    slug: "unsafe-url",
    liveUrl: "javascript:alert(1)",
    repositoryUrl: "",
    tags: [],
    featured: false,
    status: "DRAFT",
    sortOrder: 0,
    coverMediaId: null,
    galleryImages: [],
  }).success, false);
  assert.equal(projectInputSchema.safeParse({
    title: "Duplicate images",
    slug: "duplicate-images",
    liveUrl: "",
    repositoryUrl: "",
    tags: [],
    featured: false,
    status: "DRAFT",
    sortOrder: 0,
    coverMediaId: "image-1",
    galleryImages: [{ mediaId: "image-1", altText: "Same image" }],
  }).success, false);
});

test("Hero settings default to the requested fixed Projects and CV actions", () => {
  assert.deepEqual(parseHeroSettingValue({}), defaultHeroSettings);
  assert.equal(defaultHeroSettings.primaryLabel, "View My Projects");
  assert.equal(defaultHeroSettings.secondaryLabel, "Download CV");
  assert.equal(defaultHeroSettings.currentCvResumeId, null);
});

test("social profile validation allows HTTPS and mailto but rejects unsafe destinations", () => {
  const base = { label: "Portfolio", isVisible: true };
  assert.equal(socialLinkInputSchema.safeParse({ ...base, platform: "github", url: "https://github.com/kazimayzid" }).success, true);
  assert.equal(socialLinkInputSchema.safeParse({ ...base, platform: "email", url: "mailto:hello@example.com" }).success, true);
  for (const url of ["javascript:alert(1)", "http://example.com", "data:text/html,hello", "https://user:pass@example.com"]) {
    assert.equal(socialLinkInputSchema.safeParse({ ...base, platform: "website", url }).success, false, `${url} must be rejected`);
  }
  assert.equal(socialLinkInputSchema.safeParse({ ...base, platform: "email", url: "https://example.com" }).success, false);
});

test("Hero settings reject duplicate social profiles and discard custom CTA destinations", () => {
  const profile = { platform: "github", label: "GitHub", url: "https://github.com/kazimayzid", isVisible: true };
  const result = heroSettingsUpdateSchema.safeParse({
    cta: { primaryLabel: "View My Projects", primaryVisible: true, secondaryLabel: "Download CV", secondaryVisible: true },
    socialLinks: [profile, profile],
  });
  assert.equal(result.success, false);
  assert.equal(heroSettingsUpdateSchema.safeParse({
    cta: { primaryLabel: "Projects", primaryVisible: true, secondaryLabel: "Download CV", secondaryVisible: true },
    socialLinks: [],
  }).success, true);
  const customDestination = heroSettingsUpdateSchema.safeParse({
    cta: { primaryLabel: "Projects", primaryVisible: true, primaryUrl: "https://outside.example", secondaryLabel: "Download CV", secondaryVisible: true },
    socialLinks: [],
  });
  assert.equal(customDestination.success, true);
  if (customDestination.success) assert.equal("primaryUrl" in customDestination.data.cta, false);
});

test("CV upload validation checks extension, MIME type, and PDF signature", () => {
  const validPdfHeader = new TextEncoder().encode("%PDF-1.7\n");
  assert.equal(isPdfFile("Kazi CV.pdf", "application/pdf", validPdfHeader), true);
  assert.equal(isPdfFile("Kazi CV.txt", "application/pdf", validPdfHeader), false);
  assert.equal(isPdfFile("Kazi CV.pdf", "text/plain", validPdfHeader), false);
  assert.equal(isPdfFile("Kazi CV.pdf", "application/pdf", new TextEncoder().encode("not a pdf")), false);
  assert.equal(isPrivateHeroCvStorageKey("admin/owner-id/cv/9d8843d1-873e-45d1-a877-e49dbd3120ef.pdf"), true);
  assert.equal(isPrivateHeroCvStorageKey("admin/owner-id/other/secret.pdf"), false);
});

test("CV download filenames cannot contain path components or header controls", () => {
  assert.equal(getCvDownloadName("../CV.pdf"), "CV.pdf");
  assert.equal(getCvDownloadName("name\r\n\".pdf"), "name___.pdf");
  assert.equal(getCvDownloadName(null), "CV.pdf");
});

test("public CV route resolves only the configured active asset and has no storage-key input", async () => {
  const [publicRoute, responseSource, heroSource] = await Promise.all([
    readFile(new URL("../src/app/api/cv/download/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/server/hero-cv-response.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/server/hero-settings.ts", import.meta.url), "utf8"),
  ]);
  assert.match(publicRoute, /getConfiguredResume\(settings\.currentCvResumeId, true\)/);
  assert.doesNotMatch(publicRoute, /searchParams|ListObjectsV2|key=/);
  assert.match(responseSource, /Content-Disposition/);
  assert.match(responseSource, /X-Content-Type-Options/);
  assert.match(heroSource, /where: \{ isVisible: true \}/);
});

test("Hero settings mutations require the existing Admin session and same-origin request", async () => {
  const [settingsRoute, cvRoute, fileRoute] = await Promise.all([
    readFile(new URL("../src/app/api/admin/settings/hero/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/settings/hero/cv/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/settings/hero/cv/file/route.ts", import.meta.url), "utf8"),
  ]);
  for (const source of [settingsRoute, cvRoute]) {
    assert.match(source, /isSameOriginMutation\(request\)/);
    assert.match(source, /getAdminAccess\(\)/);
  }
  assert.match(fileRoute, /getAdminAccess\(\)/);
});

test("Hero CTA uses the fixed Projects section and the dedicated CV download endpoint", async () => {
  const banner = await readFile(new URL("../src/components/banner/Banner.jsx", import.meta.url), "utf8");
  const migration = await readFile(new URL("../prisma/migrations/20261210000000_seed_hero_social_links/migration.sql", import.meta.url), "utf8");
  assert.match(banner, /href: "#projects"/);
  assert.match(banner, /href: "\/api\/cv\/download"/);
  assert.match(migration, /ON CONFLICT \("platform", "label"\) DO NOTHING/);
  assert.match(migration, /https:\/\/github\.com\/kazimayzid/);
  assert.match(migration, /https:\/\/www\.linkedin\.com\/in\/kazi-mayzid-46903733b/);
});

test("project uploads verify JPEG, PNG, and WebP file signatures", () => {
  assert.equal(detectProjectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0x00])), "image/jpeg");
  assert.equal(detectProjectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectProjectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "image/webp");
  assert.equal(detectProjectImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38])), null);
});

test("same-origin mutation guard honors the browser-facing host behind a proxy", () => {
  const request = new Request("http://next-internal/api/admin/projects", {
    method: "POST",
    headers: {
      origin: "https://portfolio.example",
      host: "next-internal",
      "x-forwarded-host": "portfolio.example",
      "x-forwarded-proto": "https",
      "sec-fetch-site": "same-origin",
    },
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("same-origin mutation guard rejects mismatched origins and cross-site fetches", () => {
  const makeRequest = (origin: string, fetchSite = "same-origin") => new Request("http://internal/api", {
    method: "POST",
    headers: { origin, host: "portfolio.example", "sec-fetch-site": fetchSite },
  });
  assert.equal(isSameOriginMutation(makeRequest("http://portfolio.example")), true);
  assert.equal(isSameOriginMutation(makeRequest("https://attacker.example")), false);
  assert.equal(isSameOriginMutation(makeRequest("http://portfolio.example", "cross-site")), false);
});

test("project filters and status controls use the shared Select primitive", async () => {
  const [filterPage, projectForm, sharedSelect] = await Promise.all([
    readFile(new URL("../src/app/admin/projects/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/projects/ProjectForm.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/AdminSelect.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(filterPage, /AdminSelect/);
  assert.match(projectForm, /AdminSelect/);
  assert.doesNotMatch(filterPage, /<select\b/i);
  assert.doesNotMatch(projectForm, /<select\b/i);
  assert.match(sharedSelect, /@base-ui\/react\/select/);
  assert.match(sharedSelect, /Select\.Label/);
});

test("admin dialogs use Base UI focus primitives, Motion, and reduced-motion settings", async () => {
  const [dialog, confirmation] = await Promise.all([
    readFile(new URL("../src/components/admin/ui/AdminDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/ConfirmationDialog.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(dialog, /@base-ui\/react\/dialog/);
  assert.match(dialog, /AnimatePresence/);
  assert.match(dialog, /reducedMotion="user"/);
  assert.match(dialog, /Dialog\.Title/);
  assert.match(dialog, /Dialog\.Description/);
  assert.match(confirmation, /successMessage/);
  assert.match(confirmation, /role="alert"/);
  assert.match(confirmation, /role="status"/);
});

test("project actions use the shared accessible menu and named delete confirmation", async () => {
  const [actions, menu] = await Promise.all([
    readFile(new URL("../src/components/admin/projects/ProjectRowActions.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/DropdownMenu.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(actions, /DropdownMenu/);
  assert.match(actions, /ConfirmationDialog/);
  assert.match(actions, /Delete “\$\{title\}”\?/);
  assert.match(menu, /@base-ui\/react\/menu/);
  assert.match(menu, /Menu\.LinkItem/);
});

test("project table exposes every column in a keyboard-scrollable mobile region", async () => {
  const list = await readFile(new URL("../src/components/admin/projects/ProjectList.tsx", import.meta.url), "utf8");
  assert.match(list, /role="region"/);
  assert.match(list, /tabIndex=\{0\}/);
  assert.match(list, /overflow-x-auto/);
  assert.match(list, /min-w-\[1120px\]/);
  for (const column of ["STATUS", "FEATURED", "ORDER", "UPDATED", "ACTIONS"]) {
    assert.match(list, new RegExp(column));
  }
});

test("Admin portals define their HUD theme and share cross-browser scrollbars", async () => {
  const [styles, dialog, menu, select] = await Promise.all([
    readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/AdminDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/DropdownMenu.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/AdminSelect.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(styles, /\.admin-dialog-popup[\s\S]*--hud-text:\s*var\(--hud-glass-text\)/);
  assert.match(styles, /\.hud-scrollbar\s*\{[^}]*scrollbar-width:\s*thin;[^}]*scrollbar-color:/);
  assert.match(styles, /::-webkit-scrollbar-thumb:hover/);
  assert.match(styles, /--hud-border-panel/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(dialog, /motion\/react/);
  assert.match(dialog, /AnimatePresence/);
  assert.match(dialog, /hud-scrollbar/);
  assert.match(menu, /hud-scrollbar/);
  assert.match(select, /hud-scrollbar/);
});

test("Admin layout owns one shared background across auth and dashboard routes", async () => {
  const [layout, adminHud, authLayout, css] = await Promise.all([
    readFile(new URL("../src/app/admin/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/AdminHUD.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/auth/AdminAuthLayout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /<AdminVisualShell>/);
  assert.match(adminHud, /<HUDBackground state=\{state\}[^>]*hud-admin-background/);
  assert.doesNotMatch(adminHud.slice(adminHud.indexOf("export function DashboardShell")), /<HUDBackground/);
  assert.doesNotMatch(authLayout, /<HUDBackground/);
  assert.match(authLayout, /useAdminBackgroundState/);
  assert.match(css, /\.hud-admin-background::before[\s\S]*animation: hud-grid-drift 12s linear infinite/);
  assert.match(css, /--hud-background-glow:\s*rgba\(79,227,255,\.16\)/);
});

test("Admin dialog backdrop uses shared lower blur and opacity tokens", async () => {
  const css = await readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8");
  assert.match(css, /--hud-dialog-backdrop-opacity:\s*\.42/);
  assert.match(css, /--hud-dialog-backdrop-blur:\s*2px/);
  assert.match(css, /--hud-dialog-surface:\s*rgba\(5,18,30,\.78\)/);
  assert.match(css, /\.admin-dialog-backdrop[^}]*blur\(var\(--hud-dialog-backdrop-blur\)\)/);
  assert.match(css, /\.admin-dialog-popup[^}]*backdrop-filter:\s*blur\(var\(--hud-dialog-backdrop-blur\)\)/);
  assert.match(css, /background-color:\s*var\(--hud-dialog-surface\)/);
});

test("Admin modules reuse the transparent HUD surface and control variants", async () => {
  const [css, projectsPage, adminHud, assets, select, menu] = await Promise.all([
    readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/projects/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/AdminHUD.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/AssetManager.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/AdminSelect.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/ui/DropdownMenu.tsx", import.meta.url), "utf8"),
  ]);
  for (const token of ["--hud-surface:", "--hud-surface-elevated:", "--hud-surface-interactive:", "--hud-surface-control:", "--hud-surface-popup:", "--hud-border-surface:", "--hud-glass-blur:", "--hud-shadow-surface:", "--hud-button-glass:"]) {
    assert.match(css, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(projectsPage, /hud-button hud-button-primary/);
  assert.match(adminHud, /hud-panel-elevated hud-panel-interactive/);
  assert.match(assets, /hud-panel hud-panel-elevated/);
  assert.match(select, /hud-surface-popup/);
  assert.match(menu, /hud-surface-popup/);
  assert.match(css, /\.hud-sidebar, \.hud-topbar \{ background-color: var\(--hud-surface-elevated\); \}/);
  assert.doesNotMatch(css, /backdrop-filter: blur\(20px\)/);
});
