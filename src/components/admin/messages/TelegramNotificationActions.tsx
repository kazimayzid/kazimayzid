"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import type { ContactNotificationSummary } from "@/lib/contact/messages";
import { getContactNotificationFailureKind } from "@/lib/contact/notification-retry";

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
  const [configurationConfirmationOpen, setConfigurationConfirmationOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [current, setCurrent] = useState(notification ?? null);
  const pendingRef = useRef(false);

  useEffect(() => setCurrent(notification ?? null), [notification]);
  useEffect(() => setMounted(true), []);

  async function retry(confirmPossibleDuplicate: boolean, confirmConfigurationCorrected = false) {
    if (!current || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/messages/${encodeURIComponent(messageId)}/notification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPossibleDuplicate, confirmConfigurationCorrected }),
      });
      const body = await response.json().catch(() => null) as { error?: string; notification?: ContactNotificationSummary } | null;
      if (!response.ok || !body?.notification) throw new Error(body?.error ?? "Notification retry failed. Refresh and try again.");
      setCurrent(body.notification);
      setUnknownConfirmationOpen(false);
      setConfigurationConfirmationOpen(false);
      router.refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Notification retry failed. Try again.";
      setError(message);
      if (confirmPossibleDuplicate || confirmConfigurationCorrected) throw new Error(message);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  if (!current || current.status === "SENT" || current.status === "PROCESSING") return null;
  const unknown = current.status === "OUTCOME_UNKNOWN";
  const nextAttempt = new Date(current.nextAttemptAt).getTime();
  const due = mounted && Number.isFinite(nextAttempt) && nextAttempt <= Date.now();
  const belowLimit = current.attemptCount < 5;
  const failureKind = getContactNotificationFailureKind(current.lastErrorCode);
  const needsConfigurationCheck = current.status === "FAILED"
    && (failureKind === "configuration" || failureKind === "permanent");
  const eligible = belowLimit && (unknown || (due && (current.status === "PENDING"
    || (current.status === "FAILED" && failureKind === "transient"))));
  const configurationRetryEligible = belowLimit && due && needsConfigurationCheck;
  const configurationMessage = failureKind === "configuration"
    ? "Correct the Telegram server settings and canonical site URL before retrying. The server will verify that required values are present and correctly formatted."
    : "Telegram rejected the previous request. Check the bot token, destination chat, and bot access before retrying. This confirmation does not guarantee Telegram will accept the next request.";

  return <>
    {error && !unknownConfirmationOpen && <p role="alert" className="w-full text-sm text-rose-200">{error}</p>}
    {eligible && (unknown
      ? <button type="button" className="hud-button hud-button-danger" disabled={pending} onClick={() => setUnknownConfirmationOpen(true)}>
        RETRY — MAY SEND DUPLICATE
      </button>
      : <button type="button" className="hud-button hud-button-secondary" disabled={pending} aria-busy={pending || undefined} onClick={() => void retry(false)}>
        <AsyncActionContent pending={pending} pendingLabel="RETRYING TELEGRAM…">RETRY TELEGRAM</AsyncActionContent>
      </button>)}
    {configurationRetryEligible && <>
      <p className="hud-muted w-full text-xs">{configurationMessage}</p>
      <button type="button" className="hud-button hud-button-danger" disabled={pending} onClick={() => setConfigurationConfirmationOpen(true)}>
        RETRY AFTER CHECKING CONFIGURATION
      </button>
    </>}
    {current.status === "FAILED" && failureKind === "unknown" && <p className="hud-muted w-full text-xs">This failure is not eligible for retry. Review the error code and server logs.</p>}
    {!eligible && current.attemptCount >= 5 && <p className="hud-muted text-xs">Notification attempt limit reached.</p>}
    {mounted && !unknown && !needsConfigurationCheck && !eligible && current.attemptCount < 5 && !due && <p className="hud-muted text-xs">Retry available after {new Date(current.nextAttemptAt).toISOString()}.</p>}
    <ConfirmationDialog
      open={unknownConfirmationOpen}
      title="Telegram delivery is unknown"
      description="Telegram may already have received the earlier request. Retrying can send a duplicate notification. Do you want to try again?"
      confirmLabel="SEND POSSIBLE DUPLICATE"
      pendingLabel="RETRYING TELEGRAM…"
      successMessage="The retry attempt has been processed. Check the updated notification status."
      onOpenChange={setUnknownConfirmationOpen}
      onConfirm={() => retry(true)}
    />
    <ConfirmationDialog
      open={configurationConfirmationOpen}
      title="Check Telegram configuration before retrying"
      description={`${configurationMessage} The retry is still limited by the existing five-attempt cap.`}
      confirmLabel="I CHECKED — RETRY TELEGRAM"
      pendingLabel="RETRYING TELEGRAM…"
      successMessage="The retry attempt has been processed. Check the updated notification status."
      onOpenChange={setConfigurationConfirmationOpen}
      onConfirm={() => retry(false, true)}
    />
  </>;
}
