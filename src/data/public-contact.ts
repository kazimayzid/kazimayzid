export const publicContactConfig = {
  emailAddress: "kazimayzid.dev@gmail.com",
  phoneNumber: "8801314033280",
  phoneDisplay: "01314033280",
  whatsappNumber: "",
  telegramUsername: "",
  whatsappPrefilledMessage: "Hello Kazi, I would like to get in touch.",
} as const;

export type PublicSocialProfile = {
  platform: string;
  href: string;
};

function normalizeTelegramUsername(value: string) {
  const username = value.trim().replace(/^@/, "");
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(username) || /bot$/i.test(username)) return null;
  return username;
}

function getTelegramUsernameFromUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "t.me" || url.port || url.username || url.password) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return null;
    return normalizeTelegramUsername(parts[0]);
  } catch {
    return null;
  }
}

export function buildWhatsAppUrl(number: string, message: string) {
  const normalizedInput = number.trim();
  if (!/^\+?[\d\s().-]+$/.test(normalizedInput)) return null;
  const digits = normalizedInput.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;

  const url = new URL(`https://wa.me/${digits}`);
  url.searchParams.set("text", message);
  return url.toString();
}

export function buildTelephoneUrl(number: string) {
  const normalizedInput = number.trim();
  if (!/^\+?[\d\s().-]+$/.test(normalizedInput)) return null;
  const digits = normalizedInput.replace(/\D/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? `tel:+${digits}` : null;
}

export function buildEmailUrl(address: string) {
  const normalizedAddress = address.trim();
  return /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(normalizedAddress)
    ? `mailto:${normalizedAddress}`
    : null;
}

export function getPublicTelegramUrl(
  socialProfiles: readonly PublicSocialProfile[],
  configuredUsername: string = publicContactConfig.telegramUsername,
) {
  const configured = normalizeTelegramUsername(configuredUsername);
  if (configured) return `https://t.me/${configured}`;

  const profile = socialProfiles.find(({ platform }) => platform.toLowerCase() === "telegram");
  const username = profile ? getTelegramUsernameFromUrl(profile.href) : null;
  return username ? `https://t.me/${username}` : null;
}
