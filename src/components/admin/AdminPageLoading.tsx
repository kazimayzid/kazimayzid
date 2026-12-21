export default function AdminPageLoading({ label = "Loading Admin page" }: { label?: string }) {
  return <main className="mx-auto w-full max-w-6xl pt-7" aria-busy="true">
    <p className="sr-only" role="status" aria-live="polite">{label}</p>
    <div aria-hidden="true" className="hud-panel h-24 rounded-2xl motion-safe:animate-pulse" />
    <div aria-hidden="true" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => <div key={index} className="hud-panel h-40 rounded-2xl motion-safe:animate-pulse" />)}
    </div>
    <div aria-hidden="true" className="hud-panel mt-6 h-72 rounded-2xl motion-safe:animate-pulse" />
  </main>;
}
