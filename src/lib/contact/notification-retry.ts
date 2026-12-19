export type ContactNotificationFailureKind = "transient" | "configuration" | "permanent" | "unknown";

const transientFailureCodes = new Set([
  "TELEGRAM_RATE_LIMITED",
  "TELEGRAM_PROVIDER_UNAVAILABLE",
]);

const configurationFailureCodes = new Set([
  "TELEGRAM_CONFIGURATION_MISSING",
  "TELEGRAM_CONFIGURATION_INCOMPLETE",
  "SITE_URL_CONFIGURATION_MISSING",
  "SITE_URL_CONFIGURATION_INVALID",
]);

const permanentFailureCodes = new Set([
  "TELEGRAM_UNAUTHORIZED",
  "TELEGRAM_FORBIDDEN",
  "TELEGRAM_BAD_REQUEST",
  "TELEGRAM_REQUEST_REJECTED",
]);

export function getContactNotificationFailureKind(code: string | null | undefined): ContactNotificationFailureKind {
  if (!code) return "unknown";
  if (transientFailureCodes.has(code)) return "transient";
  if (configurationFailureCodes.has(code)) return "configuration";
  if (permanentFailureCodes.has(code)) return "permanent";
  return "unknown";
}
