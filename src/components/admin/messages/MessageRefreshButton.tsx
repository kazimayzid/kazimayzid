"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { StatusMessage } from "@/components/admin/AdminHUD";

export default function MessageRefreshButton({ search }: { search: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pendingRef = useRef(false);

  async function refresh() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/admin/messages${search}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Messages could not be refreshed. Try again.");
      setSuccess("Messages refreshed.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Messages could not be refreshed. Try again.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return <div className="flex flex-col items-end gap-2">
    <button type="button" className="hud-button hud-button-secondary min-h-10" disabled={pending} aria-busy={pending || undefined} onClick={() => void refresh()}>
      <AsyncActionContent pending={pending} pendingLabel="REFRESHING…">REFRESH</AsyncActionContent>
    </button>
    {error && <StatusMessage tone="error">{error}</StatusMessage>}
    {success && <StatusMessage tone="success">{success}</StatusMessage>}
  </div>;
}
