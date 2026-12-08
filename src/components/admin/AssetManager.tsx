"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

type Asset = { key: string; size: number; lastModified: string | null };

export default function AssetManager({ email }: { email: string }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/assets", { cache: "no-store" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error ?? "Could not load uploads.");
    }
    const result = (await response.json()) as { assets: Asset[] };
    setAssets(result.assets);
  }, []);

  useEffect(() => {
    void refresh().catch((error: unknown) =>
      setMessage(error instanceof Error ? error.message : "Could not load uploads."),
    );
  }, [refresh]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const formElement = event.currentTarget;
    try {
      const response = await fetch("/api/admin/assets", {
        method: "POST",
        body: new FormData(formElement),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Upload failed.");
      formElement.reset();
      setMessage("Upload complete.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setPending(false);
    }
  }

  async function remove(key: string) {
    setMessage("");
    const response = await fetch("/api/admin/assets", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      setMessage(result.error ?? "Delete failed.");
      return;
    }
    setMessage("Upload deleted.");
    await refresh();
  }

  return (
    <section className="hud-panel w-full rounded-2xl p-5 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="hud-muted text-[10px] font-bold tracking-[.2em]">PRIVATE STORAGE</p>
          <h2 className="hud-display mt-2 text-lg">MEDIA LIBRARY</h2>
          <p className="hud-muted mt-2 text-sm">Signed in as {email}. Files are private to this account.</p>
        </div>
        <Link href="/admin/dashboard" className="hud-link text-sm text-cyan-200 underline-offset-4 hover:underline">Return to command center →</Link>
      </div>

      <form onSubmit={upload} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 space-y-2 text-sm text-cyan-50">
          <span>Upload an image or PDF (max 10 MB)</span>
          <input name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-cyan-300/30 file:bg-cyan-950/50 file:px-3 file:py-2 file:text-cyan-100" />
        </label>
        <button disabled={pending} className="hud-button">
          {pending ? "UPLOADING…" : "UPLOAD PRIVATELY"}
        </button>
      </form>

      {message && <p role="status" aria-live="polite" className="mt-4 text-sm text-cyan-100">{message}</p>}

      <ul className="mt-8 divide-y divide-cyan-300/10">
        {assets.map((asset) => (
          <li key={asset.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-cyan-50">
            <span className="min-w-0 flex-1 break-all">{asset.key.split("/").at(-1)} <span className="hud-muted">({Math.ceil(asset.size / 1024)} KB)</span></span>
            <div className="flex gap-3">
              <a href={`/api/admin/assets?key=${encodeURIComponent(asset.key)}`} target="_blank" rel="noreferrer" className="text-cyan-200 underline">Open</a>
              <button onClick={() => void remove(asset.key)} className="text-rose-300 underline">Delete</button>
            </div>
          </li>
        ))}
        {assets.length === 0 && <li className="hud-muted py-3 text-sm">No uploads yet.</li>}
      </ul>
    </section>
  );
}
