import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { activePageId, publicNavigation, publicNavigationHref } from "../src/data/public-navigation";
import { parseServerEnv } from "../src/lib/env";
import { getDb } from "../src/server/db";
import { getAdminEmails, getSingleAdminEmail, normalizeEmail, resolveAdminAccess } from "../src/server/admin-policy";
import { rejectPublicSignup } from "../src/server/auth-routes";
import { canRequestInitialPassword, getAdminAuthOrigin, getAllowlistedAdminEmail, getInitialOwnerSetupBlockReason, isInitialOwnerSetupAllowed } from "../src/server/initial-owner";
import { projectInputSchema, slugifyProjectTitle } from "../src/lib/projects/schema";
import { createProjectMetadata } from "../src/lib/projects/metadata";
import { createProjectStructuredData, serializeProjectStructuredData } from "../src/lib/projects/structured-data";
import type { PublishedProjectDetail } from "../src/lib/projects/types";
import { getPublishedProjectBySlug, getPublishedProjectNavigation } from "../src/server/project-data";
import { MediaProvider, PublishStatus } from "../src/generated/prisma/client";
import { defaultHeroSettings, heroSettingsUpdateSchema, parseHeroSettingValue, socialLinkInputSchema, socialPlatforms } from "../src/lib/hero-settings/schema";
import { isPdfFile, isPrivateHeroCvStorageKey } from "../src/server/hero-cv";
import { getCvDownloadName } from "../src/server/hero-settings";
import { detectProjectImageType } from "../src/server/project-media";
import { isSameOriginMutation } from "../src/server/request-security";
import { MAX_ADMIN_PASSWORD_LENGTH, MIN_ADMIN_PASSWORD_LENGTH, SubmissionGate, submitPasswordResetRequest, validateAdminPassword } from "../src/lib/auth/password-reset";
import { ABOUT_CONTENT_KEY, aboutContentSchema, aboutMutationSchema, defaultAboutContent, defaultDetails } from "../src/lib/about/schema";
import { getPublicAboutContent, saveAboutContent } from "../src/server/about-content";
import { buildEmailUrl, buildTelephoneUrl, buildWhatsAppUrl, getPublicTelegramUrl, getPublicWhatsAppUrl, publicContactConfig } from "../src/data/public-contact";
import { contactSubmissionSchema } from "../src/lib/contact/schema";
import { getContactNotificationFailureKind } from "../src/lib/contact/notification-retry";
import { createContactMessageHandlers } from "../src/server/contact-message-api";
import { createContactNotificationHandlers } from "../src/server/contact-notification-api";
import { processContactNotification, resolveTelegramConfiguration, retryContactNotification, sendTelegramMessage } from "../src/server/telegram-notifications";
import {
  ContactMessageError,
  deleteContactMessage,
  getContactMessageOverview,
  listContactMessages,
  updateContactMessageStatus,
} from "../src/server/contact-messages";
import type { ContactMessageDetails, ContactMessageListResult } from "../src/lib/contact/messages";
import { handleContactPost } from "../src/server/contact-api";
import { CONTACT_SUBMISSION_LIMIT, CONTACT_SUBMISSION_WINDOW_MS, ContactPersistenceFailure, submitContactMessage } from "../src/server/contact-submission";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { mapServiceRecord, safeServiceExternalUrl, type ServiceRecord } from "../src/lib/services-data";
import { serviceInputSchema, slugifyServiceTitle } from "../src/lib/service-schema";
import { mergeServiceFeatures } from "../src/server/service-management";
import {
  getInternalNavigationTarget,
  getNavigationRouteKey,
  navigationProgressAt,
  shouldCompleteNavigation,
} from "../src/components/navigation-loading/navigation-loading.logic";
import { getAdminNavigationTarget, getAdminRouteKey } from "../src/components/admin/admin-navigation-feedback.logic";
import { defaultFooterSettings, FOOTER_SETTINGS_KEY, footerSettingsSchema, parseFooterSettings } from "../src/lib/footer/schema";
import { getMissingSkillDefinitions, normalizeSkillFlow, skillCatalog, skillGroups } from "../src/lib/skills/flow";

test("navigation loader starts only for same-origin public page transitions", () => {
  const currentHref = "https://portfolio.example/projects#gallery";
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo" }), "/projects/demo");
  assert.equal(getInternalNavigationTarget({ currentHref, href: "https://portfolio.example/projects?category=web" }), "/projects?category=web");
  assert.equal(getInternalNavigationTarget({ currentHref, href: "https://other.example/projects" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "mailto:owner@example.com" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "tel:+8801234567890" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "https://portfolio.example/projects#details" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "https://portfolio.example/projects" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo", target: "_blank" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo", target: "_self" }), "/projects/demo");
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo", download: true }), null);
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo", defaultPrevented: true }), null);
  for (const key of ["button", "metaKey", "ctrlKey", "shiftKey", "altKey"] as const) {
    assert.equal(getInternalNavigationTarget({ currentHref, href: "/projects/demo", [key]: key === "button" ? 1 : true }), null);
  }
  assert.equal(getInternalNavigationTarget({ currentHref, href: "/admin/projects" }), null);
  assert.equal(getInternalNavigationTarget({ currentHref: "https://portfolio.example/admin/login", href: "/projects" }), null);
});

test("navigation route keys preserve query changes and ignore hash-only changes", () => {
  assert.equal(getNavigationRouteKey("https://portfolio.example/projects?a=1#top"), "/projects?a=1");
  assert.equal(getNavigationRouteKey("/projects#gallery", "https://portfolio.example/projects#top"), "/projects");
});

test("navigation progress starts at zero, advances with elapsed wait, and caps before readiness", () => {
  const quick = navigationProgressAt(350);
  const twoSeconds = navigationProgressAt(2_000);
  const longWait = navigationProgressAt(12_000);
  assert.equal(navigationProgressAt(0), 0);
  assert.ok(quick > 0 && quick < 0.5);
  assert.ok(twoSeconds > 0.85 && twoSeconds < 0.9);
  assert.ok(longWait > twoSeconds && longWait < 0.96);
  assert.ok(Math.abs(navigationProgressAt(120_000) - 0.96) < 0.000001);
});

test("destination commits complete only the active navigation, not its source or stale route", () => {
  const session = {
    sourceRoute: "/projects",
    targetRoute: "/projects/current",
    supersededRoutes: ["/projects/older"],
  };
  assert.equal(shouldCompleteNavigation(session, "/projects/current"), true);
  assert.equal(shouldCompleteNavigation(session, "/projects/redirected"), true);
  assert.equal(shouldCompleteNavigation(session, "/projects"), false);
  assert.equal(shouldCompleteNavigation(session, "/projects/older"), false);
});

test("Admin navigation feedback tracks only same-origin Admin route and query transitions", () => {
  const current = "https://portfolio.example/admin/projects?page=1#table";
  assert.equal(getAdminNavigationTarget(current, "/admin/services"), "/admin/services");
  assert.equal(getAdminNavigationTarget(current, "/admin/projects?page=2"), "/admin/projects?page=2");
  assert.equal(getAdminNavigationTarget(current, "https://portfolio.example/admin/projects?page=1#row-2"), null);
  assert.equal(getAdminNavigationTarget(current, "https://elsewhere.example/admin/services"), null);
  assert.equal(getAdminNavigationTarget(current, "/#projects"), null);
  assert.equal(getAdminNavigationTarget(current, "/administrator"), null);
  assert.equal(getAdminRouteKey("/admin/projects?page=1#row-2", "https://portfolio.example"), "/admin/projects?page=1");
});

test("Admin route loading and navigation feedback cover the shared route shell", async () => {
  const shell = await readFile(new URL("../src/components/admin/AdminHUD.tsx", import.meta.url), "utf8");
  const workspaceLayout = await readFile(new URL("../src/app/admin/(workspace)/layout.tsx", import.meta.url), "utf8");
  const loading = await readFile(new URL("../src/app/admin/(workspace)/loading.tsx", import.meta.url), "utf8");
  const serviceLoading = await readFile(new URL("../src/app/admin/(workspace)/services/loading.tsx", import.meta.url), "utf8");
  const projectLoading = await readFile(new URL("../src/app/admin/(workspace)/projects/loading.tsx", import.meta.url), "utf8");
  const messageLoading = await readFile(new URL("../src/app/admin/(workspace)/messages/loading.tsx", import.meta.url), "utf8");
  const pageLoading = await readFile(new URL("../src/components/admin/AdminPageLoading.tsx", import.meta.url), "utf8");
  assert.match(shell, /addEventListener\("click"/);
  assert.match(shell, /addEventListener\("submit"/);
  assert.match(shell, /addEventListener\("popstate"/);
  assert.match(shell, /setTimeout\(finish, 12_000\)/);
  assert.match(shell, /pendingRoute === getAdminRouteKey\(href\)/);
  assert.match(shell, /hud-nav-spinner/);
  assert.match(workspaceLayout, /requireAdmin\(\)/);
  assert.match(workspaceLayout, /<DashboardShell[^>]*>\{children\}<\/DashboardShell>/);
  assert.match(loading, /AdminPageLoading/);
  assert.match(serviceLoading, /AdminPageLoading/);
  assert.doesNotMatch(projectLoading, /DashboardShell/);
  assert.doesNotMatch(messageLoading, /DashboardShell/);
  assert.match(pageLoading, /aria-busy="true"/);
  assert.match(pageLoading, /motion-safe:animate-pulse/);
  const css = await readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8");
  assert.match(css, /cursor: pointer/);
  assert.match(css, /cursor: not-allowed/);
});

test("navigation overlay uses the Navbar wordmark and has reduced-motion and cancellation safeguards", async () => {
  const [navbar, fill, provider] = await Promise.all([
    readFile(new URL("../src/components/navbar/NavbarBrand.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/navigation-loading/LoadingFillLogo.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/navigation-loading/NavigationLoadingProvider.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(navbar, /KAZI MAYZID/);
  assert.match(navbar, /FULL STACK DEVELOPER/);
  assert.match(fill, /import NavbarBrand from "@\/components\/navbar\/NavbarBrand"/);
  assert.match(fill, /useReducedMotion/);
  assert.match(fill, /progress\.set\(0\.36\)/);
  assert.match(provider, /addEventListener\("popstate"/);
  assert.match(provider, /NAVIGATION_TIMEOUT_MS = 45_000/);
});

test("service data maps existing Prisma fields into a public contract and hides unsafe links", () => {
  const record = {
    id: "service-1",
    title: "Web Application Development",
    slug: "web-application-development",
    shortDescription: "Responsive web applications.",
    fullDescription: "Existing service offer text.",
    icon: "code",
    features: {
      problems: ["Slow workflows", 3],
      deliverables: ["Application", "Documentation"],
      projects: [
        { name: "Portfolio project", liveUrl: "https://portfolio.example/", repoUrl: "javascript:alert(1)" },
        { name: "Invalid item", liveUrl: "https://safe.example/path", note: "Validated" },
      ],
      technologies: ["Next.js", "Neon"],
    },
    featured: true,
    status: "PUBLISHED",
    sortOrder: 20,
  } satisfies ServiceRecord;
  const service = mapServiceRecord(record);
  assert.equal(service.tier, "core");
  assert.equal(service.visible, true);
  assert.equal(service.order, 20);
  assert.deepEqual(service.detail.problems, ["Slow workflows"]);
  assert.deepEqual(service.detail.deliverables, ["Application", "Documentation"]);
  assert.deepEqual(service.detail.projects, [
    { name: "Portfolio project", liveUrl: "https://portfolio.example/" },
    { name: "Invalid item", liveUrl: "https://safe.example/path", note: "Validated" },
  ]);
  assert.equal(safeServiceExternalUrl("http://unsafe.example"), undefined);
  assert.equal(safeServiceExternalUrl("https://user:password@safe.example"), undefined);
});

test("service management accepts typed fields, maps display tiers safely, and preserves legacy JSON details", () => {
  const input = {
    title: "Service Design",
    slug: "service-design",
    summary: "A concise summary.",
    icon: "layers",
    tier: "supporting",
    status: "DRAFT",
    order: 30,
    detail: { offer: "", problems: [], deliverables: [], projects: [], technologies: [] },
  };
  const parsed = serviceInputSchema.safeParse(input);
  assert.equal(parsed.success, true);
  assert.equal(slugifyServiceTitle("Service Design"), "service-design");
  assert.equal(serviceInputSchema.safeParse({ ...input, slug: "Bad Slug" }).success, false);
  assert.equal(serviceInputSchema.safeParse({ ...input, detail: { ...input.detail, projects: [{ name: "Example", liveUrl: "javascript:alert(1)" }] } }).success, false);
  if (!parsed.success) return;

  const merged = mergeServiceFeatures(parsed.data, { customExistingField: "keep", problems: ["prior data"] });
  const mergedObject = merged as Prisma.InputJsonObject;
  assert.equal(mergedObject.customExistingField, "keep");
  assert.deepEqual(mergedObject.problems, []);
  const legacy = mergeServiceFeatures(parsed.data, ["Existing feature"]);
  assert.deepEqual((legacy as Prisma.InputJsonObject).legacyFeatures, ["Existing feature"]);
});

test("public and Admin service flows use Neon rows and the existing owner request guard", async () => {
  const [data, publicSection, dialog, route, styles, globalStyles] = await Promise.all([
    readFile(new URL("../src/lib/services.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/services/ServicesSection.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/services/ServiceDialog.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/services/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/services/ServicesSection.module.css", import.meta.url), "utf8"),
    readFile(new URL("../src/index.css", import.meta.url), "utf8"),
  ]);
  assert.match(data, /where: \{ status: PublishStatus\.PUBLISHED \}/);
  assert.match(data, /orderBy: sortOrder\(\)/);
  assert.match(publicSection, /getServices\(\)/);
  assert.match(dialog, /showModal\(\)/);
  assert.match(dialog, /event\.target === event\.currentTarget/);
  assert.match(dialog, /if \(!dialog\.open\) dialog\.showModal\(\)/);
  assert.doesNotMatch(dialog, /return \(\) => \{[\s\S]*?dialog\.close\(\)/);
  assert.match(dialog, /restoreFocusRef\.current = false/);
  assert.match(dialog, /lenis\?\.scrollTo\("#contact"\)/);
  assert.match(dialog, /data-lenis-prevent/);
  assert.ok(dialog.indexOf('title="Technologies"') < dialog.indexOf("Relevant projects"));
  assert.match(styles, /\.dialog\s*\{[^}]*border-radius:\s*var\(--radius-card\)/);
  assert.match(styles, /\.dialog\s*\{[^}]*overflow:\s*hidden/);
  assert.match(styles, /\.dialogContent\s*\{[^}]*overflow-y:\s*auto[^}]*overscroll-behavior:\s*contain/);
  assert.match(globalStyles, /html:has\(\.portfolio-site\)\s*\{[^}]*scrollbar-color:/);
  assert.match(globalStyles, /::-webkit-scrollbar-thumb:hover/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /getAdminAccess\(\)/);
});

const validContactSubmission = {
  name: "Kazi Mayzid",
  email: " Visitor@Example.com ",
  inquiryType: "JOB_OPPORTUNITY",
  message: "I would like to discuss a role on my product team.",
  website: "",
};

function makeContactRequest(
  body: unknown,
  headers: Record<string, string> = {},
  method = "POST",
) {
  return new Request("https://portfolio.example/api/contact", {
    method,
    headers: {
      origin: "https://portfolio.example",
      host: "portfolio.example",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
      "idempotency-key": "contact-submit-123456789abcdef",
      ...headers,
    },
    body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeAdminMessageRequest(path: string, method = "GET", body?: unknown) {
  return new Request(`https://portfolio.example${path}`, {
    method,
    headers: method === "PATCH" ? { "content-type": "application/json" } : undefined,
    body: method === "PATCH" ? JSON.stringify(body) : undefined,
  });
}

type ContactMessageApiDependencies = Parameters<typeof createContactMessageHandlers>[0];

function makeAdminMessageHandlers(overrides: Partial<ContactMessageApiDependencies> = {}) {
  const emptyResult: ContactMessageListResult = { messages: [], page: 1, pageSize: 20, total: 0, pages: 1 };
  return createContactMessageHandlers({
    authorize: async () => ({ user: { id: "owner-user", email: "owner@example.com" } }),
    isSameOrigin: () => true,
    getOverview: async () => ({ total: 0, newMessages: 0, read: 0, replied: 0, archived: 0 }),
    list: async () => emptyResult,
    get: async () => null,
    updateStatus: async (_id, status) => ({ status }),
    remove: async () => undefined,
    ...overrides,
  });
}

test("contact submission schema normalizes valid fields and rejects invalid field values", () => {
  const parsed = contactSubmissionSchema.safeParse(validContactSubmission);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.name, "Kazi Mayzid");
    assert.equal(parsed.data.email, "visitor@example.com");
    assert.equal(parsed.data.inquiryType, "JOB_OPPORTUNITY");
  }

  for (const input of [
    { ...validContactSubmission, name: " " },
    { ...validContactSubmission, name: "A" },
    { ...validContactSubmission, email: "not-an-email" },
    { ...validContactSubmission, email: "  " },
    { ...validContactSubmission, message: " " },
    { ...validContactSubmission, message: "too short" },
    { ...validContactSubmission, message: "x".repeat(5001) },
    { ...validContactSubmission, inquiryType: "UNSUPPORTED" },
    { ...validContactSubmission, status: "READ" },
    { ...validContactSubmission, website: "https://spam.example" },
  ]) {
    assert.equal(contactSubmissionSchema.safeParse(input).success, false);
  }

  const filledHoneypot = contactSubmissionSchema.safeParse({ ...validContactSubmission, website: "https://autofilled.example" });
  assert.equal(filledHoneypot.success, false);
  if (!filledHoneypot.success) assert.deepEqual(filledHoneypot.error.issues[0]?.path, ["website"]);
});

test("contact API accepts only same-origin JSON POST requests and enforces request size", async () => {
  const submit = async () => ({ status: "created" as const, contactMessageId: "message-1", notificationId: "outbox-1" });
  const nonPost = await handleContactPost(makeContactRequest({}, {}, "GET"), { isSameOrigin: () => true, submit });
  assert.equal(nonPost.status, 405);

  const wrongOrigin = await handleContactPost(makeContactRequest(validContactSubmission), { isSameOrigin: () => false, submit });
  assert.equal(wrongOrigin.status, 403);

  const wrongContentType = await handleContactPost(
    makeContactRequest(validContactSubmission, { "content-type": "text/plain" }),
    { isSameOrigin: () => true, submit },
  );
  assert.equal(wrongContentType.status, 415);

  const oversized = await handleContactPost(
    makeContactRequest("{}", { "content-length": "24577" }),
    { isSameOrigin: () => true, submit },
  );
  assert.equal(oversized.status, 413);

  const invalidJson = await handleContactPost(
    makeContactRequest("not json"),
    { isSameOrigin: () => true, submit },
  );
  assert.equal(invalidJson.status, 400);
});

test("contact API handles honeypot and validation failures without saving", async () => {
  let submitCalls = 0;
  const dependencies = {
    isSameOrigin: () => true,
    submit: async () => { submitCalls += 1; return { status: "created" as const, contactMessageId: "message-1", notificationId: "outbox-1" }; },
  };

  const honey = await handleContactPost(makeContactRequest({ ...validContactSubmission, website: "filled by a bot" }), dependencies);
  assert.equal(honey.status, 400);
  assert.equal(submitCalls, 0);

  const invalid = await handleContactPost(makeContactRequest({ ...validContactSubmission, email: "bad" }), dependencies);
  assert.equal(invalid.status, 400);
  assert.deepEqual((await invalid.json()).fieldErrors, { email: "Enter a valid email address." });
  assert.equal(submitCalls, 0);
});

test("contact API validates and forwards an optional request idempotency key", async () => {
  let receivedKey: string | undefined;
  const response = await handleContactPost(makeContactRequest(validContactSubmission), {
    isSameOrigin: () => true,
    submit: async (_input, key) => {
      receivedKey = key;
      return { status: "created", contactMessageId: "message-1", notificationId: "outbox-1" };
    },
  });
  assert.equal(response.status, 201);
  assert.equal(receivedKey, "contact-submit-123456789abcdef");
  const invalidKey = await handleContactPost(makeContactRequest(validContactSubmission, { "idempotency-key": "bad" }), {
    isSameOrigin: () => true,
    submit: async () => { throw new Error("invalid keys must be rejected before persistence"); },
  });
  assert.equal(invalidKey.status, 400);
});

test("contact API reports persistence and rate-limit results without false success or internal errors", async () => {
  const limited = await handleContactPost(makeContactRequest(validContactSubmission), {
    isSameOrigin: () => true,
    submit: async () => ({ status: "rate-limited" }),
  });
  assert.equal(limited.status, 429);

  const unavailable = await handleContactPost(makeContactRequest(validContactSubmission), {
    isSameOrigin: () => true,
    submit: async () => { throw new Error("private database details"); },
  });
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /private database details/);

  const persisted = await handleContactPost(makeContactRequest(validContactSubmission), {
    isSameOrigin: () => true,
    submit: async (input) => {
      assert.equal(input.email, "visitor@example.com");
      return { status: "created", contactMessageId: "message-1", notificationId: "outbox-1" };
    },
  });
  assert.equal(persisted.status, 201);
  assert.equal((await persisted.json()).success, true);
});

test("contact persistence failure logs only safe development diagnostics and keeps the visitor response generic", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalConsoleError = console.error;
  const messages: string[] = [];
  Reflect.set(process.env, "NODE_ENV", "development");
  console.error = (...args: unknown[]) => { messages.push(args.map(String).join(" ")); };

  try {
    const driverCause = Object.assign(new Error("visitor@example.invalid and private message"), {
      kind: "UnsupportedNativeDataType",
    });
    const prismaError = Object.assign(new Error("Prisma query failed"), {
      name: "PrismaClientKnownRequestError",
      code: "P2010",
      meta: { driverAdapterError: { name: "DriverAdapterError", cause: driverCause } },
    });
    const response = await handleContactPost(makeContactRequest(validContactSubmission), {
      isSameOrigin: () => true,
      submit: async () => { throw new ContactPersistenceFailure("advisory_lock", prismaError); },
    });

    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "We couldn't send your message right now. Please try again later.");
    assert.equal(messages.length, 1);
    const diagnostic = JSON.parse(messages[0] ?? "{}") as Record<string, unknown>;
    assert.deepEqual(diagnostic, {
      event: "contact_submission_failed",
      stage: "advisory_lock",
      errorName: "PrismaClientKnownRequestError",
      prismaCode: "P2010",
      driverErrorKind: "UnsupportedNativeDataType",
      safeMessage: "The database adapter could not decode a result type returned by the query.",
    });
    assert.doesNotMatch(messages[0] ?? "", /visitor@example\.invalid|private message/);
  } finally {
    console.error = originalConsoleError;
    if (originalNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
  }
});

test("contact persistence atomically creates the message and one notification outbox row under the existing rate limit", async () => {
  const parsed = contactSubmissionSchema.parse(validContactSubmission);
  const fixedNow = new Date("2026-12-14T00:00:00.000Z");
  let recentCount = 0;
  let createdData: unknown;
  let createCalls = 0;
  let outboxCreateCalls = 0;
  let querySql = "";
  let queryValues: unknown[] = [];
  let countWhere: unknown;
  const steps: string[] = [];
  const transaction = {
    $queryRaw: async (query: { sql: string; values: unknown[] }) => {
      steps.push("lock");
      querySql = query.sql;
      queryValues = query.values;
      return [{ acquired: 1 }];
    },
    contactMessage: {
      count: async (args: { where: unknown }) => { steps.push("count"); countWhere = args.where; return recentCount; },
      create: async (args: { data: unknown }) => { steps.push("create"); createCalls += 1; createdData = args.data; return { id: "message-1" }; },
    },
    contactNotificationOutbox: {
      create: async (args: { data: unknown }) => { steps.push("outbox"); outboxCreateCalls += 1; assert.deepEqual(args.data, { contactMessageId: "message-1" }); return { id: "outbox-1" }; },
    },
  };
  const client = {
    $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => callback(transaction),
  } as unknown as Pick<PrismaClient, "$transaction">;

  const result = await submitContactMessage(parsed, client, fixedNow);
  assert.deepEqual(result, { status: "created", contactMessageId: "message-1", notificationId: "outbox-1" });
  assert.match(querySql, /WITH lock_acquired AS MATERIALIZED/);
  assert.match(querySql, /pg_advisory_xact_lock\(hashtextextended\(\?, 0\)\)/);
  assert.match(querySql, /SELECT 1::integer AS acquired/);
  assert.deepEqual(queryValues, [parsed.email]);
  assert.deepEqual(steps, ["lock", "count", "create", "outbox"]);
  assert.deepEqual(countWhere, {
    email: "visitor@example.com",
    createdAt: { gte: new Date(fixedNow.getTime() - CONTACT_SUBMISSION_WINDOW_MS) },
  });
  assert.deepEqual(createdData, {
    name: "Kazi Mayzid",
    email: "visitor@example.com",
    inquiryType: "JOB_OPPORTUNITY",
    message: "I would like to discuss a role on my product team.",
  });
  assert.equal(createCalls, 1);
  assert.equal(outboxCreateCalls, 1);
  assert.equal("status" in (createdData as Record<string, unknown>), false);
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(schema, /status\s+ContactMessageStatus\s+@default\(NEW\)/);
  assert.match(schema, /inquiryType\s+ContactInquiryType\s+@default\(GENERAL_INQUIRY\)/);

  recentCount = CONTACT_SUBMISSION_LIMIT;
  createdData = undefined;
  createCalls = 0;
  outboxCreateCalls = 0;
  steps.length = 0;
  assert.deepEqual(await submitContactMessage(parsed, client, fixedNow), { status: "rate-limited" });
  assert.equal(createdData, undefined);
  assert.equal(createCalls, 0);
  assert.equal(outboxCreateCalls, 0);
  assert.deepEqual(steps, ["lock", "count"]);
});

test("contact request idempotency reuses one message/outbox and rejects reuse with different content", async () => {
  const parsed = contactSubmissionSchema.parse(validContactSubmission);
  const idempotencyKey = "contact-submit-123456789abcdef";
  const values: string[] = [];
  let findArgs: unknown;
  let createCalls = 0;
  const existing = {
    id: "existing-message",
    name: parsed.name,
    email: parsed.email,
    inquiryType: parsed.inquiryType,
    message: parsed.message,
    notifications: [{ id: "existing-outbox" }],
  };
  const transaction = {
    $queryRaw: async (query: { sql: string; values: unknown[] }) => { values.push(query.sql); return [{ acquired: 1 }]; },
    contactMessage: {
      findUnique: async (args: unknown) => { findArgs = args; return existing; },
      count: async () => { throw new Error("duplicate request must bypass new-submission rate count"); },
      create: async () => { createCalls += 1; return { id: "new-message" }; },
    },
    contactNotificationOutbox: { create: async () => { throw new Error("duplicate must reuse its outbox"); } },
  };
  const client = { $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => callback(transaction) } as unknown as PrismaClient;
  assert.deepEqual(await submitContactMessage(parsed, client, new Date("2026-12-16T00:00:00Z"), idempotencyKey), {
    status: "created", contactMessageId: "existing-message", notificationId: "existing-outbox",
  });
  assert.equal(values.length, 2);
  assert.match(values[1] ?? "", /hashtextextended\(\?, 0\)/);
  assert.deepEqual((findArgs as { where: unknown }).where, { submissionKey: idempotencyKey });
  assert.equal(createCalls, 0);

  existing.message = "Different content under the same idempotency key.";
  const conflict = await submitContactMessage(parsed, client, new Date("2026-12-16T00:00:00Z"), idempotencyKey);
  assert.deepEqual(conflict, { status: "idempotency-conflict" });
});

test("contact persistence reports safe failure stages without exposing the original error", async () => {
  const parsed = contactSubmissionSchema.parse(validContactSubmission);
  const sensitiveMessage = "private email visitor@example.com and message content";
  const makeClient = (failureStage: "transaction" | "advisory_lock" | "count_query" | "create_query" | "outbox_create") => {
    const transaction = {
      $queryRaw: async () => {
        if (failureStage === "advisory_lock") throw Object.assign(new Error(sensitiveMessage), { code: "42501" });
        return [];
      },
      contactMessage: {
        count: async () => {
          if (failureStage === "count_query") throw Object.assign(new Error(sensitiveMessage), { code: "42P01" });
          return 0;
        },
        create: async () => {
          if (failureStage === "create_query") throw Object.assign(new Error(sensitiveMessage), { code: "23502" });
          return { id: "message-1" };
        },
      },
      contactNotificationOutbox: {
        create: async () => {
          if (failureStage === "outbox_create") throw Object.assign(new Error(sensitiveMessage), { code: "23502" });
          return { id: "outbox-1" };
        },
      },
    };
    return {
      $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => {
        if (failureStage === "transaction") throw new Error(sensitiveMessage);
        return callback(transaction);
      },
    } as unknown as Pick<PrismaClient, "$transaction">;
  };

  for (const stage of ["transaction", "advisory_lock", "count_query", "create_query", "outbox_create"] as const) {
    await assert.rejects(
      submitContactMessage(parsed, makeClient(stage)),
      (error: unknown) => error instanceof ContactPersistenceFailure
        && error.stage === stage
        && !error.message.includes("visitor@example.com")
        && !error.message.includes("message content"),
    );
  }
});

test("contact message and notification outbox both roll back when the outbox insert fails", async () => {
  const committed: string[] = [];
  const transaction = {
    $queryRaw: async () => [],
    contactMessage: {
      count: async () => 0,
      create: async () => { committed.push("staged-message"); return { id: "message-rollback" }; },
    },
    contactNotificationOutbox: {
      create: async () => { throw new Error("synthetic outbox failure"); },
    },
  };
  const client = {
    $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => {
      const staged: string[] = [];
      const tx = {
        ...transaction,
        contactMessage: {
          ...transaction.contactMessage,
          create: async () => { staged.push("message"); return { id: "message-rollback" }; },
        },
      };
      const result = await callback(tx);
      committed.push(...staged);
      return result;
    },
  } as unknown as PrismaClient;
  await assert.rejects(submitContactMessage(contactSubmissionSchema.parse(validContactSubmission), client), (error: unknown) =>
    error instanceof ContactPersistenceFailure && error.stage === "outbox_create");
  assert.deepEqual(committed, []);
});

const telegramTestEnv = {
  DATABASE_URL: "postgresql://user:secret@ep-test-pooler.region.aws.neon.tech/db?sslmode=require",
  TELEGRAM_BOT_TOKEN: "123456:abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMN",
  TELEGRAM_CHAT_ID: "123456789",
  NEXT_PUBLIC_SITE_URL: "https://portfolio.example",
};

function telegramResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

test("Telegram configuration treats missing and partial values safely", () => {
  assert.deepEqual(resolveTelegramConfiguration({}), { kind: "missing" });
  assert.deepEqual(resolveTelegramConfiguration({ TELEGRAM_BOT_TOKEN: telegramTestEnv.TELEGRAM_BOT_TOKEN }), { kind: "incomplete" });
  assert.deepEqual(resolveTelegramConfiguration({ ...telegramTestEnv, TELEGRAM_CHAT_ID: "@public-channel" }), { kind: "incomplete" });
  assert.deepEqual(resolveTelegramConfiguration(telegramTestEnv), {
    kind: "ready", token: telegramTestEnv.TELEGRAM_BOT_TOKEN, chatId: telegramTestEnv.TELEGRAM_CHAT_ID,
  });
  assert.equal(parseServerEnv({ ...telegramTestEnv }).TELEGRAM_CHAT_ID, telegramTestEnv.TELEGRAM_CHAT_ID);
});

test("Telegram client posts plain text, returns message ID, and handles provider failure classes safely", async () => {
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  const sent = await sendTelegramMessage(telegramTestEnv.TELEGRAM_BOT_TOKEN, telegramTestEnv.TELEGRAM_CHAT_ID, "New contact", {
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return telegramResponse(200, { ok: true, result: { message_id: 773 } });
    },
  });
  assert.deepEqual(sent, { kind: "accepted", messageId: 773 });
  assert.match(requestUrl, /https:\/\/api\.telegram\.org\/bot.+\/sendMessage/);
  assert.equal(requestInit?.method, "POST");
  assert.deepEqual(JSON.parse(String(requestInit?.body)), { chat_id: telegramTestEnv.TELEGRAM_CHAT_ID, text: "New contact" });
  assert.doesNotMatch(String(requestInit?.body), /parse_mode/);

  const unauthorized = await sendTelegramMessage("secret-token", "987", "text", { fetchImpl: async () => telegramResponse(401, { ok: false, error_code: 401, description: "secret details" }) });
  assert.deepEqual(unauthorized, { kind: "failed", code: "TELEGRAM_UNAUTHORIZED", retryable: false });
  const badChat = await sendTelegramMessage("secret-token", "987", "text", { fetchImpl: async () => telegramResponse(400, { ok: false, error_code: 400, description: "chat not found" }) });
  assert.deepEqual(badChat, { kind: "failed", code: "TELEGRAM_BAD_REQUEST", retryable: false });
  const limited = await sendTelegramMessage("secret-token", "987", "text", { fetchImpl: async () => telegramResponse(429, { ok: false, error_code: 429, parameters: { retry_after: 9 } }) });
  assert.deepEqual(limited, { kind: "failed", code: "TELEGRAM_RATE_LIMITED", retryable: true, retryAfterSeconds: 9 });
  const unavailable = await sendTelegramMessage("secret-token", "987", "text", { fetchImpl: async () => telegramResponse(503, { ok: false, error_code: 503 }) });
  assert.deepEqual(unavailable, { kind: "failed", code: "TELEGRAM_PROVIDER_UNAVAILABLE", retryable: true });
  const malformed = await sendTelegramMessage("secret-token", "987", "text", { fetchImpl: async () => new Response("not-json", { status: 200 }) });
  assert.deepEqual(malformed, { kind: "unknown", code: "TELEGRAM_RESPONSE_UNCONFIRMED" });
  const timeout = await sendTelegramMessage("secret-token", "987", "text", {
    timeoutMs: 1,
    fetchImpl: async (_input, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("secret URL and token")), { once: true });
    }),
  });
  assert.deepEqual(timeout, { kind: "unknown", code: "TELEGRAM_NETWORK_OUTCOME_UNKNOWN" });
});

function makeNotificationClient(initialStatus = "PENDING", initialAttempts = 0) {
  const row = {
    id: "outbox-1",
    eventType: "OWNER_NEW_CONTACT",
    status: initialStatus,
    attemptCount: initialAttempts,
    nextAttemptAt: new Date("2026-12-16T00:00:00.000Z"),
    lastAttemptAt: null as Date | null,
    leaseUntil: null as Date | null,
    acceptedAt: null as Date | null,
    telegramMessageId: null as number | null,
    lastErrorCode: null as string | null,
    contactMessage: {
      name: "Visitor <unsafe>",
      email: "visitor@example.com",
      inquiryType: "JOB_OPPORTUNITY",
      message: `<hello>${"a".repeat(600)}`,
      createdAt: new Date("2026-12-16T00:00:00.000Z"),
    },
  };
  let claimCount = 0;
  let fencedWriteMisses = 0;
  const updateMany = async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
    const expectedStatus = args.where.status;
    const statusMatches = typeof expectedStatus === "string"
      ? row.status === expectedStatus
      : expectedStatus && typeof expectedStatus === "object" && "in" in expectedStatus
        ? (expectedStatus.in as string[]).includes(row.status)
        : true;
    const expectedAttempt = args.where.attemptCount;
    const attemptMatches = typeof expectedAttempt === "number"
      ? row.attemptCount === expectedAttempt
      : expectedAttempt && typeof expectedAttempt === "object" && "lt" in expectedAttempt
        ? row.attemptCount < Number(expectedAttempt.lt)
        : true;
    if (args.where.leaseUntil) {
      const leaseLimit = (args.where.leaseUntil as { lte?: Date }).lte;
      if (statusMatches && attemptMatches && row.status === "PROCESSING" && leaseLimit && row.leaseUntil && row.leaseUntil <= leaseLimit) {
        Object.assign(row, args.data);
        return { count: 1 };
      }
      return { count: 0 };
    }
    if (args.data.status === "PROCESSING") {
      const due = (args.where.nextAttemptAt as { lte?: Date } | undefined)?.lte;
      if (!statusMatches || !attemptMatches || (due && row.nextAttemptAt > due)) return { count: 0 };
      claimCount += 1;
      row.status = "PROCESSING";
      row.attemptCount += 1;
      row.lastAttemptAt = args.data.lastAttemptAt as Date;
      row.leaseUntil = args.data.leaseUntil as Date;
      return { count: 1 };
    }
    if (!statusMatches || !attemptMatches) {
      if (expectedStatus === "PROCESSING" && typeof expectedAttempt === "number") fencedWriteMisses += 1;
      return { count: 0 };
    }
    const leaseLimit = (args.where.leaseUntil as { lte?: Date } | undefined)?.lte;
    if (leaseLimit && (!row.leaseUntil || row.leaseUntil > leaseLimit)) return { count: 0 };
    Object.assign(row, args.data);
    if (typeof args.data.attemptCount === "object" && args.data.attemptCount && "increment" in args.data.attemptCount) {
      row.attemptCount += Number((args.data.attemptCount as { increment: number }).increment);
    }
    return { count: 1 };
  };
  const client = {
    contactNotificationOutbox: {
      updateMany,
      findUnique: async () => ({ ...row, contactMessage: { ...row.contactMessage } }),
    },
    $transaction: async <T>(callback: (transaction: { contactNotificationOutbox: { updateMany: typeof updateMany; findUnique: (args?: unknown) => Promise<typeof row> } }) => Promise<T>) => callback({
      contactNotificationOutbox: { updateMany, findUnique: async () => ({ ...row, contactMessage: { ...row.contactMessage } }) },
    }),
  } as unknown as PrismaClient;
  return { client, row, getClaimCount: () => claimCount, getFencedWriteMisses: () => fencedWriteMisses };
}

test("notification processing atomically claims, sends after the claim transaction, and persists Telegram acceptance", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const fixture = makeNotificationClient();
  const events: string[] = [];
  const result = await processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: fixedNow,
    send: async (_token, _chatId, text) => {
      events.push("send");
      assert.match(text, /Open Admin Inbox:\nhttps:\/\/portfolio\.example\/admin\/messages/);
      assert.match(text, /Visitor <unsafe>/);
      assert.ok(text.length < 4096);
      assert.ok(text.length < 1000);
      return { kind: "accepted", messageId: 891 };
    },
  });
  assert.deepEqual(result, { status: "SENT" });
  assert.deepEqual(events, ["send"]);
  assert.equal(fixture.row.status, "SENT");
  assert.equal(fixture.row.telegramMessageId, 891);
  assert.equal(fixture.row.acceptedAt, fixedNow);
  assert.equal(fixture.row.leaseUntil, null);
  assert.equal(fixture.getClaimCount(), 1);
});

test("concurrent workers cannot both claim and send the same notification", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const fixture = makeNotificationClient();
  let sends = 0;
  const options = {
    client: fixture.client,
    env: telegramTestEnv,
    now: fixedNow,
    send: async () => { sends += 1; return { kind: "accepted" as const, messageId: 900 }; },
  };
  await Promise.all([
    processContactNotification("outbox-1", options),
    processContactNotification("outbox-1", options),
  ]);
  assert.equal(sends, 1);
  assert.equal(fixture.getClaimCount(), 1);
  assert.equal(fixture.row.status, "SENT");
});

test("a delayed success from an expired attempt cannot overwrite the newer attempt or clear its lease", async () => {
  const startedAt = new Date("2026-12-16T00:01:00.000Z");
  const retryAt = new Date(startedAt.getTime() + 21_000);
  const fixture = makeNotificationClient();
  let resolveOld!: (value: { kind: "accepted"; messageId: number }) => void;
  let resolveCurrent!: (value: { kind: "accepted"; messageId: number }) => void;
  let oldSendStarted!: () => void;
  let currentSendStarted!: () => void;
  const oldStarted = new Promise<void>((resolve) => { oldSendStarted = resolve; });
  const currentStarted = new Promise<void>((resolve) => { currentSendStarted = resolve; });
  const oldResult = processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: startedAt,
    send: () => {
      oldSendStarted();
      return new Promise((resolve) => { resolveOld = resolve; });
    },
  });
  await oldStarted;
  assert.equal(fixture.row.status, "PROCESSING");
  assert.equal(fixture.row.attemptCount, 1);

  const recovered = await processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: retryAt,
    send: async () => { throw new Error("stale recovery must not send"); },
  });
  assert.deepEqual(recovered, { status: "OUTCOME_UNKNOWN" });

  const currentResult = retryContactNotification("message-1", true, fixture.client, retryAt, {
    env: telegramTestEnv,
    send: () => {
      currentSendStarted();
      return new Promise((resolve) => { resolveCurrent = resolve; });
    },
  });
  await currentStarted;
  const currentLease = fixture.row.leaseUntil;
  assert.equal(fixture.row.status, "PROCESSING");
  assert.equal(fixture.row.attemptCount, 2);

  resolveOld({ kind: "accepted", messageId: 901 });
  assert.deepEqual(await oldResult, { status: "PROCESSING" });
  assert.equal(fixture.getFencedWriteMisses(), 1);
  assert.equal(fixture.row.status, "PROCESSING");
  assert.equal(fixture.row.attemptCount, 2);
  assert.equal(fixture.row.leaseUntil, currentLease);
  assert.equal(fixture.row.telegramMessageId, null);

  resolveCurrent({ kind: "accepted", messageId: 902 });
  assert.deepEqual(await currentResult, { status: "SENT" });
  assert.equal(fixture.row.status, "SENT");
  assert.equal(fixture.row.telegramMessageId, 902);
  assert.equal(fixture.row.leaseUntil, null);
});

test("a delayed failure from an expired attempt cannot clear a newer attempt lease", async () => {
  const startedAt = new Date("2026-12-16T00:01:00.000Z");
  const retryAt = new Date(startedAt.getTime() + 21_000);
  const fixture = makeNotificationClient();
  let resolveOld!: (value: { kind: "failed"; code: string; retryable: boolean }) => void;
  let resolveCurrent!: (value: { kind: "accepted"; messageId: number }) => void;
  let oldSendStarted!: () => void;
  let currentSendStarted!: () => void;
  const oldStarted = new Promise<void>((resolve) => { oldSendStarted = resolve; });
  const currentStarted = new Promise<void>((resolve) => { currentSendStarted = resolve; });
  const oldResult = processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: startedAt,
    send: () => {
      oldSendStarted();
      return new Promise((resolve) => { resolveOld = resolve; });
    },
  });
  await oldStarted;
  await processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: retryAt,
    send: async () => { throw new Error("stale recovery must not send"); },
  });
  const currentResult = retryContactNotification("message-1", true, fixture.client, retryAt, {
    env: telegramTestEnv,
    send: () => {
      currentSendStarted();
      return new Promise((resolve) => { resolveCurrent = resolve; });
    },
  });
  await currentStarted;
  const currentLease = fixture.row.leaseUntil;

  resolveOld({ kind: "failed", code: "TELEGRAM_PROVIDER_UNAVAILABLE", retryable: true });
  assert.deepEqual(await oldResult, { status: "PROCESSING" });
  assert.equal(fixture.getFencedWriteMisses(), 1);
  assert.equal(fixture.row.status, "PROCESSING");
  assert.equal(fixture.row.attemptCount, 2);
  assert.equal(fixture.row.leaseUntil, currentLease);
  assert.equal(fixture.row.lastErrorCode, null);

  resolveCurrent({ kind: "accepted", messageId: 903 });
  assert.deepEqual(await currentResult, { status: "SENT" });
  assert.equal(fixture.row.telegramMessageId, 903);
});

test("concurrent confirmed retries can release and claim an unknown notification only once", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const fixture = makeNotificationClient("OUTCOME_UNKNOWN", 1);
  let sends = 0;
  const retry = () => retryContactNotification("message-1", true, fixture.client, fixedNow, {
    env: telegramTestEnv,
    send: async () => { sends += 1; return { kind: "accepted", messageId: 904 }; },
  });
  const results = await Promise.allSettled([retry(), retry()]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
  assert.equal(sends, 1);
  assert.equal(fixture.getClaimCount(), 1);
  assert.equal(fixture.row.attemptCount, 2);
  assert.equal(fixture.row.status, "SENT");
});

test("permanent notification failures require corrected-configuration confirmation while due transient failures remain retryable", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const permanent = makeNotificationClient("FAILED", 1);
  permanent.row.lastErrorCode = "TELEGRAM_UNAUTHORIZED";
  permanent.row.nextAttemptAt = fixedNow;
  await assert.rejects(
    retryContactNotification("message-1", false, permanent.client, fixedNow, { env: telegramTestEnv }),
    /Check and correct the Telegram configuration/,
  );
  await assert.rejects(
    retryContactNotification("message-1", false, permanent.client, fixedNow, {
      env: { ...telegramTestEnv, TELEGRAM_BOT_TOKEN: "" },
      confirmConfigurationCorrected: true,
    }),
    /Correct the Telegram and site URL configuration/,
  );
  assert.equal(permanent.getClaimCount(), 0);
  const corrected = await retryContactNotification("message-1", false, permanent.client, fixedNow, {
    env: telegramTestEnv,
    confirmConfigurationCorrected: true,
    send: async () => ({ kind: "accepted", messageId: 905 }),
  });
  assert.deepEqual(corrected, { status: "SENT" });

  const transient = makeNotificationClient("FAILED", 1);
  transient.row.lastErrorCode = "TELEGRAM_RATE_LIMITED";
  transient.row.nextAttemptAt = fixedNow;
  const retried = await retryContactNotification("message-1", false, transient.client, fixedNow, {
    env: telegramTestEnv,
    send: async () => ({ kind: "accepted", messageId: 906 }),
  });
  assert.deepEqual(retried, { status: "SENT" });
});

test("notification failure classification keeps permanent retries explicit and unknown failures closed", async () => {
  assert.equal(getContactNotificationFailureKind("TELEGRAM_RATE_LIMITED"), "transient");
  assert.equal(getContactNotificationFailureKind("TELEGRAM_CONFIGURATION_MISSING"), "configuration");
  assert.equal(getContactNotificationFailureKind("TELEGRAM_UNAUTHORIZED"), "permanent");
  assert.equal(getContactNotificationFailureKind("UNRECOGNIZED_ERROR"), "unknown");
  const ui = await readFile(new URL("../src/components/admin/messages/TelegramNotificationActions.tsx", import.meta.url), "utf8");
  assert.match(ui, /RETRY AFTER CHECKING CONFIGURATION/);
  assert.match(ui, /I CHECKED — RETRY TELEGRAM/);
  assert.match(ui, /configurationRetryEligible/);
});

test("Next App Router retry route is placed at the URL called by the Admin UI", async () => {
  const route = await readFile(new URL("../src/app/api/admin/messages/[id]/notification/route.ts", import.meta.url), "utf8");
  const ui = await readFile(new URL("../src/components/admin/messages/TelegramNotificationActions.tsx", import.meta.url), "utf8");
  assert.match(route, /export async function POST\(request: Request/);
  assert.match(route, /params: Promise<\{ id: string \}>/);
  assert.match(ui, /`\/api\/admin\/messages\/\$\{encodeURIComponent\(messageId\)\}\/notification`/);
  await assert.rejects(readFile(new URL("../src/app/api/admin/messages/'[id]'/notification/route.ts", import.meta.url)));
});

test("missing Telegram configuration keeps the outbox durable and marks a safe failure code", async () => {
  const fixture = makeNotificationClient();
  const result = await processContactNotification("outbox-1", {
    client: fixture.client,
    env: { ...telegramTestEnv, TELEGRAM_BOT_TOKEN: "", TELEGRAM_CHAT_ID: "" },
    send: async () => { throw new Error("should not call Telegram without configuration"); },
  });
  assert.deepEqual(result, { status: "FAILED" });
  assert.equal(fixture.row.lastErrorCode, "TELEGRAM_CONFIGURATION_MISSING");
  assert.equal(fixture.getClaimCount(), 0);
});

test("retryable Telegram failures store bounded retry timing and do not resend before due time", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const fixture = makeNotificationClient();
  const failed = await processContactNotification("outbox-1", {
    client: fixture.client,
    env: telegramTestEnv,
    now: fixedNow,
    send: async () => ({ kind: "failed", code: "TELEGRAM_RATE_LIMITED", retryable: true, retryAfterSeconds: 7 }),
  });
  assert.deepEqual(failed, { status: "FAILED" });
  assert.equal(fixture.row.lastErrorCode, "TELEGRAM_RATE_LIMITED");
  assert.equal(fixture.row.nextAttemptAt.getTime(), fixedNow.getTime() + 7_000);
  await assert.rejects(retryContactNotification("message-1", false, fixture.client, fixedNow, { env: telegramTestEnv }), /not eligible for retry yet/);
});

test("ambiguous Telegram outcomes require explicit retry confirmation and never auto-resend stale leases", async () => {
  const fixedNow = new Date("2026-12-16T00:01:00.000Z");
  const unknown = makeNotificationClient("OUTCOME_UNKNOWN", 1);
  await assert.rejects(retryContactNotification("message-1", false, unknown.client, fixedNow, { env: telegramTestEnv }), /Confirm that a duplicate notification may be sent/);
  assert.equal(unknown.getClaimCount(), 0);
  const confirmed = await retryContactNotification("message-1", true, unknown.client, fixedNow, {
    env: telegramTestEnv,
    send: async () => ({ kind: "accepted", messageId: 892 }),
  });
  assert.deepEqual(confirmed, { status: "SENT" });

  const stale = makeNotificationClient("PROCESSING", 1);
  // Model a lease that expired before the processing attempt recovered.
  stale.row.leaseUntil = new Date(fixedNow.getTime() - 1);
  const staleResult = await processContactNotification("outbox-1", {
    client: stale.client,
    env: telegramTestEnv,
    now: fixedNow,
    send: async () => { throw new Error("must not send an unknown attempt"); },
  });
  assert.deepEqual(staleResult, { status: "OUTCOME_UNKNOWN" });
  assert.equal(stale.row.status, "OUTCOME_UNKNOWN");
});

test("contact API returns 201 after persistence even when Telegram processing fails", async () => {
  const originalConsoleError = console.error;
  const logs: string[] = [];
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(" ")); };
  try {
    const response = await handleContactPost(makeContactRequest(validContactSubmission), {
      isSameOrigin: () => true,
      submit: async () => ({ status: "created", contactMessageId: "message-1", notificationId: "outbox-1" }),
      notify: async () => { throw new Error("token and visitor private data must not be surfaced"); },
    });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).success, true);
    assert.deepEqual(logs, ["contact_notification_processing_failed"]);
    assert.doesNotMatch(logs.join(" "), /token|visitor private data/);
  } finally {
    console.error = originalConsoleError;
  }
});

test("Admin Telegram retry route requires same-origin owner access and explicit ambiguity confirmation", async () => {
  let retryCalls = 0;
  let configurationConfirmation = false;
  const unauthorized = createContactNotificationHandlers({
    authorize: async () => ({ response: new Response(null, { status: 401 }) }),
    isSameOrigin: () => true,
    retry: async () => { retryCalls += 1; },
    getSummary: async () => null,
  });
  const makeRequest = (body: unknown) => new Request("https://portfolio.example/api/admin/messages/message-1/notification", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  assert.equal((await unauthorized.retry(makeRequest({}), "message-1")).status, 401);

  const owner = createContactNotificationHandlers({
    authorize: async () => ({ user: { id: "owner", email: "owner@example.com" } }),
    isSameOrigin: () => true,
    retry: async (_id, confirmed, configurationChecked) => {
      retryCalls += 1;
      configurationConfirmation = configurationChecked;
      if (!confirmed) throw new Error("unexpected");
    },
    getSummary: async () => ({
      id: "outbox-1", eventType: "OWNER_NEW_CONTACT", status: "SENT", attemptCount: 2,
      nextAttemptAt: new Date(), lastAttemptAt: new Date(), leaseUntil: null, acceptedAt: new Date(), telegramMessageId: 5, lastErrorCode: null,
    }),
  });
  const crossSite = createContactNotificationHandlers({
    authorize: async () => ({ user: { id: "owner", email: "owner@example.com" } }),
    isSameOrigin: () => false,
    retry: async () => { retryCalls += 1; },
    getSummary: async () => null,
  });
  assert.equal((await crossSite.retry(makeRequest({ confirmPossibleDuplicate: true }), "message-1")).status, 403);
  assert.equal((await owner.retry(makeRequest({ confirmPossibleDuplicate: true, confirmConfigurationCorrected: true }), "message-1")).status, 200);
  assert.equal(retryCalls, 1);
  assert.equal(configurationConfirmation, true);
});

test("Admin message API authorizes listing, summary, details, status changes, and deletion", async () => {
  let serviceCalls = 0;
  const denied = makeAdminMessageHandlers({
    authorize: async () => ({ response: new Response(null, { status: 401 }) }),
    list: async () => { serviceCalls += 1; return { messages: [], page: 1, pageSize: 20, total: 0, pages: 1 }; },
    getOverview: async () => { serviceCalls += 1; return { total: 0, newMessages: 0, read: 0, replied: 0, archived: 0 }; },
    get: async () => { serviceCalls += 1; return null; },
    updateStatus: async () => { serviceCalls += 1; return {}; },
    remove: async () => { serviceCalls += 1; },
  });

  assert.equal((await denied.list(makeAdminMessageRequest("/api/admin/messages"))).status, 401);
  assert.equal((await denied.summary()).status, 401);
  assert.equal((await denied.detail("cmessage1")).status, 401);
  assert.equal((await denied.update(makeAdminMessageRequest("/api/admin/messages/cmessage1", "PATCH", { status: "READ" }), "cmessage1")).status, 401);
  assert.equal((await denied.remove(makeAdminMessageRequest("/api/admin/messages/cmessage1", "DELETE"), "cmessage1")).status, 401);
  assert.equal(serviceCalls, 0);

  let capturedFilters: unknown;
  let updatedStatus = "";
  const ownerApi = makeAdminMessageHandlers({
    list: async (filters) => {
      capturedFilters = filters;
      return { messages: [], page: filters.page, pageSize: 20, total: 45, pages: 3 };
    },
    get: async () => ({ id: "cmessage1", status: "NEW" }),
    updateStatus: async (_id, status) => { updatedStatus = status; return { status }; },
    remove: async () => undefined,
  });

  const listed = await ownerApi.list(makeAdminMessageRequest("/api/admin/messages?q=alice%40example.com&status=READ&page=2"));
  assert.equal(listed.status, 200);
  assert.deepEqual(capturedFilters, { query: "alice@example.com", status: "READ", page: 2 });
  assert.equal((await ownerApi.summary()).status, 200);
  assert.equal((await ownerApi.detail("invalid.id")).status, 400);
  assert.equal((await ownerApi.detail("cmessage1")).status, 200);
  assert.equal((await ownerApi.update(makeAdminMessageRequest("/api/admin/messages/cmessage1", "PATCH", { status: "NEW" }), "cmessage1")).status, 400);
  assert.equal((await ownerApi.update(makeAdminMessageRequest("/api/admin/messages/cmessage1", "PATCH", { status: "REPLIED" }), "cmessage1")).status, 200);
  assert.equal(updatedStatus, "REPLIED");
  assert.equal((await ownerApi.remove(makeAdminMessageRequest("/api/admin/messages/cmessage1", "DELETE"), "cmessage1")).status, 204);

  const invalidFilters = await ownerApi.list(makeAdminMessageRequest("/api/admin/messages?status=UNKNOWN&page=2"));
  assert.equal(invalidFilters.status, 400);
  const missingApi = makeAdminMessageHandlers({ get: async () => null });
  assert.equal((await missingApi.detail("cmessage1")).status, 404);
  const crossSite = makeAdminMessageHandlers({ isSameOrigin: () => false });
  assert.equal((await crossSite.update(makeAdminMessageRequest("/api/admin/messages/cmessage1", "PATCH", { status: "READ" }), "cmessage1")).status, 403);
  assert.equal((await crossSite.remove(makeAdminMessageRequest("/api/admin/messages/cmessage1", "DELETE"), "cmessage1")).status, 403);
});

test("Admin message API redacts database errors from visitors", async () => {
  const originalConsoleError = console.error;
  const messages: string[] = [];
  console.error = (...args: unknown[]) => { messages.push(args.map(String).join(" ")); };
  try {
    const api = makeAdminMessageHandlers({ list: async () => { throw new Error("private SQL and sender@example.com"); } });
    const response = await api.list(makeAdminMessageRequest("/api/admin/messages"));
    assert.equal(response.status, 500);
    assert.doesNotMatch(await response.text(), /private SQL|sender@example\.com/);
    assert.deepEqual(messages, ["Admin contact message request failed."]);
  } finally {
    console.error = originalConsoleError;
  }
});

test("Admin message list searches name/email, filters status, and paginates 20 records", async () => {
  let findArgs: unknown;
  let countWhere: unknown;
  const client = { contactMessage: {
    findMany: async (args: unknown) => { findArgs = args; return []; },
    count: async (args: { where: unknown }) => { countWhere = args.where; return 45; },
  } } as unknown as Pick<PrismaClient, "contactMessage">;

  const result = await listContactMessages({ query: " Alice Example ", status: "READ", page: 2 }, client);
  assert.equal(result.page, 2);
  assert.equal(result.pageSize, 20);
  assert.equal(result.total, 45);
  assert.equal(result.pages, 3);
  assert.deepEqual(findArgs, {
    where: {
      status: "READ",
      OR: [
        { name: { contains: "Alice Example", mode: "insensitive" } },
        { email: { contains: "Alice Example", mode: "insensitive" } },
      ],
    },
    select: {
      id: true, name: true, email: true, inquiryType: true, message: true, status: true, createdAt: true,
      notifications: {
        where: { eventType: "OWNER_NEW_CONTACT" },
        take: 1,
        select: {
          id: true, eventType: true, status: true, attemptCount: true, nextAttemptAt: true,
          lastAttemptAt: true, leaseUntil: true, acceptedAt: true, telegramMessageId: true, lastErrorCode: true,
        },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: 20,
    take: 20,
  });
  assert.deepEqual(countWhere, (findArgs as { where: unknown }).where);
});

test("Admin message overview counts each persisted status with one grouped query", async () => {
  let groupArgs: unknown;
  const client = { contactMessage: {
    groupBy: async (args: unknown) => {
      groupArgs = args;
      return [
        { status: "NEW", _count: { _all: 3 } },
        { status: "READ", _count: { _all: 2 } },
        { status: "REPLIED", _count: { _all: 4 } },
        { status: "ARCHIVED", _count: { _all: 1 } },
      ];
    },
  } } as unknown as Pick<PrismaClient, "contactMessage">;
  assert.deepEqual(await getContactMessageOverview(client), { total: 10, newMessages: 3, read: 2, replied: 4, archived: 1 });
  assert.deepEqual(groupArgs, { by: ["status"], _count: { _all: true } });
});

test("Admin message status transitions preserve lifecycle timestamps and reject concurrent stale updates", async () => {
  const originalReadAt = null;
  const originalRepliedAt = null;
  let current: ContactMessageDetails = {
    id: "cmessage1",
    name: "Synthetic Sender",
    email: "sender@example.com",
    inquiryType: "OTHER",
    message: "A synthetic message with enough content for this test.",
    status: "NEW",
    subject: null,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    readAt: originalReadAt,
    repliedAt: originalRepliedAt,
    archivedAt: null,
  };
  let updateCalls = 0;
  const transaction = { contactMessage: {
    findUnique: async () => current,
    updateMany: async (args: { data: Record<string, unknown> }) => {
      updateCalls += 1;
      current = { ...current, ...args.data } as ContactMessageDetails;
      return { count: 1 };
    },
  } };
  const client = {
    contactMessage: transaction.contactMessage,
    $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => callback(transaction),
  } as unknown as Pick<PrismaClient, "$transaction" | "contactMessage">;

  const firstTime = new Date("2026-12-16T00:00:00.000Z");
  await updateContactMessageStatus("cmessage1", "READ", client, firstTime);
  assert.equal(current.status, "READ");
  assert.equal(new Date(current.readAt!).getTime(), firstTime.getTime());
  assert.equal(current.repliedAt, originalRepliedAt);

  const replyTime = new Date("2026-12-16T00:01:00.000Z");
  await updateContactMessageStatus("cmessage1", "REPLIED", client, replyTime);
  assert.equal(current.status, "REPLIED");
  assert.equal(new Date(current.readAt!).getTime(), firstTime.getTime());
  assert.equal(new Date(current.repliedAt!).getTime(), replyTime.getTime());

  const archiveTime = new Date("2026-12-16T00:02:00.000Z");
  await updateContactMessageStatus("cmessage1", "ARCHIVED", client, archiveTime);
  assert.equal(current.status, "ARCHIVED");
  assert.equal(new Date(current.readAt!).getTime(), firstTime.getTime());
  assert.equal(new Date(current.repliedAt!).getTime(), replyTime.getTime());
  assert.equal(new Date(current.archivedAt!).getTime(), archiveTime.getTime());
  await updateContactMessageStatus("cmessage1", "ARCHIVED", client, new Date("2026-12-16T00:03:00.000Z"));
  assert.equal(updateCalls, 3);

  const staleClient = {
    contactMessage: {
      findUnique: async () => current,
      updateMany: async () => ({ count: 0 }),
    },
    $transaction: async <T>(callback: (tx: typeof transaction) => Promise<T>) => callback({
      contactMessage: {
        findUnique: async () => current,
        updateMany: async () => ({ count: 0 }),
      },
    }),
  } as unknown as Pick<PrismaClient, "$transaction" | "contactMessage">;
  await assert.rejects(updateContactMessageStatus("cmessage1", "READ", staleClient), (error: unknown) => error instanceof ContactMessageError && error.status === 409);
  await assert.rejects(updateContactMessageStatus("bad.id", "READ", client), (error: unknown) => error instanceof ContactMessageError && error.status === 400);
});

test("Admin message deletion atomically rejects missing records and the workspace layout keeps the owner guard", async () => {
  const missingClient = { $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback({ contactMessage: { deleteMany: async () => ({ count: 0 }) } }) } as unknown as Pick<PrismaClient, "$transaction">;
  await assert.rejects(deleteContactMessage("cmessage1", missingClient), (error: unknown) => error instanceof ContactMessageError && error.status === 404);
  const listingPage = await readFile(new URL("../src/app/admin/(workspace)/messages/page.tsx", import.meta.url), "utf8");
  const detailPage = await readFile(new URL("../src/app/admin/(workspace)/messages/[id]/page.tsx", import.meta.url), "utf8");
  const workspaceLayout = await readFile(new URL("../src/app/admin/(workspace)/layout.tsx", import.meta.url), "utf8");
  const routeBinding = await readFile(new URL("../src/server/contact-message-routes.ts", import.meta.url), "utf8");
  const detailActions = await readFile(new URL("../src/components/admin/messages/ContactMessageActions.tsx", import.meta.url), "utf8");
  assert.match(workspaceLayout, /requireAdmin\(\)/);
  assert.doesNotMatch(listingPage, /requireAdmin\(\)/);
  assert.doesNotMatch(detailPage, /requireAdmin\(\)/);
  assert.match(routeBinding, /authorize: getAdminAccess/);
  assert.match(routeBinding, /isSameOrigin: isSameOriginMutation/);
  assert.match(detailActions, /initialStatus !== "NEW"/);
  assert.match(detailActions, /updateStatus\("READ"\)/);
  assert.match(detailActions, /ConfirmationDialog/);
  assert.match(detailActions, /window\.dispatchEvent\(new Event\("admin-messages-updated"\)\)/);
  assert.match(detailPage, /whitespace-pre-wrap/);
  assert.doesNotMatch(detailPage, /dangerouslySetInnerHTML/);
});

test("contact form exposes accessible feedback, blocks duplicates, and resets only after confirmed success", async () => {
  const source = await readFile(new URL("../src/components/contactMe/ContactMe.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(source, /submittingRef\.current \|\| !formRef\.current/);
  assert.match(source, /useState\("idle"\)/);
  assert.match(source, /Idempotency-Key/);
  assert.match(source, /disabled=\{submissionState === "submitting"\}/);
  assert.doesNotMatch(source, /isFormValid/);
  assert.match(source, /className="contact-fields" onSubmit=\{handleSubmit\} onInput=\{\(\) => \{ submissionKeyRef\.current = null; \}\} noValidate/);
  assert.match(source, /aria-invalid/);
  assert.match(source, /contact-error-\$\{name\}/);
  assert.match(source, /role=\{submissionState === "error" \? "alert" : "status"\}/);
  const confirmedSuccess = source.indexOf("if (response.status !== 201 || responseBody?.success !== true)");
  const resetForm = source.indexOf("form.reset()");
  assert.ok(confirmedSuccess >= 0 && resetForm > confirmedSuccess);
  assert.match(source, /Please try again/);
  assert.match(source, /fetch\("\/api\/contact"/);
  assert.match(source, /JSON\.stringify\(result\.data\)/);
  assert.match(source, /AsyncActionContent pending=\{submissionState === "submitting"\}/);
  assert.match(source, /aria-busy=\{submissionState === "submitting"/);
  assert.equal((source.match(/<AsyncActionContent/g) ?? []).length, 1);
  assert.match(source, /event\.preventDefault\(\)/);
  assert.match(source, /className="contact-fields" onSubmit=\{handleSubmit\} onInput=\{\(\) => \{ submissionKeyRef\.current = null; \}\} noValidate/);
  assert.match(source, /honeypotRef\.current\?\.value \?\? ""/);
  assert.match(source, /id="contact-check" type="text" tabIndex=\{-1\} autoComplete="new-password"/);
  assert.doesNotMatch(source, /id="contact-check"[^>]*\bname=/);
  assert.ok(source.indexOf("if (!result.success)") < source.indexOf('setSubmissionState("submitting")'));
  assert.match(source, /finally\s*\{\s*submittingRef\.current = false;/);
  assert.match(source, /setSubmissionState\("error"\)/);
  assert.match(source, /setSubmissionState\("success"\)/);
  assert.match(source, /if \(result\.success && statusMessage === validationErrorMessage\)/);
  assert.match(styles, /\.contact-submit\s*\{[^}]*min-width:\s*8rem[\s\S]*?\}/);
});

test("contact route, request schema, and Prisma inquiry enum stay aligned", async () => {
  const route = await readFile(new URL("../src/app/api/contact/route.ts", import.meta.url), "utf8");
  const schema = await readFile(new URL("../src/lib/contact/schema.ts", import.meta.url), "utf8");
  const prisma = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(route, /export async function POST\(request: Request\)/);
  const schemaValues = [...schema.matchAll(/^\s+"?([A-Z_]+)"?,?$/gm)].map((match) => match[1]);
  const prismaEnum = prisma.match(/enum ContactInquiryType\s*\{([\s\S]*?)\}/)?.[1];
  assert.ok(prismaEnum, "ContactInquiryType enum exists in Prisma schema");
  const prismaValues = [...prismaEnum.matchAll(/^\s+([A-Z_]+)\s*$/gm)].map((match) => match[1]);
  const inquiryValues = schemaValues.filter((value) => ["JOB_OPPORTUNITY", "FREELANCE_PROJECT", "COLLABORATION", "GENERAL_INQUIRY", "OTHER"].includes(value));
  assert.deepEqual(inquiryValues, prismaValues);
  for (const property of ["name", "email", "inquiryType", "message", "website"]) assert.match(schema, new RegExp(`\\b${property}:`));
});

test("shared async action feedback is stable, accessible, and reduced-motion aware", async () => {
  const component = await readFile(new URL("../src/components/ui/AsyncActionContent.tsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/components/ui/AsyncActionContent.module.css", import.meta.url), "utf8");
  assert.match(component, /pending\s*=\s*false/);
  assert.match(component, /pending\s*\?/);
  assert.doesNotMatch(component, /aria-hidden=\{pending\}|aria-hidden=\{!pending\}/);
  assert.equal((component.match(/className=\{styles\.spinner\}/g) ?? []).length, 1);
  assert.match(styles, /width:\s*0\.85rem/);
  assert.match(styles, /grid-area:\s*1\s*\/\s*1/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /animation:\s*none/);
});

test("theme bootstrap is external, pre-interactive, and preserves stored/system theme selection", async () => {
  const layout = await readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const themeScript = await readFile(new URL("../src/components/theme/ThemeScript.tsx", import.meta.url), "utf8");
  const bootstrap = await readFile(new URL("../public/theme-init.js", import.meta.url), "utf8");
  const themeHook = await readFile(new URL("../src/hooks/use-theme.ts", import.meta.url), "utf8");
  assert.match(layout, /<ThemeScript\s*\/>/);
  assert.match(themeScript, /<Script id="portfolio-theme-init" src="\/theme-init\.js" strategy="beforeInteractive"\s*\/>/);
  assert.match(themeScript, /if \(typeof window !== "undefined"\) return null/);
  assert.equal((themeScript.match(/portfolio-theme-init/g) ?? []).length, 1);
  assert.match(themeHook, /const KEY = "portfolio-theme"/);

  function run(stored: string | null, systemDark: boolean, storageThrows = false) {
    const classes = new Set<string>();
    const attributes = new Map<string, string>();
    const root = {
      classList: { toggle: (name: string, force: boolean) => force ? classes.add(name) : classes.delete(name) },
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      style: {} as { colorScheme?: string },
    };
    runInNewContext(bootstrap, {
      document: { documentElement: root },
      localStorage: { getItem: () => { if (storageThrows) throw new Error("storage unavailable"); return stored; } },
      window: { matchMedia: () => ({ matches: systemDark }) },
    });
    return { dark: classes.has("dark"), theme: attributes.get("data-theme"), colorScheme: root.style.colorScheme };
  }

  assert.deepEqual(run("dark", false), { dark: true, theme: "dark", colorScheme: "dark" });
  assert.deepEqual(run("light", true), { dark: false, theme: "light", colorScheme: "light" });
  assert.deepEqual(run(null, true), { dark: true, theme: "dark", colorScheme: "dark" });
  assert.deepEqual(run(null, false), { dark: false, theme: "light", colorScheme: "light" });
  assert.deepEqual(run(null, true, true), { dark: true, theme: "dark", colorScheme: "dark" });
});

test("portfolio fonts are bundled locally with existing family variables and weights", async () => {
  const layout = await readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const globalCss = await readFile(new URL("../src/index.css", import.meta.url), "utf8");
  const outfitCss = await readFile(new URL("../node_modules/@fontsource-variable/outfit/wght.css", import.meta.url), "utf8");
  const interCss = await readFile(new URL("../node_modules/@fontsource-variable/inter/wght.css", import.meta.url), "utf8");
  const adminCss = await readFile(new URL("../src/app/admin/hud.css", import.meta.url), "utf8");

  assert.doesNotMatch(layout, /next\/font\/google/);
  assert.match(layout, /@fontsource-variable\/outfit\/wght\.css/);
  assert.match(layout, /@fontsource-variable\/inter\/wght\.css/);
  assert.doesNotMatch(globalCss, /fonts\.css|@fontsource-variable\/(?:outfit|inter)\/files/);
  assert.match(outfitCss, /url\(\.\/files\/outfit-latin-wght-normal\.woff2\)/);
  assert.match(interCss, /url\(\.\/files\/inter-latin-wght-normal\.woff2\)/);
  assert.equal((outfitCss.match(/font-display:\s*swap/g) ?? []).length, 2);
  assert.equal((interCss.match(/font-display:\s*swap/g) ?? []).length, 7);
  assert.equal((outfitCss.match(/font-weight:\s*100 900/g) ?? []).length, 2);
  assert.equal((interCss.match(/font-weight:\s*100 900/g) ?? []).length, 7);
  assert.match(globalCss, /--font-outfit:\s*"Outfit Variable",/);
  assert.match(globalCss, /--font-inter-local:\s*"Inter Variable",/);
  assert.match(globalCss, /--public-font-display:\s*var\(--font-outfit\)/);
  assert.match(globalCss, /--public-font-body:\s*var\(--font-inter-local\)/);
  assert.doesNotMatch(globalCss + adminCss, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  for (const family of ["orbitron", "rajdhani"]) {
    for (const weight of [400, 500, 600, 700]) {
      assert.match(adminCss, new RegExp(`@import "@fontsource/${family}/latin-${weight}\\.css"`));
    }
  }
});

test("async mutation controls use pending feedback and synchronous duplicate guards", async () => {
  const files = [
    "../src/components/admin/AboutSettingsManager.tsx",
    "../src/components/admin/AdminSignOut.tsx",
    "../src/components/admin/AssetManager.tsx",
    "../src/components/admin/HeroSettingsManager.tsx",
    "../src/components/admin/messages/ContactMessageActions.tsx",
    "../src/components/admin/messages/MessageRefreshButton.tsx",
    "../src/components/admin/messages/TelegramNotificationActions.tsx",
    "../src/components/admin/projects/ProjectForm.tsx",
    "../src/components/admin/projects/ProjectMediaManager.tsx",
    "../src/components/admin/projects/ProjectRowActions.tsx",
    "../src/components/admin/services/ServiceForm.tsx",
    "../src/components/admin/ui/ConfirmationDialog.tsx",
    "../src/components/auth/SignInForm.tsx",
    "../src/components/auth/ForgotPasswordForm.tsx",
    "../src/components/auth/SetInitialPassword.tsx",
  ];
  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.match(source, /AuthButton|AsyncActionContent|<AsyncActionContent/, `${file} uses a shared async button`);
    assert.match(source, /aria-busy/, `${file} exposes busy state`);
    assert.match(source, /Ref\.current|\.current\.begin\(\)|KeysRef\.current/, `${file} guards duplicate requests synchronously`);
  }
  const theme = await readFile(new URL("../src/components/navbar/ThemeToggle.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(theme, /AsyncActionContent|spinner/i);
});

test("public WhatsApp links require a configured international number and safely encode the message", () => {
  assert.equal(getPublicWhatsAppUrl([]), null);
  const link = buildWhatsAppUrl("+44 (20) 7946-0958", "Hello there & thanks!");
  assert.ok(link);
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, "https://wa.me/442079460958");
  assert.equal(url.searchParams.get("text"), "Hello there & thanks!");
  assert.equal(buildWhatsAppUrl("12345", "Hello"), null);
  assert.equal(new URL(buildWhatsAppUrl("01712345678", "Hello")!).pathname, "/8801712345678");
  assert.equal(new URL(buildWhatsAppUrl("+880 (0) 1712-345678", "Hello")!).pathname, "/8801712345678");
});

test("public WhatsApp sidebar uses only visible Admin-managed wa.me profiles", () => {
  assert.equal(getPublicWhatsAppUrl([]), null);
  assert.equal(getPublicWhatsAppUrl([{ platform: "whatsapp", href: "https://wa.me/8801712345678?text=Hello%20there" }]), "https://wa.me/8801712345678?text=Hello%20there");
  for (const href of ["http://wa.me/8801712345678", "https://wa.me/01712345678", "https://evil.example/8801712345678", "https://wa.me/8801712345678?redirect=https://evil.example", "https://wa.me/8801712345678#fragment"]) {
    assert.equal(getPublicWhatsAppUrl([{ platform: "whatsapp", href }]), null, `${href} must be rejected`);
  }
  assert.equal(getPublicWhatsAppUrl([{ platform: "telegram", href: "https://wa.me/8801712345678" }]), null);
});

test("public telephone link preserves the existing phone contact using the shared configuration", () => {
  assert.equal(buildTelephoneUrl(publicContactConfig.phoneNumber), "tel:+8801314033280");
  assert.equal(buildTelephoneUrl("not a phone number"), null);
});

test("public email link validates and uses the shared contact configuration", () => {
  assert.equal(buildEmailUrl(publicContactConfig.emailAddress), "mailto:kazimayzid.dev@gmail.com");
  assert.equal(buildEmailUrl("not an email"), null);
});

test("public Telegram links use only a configured or visible personal t.me profile", () => {
  assert.equal(getPublicTelegramUrl([]), null);
  assert.equal(getPublicTelegramUrl([{ platform: "telegram", href: "https://t.me/@mayzid_dev" }]), "https://t.me/mayzid_dev");
  assert.equal(getPublicTelegramUrl([{ platform: "telegram", href: "https://t.me/samplebot" }]), null);
  assert.equal(getPublicTelegramUrl([{ platform: "telegram", href: "https://t.me/mayzid_dev/joinchat" }]), null);
  assert.equal(getPublicTelegramUrl([{ platform: "github", href: "https://t.me/mayzid_dev" }]), null);
  assert.equal(getPublicTelegramUrl([{ platform: "telegram", href: "https://t.me/mayzid_dev_bot" }]), null);
  assert.equal(getPublicTelegramUrl([{ platform: "telegram", href: "https://t.me/contact_notification_bot" }]), null);
});

test("Admin can manage WhatsApp profiles through existing Hero Social Links settings without schema additions", async () => {
  assert.ok(socialPlatforms.includes("whatsapp"));
  assert.equal(socialLinkInputSchema.safeParse({ platform: "whatsapp", label: "WhatsApp", url: "https://wa.me/8801712345678", isVisible: true }).success, true);
  assert.equal(socialLinkInputSchema.safeParse({ platform: "telegram", label: "Telegram", url: "https://t.me/mayzid_dev", isVisible: true }).success, true);
  assert.equal(socialLinkInputSchema.safeParse({ platform: "whatsapp", label: "WhatsApp", url: "https://example.com/chat", isVisible: true }).success, false);

  const page = await readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  const component = await readFile(new URL("../src/components/contactMe/FloatingContactLinks.tsx", import.meta.url), "utf8");
  const adminPage = await readFile(new URL("../src/components/admin/HeroSettingsManager.tsx", import.meta.url), "utf8");
  const publicContact = await readFile(new URL("../src/components/contactMe/ContactMe.jsx", import.meta.url), "utf8");
  const server = await readFile(new URL("../src/server/hero-settings.ts", import.meta.url), "utf8");
  const route = await readFile(new URL("../src/app/api/admin/settings/hero/route.ts", import.meta.url), "utf8");
  const admin = await readFile(new URL("../src/components/admin/HeroSettingsManager.tsx", import.meta.url), "utf8");
  const prisma = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(page, /<FloatingContactLinks socialLinks=\{heroSettings\.socialLinks\}/);
  assert.match(component, /target="_blank" rel="noopener noreferrer"/);
  assert.match(component, /aria-label="Chat on WhatsApp"/);
  assert.match(component, /aria-label="Message me on Telegram"/);
  assert.match(admin, /whatsapp: "WhatsApp"/);
  assert.match(adminPage, /ADD WHATSAPP/);
  assert.match(adminPage, /whatsappAsset\.src/);
  assert.match(route, /heroSettingsUpdateSchema\.safeParse/);
  assert.match(route, /tx\.socialLink\.createMany/);
  assert.match(server, /where: \{ isVisible: true \}/);
  assert.match(publicContact, /getPublicWhatsAppUrl\(socialLinks\)/);
  assert.match(adminPage, /current\.some\(\(link\) => link\.platform === "whatsapp"\)/);
  assert.match(component, /if \(!whatsappUrl && !telegramUrl\) return null/);
  assert.doesNotMatch(component + publicContact, /TELEGRAM_BOT_TOKEN/);
  assert.match(prisma, /model SocialLink\s*\{[\s\S]*?platform\s+String/);
});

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

test("single-owner email configuration trims and lowercases only one valid entry", () => {
  assert.equal(normalizeEmail(" Owner@Example.com "), "owner@example.com");
  assert.deepEqual([...getAdminEmails(" Owner@Example.com ")], ["owner@example.com"]);
  assert.deepEqual([...getAdminEmails("owner@example.com,admin@example.org")], []);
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

test("Auth proxy only exposes password sign-in, sign-out, session lookup, and token-based reset", async () => {
  for (const [path, method] of [["sign-in/email", "POST"], ["sign-out", "POST"], ["get-session", "GET"], ["reset-password", "POST"]]) {
    assert.equal(await rejectPublicSignup(new Request(`https://portfolio.test/api/auth/${path}`, { method })), undefined);
  }
  for (const path of [
    "sign-up/email", "%73ign-up/email", "sign-up/anonymous", "sign-in/social", "sign-in/email-otp", "sign-in/magic-link",
    "magic-link/send", "phone-number/send-otp", "oauth2/authorize", "email-otp/send-verification-otp",
    "request-password-reset", "send-verification-otp", "verify-email", "organization/create",
  ]) {
    const rejected = await rejectPublicSignup(new Request(`https://portfolio.test/api/auth/${path}`, { method: "POST" }));
    assert.ok(rejected && [403, 404].includes(rejected.status), `${path} must not be exposed`);
  }
  assert.equal((await rejectPublicSignup(new Request("https://portfolio.test/api/auth/get-session", { method: "POST" })))?.status, 404);
  assert.ok([403, 404].includes((await rejectPublicSignup(new Request("https://portfolio.test/api/auth/sign-in/email/extra", { method: "POST" })))?.status ?? 200));
});

test("initial setup is disabled by default and unavailable to Preview deployments", () => {
  assert.equal(isInitialOwnerSetupAllowed({ VERCEL_ENV: "production", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod" }), false);
  assert.equal(isInitialOwnerSetupAllowed({ VERCEL_ENV: "preview", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), false);
  assert.equal(isInitialOwnerSetupAllowed({ VERCEL_ENV: "production", NEON_BRANCH: "development", NEON_BRANCH_ID: "br-dev", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), false);
  assert.equal(isInitialOwnerSetupAllowed({ VERCEL_ENV: "production", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), true);
  assert.equal(isInitialOwnerSetupAllowed({ NEON_BRANCH: "development", NEON_BRANCH_ID: "br-little-darkness-bix06uco", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), false);
  assert.equal(isInitialOwnerSetupAllowed({ VERCEL_ENV: "development", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), false);
  assert.equal(getInitialOwnerSetupBlockReason({ VERCEL_ENV: "production", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod" }), "setup_flag_disabled");
  assert.equal(getInitialOwnerSetupBlockReason({ VERCEL_ENV: "preview", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), "not_production_deployment");
  assert.equal(getInitialOwnerSetupBlockReason({ VERCEL_ENV: "production", NEON_BRANCH: "development", NEON_BRANCH_ID: "br-dev", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), "branch_not_production");
  assert.equal(getInitialOwnerSetupBlockReason({ VERCEL_ENV: "production", NEON_BRANCH: "production", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), "branch_id_missing");
  assert.equal(getInitialOwnerSetupBlockReason({ VERCEL_ENV: "production", NEON_BRANCH: "production", NEON_BRANCH_ID: "br-prod", NEON_ADMIN_INITIAL_SETUP_ENABLED: "true" }), null);
});

test("initial password setup requires the existing owner and no established credential password", () => {
  assert.equal(canRequestInitialPassword(null), false, "a missing owner identity cannot be provisioned by the app");
  assert.equal(canRequestInitialPassword({ verified: false, hasPasswordCredential: false }), true);
  assert.equal(canRequestInitialPassword({ verified: true, hasPasswordCredential: false }), true, "verified owners can set their first password without another OTP");
  assert.equal(canRequestInitialPassword({ verified: false, hasPasswordCredential: true }), false);
  assert.equal(canRequestInitialPassword({ verified: true, hasPasswordCredential: true }), false);
});

test("initial setup and recovery remain allowlisted without exposing identity creation", async () => {
  const previousAllowlist = process.env.NEON_ADMIN_EMAILS;
  const previousSetup = process.env.NEON_ADMIN_INITIAL_SETUP_ENABLED;
  process.env.NEON_ADMIN_EMAILS = " Owner@Example.com ";
  process.env.NEON_ADMIN_INITIAL_SETUP_ENABLED = "false";
  try {
    assert.equal(getAllowlistedAdminEmail(), "owner@example.com", "ordinary recovery stays available when initial setup is disabled");
    const [initialRoute, recoveryRoute, verificationRoute, setupUi, authRoute, ownerSource] = await Promise.all([
      readFile(new URL("../src/app/api/admin/auth/initial-password/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/app/api/admin/auth/password-reset/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/app/api/admin/auth/verify-email/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/components/auth/SetInitialPassword.tsx", import.meta.url), "utf8"),
      readFile(new URL("../src/app/api/auth/[...path]/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/server/initial-owner.ts", import.meta.url), "utf8"),
    ]);
    assert.match(initialRoute, /canRequestInitialPassword\(owner\)/);
    assert.match(initialRoute, /logSetupFailure\("environment_gate"/);
    assert.match(initialRoute, /logSetupFailure\("owner_state_lookup"/);
    assert.match(initialRoute, /logSetupFailure\("canonical_origin"/);
    assert.match(initialRoute, /logSetupFailure\("password_reset_provider"/);
    assert.doesNotMatch(initialRoute, /console\.(?:error|warn)\([^\n]*(?:error\.message|request\.url|email,|token,|password,|cookie|authorization)/i);
    assert.doesNotMatch(initialRoute, /signUp|createUser|createBranchNeonAuthNewUser/);
    assert.match(ownerSource, /if \(rows\.length !== 1\) return null/);
    assert.match(ownerSource, /a\."providerId" = 'credential'[\s\S]*a\.password IS NOT NULL[\s\S]*a\.password <> ''/);
    assert.match(recoveryRoute, /getAllowlistedAdminEmail\(\)/);
    assert.doesNotMatch(recoveryRoute, /getInitialOwnerEmail|isInitialOwnerSetupAllowed/);
    assert.match(verificationRoute, /if \(owner\.verified\) return Response\.json\(\{ ok: true, verified: true \}\)/);
    assert.ok(verificationRoute.indexOf("if (owner.verified)") < verificationRoute.indexOf("sendVerificationOtp"));
    assert.match(setupUi, /if \(result\.verified\) completePasswordReset\(\)/);
    assert.match(setupUi, /action: "verify"/);
    assert.match(authRoute, /rejectPublicSignup\(request\)/);
    assert.doesNotMatch(authRoute, /auth\.signUp/);
  } finally {
    if (previousAllowlist === undefined) delete process.env.NEON_ADMIN_EMAILS;
    else process.env.NEON_ADMIN_EMAILS = previousAllowlist;
    if (previousSetup === undefined) delete process.env.NEON_ADMIN_INITIAL_SETUP_ENABLED;
    else process.env.NEON_ADMIN_INITIAL_SETUP_ENABLED = previousSetup;
  }
});

test("auth email links use the configured canonical origin and require it in Production", () => {
  assert.equal(getAdminAuthOrigin("https://mayzid.dev/api/admin/auth/password-reset", { VERCEL_ENV: "production" }), null);
  assert.equal(getAdminAuthOrigin("https://mayzid.dev/api/admin/auth/password-reset", { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://mayzid.dev" }), "https://mayzid.dev");
  assert.equal(getAdminAuthOrigin("https://preview.example/api/admin/auth/password-reset", { VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: "https://mayzid.dev" }), null);
  assert.equal(getAdminAuthOrigin("http://localhost:3000/api/admin/auth/password-reset", {}), "http://localhost:3000");
});

test("public Admin auth pages bypass the Admin guard and redirects target the login page", async () => {
  const proxy = await readFile(fileURLToPath(new URL("../proxy.ts", import.meta.url)), "utf8");
  assert.match(proxy, /loginUrl:\s*["']\/admin\/login["']/);
  for (const path of ["/admin/login", "/admin/forgot-password", "/admin/reset-password"]) assert.ok(proxy.includes(path));
  const signInRedirect = await readFile(fileURLToPath(new URL("../src/app/auth/sign-in/page.tsx", import.meta.url)), "utf8");
  assert.match(signInRedirect, /redirect\(redirectTo\s*\?/);
  assert.match(signInRedirect, /\/admin\/login/);
});

test("the Auth catch-all delegates to the restrictive proxy and recovery pins requests to the owner", async () => {
  const authRoute = await readFile(fileURLToPath(new URL("../src/app/api/auth/[...path]/route.ts", import.meta.url)), "utf8");
  assert.match(authRoute, /rejectPublicSignup\(request\)/);
  assert.doesNotMatch(authRoute, /auth\.signUp/);
  const recoveryRoute = await readFile(fileURLToPath(new URL("../src/app/api/admin/auth/password-reset/route.ts", import.meta.url)), "utf8");
  assert.match(recoveryRoute, /getAllowlistedAdminEmail\(\)/);
  assert.match(recoveryRoute, /if \(email !== ownerEmail\) return Response\.json\(\{ ok: true \}/);
  const setupRoute = await readFile(fileURLToPath(new URL("../src/app/api/admin/auth/initial-password/route.ts", import.meta.url)), "utf8");
  assert.match(setupRoute, /if \(!owner\)/);
  assert.match(setupRoute, /canRequestInitialPassword\(owner\)/);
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
    seoTitle: "  Search title  ",
    seoDescription: "  Search summary  ",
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
    assert.equal(valid.data.seoTitle, "Search title");
    assert.equal(valid.data.seoDescription, "Search summary");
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

test("published project detail lookup restricts status and maps the ordered gallery through public media URLs", async () => {
  let queryWhere: unknown;
  let querySelect: unknown;
  const databaseProject = {
    id: "project-1",
    title: "Portfolio project",
    slug: "portfolio-project",
    category: "Web application",
    shortDescription: "A short summary",
    fullDescription: "First paragraph\n\nSecond paragraph",
    liveUrl: "https://example.com",
    repositoryUrl: null,
    tags: ["Next.js", "Neon"],
    seoTitle: "Search title",
    seoDescription: "Search description",
    publishedAt: new Date("2026-12-01T00:00:00.000Z"),
    coverMedia: { id: "cover-1", provider: MediaProvider.NEON, secureUrl: "https://private.example/cover", altText: "Cover alt" },
    galleryImages: [
      { mediaId: "gallery-1", altText: "First gallery image", sortOrder: 0, media: { provider: MediaProvider.NEON, secureUrl: "https://private.example/one" } },
      { mediaId: "gallery-2", altText: "Second gallery image", sortOrder: 1, media: { provider: MediaProvider.EXTERNAL, secureUrl: "https://images.example/two.webp" } },
    ],
  };
  const db = {
    project: {
      findFirst: async (args: { where: { slug: string; status: string }; select: Record<string, unknown> }) => {
        queryWhere = args.where;
        querySelect = args.select;
        return databaseProject;
      },
    },
  } as unknown as Parameters<typeof getPublishedProjectBySlug>[1];

  const project = await getPublishedProjectBySlug("portfolio-project", db);
  assert.deepEqual(queryWhere, { slug: "portfolio-project", status: PublishStatus.PUBLISHED });
  assert.ok(querySelect && typeof querySelect === "object");
  const selected = querySelect as Record<string, unknown>;
  for (const field of ["id", "title", "slug", "category", "shortDescription", "fullDescription", "liveUrl", "repositoryUrl", "tags", "seoTitle", "seoDescription", "publishedAt"]) {
    assert.equal(selected[field], true);
  }
  assert.ok(selected.coverMedia && typeof selected.coverMedia === "object");
  assert.ok(selected.galleryImages && typeof selected.galleryImages === "object");
  assert.equal(project?.fullDescription, "First paragraph\n\nSecond paragraph");
  assert.equal(project?.cover?.src, "/api/projects/media/cover-1");
  assert.equal(project?.cover?.alt, "Cover alt");
  assert.deepEqual(project?.gallery.map(({ alt }) => alt), ["First gallery image", "Second gallery image"]);
  assert.deepEqual(project?.gallery.map(({ src }) => src), ["/api/projects/media/gallery-1", "https://images.example/two.webp"]);
  assert.equal(project?.seoTitle, "Search title");
});

test("unpublished or missing project detail lookup returns not-found data without exposing it", async () => {
  let queryWhere: unknown;
  const db = {
    project: {
      findFirst: async (args: { where: { slug: string; status: string } }) => {
        queryWhere = args.where;
        return null;
      },
    },
  } as unknown as Parameters<typeof getPublishedProjectBySlug>[1];
  assert.equal(await getPublishedProjectBySlug("draft-project", db), null);
  assert.deepEqual(queryWhere, { slug: "draft-project", status: PublishStatus.PUBLISHED });
  assert.equal(await getPublishedProjectBySlug("invalid slug", db), null);
});

test("project metadata applies SEO overrides, fallbacks, Open Graph cover, and canonical URL", () => {
  const project: PublishedProjectDetail = {
    id: "project-1",
    slug: "portfolio-project",
    title: "Portfolio project",
    category: "Web application",
    shortDescription: "A short summary",
    fullDescription: null,
    tags: [],
    liveUrl: null,
    repositoryUrl: null,
    seoTitle: "Search title",
    seoDescription: "Search description",
    publishedAt: null,
    cover: { src: "/api/projects/media/cover-1", alt: "Cover alt", optimized: true },
    gallery: [],
  };
  const metadata = createProjectMetadata(project, new URL("https://portfolio.example/"));
  assert.equal(metadata.title, "Search title");
  assert.equal(metadata.description, "Search description");
  assert.equal(metadata.alternates?.canonical, "https://portfolio.example/projects/portfolio-project");
  assert.deepEqual(metadata.openGraph?.images, [{ url: "https://portfolio.example/api/projects/media/cover-1", alt: "Cover alt" }]);

  const fallback = createProjectMetadata({ ...project, seoTitle: null, seoDescription: null, cover: null });
  assert.equal(fallback.title, project.title);
  assert.equal(fallback.description, project.shortDescription);
  assert.equal(fallback.alternates, undefined);
  assert.equal(fallback.openGraph?.images, undefined);
});

test("published project pager follows listing order, wraps, and omits a single-project loop", async () => {
  let query: { where: { status: string }; orderBy: unknown } | undefined;
  const rows = [
    { title: "First", slug: "first", coverMedia: null },
    { title: "Second", slug: "second", coverMedia: null },
    { title: "Third", slug: "third", coverMedia: null },
  ];
  const db = {
    project: { findMany: async (args: { where: { status: string }; orderBy: unknown }) => { query = args; return rows; } },
  } as unknown as Parameters<typeof getPublishedProjectNavigation>[1];
  const fromFirst = await getPublishedProjectNavigation("first", db);
  assert.deepEqual(query?.where, { status: PublishStatus.PUBLISHED });
  assert.deepEqual(query?.orderBy, [
    { featured: "desc" },
    { sortOrder: "asc" },
    { publishedAt: "desc" },
    { id: "asc" },
  ]);
  assert.equal(fromFirst.previous?.slug, "third");
  assert.equal(fromFirst.next?.slug, "second");
  const fromMiddle = await getPublishedProjectNavigation("second", db);
  assert.equal(fromMiddle.previous?.slug, "first");
  assert.equal(fromMiddle.next?.slug, "third");

  const singleDb = {
    project: { findMany: async () => [rows[0]] },
  } as unknown as Parameters<typeof getPublishedProjectNavigation>[1];
  assert.deepEqual(await getPublishedProjectNavigation("first", singleDb), { previous: null, next: null });
});

test("project JSON-LD uses supported saved data and escapes script-sensitive content", () => {
  const project: PublishedProjectDetail = {
    id: "project-1",
    slug: "source-project",
    title: "A <script> project",
    category: "Web application",
    shortDescription: "Description & details",
    fullDescription: null,
    tags: ["TypeScript", "Next.js", "Made-up language"],
    liveUrl: null,
    repositoryUrl: "https://github.com/example/project",
    seoTitle: null,
    seoDescription: null,
    publishedAt: "2026-12-01T00:00:00.000Z",
    cover: { src: "/api/projects/media/cover", alt: "Cover", optimized: true },
    gallery: [],
  };
  const data = createProjectStructuredData(project, new URL("https://portfolio.example/"));
  assert.equal(data["@type"], "SoftwareSourceCode");
  assert.deepEqual(data.programmingLanguage, ["TypeScript"]);
  assert.equal(data.codeRepository, "https://github.com/example/project");
  assert.equal(data.datePublished, project.publishedAt);
  const serialized = serializeProjectStructuredData(data);
  assert.ok(serialized.includes("\\u003cscript\\u003e"));
  assert.ok(serialized.includes("\\u0026"));
  assert.equal(serialized.includes("<script>"), false);
});

test("project detail route and Admin SEO form preserve published-only and existing save flow", async () => {
  const [page, hero, actions, stack, form, management, mediaRoute] = await Promise.all([
    readFile(new URL("../src/app/projects/[slug]/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/ProjectHero.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/ProjectActions.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/TechStack.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/projects/ProjectForm.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/server/project-management.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/projects/media/[id]/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(page, /generateMetadata/);
  assert.match(page, /if \(!project\) notFound\(\)/);
  assert.match(page, /fullDescription\?\.trim\(\) \|\| project\.shortDescription/);
  assert.match(page, /<ProjectGallery title=\{project\.title\} images=\{images\}/);
  assert.match(hero, /project\.tags\.length > 0/);
  assert.match(actions, /safeProjectExternalUrl\(liveUrl\)/);
  assert.match(actions, /safeProjectExternalUrl\(repositoryUrl\)/);
  assert.match(actions, /if \(!safeLiveUrl && !safeRepositoryUrl\) return null/);
  assert.match(stack, /if \(!tags\.length\) return null/);
  assert.match(form, /project\?\.seoTitle/);
  assert.match(form, /project\?\.seoDescription/);
  assert.match(form, /seoTitle,/);
  assert.match(form, /seoDescription,/);
  assert.match(management, /seoTitle: input\.seoTitle/);
  assert.match(management, /seoDescription: input\.seoDescription/);
  assert.match(mediaRoute, /getPublicProjectImage\(id\)/);
});

test("project details components provide dialog keyboard support and responsive sidebar ordering", async () => {
  const [gallery, lightbox, sidebar, pager, route, css, error, notFound] = await Promise.all([
    readFile(new URL("../src/components/projects/details/ProjectGallery.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/Lightbox.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/InfoSidebar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/details/ProjectPager.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/projects/[slug]/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/ProjectDetails.module.css", import.meta.url), "utf8"),
    readFile(new URL("../src/app/projects/[slug]/error.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/projects/[slug]/not-found.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(gallery, /aria-pressed=\{index === activeIndex\}/);
  assert.match(gallery, /setIsOpen\(true\)/);
  assert.match(lightbox, /showModal\(\)/);
  assert.match(lightbox, /ArrowLeft/);
  assert.match(lightbox, /ArrowRight/);
  assert.match(lightbox, /Escape/);
  assert.match(lightbox, /event\.key === "Tab"/);
  assert.match(lightbox, /restoreTarget\.focus\(\)/);
  assert.match(sidebar, /<aside/);
  assert.doesNotMatch(sidebar, /PUBLISHED|In Progress|Role/);
  assert.match(pager, /rel="prev"/);
  assert.match(pager, /rel="next"/);
  assert.match(route, /export const dynamic = "force-dynamic"/);
  assert.match(route, /serializeProjectStructuredData/);
  assert.match(css, /grid-column: 1; grid-row: 1/);
  assert.match(css, /\.infoSidebar \{ position: sticky/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(error, /onClick=\{reset\}/);
  assert.match(notFound, /This project is unavailable/);
});

test("project listing adds a separate details link without wrapping external actions", async () => {
  const listing = await readFile(new URL("../src/components/projects/Projects.tsx", import.meta.url), "utf8");
  assert.match(listing, /href=\{`\/projects\/\$\{encodeURIComponent\(project\.slug\)\}`\}/);
  assert.match(listing, /View Project Details/);
  assert.match(listing, /project\.liveUrl && <a/);
  assert.match(listing, /project\.githubUrl && <a/);
  assert.match(listing, /<motion\.article/);
  assert.doesNotMatch(listing, /<Link[^>]*className=\{styles\.card\}/);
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
  const duplicateWhatsApp = heroSettingsUpdateSchema.safeParse({
    cta: { primaryLabel: "Projects", primaryVisible: true, secondaryLabel: "Download CV", secondaryVisible: true },
    socialLinks: [
      { platform: "whatsapp", label: "WhatsApp", url: "https://wa.me/8801712345678", isVisible: true },
      { platform: "whatsapp", label: "WhatsApp 2", url: "https://wa.me/8801712345679", isVisible: true },
    ],
  });
  assert.equal(duplicateWhatsApp.success, false);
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

test("Hero keeps managed CTAs and social links without mounting the relocated portrait", async () => {
  const [banner, heroStyles, portrait, heroSettings, socialSchema, adminSettings] = await Promise.all([
    readFile(new URL("../src/components/banner/Banner.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/banner/Banner.module.css", import.meta.url), "utf8"),
    readFile(new URL("../src/components/banner/ParticlePortrait.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/server/hero-settings.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/hero-settings/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/HeroSettingsManager.tsx", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(banner, /ParticlePortrait|portraitMotion/);
  assert.match(heroStyles, /grid-template-areas: "copy"/);
  assert.match(heroStyles, /\.copy\s*\{[^}]*text-align: center/);
  assert.doesNotMatch(heroStyles, /rotateY|portrait-yaw/);
  assert.doesNotMatch(portrait, /sideScale|Three-quarter-view|data-face-angle/);
  assert.match(banner, /telegram: Send/);
  assert.match(adminSettings, /telegram: "Telegram"/);
  assert.match(socialSchema, /"telegram"/);
  assert.match(heroSettings, /where: \{ isVisible: true \}, orderBy: \[\{ sortOrder: "asc" \}/);
  assert.match(banner, /settings\.socialLinks\.map/);
  assert.ok(banner.indexOf("styles.actions") < banner.indexOf("styles.socialRow"));
});

test("About cleanup, Hero projects CTA, and public Lenis scrolling stay correctly scoped", async () => {
  const [about, homePage, legacyApp, adminLayout, lenisRoot, navbar, banner, projects, heroStyles, progress, styles] = await Promise.all([
    readFile(new URL("../src/components/about/About.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/App.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/scroll/PublicLenisRoot.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/navbar/Navbar.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/banner/Banner.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/projects/Projects.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/banner/Banner.module.css", import.meta.url), "utf8"),
    readFile(new URL("../src/components/scroll/PublicScrollProgress.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/index.css", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(about, /Download Resume|resume-control/);
  assert.match(about, /href="\/about"/);
  assert.match(about, /details\.showTeaser/);
  assert.doesNotMatch(about, /content\.paragraphs|AboutPortrait/);
  assert.match(homePage, /<Banner settings=\{heroSettings\} \/>\s*<About content=/);
  assert.match(homePage, /<PublicLenisRoot>/);
  assert.doesNotMatch(adminLayout, /PublicLenisRoot|ReactLenis/);
  assert.match(lenisRoot, /options=\{\{ autoRaf: false, anchors: true, respectReducedMotion: true \}\}/);
  assert.match(lenisRoot, /frame\.setup\(updateLenis, true\)/);
  assert.match(lenisRoot, /cancelFrame\(updateLenis\)/);
  assert.match(homePage, /<PublicScrollProgress\s*\/>\s*<main className="portfolio-site">/);
  assert.match(progress, /useScroll\(\)/);
  assert.match(progress, /useTransform\(scrollYProgress, \[0, 1\], \["scaleX\(0\)", "scaleX\(1\)"\]\)/);
  assert.match(progress, /className="public-scroll-progress"/);
  assert.doesNotMatch(navbar, /PublicScrollProgress|portfolio-scroll-progress/);
  assert.match(banner, /className: styles\.scrollHint, href: "#projects"/);
  assert.match(banner, /href: "#projects", className: styles\.primaryAction/);
  assert.match(projects, /id="projects"/);
  assert.match(heroStyles, /\.scrollHint:hover\s*\{[^}]*translateY\(-2px\)/);
  assert.match(heroStyles, /\.scrollHint:hover svg\s*\{[^}]*translateX\(4px\)/);
  assert.match(heroStyles, /\.scrollHint:active\s*\{[^}]*scale\(\.98\)/);
  assert.match(heroStyles, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(homePage, /BackToTop|backToTop/);
  assert.doesNotMatch(legacyApp, /BackToTop|backToTop/);
  assert.match(styles, /scroll-padding-top:/);
  assert.doesNotMatch(styles, /scroll-behavior:\s*smooth/);
  assert.match(styles, /\.public-scroll-progress\s*\{[^}]*position: fixed;[^}]*z-index: 100;[^}]*top: 0;[^}]*right: 0;[^}]*left: 0;[^}]*width: auto;[^}]*max-width: none;[^}]*height: 2px/);
});

test("public About content queries only the published version and preserves paragraph order", async () => {
  const publishedContent = {
    sectionLabel: "A real label",
    heading: "A real heading",
    paragraphs: ["First paragraph\nwith a line break.", "Second paragraph."],
  };
  let storedValue: unknown = null;
  const client = {
    $queryRaw: async (_query: TemplateStringsArray, key: string) => {
      assert.equal(key, ABOUT_CONTENT_KEY);
      if (storedValue === null) return [];
      return [{ published: (storedValue as { published?: unknown }).published ?? null }];
    },
    siteSetting: {
      findUnique: async () => storedValue === null ? null : { value: storedValue },
      upsert: async ({ where, create, update }: { where: { key: string }; create: { key: string; value: unknown }; update: { value: unknown } }) => {
        assert.equal(where.key, ABOUT_CONTENT_KEY);
        assert.equal(create.key, ABOUT_CONTENT_KEY);
        storedValue = update.value;
        return {};
      },
    },
  } as unknown as NonNullable<Parameters<typeof getPublicAboutContent>[0]>;

  const serverSource = await readFile(new URL("../src/server/about-content.ts", import.meta.url), "utf8");
  const publicGetter = serverSource.match(/export async function getPublicAboutContent[\s\S]*?export async function getAdminAboutContent/)?.[0] ?? "";
  assert.match(publicGetter, /SELECT "value" -> 'published'/);
  assert.doesNotMatch(publicGetter, /draft/);
  assert.deepEqual(await getPublicAboutContent(client), defaultAboutContent);
  storedValue = { published: null, draft: publishedContent };
  assert.deepEqual(await getPublicAboutContent(client), defaultAboutContent);
  storedValue = { published: publishedContent, draft: null };
  assert.deepEqual(await getPublicAboutContent(client), publishedContent);
});

test("About draft saves preserve the public version, while publish replaces it", async () => {
  let storedValue: unknown = null;
  const client = {
    $queryRaw: async (_query: TemplateStringsArray, key: string) => {
      assert.equal(key, ABOUT_CONTENT_KEY);
      if (storedValue === null) return [];
      return [{ published: (storedValue as { published?: unknown }).published ?? null }];
    },
    siteSetting: {
      findUnique: async () => storedValue === null ? null : { value: storedValue },
      upsert: async ({ where, create, update }: { where: { key: string }; create: { key: string; value: unknown }; update: { value: unknown } }) => {
        assert.equal(where.key, ABOUT_CONTENT_KEY);
        assert.equal(create.key, ABOUT_CONTENT_KEY);
        storedValue = update.value;
        return {};
      },
    },
  } as unknown as NonNullable<Parameters<typeof getPublicAboutContent>[0]> & NonNullable<Parameters<typeof saveAboutContent>[2]>;
  const firstPublished = { sectionLabel: "Label", heading: "Heading", paragraphs: ["Published text"] };
  const draft = { ...firstPublished, paragraphs: ["Draft text"] };

  await saveAboutContent(firstPublished, "PUBLISH", client);
  await saveAboutContent(draft, "DRAFT", client);
  assert.deepEqual(storedValue, { published: firstPublished, draft });
  assert.deepEqual(await getPublicAboutContent(client), firstPublished);

  await saveAboutContent(draft, "PUBLISH", client);
  assert.deepEqual(storedValue, { published: draft, draft: null });
  assert.deepEqual(await getPublicAboutContent(client), draft);

  await saveAboutContent(draft, "UNPUBLISH", client);
  assert.deepEqual(storedValue, { published: null, draft });
  assert.deepEqual(await getPublicAboutContent(client), defaultAboutContent);
});

test("About server validation rejects empty and oversized content and protects writes", async () => {
  assert.equal(aboutContentSchema.safeParse({ ...defaultAboutContent, paragraphs: [] }).success, false);
  assert.equal(aboutContentSchema.safeParse({ ...defaultAboutContent, paragraphs: [" "] }).success, false);
  assert.equal(aboutContentSchema.safeParse({ ...defaultAboutContent, paragraphs: ["x".repeat(3001)] }).success, false);
  assert.equal(aboutContentSchema.safeParse({ ...defaultAboutContent, paragraphs: Array.from({ length: 13 }, () => "paragraph") }).success, false);
  assert.equal(aboutMutationSchema.safeParse({ intent: "PUBLISH", content: defaultAboutContent, extra: "html" }).success, false);

  const [route, adminPage, workspaceLayout, navigation, manager, migration] = await Promise.all([
    readFile(new URL("../src/app/api/admin/settings/about/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/(workspace)/settings/about/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/(workspace)/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/navigation.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/components/admin/AboutSettingsManager.tsx", import.meta.url), "utf8"),
    readFile(new URL("../prisma/migrations/20261211000000_seed_about_content/migration.sql", import.meta.url), "utf8"),
  ]);
  assert.ok(route.indexOf("isSameOriginMutation(request)") < route.indexOf("getAdminAccess()"));
  assert.ok(route.indexOf("getAdminAccess()") < route.indexOf("saveAboutContent("));
  assert.match(route, /aboutMutationSchema\.safeParse\(payload\)/);
  assert.match(route, /revalidatePath\("\/"\)/);
  assert.match(workspaceLayout, /requireAdmin\(\)/);
  assert.match(adminPage, /getAdminAboutContent\(\)/);
  assert.match(navigation, /href: "\/admin\/settings\/about"/);
  assert.match(manager, /ADD PARAGRAPH/);
  assert.match(manager, /Delete paragraph/);
  assert.match(manager, /Move paragraph/);
  assert.match(manager, /Section label/);
  assert.match(manager, /Section heading/);
  assert.match(manager, /SAVE DRAFT/);
  assert.match(manager, /PUBLISH/);
  assert.match(manager, /UNPUBLISH/);
  assert.match(migration, /ON CONFLICT \("key"\) DO NOTHING/);
  assert.match(migration, /I’m Kazi Mayzid/);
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
    readFile(new URL("../src/app/admin/(workspace)/projects/page.tsx", import.meta.url), "utf8"),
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
    readFile(new URL("../src/app/admin/(workspace)/projects/page.tsx", import.meta.url), "utf8"),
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

test("About page uses published profile data and the reusable particle portrait and pauses outside the viewport", async () => {
  const [banner, about, aboutPortrait, portrait, indexStyles, aboutStyles, page] = await Promise.all([
    readFile(new URL("../src/components/banner/Banner.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/about/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/about/AboutPortrait.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/banner/ParticlePortrait.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/index.css", import.meta.url), "utf8"),
    readFile(new URL("../src/components/about/AboutPortrait.module.css", import.meta.url), "utf8"),
    readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(banner, /ParticlePortrait|portraitMotion/);
  assert.match(about, /content\.paragraphs\.map/);
  assert.match(about, /<ProfilePhoto/);
  assert.match(about, /getPublicAboutContent\(\)/);
  assert.match(about, /cvAvailable &&/);
  assert.match(about, /href="\/api\/cv\/download"/);
  assert.match(about, /d\.education\.filter\(entry => entry.visible\)/);
  assert.match(about, /d\.showBeyond && d\.beyond/);
  assert.equal((aboutPortrait.match(/<ParticlePortrait\s*\/>/g) ?? []).length, 1);
  assert.match(aboutPortrait, /whileInView/);
  assert.match(aboutPortrait, /useReducedMotion/);
  assert.match(aboutStyles, /aspect-ratio: 4 \/ 5/);
  assert.match(indexStyles, /grid-template-columns: minmax\(0, 1\.1fr\) minmax\(280px, \.9fr\)/);
  assert.match(indexStyles, /@media \(max-width: 700px\)\s*\{\s*\.about-layout \{ grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(portrait, /new IntersectionObserver/);
  assert.match(portrait, /document\.addEventListener\("visibilitychange"/);
  assert.match(portrait, /motionPreference\.addEventListener\("change"/);
  assert.match(portrait, /visibilityObserver\.disconnect\(\)/);
  assert.ok(page.indexOf("<About content={aboutContent} />") < page.indexOf("<SkillsSection />"));
  assert.ok(page.indexOf("<SkillsSection />") < page.indexOf("<ProjectsSection />"));
});

test("footer settings use safe SiteSetting defaults, destinations, and legacy fallback", () => {
  assert.equal(FOOTER_SETTINGS_KEY, "publicFooter");
  const parsed = footerSettingsSchema.safeParse(defaultFooterSettings);
  assert.equal(parsed.success, true);
  assert.equal(defaultFooterSettings.ctaDestination, "/#contact");
  assert.equal(defaultFooterSettings.includeCurrentYear, true);
  assert.equal(footerSettingsSchema.safeParse({
    ...defaultFooterSettings,
    ctaDestination: "javascript:alert(1)",
  }).success, false);
  assert.equal(footerSettingsSchema.safeParse({
    ...defaultFooterSettings,
    navigationLinks: defaultFooterSettings.navigationLinks.map((link, index) => index === 1 ? { ...link, href: "https://outside.example" } : link),
  }).success, false);
  assert.deepEqual(parseFooterSettings({ malformed: true }), defaultFooterSettings);
  assert.equal(footerSettingsSchema.safeParse({
    ...defaultFooterSettings,
    navigationLinks: defaultFooterSettings.navigationLinks.map((link) => ({ ...link, label: " " })),
  }).success, false);
});

test("public footer reuses SocialLink records and Admin mutations require owner and same-origin checks", async () => {
  const footer = await readFile(new URL("../src/components/footer/footer.tsx", import.meta.url), "utf8");
  const data = await readFile(new URL("../src/server/footer-settings.ts", import.meta.url), "utf8");
  const route = await readFile(new URL("../src/app/api/admin/settings/footer/route.ts", import.meta.url), "utf8");
  const page = await readFile(new URL("../src/app/admin/(workspace)/settings/footer/page.tsx", import.meta.url), "utf8");
  assert.match(data, /client\.socialLink\.findMany\(\{ where: \{ isVisible: true \}/);
  assert.match(data, /client\.siteSetting\.upsert/);
  assert.match(footer, /noopener noreferrer/);
  assert.match(footer, /new Date\(\)\.getFullYear\(\)/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /getAdminAccess\(\)/);
  assert.match(route, /revalidatePath\("\/"\)/);
  assert.match(page, /FooterSettingsManager/);
});

test("project detail Footer is composed by the server layout outside the client error boundary", async () => {
  const layout = await readFile(new URL("../src/app/projects/[slug]/layout.tsx", import.meta.url), "utf8");
  const error = await readFile(new URL("../src/app/projects/[slug]/error.tsx", import.meta.url), "utf8");
  const loading = await readFile(new URL("../src/app/projects/[slug]/loading.tsx", import.meta.url), "utf8");
  const notFound = await readFile(new URL("../src/app/projects/[slug]/not-found.tsx", import.meta.url), "utf8");
  assert.match(layout, /import Footer from "@\/components\/footer\/footer"/);
  assert.match(layout, /\{children\}[\s\S]*<Footer \/>/);
  assert.match(error, /^"use client";/);
  assert.doesNotMatch(error, /Footer|@\/server\//);
  assert.doesNotMatch(loading, /Footer|@\/server\//);
  assert.doesNotMatch(notFound, /Footer|@\/server\//);
});

test("full-stack skills catalog contains the requested items and six stable workflow groups", () => {
  assert.equal(skillCatalog.length, 37);
  assert.deepEqual(skillGroups.map((group) => group.id), ["frontend", "auth-security", "backend", "data", "ai-assisted", "build-ship"]);
  assert.deepEqual([
    skillCatalog.filter((skill) => skill.groupId === "frontend").length,
    skillCatalog.filter((skill) => skill.groupId === "auth-security").length,
    skillCatalog.filter((skill) => skill.groupId === "backend").length,
    skillCatalog.filter((skill) => skill.groupId === "data").length,
    skillCatalog.filter((skill) => skill.groupId === "ai-assisted").length,
    skillCatalog.filter((skill) => skill.groupId === "build-ship").length,
  ], [11, 4, 5, 5, 6, 6]);
  assert.equal(new Set(skillCatalog.map((skill) => skill.id)).size, skillCatalog.length);
  assert.equal(new Set(skillCatalog.map((skill) => skill.name)).size, skillCatalog.length);
  assert.ok(skillCatalog.every((skill) => skill.description.length > 20));
});

test("skill flow uses visible Admin rows, normalizes legacy names, and resolves explicit links bidirectionally", () => {
  const rows = [
    { id: "react-db", name: "React", description: null, icon: null, sortOrder: 1, isVisible: true },
    { id: "next-db", name: "NextJs", description: "Stored Next description.", icon: null, sortOrder: 3, isVisible: true },
    { id: "redux-db", name: "Redux", description: null, icon: null, sortOrder: 4, isVisible: true },
    { id: "form-db", name: "React Hook Form", description: null, icon: null, sortOrder: 5, isVisible: true },
    { id: "zod-db", name: "Zod", description: null, icon: null, sortOrder: 6, isVisible: true },
    { id: "typescript-db", name: "TypeScript", description: null, icon: null, sortOrder: 7, isVisible: true },
    { id: "server-validation-db", name: "Server-side Validation", description: null, icon: null, sortOrder: 8, isVisible: true },
    { id: "hidden-db", name: "Docker", description: null, icon: null, sortOrder: 9, isVisible: false },
    { id: "outside-db", name: "Unlisted legacy skill", description: "Preserved in Admin.", icon: null, sortOrder: 10, isVisible: true },
  ];
  const flow = normalizeSkillFlow(rows);
  const react = flow.find((skill) => skill.id === "react");
  const next = flow.find((skill) => skill.id === "nextjs-app-router");
  const zod = flow.find((skill) => skill.id === "zod");
  assert.ok(react?.relatedSkillIds.includes("nextjs-app-router"));
  assert.ok(next?.relatedSkillIds.includes("react"));
  assert.ok(react?.relatedSkillIds.includes("redux"));
  assert.ok(zod?.relatedSkillIds.includes("server-side-validation"));
  assert.equal(next?.description, "Stored Next description.");
  assert.equal(flow.some((skill) => skill.name === "Docker"), false);
  assert.equal(flow.some((skill) => skill.name === "Unlisted legacy skill"), false);
  assert.deepEqual(getMissingSkillDefinitions(["React", "Docker"]).map((skill) => skill.id).includes("react"), false);
});

test("skill flow connects every catalog skill using the preview relationships", () => {
  const rows = skillCatalog.map((skill, index) => ({
    id: `db-${skill.id}`,
    name: skill.name,
    description: null,
    icon: null,
    sortOrder: index,
    isVisible: true,
  }));
  const flow = normalizeSkillFlow(rows);
  const byId = new Map(flow.map((skill) => [skill.id, skill]));

  assert.equal(flow.length, skillCatalog.length);
  assert.ok(flow.every((skill) => skill.relatedSkillIds.length > 0), "Every populated skill should highlight at least one related skill.");
  assert.ok(byId.get("html5")?.relatedSkillIds.includes("css3"));
  assert.ok(byId.get("javascript")?.relatedSkillIds.includes("typescript"));
  assert.ok(byId.get("nextjs-app-router")?.relatedSkillIds.includes("nextjs-server-actions"));
  assert.ok(byId.get("server-side-validation")?.relatedSkillIds.includes("expressjs"));
  assert.ok(byId.get("docker")?.relatedSkillIds.includes("nodejs"));
  assert.ok(byId.get("firebase")?.relatedSkillIds.includes("react"));
  assert.ok(byId.get("ai-assisted-coding-debugging")?.relatedSkillIds.includes("claude"));
});

test("Admin Skills management remains server-side and owner-protected alongside public rendering", async () => {
  const page = await readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  const service = await readFile(new URL("../src/server/skills.ts", import.meta.url), "utf8");
  const api = await readFile(new URL("../src/app/api/admin/skills/route.ts", import.meta.url), "utf8");
  const removeApi = await readFile(new URL("../src/app/api/admin/skills/[id]/route.ts", import.meta.url), "utf8");
  const adminPage = await readFile(new URL("../src/app/admin/(workspace)/skills/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<SkillsSection\s*\/>/);
  assert.match(service, /^import "server-only";/);
  assert.match(service, /export async function getAdminSkills/);
  assert.match(service, /export async function updateAdminSkills/);
  assert.match(service, /export async function deleteAdminSkill/);
  assert.match(service, /export async function getPublicSkillFlow/);
  assert.match(api, /isSameOriginMutation\(request\)/);
  assert.match(api, /getAdminAccess\(\)/);
  assert.match(api, /revalidatePath\("\/"\)/);
  assert.match(removeApi, /getAdminAccess\(\)/);
  assert.match(adminPage, /getAdminSkills\(\)/);
});

test("Skills transfer defaults to a read-only audit and only creates validated missing rows in apply mode", async () => {
  const script = await readFile(new URL("../scripts/transfer-skills.ts", import.meta.url), "utf8");
  assert.match(script, /const apply = args\.includes\("--apply"\)/);
  assert.match(script, /if \(!apply \|\| !plan\.INSERT\.length\) return/);
  assert.match(script, /if \(planSignature\(currentPlan\) !== planSignature\(plan\)\)/);
  assert.match(script, /tx\.skill\.createMany/);
  assert.match(script, /Prisma\.TransactionIsolationLevel\.Serializable/);
  assert.doesNotMatch(script, /tx\.skill\.(?:update|delete|upsert)\(/);
  for (const field of ["id", "name", "description", "icon", "iconMediaId", "proficiency", "featured", "sortOrder", "isVisible", "createdAt", "updatedAt"]) {
    assert.match(script, new RegExp(`\\b${field}: row\\.${field}\\b`));
  }
});

test("public routes and legacy footer links share one destination per item", () => {
  assert.deepEqual(publicNavigation.map(item => item.href), ["/", "/about", "/#skills", "/projects", "/#services", "/#contact"]);
  for (const item of publicNavigation) {
    assert.equal(publicNavigationHref("/#" + item.id), item.href);
    assert.equal(publicNavigationHref(item.href), item.href);
  }
  assert.equal(publicNavigationHref("https://example.org/#about"), "https://example.org/#about");
  assert.equal(activePageId("/projects/example"), "projects");
  assert.equal(activePageId("/projects"), "projects");
  assert.equal(activePageId("/about"), "about");
  assert.equal(activePageId("/projects-extra"), undefined);
  assert.equal(activePageId("/"), undefined);
});

test("public navigation and section tracking include the restored Skills section", async () => {
  const page = await readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  const navigation = await readFile(new URL("../src/data/public-navigation.ts", import.meta.url), "utf8");
  const navbar = await readFile(new URL("../src/components/navbar/Navbar.jsx", import.meta.url), "utf8");
  const footerSchema = await readFile(new URL("../src/lib/footer/schema.ts", import.meta.url), "utf8");
  const footerManager = await readFile(new URL("../src/components/admin/FooterSettingsManager.tsx", import.meta.url), "utf8");
  const section = await readFile(new URL("../src/components/SkillsSection.tsx", import.meta.url), "utf8");
  const client = await readFile(new URL("../src/components/scroll/SkillsFlowPreview.tsx", import.meta.url), "utf8");
  assert.match(page, /<SkillsSection\s*\/>/);
  assert.match(section, /getPublicSkillFlow/);
  assert.match(client, /flex-col lg:flex-row/);
  assert.match(client, /relatedSkillIds/);
  assert.match(navigation, /label: "Skills", id: "skills"/);
  assert.match(navbar, /for \(const \{ id \} of publicNavigation\)/);
  assert.match(footerSchema, /id: "skills", label: "Skills", href: "\/#skills"/);
  assert.match(footerManager, /skills:\s*\[\{ value: "\/#skills"/);
});

test("About details preserve ordered education, optional fields and legacy content", () => {
  const item = { degree: "Degree", institution: "School", subject: "", period: "", status: "", description: "", visible: false };
  const details = { ...defaultDetails, showTeaser: false, education: [item, { ...item, degree: "Second", visible: true }] };
  const content = { ...defaultAboutContent, details };
  assert.deepEqual(aboutContentSchema.parse(content), content);
  assert.deepEqual(aboutContentSchema.parse(defaultAboutContent), defaultAboutContent);
  for (const patch of [{ photoId: "../private" }, { education: [{ ...item, institution: "" }] }, { teaserLabel: " " }, { showBeyond: "true" }]) {
    assert.equal(aboutContentSchema.safeParse({ ...content, details: { ...details, ...patch } }).success, false);
  }
});
