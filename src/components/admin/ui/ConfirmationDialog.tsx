"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useEffect, useState } from "react";
import { AdminDialog } from "@/components/admin/ui/AdminDialog";

type Props = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  successMessage: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
};

export default function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  successMessage,
  onOpenChange,
  onConfirm,
}: Props) {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setPending(false);
      setSuccess(false);
      setError("");
    }
  }, [open]);

  async function confirm() {
    if (pending || success) return;
    setPending(true);
    setError("");
    try {
      await onConfirm();
      setSuccess(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The action could not be completed.");
    } finally {
      setPending(false);
    }
  }

  return <AdminDialog
    open={open}
    title={title}
    description={description}
    onOpenChange={(nextOpen) => {
      if (!nextOpen && pending) return;
      onOpenChange(nextOpen);
    }}
    className="w-full max-w-lg"
  >
    {error && <p role="alert" aria-live="assertive" className="mb-4 text-sm text-rose-200">{error}</p>}
    {success && <p role="status" aria-live="polite" className="mb-4 text-sm text-emerald-200">{successMessage}</p>}
    <div className="flex flex-wrap justify-end gap-3">
      {!success && <Dialog.Close disabled={pending} className="hud-button hud-button-secondary">CANCEL</Dialog.Close>}
      {success
        ? <Dialog.Close className="hud-button">DONE</Dialog.Close>
        : <button type="button" disabled={pending} className="hud-button hud-button-danger" onClick={() => void confirm()}>
          {pending ? "WORKING…" : confirmLabel}
        </button>}
    </div>
  </AdminDialog>;
}
