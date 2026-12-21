"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import { StatusMessage } from "@/components/admin/AdminHUD";
import type { ContactMessageActionStatus, ContactMessageStatus } from "@/lib/contact/messages";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

export default function ContactMessageActions({
  id,
  senderName,
  initialStatus,
}: {
  id: string;
  senderName: string;
  initialStatus: ContactMessageStatus;
}) {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const [status, setStatus] = useState(initialStatus);
  const [pendingAction, setPendingAction] = useState<ContactMessageActionStatus | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const actionRef = useRef(false);
  const autoReadStarted = useRef(false);

  useEffect(() => setStatus(initialStatus), [initialStatus]);

  const updateStatus = useCallback(async (nextStatus: ContactMessageActionStatus) => {
    if (actionRef.current) return;
    actionRef.current = true;
    setPendingAction(nextStatus);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? "Message status could not be updated. Try again.");
      setStatus(nextStatus);
      setSuccess(nextStatus === "READ" ? "Message marked as read." : nextStatus === "REPLIED" ? "Message marked as replied." : "Message archived.");
      window.dispatchEvent(new Event("admin-messages-updated"));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Message status could not be updated. Try again.");
    } finally {
      actionRef.current = false;
      setPendingAction(null);
    }
  }, [id, router]);

  useEffect(() => {
    if (initialStatus !== "NEW" || autoReadStarted.current) return;
    autoReadStarted.current = true;
    void updateStatus("READ");
  }, [initialStatus, id, updateStatus]);

  async function removeMessage() {
    const response = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
    const body = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) throw new Error(body?.error ?? "Message could not be deleted. Try again.");
    window.dispatchEvent(new Event("admin-messages-updated"));
    startNavigation("/admin/messages");
    router.replace("/admin/messages");
    router.refresh();
  }

  return <>
    {pendingAction === "READ" && <StatusMessage>Marking message as read…</StatusMessage>}
    {error && <StatusMessage tone="error">{error}</StatusMessage>}
    {success && <StatusMessage tone="success">{success}</StatusMessage>}
    <div className="flex flex-wrap gap-2">
      {status === "NEW" && <button type="button" className="hud-button hud-button-secondary" disabled={pendingAction !== null} aria-busy={pendingAction === "READ" || undefined} onClick={() => void updateStatus("READ")}><AsyncActionContent pending={pendingAction === "READ"} pendingLabel="MARKING READ…">MARK AS READ</AsyncActionContent></button>}
      {status !== "REPLIED" && status !== "ARCHIVED" && <button type="button" className="hud-button" disabled={pendingAction !== null} aria-busy={pendingAction === "REPLIED" || undefined} onClick={() => void updateStatus("REPLIED")}><AsyncActionContent pending={pendingAction === "REPLIED"} pendingLabel="SAVING…">MARK AS REPLIED</AsyncActionContent></button>}
      {status !== "ARCHIVED" && <button type="button" className="hud-button hud-button-secondary" disabled={pendingAction !== null} aria-busy={pendingAction === "ARCHIVED" || undefined} onClick={() => void updateStatus("ARCHIVED")}><AsyncActionContent pending={pendingAction === "ARCHIVED"} pendingLabel="ARCHIVING…">ARCHIVE</AsyncActionContent></button>}
      <button type="button" className="hud-button hud-button-danger" disabled={pendingAction !== null} onClick={() => setDeleteOpen(true)}>DELETE</button>
    </div>
    <ConfirmationDialog
      open={deleteOpen}
      title="Delete this message?"
      description={`This permanently deletes the message from ${senderName}. This action cannot be undone.`}
      confirmLabel="DELETE MESSAGE"
      pendingLabel="DELETING MESSAGE…"
      successMessage="The message was deleted."
      onOpenChange={setDeleteOpen}
      onConfirm={removeMessage}
    />
  </>;
}
