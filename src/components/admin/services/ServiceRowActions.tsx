"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import type { AdminService } from "@/types/service";

export default function ServiceRowActions({ service }: { service: AdminService }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const pendingRef = useRef(false);

  async function deleteService() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    try {
      const response = await fetch(`/api/admin/services/${encodeURIComponent(service.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedUpdatedAt: service.updatedAt }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Service could not be deleted.");
      router.refresh();
    } finally {
      pendingRef.current = false;
    }
  }

  return <div className="flex flex-wrap items-center gap-2">
    <Link href={`/admin/services/${encodeURIComponent(service.id)}/edit`} className="hud-button hud-button-secondary">EDIT</Link>
    <button type="button" className="hud-button hud-button-danger" onClick={() => setConfirming(true)}>DELETE</button>
    <ConfirmationDialog
      open={confirming}
      title={`Delete “${service.title}”?`}
      description="This removes the service record from the portfolio."
      confirmLabel="DELETE SERVICE"
      pendingLabel="DELETING SERVICE…"
      successMessage="Service deleted."
      onOpenChange={(open) => { setConfirming(open); if (!open) router.refresh(); }}
      onConfirm={deleteService}
    />
  </div>;
}
