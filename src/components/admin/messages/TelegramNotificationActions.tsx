"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import type { ContactNotificationSummary } from "@/lib/contact/messages";

export default function TelegramNotificationActions({
  messageId,
  notification,
}: {
  messageId: string;
  notification: ContactNotificationSummary | null | undefined;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [unknownConfirmationOpen, setUnknownConfirmationOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [current, setCurrent] = useState(notification ?? null);

  useEffect(() => setCurrent(notification ?? null), [notification]);
  useEffect(() => setMounted(true), []);

  async function retry(confirmPossibleDuplicate: boolean) {
    if (!current || pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/messages/${encodeURIComponent(messageId)}/notification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPossibleDuplicate }),
      });
      const body = await response.json().catch(() => null) as { error?: string; notification?: ContactNotificationSummary } | null;
      if (!response.ok || !body?.notification) throw new Error(body?.error ?? "Notification retry failed. Refresh and try again.");
      setCurrent(body.notification);
      setUnknownConfirmationOpen(false);
      router.refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Notification retry failed. Try again.";
      setError(message);
      if (confirmPossibleDuplicate) throw new Error(message);
    } finally {
      setPending(false);
    }
  }

  if (!current || current.status === "SENT" || current.status === "PROCESSING") return null;
  const unknown = current.status === "OUTCOME_UNKNOWN";
  const nextAttempt = new Date(current.nextAttemptAt).getTime();
  const due = mounted && Number.isFinite(nextAttempt) && nextAttempt <= Date.now();
  const belowLimit = current.attemptCount < 5;
  const eligible = belowLimit && (unknown || (due && (current.status === "PENDING" || current.status === "FAILED")));

  return <>
    {error && !unknownConfirmationOpen && <p role="alert" className="w-full text-sm text-rose-200">{error}</p>}
    {eligible && (unknown
      ? <button type="button" className="hud-button hud-button-danger" disabled={pending} onClick={() => setUnknownConfirmationOpen(true)}>
        RETRY — MAY SEND DUPLICATE
      </button>
      : <button type="button" className="hud-button hud-button-secondary" disabled={pending} aria-busy={pending || undefined} onClick={() => void retry(false)}>
        <AsyncActionContent pending={pending} pendingLabel="RETRYING TELEGRAM…">RETRY TELEGRAM</AsyncActionContent>
      </button>)}
    {!eligible && current.attemptCount >= 5 && <p className="hud-muted text-xs">Notification attempt limit reached.</p>}
    {mounted && !eligible && !unknown && current.attemptCount < 5 && !due && <p className="hud-muted text-xs">Retry available after {new Date(current.nextAttemptAt).toISOString()}.</p>}
    <ConfirmationDialog
      open={unknownConfirmationOpen}
      title="Telegram delivery is unknown"
      description="Telegram may already have received the earlier request. Retrying can send a duplicate notification. Do you want to try again?"
      confirmLabel="SEND POSSIBLE DUPLICATE"
      successMessage="The retry attempt has been processed. Check the updated notification status."
      onOpenChange={setUnknownConfirmationOpen}
      onConfirm={() => retry(true)}
    />
  </>;
}
