"use client";

import { useTransition } from "react";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

export default function AdminWorkspaceError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [pending, startTransition] = useTransition();
  return <main className="relative z-[1] grid min-h-[60vh] place-items-center p-6">
    <section className="hud-panel w-full max-w-lg rounded-2xl p-7 text-center">
      <h1 className="hud-display text-base">ADMIN PAGE UNAVAILABLE</h1>
      <p className="hud-muted mt-3 text-sm">This page could not be loaded. Existing saved data was not changed.</p>
      <button type="button" className="hud-button mt-6" disabled={pending} aria-busy={pending || undefined} onClick={() => startTransition(() => retry())}>
        <AsyncActionContent pending={pending} pendingLabel="TRYING AGAIN…">TRY AGAIN</AsyncActionContent>
      </button>
    </section>
  </main>;
}
