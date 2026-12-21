"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import DropdownMenu, { type DropdownMenuItem } from "@/components/admin/ui/DropdownMenu";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

type Props = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  updatedAt: string;
  canReorder: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
};

export default function ProjectRowActions({ id, title, status, updatedAt, canReorder, canMoveUp, canMoveDown }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const pendingRef = useRef(false);

  async function request(url: string, method: string, body: unknown, successMessage: string) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Project action failed.");
      setMessage(successMessage);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Project action failed.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function deleteProject() {
    const response = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expectedUpdatedAt: updatedAt }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "Project could not be deleted.");
  }

  const nextStatus = status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
  const items: DropdownMenuItem[] = [
    { id: "edit", label: "Edit project", href: `/admin/projects/${encodeURIComponent(id)}/edit` },
    { id: "status", label: nextStatus === "PUBLISHED" ? "Publish project" : "Unpublish project", onSelect: () => void request(`/api/admin/projects/${encodeURIComponent(id)}/status`, "PATCH", { status: nextStatus, expectedUpdatedAt: updatedAt }, nextStatus === "PUBLISHED" ? "Project published." : "Project unpublished.") },
    ...(canReorder ? [
      { id: "move-up", label: "Move up", onSelect: () => void request("/api/admin/projects/reorder", "POST", { id, direction: "up" }, "Project order updated."), disabled: !canMoveUp },
      { id: "move-down", label: "Move down", onSelect: () => void request("/api/admin/projects/reorder", "POST", { id, direction: "down" }, "Project order updated."), disabled: !canMoveDown },
    ] : []),
    { id: "preview", label: "Preview public section", href: "/#projects", separatorBefore: true },
    { id: "delete", label: "Delete project", onSelect: () => setConfirming(true), destructive: true, separatorBefore: true },
  ];

  return <div className="flex min-w-28 flex-wrap items-center gap-2">
    <DropdownMenu label="ACTIONS" items={items} disabled={pending} busy={pending} />
    {pending && <span role="status" aria-live="polite" className="inline-flex items-center text-xs text-cyan-100" aria-busy="true"><AsyncActionContent pending pendingLabel="SAVING…">SAVING…</AsyncActionContent></span>}
    {message && <p className="w-full text-xs text-cyan-100" role="status" aria-live="polite">{message}</p>}
    <ConfirmationDialog
      open={confirming}
      title={`Delete “${title}”?`}
      description="The project record and its gallery links will be removed. Media files remain in storage."
      confirmLabel="DELETE PROJECT"
      pendingLabel="DELETING PROJECT…"
      successMessage="Project deleted."
      onOpenChange={(open) => {
        setConfirming(open);
        if (!open) router.refresh();
      }}
      onConfirm={deleteProject}
    />
  </div>;
}
