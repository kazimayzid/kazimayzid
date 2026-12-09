"use client";

export default function AdminProjectsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="relative z-[1] grid min-h-screen place-items-center p-6">
    <section className="hud-panel w-full max-w-lg rounded-2xl p-7 text-center">
      <h1 className="hud-display text-base">PROJECTS UNAVAILABLE</h1>
      <p className="hud-muted mt-3 text-sm">Project data could not be loaded. Your saved project records were not changed.</p>
      <button className="hud-button mt-6" onClick={() => reset()}>TRY AGAIN</button>
    </section>
  </main>;
}
