"use client";

import { useTransition } from "react";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

export default function AdminMessagesError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [isPending, startTransition] = useTransition();
  return <main className="relative z-[1] grid min-h-screen place-items-center p-6">
    <section className="hud-panel w-full max-w-lg rounded-2xl p-7 text-center">
      <h1 className="hud-display text-base">MESSAGES UNAVAILABLE</h1>
      <p className="hud-muted mt-3 text-sm">Message data could not be loaded. Your saved messages were not changed.</p>
      <button className="hud-button mt-6" disabled={isPending} aria-busy={isPending || undefined} onClick={() => startTransition(() => reset())}><AsyncActionContent pending={isPending} pendingLabel="TRYING AGAIN…">TRY AGAIN</AsyncActionContent></button>
    </section>
  </main>;
}
