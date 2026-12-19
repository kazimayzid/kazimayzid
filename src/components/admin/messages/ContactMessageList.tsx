import Link from "next/link";
import type { ContactMessageFilter, ContactMessageListResult } from "@/lib/contact/messages";

const statusLabels: Record<string, string> = {
  NEW: "NEW",
  READ: "READ",
  REPLIED: "REPLIED",
  ARCHIVED: "ARCHIVED",
};

const notificationLabels: Record<string, string> = {
  PENDING: "TG PENDING",
  PROCESSING: "TG PROCESSING",
  SENT: "TG SENT",
  FAILED: "TG FAILED",
  OUTCOME_UNKNOWN: "TG UNKNOWN",
};

function dateLabel(value: Date | string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function pageHref(query: string, status: ContactMessageFilter, page: number) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status !== "INBOX") params.set("status", status);
  params.set("page", String(page));
  return `/admin/messages?${params.toString()}`;
}

export default function ContactMessageList({
  result,
  query,
  status,
  totalMessages,
}: {
  result: ContactMessageListResult;
  query: string;
  status: ContactMessageFilter;
  totalMessages: number;
}) {
  if (result.messages.length === 0) {
    return <section className="hud-panel mt-5 rounded-2xl p-8 text-center">
      <p className="hud-display text-sm">{totalMessages === 0 ? "NO MESSAGES YET" : "NO MATCHING MESSAGES"}</p>
      <p className="hud-muted mt-2 text-sm">{totalMessages === 0 ? "New contact form submissions will appear here." : "Try another search or status filter."}</p>
    </section>;
  }

  return <section aria-label="Contact messages" className="hud-panel mt-5 overflow-hidden rounded-2xl">
    <ul className="divide-y divide-cyan-100/10">
      {result.messages.map((message) => {
        const preview = message.message.replace(/\s+/g, " ").trim();
        return <li key={message.id}>
          <Link
            href={`/admin/messages/${encodeURIComponent(message.id)}`}
            aria-label={`Open message from ${message.name}`}
            className="grid min-w-0 gap-3 p-4 transition-colors hover:bg-cyan-200/[.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-200 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-center sm:gap-5 sm:px-5"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate text-sm font-semibold">{message.status === "NEW" && <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(80,220,255,.8)]" aria-label="Unread" />}{message.name}</p>
              <p className="hud-muted mt-1 truncate text-xs">{message.email}</p>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-3 sm:block">
              <span className="hud-muted truncate text-xs">{message.inquiryType.replaceAll("_", " ")}</span>
              <span className={`rounded-full border px-2 py-1 text-[10px] font-bold tracking-wide ${message.status === "NEW" ? "border-cyan-200/30 text-cyan-100" : "border-white/10 text-slate-300"}`}>{statusLabels[message.status]}</span>
              <span className="hud-muted block truncate text-[10px]" aria-label="Telegram notification status">{message.notification ? notificationLabels[message.notification.status] : "TG NOT QUEUED"}</span>
            </div>
            <p className="hud-muted line-clamp-2 text-sm leading-relaxed">{preview.length > 180 ? `${preview.slice(0, 180)}…` : preview}</p>
            <time className="hud-muted text-xs sm:text-right" dateTime={new Date(message.createdAt).toISOString()}>{dateLabel(message.createdAt)}</time>
          </Link>
        </li>;
      })}
    </ul>
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-cyan-100/10 px-4 py-3 sm:px-5">
      <p className="hud-muted text-xs">{result.total} message{result.total === 1 ? "" : "s"} · Page {result.page} of {result.pages}</p>
      <div className="flex gap-2">
        <Link aria-disabled={result.page <= 1} tabIndex={result.page <= 1 ? -1 : undefined} className="hud-button hud-button-secondary min-h-9 px-3 text-xs aria-disabled:pointer-events-none aria-disabled:opacity-40" href={pageHref(query, status, Math.max(1, result.page - 1))}>PREVIOUS</Link>
        <Link aria-disabled={result.page >= result.pages} tabIndex={result.page >= result.pages ? -1 : undefined} className="hud-button hud-button-secondary min-h-9 px-3 text-xs aria-disabled:pointer-events-none aria-disabled:opacity-40" href={pageHref(query, status, Math.min(result.pages, result.page + 1))}>NEXT</Link>
      </div>
    </footer>
  </section>;
}
