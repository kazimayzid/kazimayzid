import type { ContactNotificationSummary } from "@/lib/contact/messages";
import TelegramNotificationActions from "@/components/admin/messages/TelegramNotificationActions";

const labels: Record<ContactNotificationSummary["status"], string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  SENT: "Sent to Telegram",
  FAILED: "Failed",
  OUTCOME_UNKNOWN: "Delivery outcome unknown",
};

function formatDate(value: Date | string | null) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
}

export default function ContactNotificationPanel({
  messageId,
  notification,
}: {
  messageId: string;
  notification: ContactNotificationSummary | null | undefined;
}) {
  return <section className="hud-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" aria-label="Telegram owner notification">
    <div>
      <p className="hud-display text-xs">TELEGRAM NOTIFICATION</p>
      {notification
        ? <><p className="mt-2 text-sm font-semibold">{labels[notification.status]}</p>
          <p className="hud-muted mt-1 text-xs">Attempts: {notification.attemptCount} · Last attempt: {formatDate(notification.lastAttemptAt)}</p>
          {notification.status === "SENT" && <p className="hud-muted mt-1 text-xs">Telegram accepted this message at {formatDate(notification.acceptedAt)}. This does not confirm device display.</p>}
          {notification.lastErrorCode && <p className="mt-2 text-xs text-amber-200">{notification.lastErrorCode}</p>}
          {notification.status === "OUTCOME_UNKNOWN" && <p className="mt-2 text-xs text-amber-200">Telegram may already have accepted the earlier request. A retry can send a duplicate.</p>}</>
        : <p className="hud-muted mt-2 text-sm">No notification was queued for this message.</p>}
    </div>
    <TelegramNotificationActions messageId={messageId} notification={notification} />
  </section>;
}
